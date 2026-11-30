import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import Papa from "papaparse";
import sharp from "sharp";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { getDocument, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import path from "node:path";
import { fitPlaceholderText } from "@/lib/fitting";
import { isElementInsidePrintableZone } from "@/lib/designer";
import type { PrintTemplate, Product } from "@/types/database";

const MM_PER_INCH = 25.4;
const MAX_CSV_ROWS = 500;
const MAX_TEXT_LENGTH = 2000;
let printFontsLoaded = false;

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

export interface ProductionProgress {
  phase: "render" | "package";
  completed?: number;
  total?: number;
}

export async function generateProofPreview(input: {
  item: PrintItem;
  proof: PrintProof;
  product: Product;
  template: PrintTemplate | null;
  downloadStorageFile: (path: string) => Promise<Buffer>;
}) {
  const snapshot = asRecord(input.proof.snapshot_json) ?? {};
  const item = {
    ...input.item,
    uploaded_artwork_path: typeof snapshot.uploaded_artwork_path === "string" ? snapshot.uploaded_artwork_path : input.item.uploaded_artwork_path,
    uploaded_artwork_type: typeof snapshot.uploaded_artwork_type === "string" ? snapshot.uploaded_artwork_type : input.item.uploaded_artwork_type,
  };
  if (!input.template) throw new Error("The print template for this order item is missing.");

  const widthMm = number(item.configuration.width_mm, input.template.canvas_width_mm);
  const heightMm = number(item.configuration.height_mm, input.template.canvas_height_mm);
  const dpi = getPrintDpi(input.product.dpi);
  if (item.uploaded_artwork_path) {
    const source = await input.downloadStorageFile(item.uploaded_artwork_path);
    const extension = (item.uploaded_artwork_type ?? "pdf").toLowerCase();
    if (!["pdf", "ai", "png", "svg"].includes(extension)) throw new Error("This artwork format is not supported for preview.");
    const png = extension === "pdf" || extension === "ai"
      ? await renderUploadedPdf(source, dpi, widthMm, heightMm)
      : await renderUploadedImage(source, extension, dpi, widthMm, heightMm);
    return new Uint8Array(png);
  }

  const designState = asRecord(snapshot.design_state) ?? item.design_state;
  const csvMapping = asRecord(designState.csvMapping) ?? {};
  let csvRow: Record<string, string> | null = null;
  if (item.csv_data_path) {
    const csvBuffer = await input.downloadStorageFile(item.csv_data_path);
    const parsed = Papa.parse<Record<string, string>>(csvBuffer.toString("utf8"), { header: true, delimiter: ",", skipEmptyLines: "greedy" });
    if (parsed.errors.length) throw new Error(`CSV could not be parsed: ${parsed.errors[0].message}`);
    csvRow = parsed.data[0] ?? null;
  }

  const png = await renderDesignPng({
    item,
    product: input.product,
    template: input.template,
    designState,
    csvRow,
    csvMapping,
    downloadStorageFile: input.downloadStorageFile,
    printOutput: false,
  });
  return new Uint8Array(png);
}

export async function generateProductionBundle(input: {
  orderId: string;
  item: PrintItem;
  proof: PrintProof;
  product: Product;
  template: PrintTemplate | null;
  downloadStorageFile: (path: string) => Promise<Buffer>;
  onProgress?: (progress: ProductionProgress) => void;
  today?: Date;
}) {
  if (input.proof.status !== "approved") throw new Error("Proof approval is required before production output can be generated.");
  const date = (input.today ?? new Date()).toISOString().slice(0, 10);
  const safeType = input.item.product_name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || input.item.division_slug;
  const folderName = `${input.orderId}_${safeType}_${date}_Output`;
  const readableFolderName = `${safeType}_${date}_Print-Files`;
  const downloadFileName = `${readableFolderName}.zip`;
  const outputs = await generatePrintOutputs({ ...input, onProgress: input.onProgress });
  input.onProgress?.({ phase: "package" });
  const zip = new JSZip();
  for (const output of outputs) zip.file(`${readableFolderName}/${output.fileName}`, output.bytes);
  const zipBytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return { folderName, downloadFileName, outputs, zipBytes };
}

export async function generatePrintOutputs(input: {
  item: PrintItem;
  proof: PrintProof;
  product: Product;
  template: PrintTemplate | null;
  downloadStorageFile: (path: string) => Promise<Buffer>;
  allowUnapproved?: boolean;
  onProgress?: (progress: ProductionProgress) => void;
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
    const dpi = getPrintDpi(input.product.dpi);
    if (!["pdf", "ai", "png", "svg"].includes(ext)) throw new Error("This artwork format is not supported for production.");
    if (!input.template) throw new Error("The print template for this order item is missing.");
    const widthMm = number(input.item.configuration.width_mm, input.template.canvas_width_mm);
    const heightMm = number(input.item.configuration.height_mm, input.template.canvas_height_mm);
    const sourcePng = ext === "pdf" || ext === "ai"
      ? await renderUploadedPdf(source, dpi, widthMm, heightMm)
      : await renderUploadedImage(source, ext, dpi, widthMm, heightMm);
    const productionPng = await addTrimArea(sourcePng, input.product, widthMm, heightMm);
    const productionPdf = await imageToPdf(productionPng, dpi);
    const originalExtension = ext === "ai" ? "ai" : ext === "pdf" ? "pdf" : ext;
    return [
      { fileName: "artwork.png", fileType: "png", bytes: new Uint8Array(productionPng), rowIndex: null },
      { fileName: "artwork.pdf", fileType: "pdf", bytes: new Uint8Array(productionPdf), rowIndex: null },
      { fileName: `source-artwork.${originalExtension}`, fileType: "source_upload", bytes: new Uint8Array(source), rowIndex: null },
    ];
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
  const dpi = getPrintDpi(input.product.dpi);
  if (csvRows.length) {
    input.onProgress?.({ phase: "render", completed: 0, total: csvRows.length });
    for (let index = 0; index < csvRows.length; index += 1) {
      const png = await renderDesignPng({ ...input, template, designState, csvRow: csvRows[index], csvMapping });
      const pdf = await imageToPdf(png, dpi);
      const rowNumber = String(index + 1).padStart(4, "0");
      outputs.push({ fileName: `row-${rowNumber}.png`, fileType: "csv_row_png", bytes: new Uint8Array(png), rowIndex: index + 1 });
      outputs.push({ fileName: `row-${rowNumber}.pdf`, fileType: "csv_row_pdf", bytes: new Uint8Array(pdf), rowIndex: index + 1 });
      input.onProgress?.({ phase: "render", completed: index + 1, total: csvRows.length });
    }
  } else {
    input.onProgress?.({ phase: "render", completed: 0, total: 1 });
    const png = await renderDesignPng({ ...input, template, designState, csvRow: null, csvMapping });
    const pdf = await imageToPdf(png, dpi);
    outputs.push({ fileName: "artwork.png", fileType: "png", bytes: new Uint8Array(png), rowIndex: null });
    outputs.push({ fileName: "artwork.pdf", fileType: "pdf", bytes: new Uint8Array(pdf), rowIndex: null });
    input.onProgress?.({ phase: "render", completed: 1, total: 1 });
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
  printOutput?: boolean;
}) {
  const template = input.template;
  const printOutput = input.printOutput !== false;
  const bleed = printOutput ? Math.max(0, Number(input.product.bleed_mm) || 0) : 0;
  const widthMm = Number(input.item.configuration.width_mm) || template.canvas_width_mm;
  const heightMm = Number(input.item.configuration.height_mm) || template.canvas_height_mm;
  const scaleX = widthMm / template.canvas_width_mm;
  const scaleY = heightMm / template.canvas_height_mm;
  const fontScale = Math.min(scaleX, scaleY);
  const cropMarginMm = printOutput ? 5 : 0;
  const offsetMm = bleed + cropMarginMm;
  const canvasWidth = widthMm + offsetMm * 2;
  const canvasHeight = heightMm + offsetMm * 2;
  const dpi = getPrintDpi(input.product.dpi);
  const widthPx = Math.ceil(canvasWidth * dpi / MM_PER_INCH);
  const heightPx = Math.ceil(canvasHeight * dpi / MM_PER_INCH);
  const mmToPx = dpi / MM_PER_INCH;
  ensurePrintFonts();
  const canvas = createCanvas(widthPx, heightPx);
  const context = canvas.getContext("2d");
  context.lang = "en";
  context.fillStyle = printOutput ? "#ffffff" : "#fffefa";
  context.fillRect(0, 0, widthPx, heightPx);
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
  for (const element of textElements) {
    const id = String(element.id ?? "");
    const placeholder = template.placeholders.find((entry) => entry.key === id);
    if (!placeholder) throw new Error(`The print template does not define text field ${id || "(missing)"}.`);
    const rawText = input.csvRow && typeof input.csvMapping[id] === "string" ? input.csvRow[input.csvMapping[id] as string] ?? "" : String(element.text ?? "");
    if (rawText.length > MAX_TEXT_LENGTH) throw new Error("Text fields are limited to 2,000 characters per print row.");
    const fontFamily = printFontFamily(element.fontFamily ?? placeholder.font_family);
    const fontSizePxAt = (fontSizePt: number) => fontSizePt * dpi / 72;
    const requestedSize = number(element.fontSizePt, 12) * fontScale;
    context.font = `${fontSizePxAt(requestedSize)}px "${fontFamily}"`;
    context.letterSpacing = "0px";
    const size = number(element.fontSizePt, 12) * fontScale;
    const fitting = fitPlaceholderText({
      placeholder: {
        width_mm: number(element.widthMm, placeholder.width_mm) * scaleX, min_font_pt: placeholder.min_font_pt * fontScale,
        max_font_pt: placeholder.max_font_pt * fontScale, default_font_pt: placeholder.default_font_pt * fontScale,
        shrink_to_fit: placeholder.shrink_to_fit, tracking_em: number(element.trackingEm, placeholder.tracking_em), font_family: fontFamily,
      },
      text: rawText,
      requestedFontPt: size,
      measureTextWidthMm: (text, _family, fontPt) => {
        context.font = `${fontSizePxAt(fontPt)}px "${fontFamily}"`;
        return context.measureText(text).width / mmToPx;
      },
    });
    const leftMm = number(element.xMm, 0) * scaleX;
    const topMm = number(element.yMm, 0) * scaleY;
    const elementWidthMm = number(element.widthMm, placeholder.width_mm) * scaleX;
    const elementHeightMm = number(element.heightMm, placeholder.height_mm) * scaleY;
    const alignment = element.align === "left" || element.align === "right" || element.align === "center" ? element.align : placeholder.align;
    const anchorMm = leftMm + (alignment === "center" ? elementWidthMm / 2 : alignment === "right" ? elementWidthMm : 0);
    const x = (anchorMm + offsetMm) * mmToPx;
    const y = (topMm + elementHeightMm / 2 + offsetMm) * mmToPx;
    const color = safeColor(typeof element.color === "string" ? element.color : placeholder.color);
    const rotation = number(element.rotation, 0);
    const fontSizePx = fontSizePxAt(fitting.fontSizePt);
    const rotationCenterX = (leftMm + offsetMm + elementWidthMm / 2) * mmToPx;
    const rotationCenterY = (topMm + offsetMm + elementHeightMm / 2) * mmToPx;
    context.save();
    context.translate(rotationCenterX, rotationCenterY);
    context.rotate(rotation * Math.PI / 180);
    context.font = `${fontSizePx}px "${fontFamily}"`;
    context.textAlign = alignment;
    context.textBaseline = "middle";
    context.fillStyle = color;
    context.letterSpacing = `${fitting.trackingEm * fontSizePx}px`;
    context.fillText(rawText, x - rotationCenterX, y - rotationCenterY);
    context.restore();
  }

  for (const image of imageElements) {
    const pathValue = image.storagePath ?? image.storage_path;
    const path = typeof pathValue === "string" ? pathValue : null;
    if (!path) throw new Error(`The uploaded image “${String(image.label ?? "Artwork image")}” is missing its saved file. Remove it from the design and upload it again.`);
    const data = await input.downloadStorageFile(path);
    const uploadedImage = await loadImage(data);
    const x = (number(image.xMm, 0) * scaleX + offsetMm) * mmToPx;
    const y = (number(image.yMm, 0) * scaleY + offsetMm) * mmToPx;
    const w = number(image.widthMm, 1) * scaleX * mmToPx;
    const h = number(image.heightMm, 1) * scaleY * mmToPx;
    const rotation = number(image.rotation, 0);
    context.save();
    context.translate(x + w / 2, y + h / 2);
    context.rotate(rotation * Math.PI / 180);
    context.drawImage(uploadedImage, -w / 2, -h / 2, w, h);
    context.restore();
  }
  const trimX = offsetMm * mmToPx;
  const trimY = offsetMm * mmToPx;
  const trimW = widthMm * mmToPx;
  const trimH = heightMm * mmToPx;
  if (printOutput) {
    const markGap = Math.max(2, dpi * 0.04);
    const markLen = Math.max(5, dpi * 0.12);
    context.strokeStyle = "#111111";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(trimX - markGap - markLen, trimY); context.lineTo(trimX - markGap, trimY);
    context.moveTo(trimX, trimY - markGap - markLen); context.lineTo(trimX, trimY - markGap);
    context.moveTo(trimX + trimW + markGap, trimY); context.lineTo(trimX + trimW + markGap + markLen, trimY);
    context.moveTo(trimX + trimW, trimY - markGap - markLen); context.lineTo(trimX + trimW, trimY - markGap);
    context.moveTo(trimX - markGap - markLen, trimY + trimH); context.lineTo(trimX - markGap, trimY + trimH);
    context.moveTo(trimX, trimY + trimH + markGap); context.lineTo(trimX, trimY + trimH + markGap + markLen);
    context.moveTo(trimX + trimW + markGap, trimY + trimH); context.lineTo(trimX + trimW + markGap + markLen, trimY + trimH);
    context.moveTo(trimX + trimW, trimY + trimH + markGap); context.lineTo(trimX + trimW, trimY + trimH + markGap + markLen);
    context.stroke();
  }
  return sharp(Buffer.from(canvas.toBuffer("image/png"))).withMetadata({ density: dpi }).png().toBuffer();
}

async function imageToPdf(png: Uint8Array, dpi: number) {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(png);
  const page = pdf.addPage([image.width * 72 / dpi, image.height * 72 / dpi]);
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  return pdf.save();
}

async function renderUploadedPdf(source: Buffer, dpi: number, widthMm: number, heightMm: number) {
  let document: PDFDocumentProxy | null = null;
  try {
    document = await getDocument({ data: new Uint8Array(source), useSystemFonts: true, isEvalSupported: false }).promise;
    if (document.numPages !== 1) throw new Error("Upload a single-page PDF or PDF-compatible Illustrator file for one product.");
    const page = await document.getPage(1);
    const sourceViewport = page.getViewport({ scale: 1 });
    assertArtworkAspect(sourceViewport.width, sourceViewport.height, widthMm, heightMm);
    const targetWidth = Math.ceil(widthMm * dpi / MM_PER_INCH);
    const targetHeight = Math.ceil(heightMm * dpi / MM_PER_INCH);
    const scale = Math.min(targetWidth / sourceViewport.width, targetHeight / sourceViewport.height);
    const viewport = page.getViewport({ scale });
    const canvas = createCanvas(targetWidth, targetHeight);
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, targetWidth, targetHeight);
    const offsetX = (targetWidth - viewport.width) / 2;
    const offsetY = (targetHeight - viewport.height) / 2;
    context.save();
    context.translate(offsetX, offsetY);
    await page.render({ canvasContext: context as unknown as CanvasRenderingContext2D, viewport }).promise;
    context.restore();
    return Buffer.from(canvas.toBuffer("image/png"));
  } catch (error) {
    if (error instanceof Error && (error.message.includes("single-page") || error.message.includes("aspect ratio"))) throw error;
    throw new Error("This PDF/AI file could not be read. Save Illustrator files as PDF-compatible and upload a single-page file.");
  } finally {
    await document?.destroy();
  }
}

async function renderUploadedImage(source: Buffer, ext: string, dpi: number, widthMm: number, heightMm: number) {
  try {
    const targetWidth = Math.ceil(widthMm * dpi / MM_PER_INCH);
    const targetHeight = Math.ceil(heightMm * dpi / MM_PER_INCH);
    const image = sharp(source, ext === "svg" ? { density: dpi } : undefined);
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height) throw new Error("Artwork dimensions could not be read.");
    assertArtworkAspect(metadata.width, metadata.height, widthMm, heightMm);
    return await image.resize(targetWidth, targetHeight, { fit: "fill" }).png().toBuffer();
  } catch (error) {
    if (error instanceof Error && error.message.includes("aspect ratio")) throw error;
    throw new Error("This artwork file could not be rasterized for production.");
  }
}

function assertArtworkAspect(sourceWidth: number, sourceHeight: number, widthMm: number, heightMm: number) {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = widthMm / heightMm;
  if (!Number.isFinite(sourceRatio) || Math.abs(sourceRatio / targetRatio - 1) > 0.015) {
    throw new Error("Artwork aspect ratio does not match the configured product size. Resize the product or upload matching artwork.");
  }
}

async function addTrimArea(sourcePng: Buffer, product: Product, widthMm: number, heightMm: number) {
  const dpi = getPrintDpi(product.dpi);
  const bleed = Math.max(0, Number(product.bleed_mm) || 0);
  const cropMarginMm = 5;
  const offsetMm = bleed + cropMarginMm;
  const mmToPx = dpi / MM_PER_INCH;
  const widthPx = Math.ceil((widthMm + offsetMm * 2) * mmToPx);
  const heightPx = Math.ceil((heightMm + offsetMm * 2) * mmToPx);
  const trimX = offsetMm * mmToPx;
  const trimY = offsetMm * mmToPx;
  const trimW = widthMm * mmToPx;
  const trimH = heightMm * mmToPx;
  const markGap = Math.max(2, dpi * 0.04);
  const markLen = Math.max(5, dpi * 0.12);
  const marks = `<g stroke="#111" stroke-width="1"><path d="M ${trimX - markGap - markLen} ${trimY} H ${trimX - markGap} M ${trimX} ${trimY - markGap - markLen} V ${trimY - markGap} M ${trimX + trimW + markGap} ${trimY} h ${markLen} M ${trimX + trimW} ${trimY - markGap - markLen} V ${trimY - markGap} M ${trimX - markGap - markLen} ${trimY + trimH} H ${trimX - markGap} M ${trimX} ${trimY + trimH + markGap} v ${markLen} M ${trimX + trimW + markGap} ${trimY + trimH} h ${markLen} M ${trimX + trimW} ${trimY + trimH + markGap} v ${markLen}"/></g>`;
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}">${marks}</svg>`);
  const bleedPx = Math.max(0, Math.round(bleed * mmToPx));
  const cropMarginPx = Math.round(cropMarginMm * mmToPx);
  const artworkWithBleed = bleedPx > 0
    ? await sharp(sourcePng).extend({ top: bleedPx, bottom: bleedPx, left: bleedPx, right: bleedPx, extendWith: "copy" }).png().toBuffer()
    : sourcePng;
  return sharp({ create: { width: widthPx, height: heightPx, channels: 3, background: "white" } })
    .composite([
      { input: artworkWithBleed, left: cropMarginPx, top: cropMarginPx },
      { input: overlay, left: 0, top: 0 },
    ])
    .withMetadata({ density: dpi })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function number(value: unknown, fallback: number) { return typeof value === "number" && Number.isFinite(value) ? value : fallback; }
function safeColor(value: string) { return /^#[0-9a-f]{3,8}$/i.test(value) ? value : "#14161a"; }
function printFontFamily(value: unknown): "IBM Plex Mono" | "Space Grotesk" {
  return value === "IBM Plex Mono" || value === "Geist Mono" || value === "Courier" ? "IBM Plex Mono" : "Space Grotesk";
}
function getPrintDpi(value: number) { return Math.max(72, Math.min(1200, Number(value) || 300)); }
function ensurePrintFonts() {
  if (printFontsLoaded) return;
  const spaceFont = GlobalFonts.registerFromPath(path.join(process.cwd(), "public", "fonts", "space-grotesk-latin-400-normal.woff"), "Space Grotesk");
  const monoFont = GlobalFonts.registerFromPath(path.join(process.cwd(), "public", "fonts", "ibm-plex-mono-latin-400-normal.woff"), "IBM Plex Mono");
  if (!spaceFont || !monoFont) throw new Error("The local print typefaces could not be loaded.");
  printFontsLoaded = true;
}
