import { describe, expect, it } from "vitest";
import type { Product } from "@/types/database";
import {
  createCheckoutQuote,
  INDIA_DOMESTIC_SHIPPING_AMOUNT,
  rupeesToPaise,
} from "@/lib/checkout";

const product: Product = {
  id: "product-1",
  division_id: "division-1",
  slug: "tyvek-race-bib",
  name: "Tyvek Race Bib",
  description: "Race bib",
  base_setup_fee: 2200,
  rate_per_cm2: 0.85,
  min_unit_price: 75,
  min_width_mm: 100,
  max_width_mm: 300,
  min_height_mm: 80,
  max_height_mm: 220,
  default_width_mm: 210,
  default_height_mm: 150,
  min_quantity: 25,
  bleed_mm: 3,
  safe_margin_mm: 5,
  dpi: 300,
  supports_designer: true,
  supports_upload: true,
  supports_csv_merge: true,
  materials: [{ id: "tyvek-105", name: "Tyvek", multiplier: 1, finish: "Matte" }],
  orientations: ["portrait", "landscape"],
  volume_tiers: [{ min_qty: 100, discount_pct: 10 }],
  gst_rate: 0.18,
  xero_account_code: "200",
  is_active: true,
};

describe("createCheckoutQuote", () => {
  it("recomputes GST and adds flat India shipping on the server quote", () => {
    const quote = createCheckoutQuote(product, {
      width_mm: 210,
      height_mm: 150,
      quantity: 25,
      material_id: "tyvek-105",
    });

    expect(quote.gstAmount).toBe(
      Math.round(
        (quote.subtotalAmount - quote.discountAmount) * quote.gstRate * 100
      ) / 100
    );
    expect(quote.shippingAmount).toBe(INDIA_DOMESTIC_SHIPPING_AMOUNT);
    expect(quote.totalAmount).toBeCloseTo(
      quote.productTotal + INDIA_DOMESTIC_SHIPPING_AMOUNT,
      2
    );
  });

  it("rejects dimensions and materials outside the catalogue", () => {
    expect(() =>
      createCheckoutQuote(product, {
        width_mm: 999,
        height_mm: 150,
        quantity: 25,
        material_id: "tyvek-105",
      })
    ).toThrow(/Width is outside/);

    expect(() =>
      createCheckoutQuote(product, {
        width_mm: 210,
        height_mm: 150,
        quantity: 25,
        material_id: "unknown",
      })
    ).toThrow(/valid product material/);
  });

  it("rejects products without migrated GST settings", () => {
    expect(() =>
      createCheckoutQuote(
        { ...product, gst_rate: undefined as unknown as number },
        {
          width_mm: 210,
          height_mm: 150,
          quantity: 25,
          material_id: "tyvek-105",
        }
      )
    ).toThrow(/pricing is incomplete/);
  });
});

describe("rupeesToPaise", () => {
  it("converts INR to Stripe's paise amount", () => {
    expect(rupeesToPaise(99)).toBe(9900);
    expect(rupeesToPaise(10.5)).toBe(1050);
  });

  it("rejects invalid amounts", () => {
    expect(() => rupeesToPaise(Number.NaN)).toThrow(/amount is invalid/);
    expect(() => rupeesToPaise(-1)).toThrow(/amount is invalid/);
  });
});
