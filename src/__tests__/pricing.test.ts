import { describe, it, expect } from "vitest";
import { calculatePrice, getApplicableTier } from "@/lib/pricing";

const BASE_TIERS = [
  { min_qty: 25, discount_pct: 0 },
  { min_qty: 100, discount_pct: 15 },
  { min_qty: 250, discount_pct: 25 },
  { min_qty: 500, discount_pct: 35 },
];

const BASE_INPUT = {
  widthMm: 80,
  heightMm: 80,
  quantity: 25,
  ratePerCm2: 0.014,
  minUnitPrice: 0.28,
  baseSetupFee: 14.0,
  materialMultiplier: 1.0,
  vatRate: 0.2,
  volumeTiers: BASE_TIERS,
};

describe("getApplicableTier", () => {
  it("returns 0% discount below minimum tier", () => {
    const tier = getApplicableTier(10, BASE_TIERS);
    expect(tier.discount_pct).toBe(0);
  });

  it("returns exact tier when qty matches", () => {
    const tier = getApplicableTier(100, BASE_TIERS);
    expect(tier.discount_pct).toBe(15);
  });

  it("returns highest qualifying tier", () => {
    const tier = getApplicableTier(300, BASE_TIERS);
    expect(tier.discount_pct).toBe(25);
  });

  it("returns max tier at upper quantities", () => {
    const tier = getApplicableTier(10000, BASE_TIERS);
    expect(tier.discount_pct).toBe(35);
  });
});

describe("calculatePrice — area", () => {
  it("computes area correctly from mm dimensions", () => {
    const result = calculatePrice(BASE_INPUT);
    // 80mm × 80mm = 8cm × 8cm = 64 cm²
    expect(result.areaCm2).toBe(64);
  });

  it("area uses rectangular dimensions correctly for non-square", () => {
    const result = calculatePrice({ ...BASE_INPUT, widthMm: 100, heightMm: 50 });
    // 10cm × 5cm = 50 cm²
    expect(result.areaCm2).toBe(50);
  });
});

describe("calculatePrice — min unit price floor", () => {
  it("floors unit price to minUnitPrice for tiny dimensions", () => {
    // 20mm × 20mm = 4 cm² × 0.014 = 0.056 → below min 0.28
    const result = calculatePrice({ ...BASE_INPUT, widthMm: 20, heightMm: 20 });
    expect(result.unitPriceExVat).toBe(0.28);
  });

  it("does NOT floor when area-driven price exceeds minimum", () => {
    // 200mm × 200mm = 400 cm² × 0.014 = 5.60 → above min 0.28
    const result = calculatePrice({ ...BASE_INPUT, widthMm: 200, heightMm: 200 });
    expect(result.unitPriceExVat).toBeGreaterThan(0.28);
  });
});

describe("calculatePrice — material multiplier", () => {
  it("applies multiplier to unit price", () => {
    const base = calculatePrice(BASE_INPUT);
    const withMultiplier = calculatePrice({ ...BASE_INPUT, materialMultiplier: 1.18 });
    expect(withMultiplier.unitPriceAfterMaterial).toBeGreaterThan(base.unitPriceAfterMaterial);
    // Check exact math: 64 cm² × 0.014 = 0.896, × 1.18 = 1.057280 ≈ 1.06
    expect(withMultiplier.unitPriceAfterMaterial).toBe(
      Math.round(base.unitPriceExVat * 1.18 * 100) / 100
    );
  });
});

describe("calculatePrice — volume discount", () => {
  it("applies 15% discount at qty 100", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 100 });
    expect(result.applicableDiscountPct).toBe(15);
    expect(result.unitPriceAfterDiscount).toBeLessThan(result.unitPriceAfterMaterial);
  });

  it("applies 35% discount at qty 500", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 500 });
    expect(result.applicableDiscountPct).toBe(35);
  });

  it("savings equals discount amount on line subtotal (excluding setup)", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 100 });
    const expectedSaving =
      Math.round((result.unitPriceAfterMaterial - result.unitPriceAfterDiscount) * 100 * 100) / 100;
    expect(result.savingsVsFullPrice).toBe(expectedSaving);
  });

  it("savings is 0 at minimum qty with 0% tier", () => {
    const result = calculatePrice(BASE_INPUT); // qty 25, 0% discount
    expect(result.savingsVsFullPrice).toBe(0);
  });
});

describe("calculatePrice — VAT math", () => {
  it("VAT is 20% of ex-VAT total", () => {
    const result = calculatePrice(BASE_INPUT);
    expect(result.vatAmount).toBe(Math.round(result.lineExVat * 0.2 * 100) / 100);
  });

  it("line inc VAT = ex VAT + VAT amount", () => {
    const result = calculatePrice(BASE_INPUT);
    expect(result.lineIncVat).toBe(
      Math.round((result.lineExVat + result.vatAmount) * 100) / 100
    );
  });

  it("supports custom VAT rates", () => {
    const result = calculatePrice({ ...BASE_INPUT, vatRate: 0.0 });
    expect(result.vatAmount).toBe(0);
    expect(result.lineIncVat).toBe(result.lineExVat);
  });
});

describe("calculatePrice — setup fee", () => {
  it("setup fee is always added to line ex-VAT", () => {
    const result = calculatePrice(BASE_INPUT);
    const expectedLineEx = Math.round(
      (result.unitPriceAfterDiscount * 25 + 14.0) * 100
    ) / 100;
    expect(result.lineExVat).toBe(expectedLineEx);
    expect(result.setupFee).toBe(14.0);
  });
});

describe("calculatePrice — Xero line item", () => {
  it("xeroLineItem quantity matches input", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 100 });
    expect(result.xeroLineItem.quantity).toBe(100);
  });

  it("xeroLineItem unitAmount is post-discount unit price", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 100 });
    expect(result.xeroLineItem.unitAmount).toBe(result.unitPriceAfterDiscount);
  });

  it("xeroLineItem lineAmount = unitAmount × qty (excludes setup fee)", () => {
    const result = calculatePrice({ ...BASE_INPUT, quantity: 100 });
    expect(result.xeroLineItem.lineAmount).toBe(
      Math.round(result.unitPriceAfterDiscount * 100 * 100) / 100
    );
  });

  it("xeroLineItem taxType is OUTPUT", () => {
    const result = calculatePrice(BASE_INPUT);
    expect(result.xeroLineItem.taxType).toBe("OUTPUT");
  });
});

describe("calculatePrice — rounding", () => {
  it("all monetary outputs are rounded to 2 decimal places", () => {
    const result = calculatePrice({ ...BASE_INPUT, widthMm: 73, heightMm: 47, quantity: 137 });
    const monetaryFields: (keyof typeof result)[] = [
      "unitPriceExVat",
      "unitPriceAfterMaterial",
      "unitPriceAfterDiscount",
      "setupFee",
      "lineExVat",
      "vatAmount",
      "lineIncVat",
      "savingsVsFullPrice",
    ];
    for (const field of monetaryFields) {
      const val = result[field] as number;
      expect(Math.round(val * 100) / 100).toBe(val);
    }
  });
});
