import { PDFDocument, StandardFonts } from "pdf-lib";
import JSZip from "jszip";
import Papa from "papaparse";
import sharp from "sharp";
import { fitPlaceholderText } from "@/lib/fitting";
import { isElementInsidePrintableZone } from "@/lib/designer";
import type { PrintTemplate, Product } from "@/types/database";

const MM_PER_INCH = 25.4;
const MM_PER_POINT = 25.4 / 72;
const MAX_CSV_ROWS = 500;
const MAX_TEXT_LENGTH = 2000;

export interface PrintItem {
  id: string;
  product_name: string;
  division_slug: string;
  configuration: Record<string, unknown>;
  design_state: Record<string, unknown>;
  uploaded_artwork_path: string | null;
  uploaded_artwork_type: string | null;
  csv_data_path: string | null;
  template_id: string | null;
  product_id: string;
  saved_design_id: string | null;
}

export interface PrintProof {
  id: string;
  version_number: number;
  status: string;
  snapshot_json: Record<string, unknown>;
}

export interface GeneratedOutput {
  fileName: string;
  fileType: string;
  bytes: Uint8Array;
  rowIndex: number | null;
}

export async function generateProductionBundle(input: {
  orderId: string;
  item: PrintItem;
  proof: PrintProof;
  product: Product;
  template: PrintTemplate | null;
  downloadStorageFile: (path: string) => Promise<Buffer>;
  today?: Date;
}) {
  if (input.proof.status !== "approved") throw new Error("Proof approval is required before production output can be generated.");
  const date = (input.today ?? new Date()).toISOString().slice(0, 10);
  const safeType = input.item.product_name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || input.item.division_slug;
  const folderName = `${input.orderId}_${safeType}_${date}_Output`;
  const outputs = await generatePrintOutputs(input);
  const zip = new JSZip();
  for (const output of outputs) zip.file(`${folderName}/${output.fileName}`, output.bytes);
  const zipBytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return { folderName, outputs, zipBytes };
}

export async function generatePrintOutputs(input: {
  item: PrintItem;
  proof: PrintProof;
  product: Product;
  template: PrintTemplate | null;
  downloadStorageFile: (path: string) => Promise<Buffer>;
  allowUnapproved?: boolean;
}) : Promise<GeneratedOutput[]> {
  if (input.proof.status !== "approved" && !input.allowUnapproved) throw new Error("Proof approval is required before production output can be generated.");
  const proofSnapshot = asRecord(input.proof.snapshot_json) ?? {};
  const effectiveItem = {
    ...input.item,
    uploaded_artwork_path: typeof proofSnapshot.uploaded_artwork_path === "string" ? proofSnapshot.uploaded_artwork_path : input.item.uploaded_artwork_path,
    uploaded_artwork_type: typeof proofSnapshot.uploaded_artwork_type === "string" ? proofSnapshot.uploaded_artwork_type : input.item.uploaded_artwork_type,
  };
  if (effectiveItem.uploaded_artwork_path) {
    const source = await input.downloadStorageFile(effectiveItem.uploaded_artwork_path);
    const ext = (effectiveItem.uploaded_artwork_type ?? "pdf").toLowerCase();
    if (ext === "pdf") return [{ fileName: "customer-artwork.pdf", fileType: "source_upload", bytes: new Uint8Array(source), rowIndex: null }];
    if (ext === "png" || ext === "svg") {
      const png = await sharp(source, { density: input.product.dpi }).png().toBuffer();
      const pdf = await imageToPdf(png, input.product.dpi);
      return [
        { fileName: "customer-artwork.png", fileType: "png", bytes: new Uint8Array(png), rowIndex: null },
        { fileName: "customer-artwork.pdf", fileType: "pdf", bytes: new Uint8Array(pdf), rowIndex: null },
      ];
    }
    if (ext === "ai") return [{ fileName: "customer-artwork.ai", fileType: "source_upload", bytes: new Uint8Array(source), rowIndex: null }];
  }

  if (!input.template) throw new Error("The print template for this order item is missing.");
  const template = input.template;
  const snapshot = input.proof.snapshot_json;
  const designState = asRecord(snapshot.design_state) ?? input.item.design_state;
  const csvMapping = asRecord(designState.csvMapping) ?? {};
  let csvRows: Record<string, string>[] = [];
  if (input.item.csv_data_path) {
    const csvBuffer = await input.downloadStorageFile(input.item.csv_data_path);
    const parsed = Papa.parse<Record<string, string>>(csvBuffer.toString("utf8"), { header: true, delimiter: ",", skipEmptyLines: "greedy" });
    if (parsed.errors.length) throw new Error(`CSV could not be parsed: ${parsed.errors[0].message}`);
    if (parsed.data.length > MAX_CSV_ROWS) throw new Error(`CSV merge is limited to ${MAX_CSV_ROWS} rows per production bundle.`);
    csvRows = parsed.data;
  }

  const outputs: GeneratedOutput[] = [];
  if (csvRows.length) {
    for (let index = 0; index < csvRows.length; index += 1) {
      const png = await renderDesignPng({ ...input, template, designState, csvRow: csvRows[index], csvMapping });
      const pdf = await imageToPdf(png, input.product.dpi);
      const rowNumber = String(index + 1).padStart(4, "0");
      outputs.push({ fileName: `row-${rowNumber}.png`, fileType: "csv_row_png", bytes: new Uint8Array(png), rowIndex: index + 1 });
      outputs.push({ fileName: `row-${rowNumber}.pdf`, fileType: "csv_row_pdf", bytes: new Uint8Array(pdf), rowIndex: index + 1 });
    }
  } else {
    const png = await renderDesignPng({ ...input, template, designState, csvRow: null, csvMapping });
    const pdf = await imageToPdf(png, input.product.dpi);
    outputs.push({ fileName: "artwork.png", fileType: "png", bytes: new Uint8Array(png), rowIndex: null });
    outputs.push({ fileName: "artwork.pdf", fileType: "pdf", bytes: new Uint8Array(pdf), rowIndex: null });
  }
  return outputs;
}

async function renderDesignPng(input: {
  item: PrintItem;
  product: Product;
  template: PrintTemplate;
  designState: Record<string, unknown>;
  csvRow: Record<string, string> | null;
  csvMapping: Record<string, unknown>;
  downloadStorageFile: (path: string) => Promise<Buffer>;
}) {
  const template = input.template;
  const bleed = Math.max(0, Number(input.product.bleed_mm) || 0);
  const widthMm = Number(input.item.configuration.width_mm) || template.canvas_width_mm;
  const heightMm = Number(input.item.configuration.height_mm) || template.canvas_height_mm;
  const cropMarginMm = 5;
  const offsetMm = bleed + cropMarginMm;
  const canvasWidth = widthMm + offsetMm * 2;
  const canvasHeight = heightMm + offsetMm * 2;
  const dpi = Math.max(72, Math.min(1200, Number(input.product.dpi) || 300));
  const widthPx = Math.ceil(canvasWidth * dpi / MM_PER_INCH);
  const heightPx = Math.ceil(canvasHeight * dpi / MM_PER_INCH);
  const mmToPx = dpi / MM_PER_INCH;
  const metricsDocument = await PDFDocument.create();
  const metricsFont = await metricsDocument.embedFont(StandardFonts.Helvetica);
  const textElements = Array.isArray(input.designState.textElements) ? input.designState.textElements as Record<string, unknown>[] : [];
  const imageElements = Array.isArray(input.designState.imageElements) ? input.designState.imageElements as Record<string, unknown>[] : [];
  for (const element of [...textElements, ...imageElements]) {
    const xMm = number(element.xMm, Number.NaN);
    const yMm = number(element.yMm, Number.NaN);
    const layerWidth = number(element.widthMm, Number.NaN);
    const layerHeight = number(element.heightMm, Number.NaN);
    const rotation = number(element.rotation, 0);
    if (![xMm, yMm, layerWidth, layerHeight, rotation].every(Number.isFinite) || layerWidth <= 0 || layerHeight <= 0 || !isElementInsidePrintableZone({ xMm, yMm, widthMm: layerWidth, heightMm: layerHeight, rotation }, template.printable_zone)) {
      throw new Error("Artwork contains an element outside the configured printable zone.");
    }
  }
  const textMarkup = textElements.map((element) => {
    const id = String(element.id ?? "");
    const placeholder = template.placeholders.find((entry) => entry.key === id);
    if (!placeholder) throw new Error(`The print template does not define text field ${id || "(missing)"}.`);
    const rawText = input.csvRow && typeof input.csvMapping[id] === "string" ? input.csvRow[input.csvMapping[id] as string] ?? "" : String(element.text ?? "");
    if (rawText.length > MAX_TEXT_LENGTH) throw new Error("Text fields are limited to 2,000 characters per print row.");
    const size = number(element.fontSizePt, 12);
    const fitting = fitPlaceholderText({
      placeholder: {
        width_mm: number(element.widthMm, placeholder.width_mm), min_font_pt: placeholder.min_font_pt,
        max_font_pt: placeholder.max_font_pt, default_font_pt: placeholder.default_font_pt,
        shrink_to_fit: placeholder.shrink_to_fit, tracking_em: placeholder.tracking_em, font_family: placeholder.font_family,
      },
      text: rawText,
      requestedFontPt: size,
      measureTextWidthMm: (text, _family, fontPt) => metricsFont.widthOfTextAtSize(text, fontPt) * MM_PER_POINT,
    });
    const x = (number(element.xMm, 0) + offsetMm) * mmToPx;
    const y = (number(element.yMm, 0) + offsetMm + fitting.fontSizePt * MM_PER_POINT) * mmToPx;
    const color = safeColor(placeholder.color);
    const anchor = placeholder.align === "center" ? "middle" : placeholder.align === "right" ? "end" : "start";
    const rotation = number(element.rotation, 0);
    const fontSizePx = fitting.fontSizePt * MM_PER_POINT * mmToPx;
    const letterSpacingPx = fitting.trackingEm * fontSizePx;
    return `<text x="${x}" y="${y}" fill="${color}" font-family="Arial,sans-serif" font-size="${fontSizePx}" letter-spacing="${letterSpacingPx}" text-anchor="${anchor}" transform="rotate(${rotation} ${x} ${y})">${escapeXml(rawText)}</text>`;
  }).join("");

  const imageMarkup: string[] = [];
  for (const image of imageElements) {
    const path = typeof image.storagePath === "string" ? image.storagePath : null;
    if (!path) continue;
    const data = await input.downloadStorageFile(path);
    const png = await sharp(data).png().toBuffer();
    const x = (number(image.xMm, 0) + offsetMm) * mmToPx;
    const y = (number(image.yMm, 0) + offsetMm) * mmToPx;
    const w = number(image.widthMm, 1) * mmToPx;
    const h = number(image.heightMm, 1) * mmToPx;
    const rotation = number(image.rotation, 0);
    imageMarkup.push(`<image href="data:image/png;base64,${png.toString("base64")}" x="${x}" y="${y}" width="${w}" height="${h}" transform="rotate(${rotation} ${x + w / 2} ${y + h / 2})" preserveAspectRatio="none"/>`);
  }
  const trimX = offsetMm * mmToPx;
  const trimY = offsetMm * mmToPx;
  const trimW = widthMm * mmToPx;
  const trimH = heightMm * mmToPx;
  const markGap = Math.max(2, dpi * 0.04);
  const markLen = Math.max(5, dpi * 0.12);
  const marks = `<g stroke="#111" stroke-width="1"><path d="M ${trimX - markGap - markLen} ${trimY} H ${trimX - markGap} M ${trimX} ${trimY - markGap - markLen} V ${trimY - markGap} M ${trimX + trimW + markGap} ${trimY} h ${markLen} M ${trimX + trimW} ${trimY - markGap - markLen} V ${trimY - markGap} M ${trimX - markGap - markLen} ${trimY + trimH} H ${trimX - markGap} M ${trimX} ${trimY + trimH + markGap} v ${markLen} M ${trimX + trimW + markGap} ${trimY + trimH} h ${markLen} M ${trimX + trimW} ${trimY + trimH + markGap} v ${markLen}"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}"><rect width="100%" height="100%" fill="#fff"/>${imageMarkup.join("")}${textMarkup}${marks}</svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

async function imageToPdf(png: Uint8Array, dpi: number) {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(png);
  const page = pdf.addPage([image.width * 72 / dpi, image.height * 72 / dpi]);
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  return pdf.save();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function number(value: unknown, fallback: number) { return typeof value === "number" && Number.isFinite(value) ? value : fallback; }
function safeColor(value: string) { return /^#[0-9a-f]{3,8}$/i.test(value) ? value : "#14161a"; }
function escapeXml(value: string) { return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;"); }
