import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { PrintTemplate, Product } from "@/types/database";
import { generatePrintOutputs, type PrintItem, type PrintProof } from "@/lib/print-engine";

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
  it("blocks production output until the proof is approved", async () => {
    await expect(generatePrintOutputs({
      item, proof: { ...approvedProof, status: "pending_review" }, product, template, downloadStorageFile,
    })).rejects.toThrow("Proof approval is required");
  });

  it("renders 300 DPI PNG/PDF output with physical bleed and trim area", async () => {
    const outputs = await generatePrintOutputs({ item, proof: approvedProof, product, template, downloadStorageFile });
    expect(outputs.map((output) => output.fileType)).toEqual(["png", "pdf"]);
    expect(Array.from(outputs[0].bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const pdf = await PDFDocument.load(outputs[1].bytes);
    const page = pdf.getPage(0);
    const expectedWidthPt = (50 + 2 * (3 + 5)) * 72 / 25.4;
    expect(page.getWidth()).toBeCloseTo(expectedWidthPt, 0);
  });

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
});
