/**
 * Digital Heroes — Pure Deterministic Pricing Engine
 *
 * Rules (all purely synchronous — safe for client UI and server API):
 *  1. area_cm2 = (width_mm / 10) × (height_mm / 10)
 *  2. unit_price_ex_gst = max(rate_per_cm2 × area_cm2, min_unit_price)
 *  3. material multiplier applied to unit_price_ex_gst
 *  4. Volume discount: best tier where qty >= min_qty
 *  5. line_ex_gst = unit_price_after_discount × qty + base_setup_fee
 *  6. gst_amount  = line_ex_gst × gst_rate
 *  7. line_inc_gst = line_ex_gst + gst_amount
 *
 * Shared by:
 *   - Configurator client component (live preview)
 *   - Calculator page
 *   - Server-side checkout API (Phase 4) for authoritative recomputation
 */

export interface PricingInput {
  widthMm: number;
  heightMm: number;
  quantity: number;
  ratePerCm2: number;
  minUnitPrice: number;
  baseSetupFee: number;
  materialMultiplier: number; // 1.0 = no uplift
  gstRate: number;
  volumeTiers: Array<{ min_qty: number; discount_pct: number }>;
}

export interface PricingResult {
  areaCm2: number;
  unitPriceExGst: number;        // before material & discount
  unitPriceAfterMaterial: number; // after material multiplier
  applicableDiscountPct: number;
  unitPriceAfterDiscount: number;
  setupFee: number;
  lineExGst: number;             // (unit × qty) + setup fee
  gstAmount: number;
  lineIncGst: number;            // grand total (what customer pays)
  savingsVsFullPrice: number;    // monetary saving from discount
  xeroLineItem: {
    description: string;
    quantity: number;
    unitAmount: number;          // Xero unit = post-material, post-discount unit price
    accountCode: string;
    taxType: string;
    lineAmount: number;          // = unitAmount × qty (Xero excludes setup fee as separate line)
  };
}

export const DEFAULT_DEMO_GST_RATE = 0.18;

/**
 * Finds the best applicable volume discount tier for a given quantity.
 * Tiers are sorted descending so we pick the highest qualifying one.
 */
export function getApplicableTier(
  quantity: number,
  volumeTiers: Array<{ min_qty: number; discount_pct: number }>
): { min_qty: number; discount_pct: number } {
  const sorted = [...volumeTiers].sort((a, b) => b.min_qty - a.min_qty);
  return sorted.find((t) => quantity >= t.min_qty) ?? { min_qty: 0, discount_pct: 0 };
}

/**
 * Core pricing function. Pure — no side effects, no I/O.
 */
export function calculatePrice(
  input: PricingInput,
  xeroAccountCode = "200"
): PricingResult {
  const {
    widthMm,
    heightMm,
    quantity,
    ratePerCm2,
    minUnitPrice,
    baseSetupFee,
    materialMultiplier,
    gstRate,
    volumeTiers,
  } = input;

  // 1. Area
  const areaCm2 = (widthMm / 10) * (heightMm / 10);

  // 2. Base unit price (area-driven, floored at min)
  const unitPriceExGst = Math.max(ratePerCm2 * areaCm2, minUnitPrice);

  // 3. Material uplift
  const unitPriceAfterMaterial = round2(unitPriceExGst * materialMultiplier);

  // 4. Volume discount
  const tier = getApplicableTier(quantity, volumeTiers);
  const applicableDiscountPct = tier.discount_pct;
  const discountMultiplier = 1 - applicableDiscountPct / 100;
  const unitPriceAfterDiscount = round2(unitPriceAfterMaterial * discountMultiplier);

  // 5. Line totals
  const lineSubtotal = round2(unitPriceAfterDiscount * quantity);
  const setupFee = round2(baseSetupFee);
  const lineExGst = round2(lineSubtotal + setupFee);

  // 6. GST
  const gstAmount = round2(lineExGst * gstRate);

  // 7. Grand total
  const lineIncGst = round2(lineExGst + gstAmount);

  // Saving vs no-discount
  const fullLineSubtotal = round2(unitPriceAfterMaterial * quantity);
  const savingsVsFullPrice = round2(fullLineSubtotal - lineSubtotal);

  return {
    areaCm2: round4(areaCm2),
    unitPriceExGst: round2(unitPriceExGst),
    unitPriceAfterMaterial,
    applicableDiscountPct,
    unitPriceAfterDiscount,
    setupFee,
    lineExGst,
    gstAmount,
    lineIncGst,
    savingsVsFullPrice,
    xeroLineItem: {
      description: `Print job — ${widthMm}×${heightMm}mm × ${quantity}`,
      quantity,
      unitAmount: unitPriceAfterDiscount,
      accountCode: xeroAccountCode,
      taxType: "OUTPUT",
      lineAmount: lineSubtotal,
    },
  };
}

/** Round to 2 decimal places (monetary) */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Round to 4 decimal places (rates / area) */
function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
