import { describe, expect, it } from "vitest";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import JSZip from "jszip";
import type { PrintTemplate, Product } from "@/types/database";
import { generatePrintOutputs, generateProductionBundle, type PrintItem, type PrintProof } from "@/lib/print-engine";

const product: Product = {
  id: "product-1", division_id: "division-1", slug: "sample-label", name: "Sample Label",
  description: "Test product", base_setup_fee: 0, rate_per_cm2: 1, min_unit_price: 1,
  min_width_mm: 20, max_width_mm: 200, min_height_mm: 20, max_height_mm: 200,
  default_width_mm: 50, default_height_mm: 30, min_quantity: 1, bleed_mm: 3, safe_margin_mm: 2,
  dpi: 300, supports_designer: true, supports_upload: true, supports_csv_merge: true,
  materials: [], orientations: ["landscape"], volume_tiers: [], vat_rate: 0.20,
  xero_account_code: "200", is_active: true,
};

const template: PrintTemplate = {
  id: "template-1", division_id: "division-1", product_id: "product-1", slug: "sample", name: "Sample",
  description: null, canvas_width_mm: 50, canvas_height_mm: 30,
  printable_zone: { x_mm: 2, y_mm: 2, width_mm: 46, height_mm: 26 },
  placeholders: [{
    key: "name", label: "Name", x_mm: 4, y_mm: 8, width_mm: 40, height_mm: 10,
    min_font_pt: 6, max_font_pt: 20, default_font_pt: 12, shrink_to_fit: true,
    tracking_em: 0, align: "center", color: "#14161a", font_family: "Helvetica", sample_text: "Sample",
  }], base_layers: [], is_active: true,
};

const item: PrintItem = {
  id: "item-1", product_name: "Sample Label", division_slug: "labels-stickers",
  configuration: { width_mm: 50, height_mm: 30, quantity: 1 },
  design_state: {
    textElements: [{ id: "name", text: "Sample", xMm: 4, yMm: 8, widthMm: 40, heightMm: 10, fontSizePt: 12, minFontPt: 6, maxFontPt: 20, shrinkToFit: true, trackingEm: 0, align: "center", color: "#14161a", fontFamily: "Helvetica", rotation: 0 }],
    imageElements: [], csvMapping: {},
  },
  uploaded_artwork_path: null, uploaded_artwork_type: null, csv_data_path: null,
  template_id: "template-1", product_id: "product-1", saved_design_id: "design-1",
};

const approvedProof: PrintProof = { id: "proof-1", version_number: 1, status: "approved", snapshot_json: { design_state: item.design_state } };
const downloadStorageFile = async () => Buffer.from("");

describe("print engine", () => {
  it("uses a readable order-number-based name for the downloaded production bundle", async () => {
    const bundle = await generateProductionBundle({
      orderId: "8b4fd500-1ab2-4fb3-a121-2cd2aab1ee31",
      item,
      proof: approvedProof,
      product,
      template,
      downloadStorageFile,
      today: new Date("2026-11-30T12:00:00Z"),
    });
    expect(bundle.downloadFileName).toBe("Sample-Label_2026-11-30_Print-Files.zip");
    const zip = await JSZip.loadAsync(bundle.zipBytes);
    expect(Object.keys(zip.files)).toContain("Sample-Label_2026-11-30_Print-Files/artwork.png");
    expect(bundle.downloadFileName).not.toMatch(/[0-9a-f]{8}-[0-9a-f-]{27}/i);
  }, 15000);

  it("blocks production output until the proof is approved", async () => {
    await expect(generatePrintOutputs({
      item, proof: { ...approvedProof, status: "pending_review" }, product, template, downloadStorageFile,
    })).rejects.toThrow("Proof approval is required");
  });

  it("renders 300 DPI PNG/PDF output with physical bleed and trim area", async () => {
    const outputs = await generatePrintOutputs({ item, proof: approvedProof, product, template, downloadStorageFile });
    expect(outputs.map((output) => output.fileType)).toEqual(["png", "pdf"]);
    expect(Array.from(outputs[0].bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect((await sharp(outputs[0].bytes).metadata()).density).toBeCloseTo(300, 0);
    const pdf = await PDFDocument.load(outputs[1].bytes);
    const page = pdf.getPage(0);
    const expectedWidthPt = (50 + 2 * (3 + 5)) * 72 / 25.4;
    expect(page.getWidth()).toBeCloseTo(expectedWidthPt, 0);
  }, 15000);

  it("includes a saved logo image in the generated artwork", async () => {
    const logoPng = await sharp({ create: { width: 24, height: 24, channels: 4, background: { r: 210, g: 30, b: 40, alpha: 1 } } }).png().toBuffer();
    const imageItem: PrintItem = {
      ...item,
      design_state: {
        ...item.design_state,
        imageElements: [{ id: "logo", label: "Club logo", xMm: 8, yMm: 8, widthMm: 10, heightMm: 10, rotation: 0, storagePath: "user-1/design-images/logo.png" }],
      },
    };
    const outputs = await generatePrintOutputs({
      item: imageItem,
      proof: { ...approvedProof, snapshot_json: { design_state: imageItem.design_state } },
      product,
      template,
      downloadStorageFile: async (path) => path === "user-1/design-images/logo.png" ? logoPng : Buffer.from(""),
    });
    const { data, info } = await sharp(outputs[0].bytes).raw().toBuffer({ resolveWithObject: true });
    const centerX = Math.round((3 + 5 + 8 + 5) * product.dpi / 25.4);
    const centerY = Math.round((3 + 5 + 8 + 5) * product.dpi / 25.4);
    const pixel = data.subarray((centerY * info.width + centerX) * info.channels, (centerY * info.width + centerX) * info.channels + 3);
    expect(pixel[0]).toBeGreaterThan(180);
    expect(pixel[1]).toBeLessThan(80);
  }, 15000);

  it("centers wide bib numbers inside their text field and preserves the chosen color", async () => {
    const bibTemplate: PrintTemplate = {
      ...template,
      canvas_width_mm: 210,
      canvas_height_mm: 150,
      printable_zone: { x_mm: 6, y_mm: 6, width_mm: 198, height_mm: 138 },
      placeholders: [{
        key: "bib_number", label: "Bib Number", x_mm: 18, y_mm: 38, width_mm: 174, height_mm: 68,
        min_font_pt: 36, max_font_pt: 96, default_font_pt: 78, shrink_to_fit: true, tracking_em: -0.02,
        align: "center", color: "#111317", font_family: "Space Grotesk", sample_text: "4028",
      }],
    };
    const bibItem: PrintItem = {
      ...item,
      configuration: { width_mm: 210, height_mm: 150, quantity: 1 },
      design_state: { textElements: [{
        id: "bib_number", text: "4028", xMm: 18, yMm: 38, widthMm: 174, heightMm: 68,
        fontSizePt: 78, minFontPt: 36, maxFontPt: 96, shrinkToFit: true, trackingEm: -0.02,
        align: "center", color: "#1455ff", fontFamily: "Space Grotesk", rotation: 0,
      }], imageElements: [], csvMapping: {} },
    };
    const outputs = await generatePrintOutputs({ item: bibItem, proof: { ...approvedProof, snapshot_json: { design_state: bibItem.design_state } }, product, template: bibTemplate, downloadStorageFile });
    const { data, info } = await sharp(outputs[0].bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let bluePixels = 0;
    let leftEdgePixels = 0;
    for (let y = 600; y < 1100; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const offset = (y * info.width + x) * info.channels;
        const [red, green, blue] = data.subarray(offset, offset + 3);
        if (blue > red * 1.5 && blue > green * 1.2) {
          bluePixels += 1;
          if (x < 650) leftEdgePixels += 1;
        }
      }
    }
    expect(bluePixels).toBeGreaterThan(100);
    expect(leftEdgePixels).toBe(0);
  }, 15000);

  it("creates one PNG/PDF pair for every securely stored CSV row", async () => {
    const csvItem: PrintItem = {
      ...item,
      csv_data_path: "user-1/csv/batch.csv",
      design_state: { ...item.design_state, csvMapping: { name: "Recipient" } },
    };
    const outputs = await generatePrintOutputs({
      item: csvItem,
      proof: { ...approvedProof, snapshot_json: { design_state: csvItem.design_state } },
      product, template,
      downloadStorageFile: async () => Buffer.from("Recipient\nAda\nLin\n"),
    });
    expect(outputs.map((output) => output.fileName)).toEqual([
      "row-0001.png", "row-0001.pdf", "row-0002.png", "row-0002.pdf",
    ]);
    expect(outputs.filter((output) => output.rowIndex === 1)).toHaveLength(2);
    expect(outputs.filter((output) => output.rowIndex === 2)).toHaveLength(2);
  });

  it("creates production PNG/PDF from single-page uploaded PDF artwork and retains the source", async () => {
    const sourcePdf = await PDFDocument.create();
    const widthPt = 50 * 72 / 25.4;
    const heightPt = 30 * 72 / 25.4;
    const sourcePage = sourcePdf.addPage([widthPt, heightPt]);
    sourcePage.drawRectangle({ x: 0, y: 0, width: widthPt, height: heightPt, color: rgb(0.9, 0.2, 0.1) });
    const sourceBytes = Buffer.from(await sourcePdf.save());
    const uploadItem: PrintItem = { ...item, uploaded_artwork_path: "customer/artwork.pdf", uploaded_artwork_type: "pdf" };
    const outputs = await generatePrintOutputs({
      item: uploadItem, proof: { ...approvedProof, snapshot_json: { uploaded_artwork_path: uploadItem.uploaded_artwork_path, uploaded_artwork_type: "pdf" } },
      product, template, downloadStorageFile: async () => sourceBytes,
    });
    expect(outputs.map((output) => output.fileName)).toEqual(["artwork.png", "artwork.pdf", "source-artwork.pdf"]);
    expect(outputs[2].bytes).toEqual(new Uint8Array(sourceBytes));
    const generatedPdf = await PDFDocument.load(outputs[1].bytes);
    expect(generatedPdf.getPage(0).getWidth()).toBeGreaterThan(widthPt);
    expect((await sharp(outputs[0].bytes).metadata()).width).toBeGreaterThan(Math.ceil(50 * product.dpi / 25.4));
  }, 15000);
});
