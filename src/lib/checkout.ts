import { calculatePrice } from "@/lib/pricing";
import type { Product } from "@/types/database";

export const SHIPPING_AMOUNT = 0;

export interface CheckoutQuote {
  widthMm: number;
  heightMm: number;
  quantity: number;
  materialId: string;
  unitPrice: number;
  discountPct: number;
  subtotalAmount: number;
  discountAmount: number;
  vatRate: number;
  vatAmount: number;
  productTotal: number;
  shippingAmount: number;
  totalAmount: number;
}

export class CheckoutValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutValidationError";
  }
}

export function createCheckoutQuote(
  product: Product,
  configuration: unknown
): CheckoutQuote {
  const config = asRecord(configuration);
  const widthMm = readNumber(config.width_mm, "Width");
  const heightMm = readNumber(config.height_mm, "Height");
  const quantity = readNumber(config.quantity, "Quantity");
  const materialId =
    typeof config.material_id === "string" ? config.material_id : "";

  if (
    !Number.isFinite(product.min_width_mm) ||
    !Number.isFinite(product.max_width_mm) ||
    !Number.isFinite(product.min_height_mm) ||
    !Number.isFinite(product.max_height_mm) ||
    !Number.isFinite(product.rate_per_cm2) ||
    !Number.isFinite(product.min_unit_price) ||
    !Number.isFinite(product.base_setup_fee) ||
    !Number.isFinite(product.vat_rate)
  ) {
    throw new CheckoutValidationError(
      "Product pricing is incomplete. Check the product catalogue and apply the GBP/VAT restoration migration."
    );
  }

  if (
    product.rate_per_cm2 < 0 ||
    product.min_unit_price <= 0 ||
    product.base_setup_fee < 0 ||
    product.vat_rate < 0 ||
    product.vat_rate > 1
  ) {
    throw new CheckoutValidationError("Product price or VAT settings are invalid.");
  }
  if (widthMm < product.min_width_mm || widthMm > product.max_width_mm) {
    throw new CheckoutValidationError("Width is outside this product's limits.");
  }
  if (heightMm < product.min_height_mm || heightMm > product.max_height_mm) {
    throw new CheckoutValidationError("Height is outside this product's limits.");
  }
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < product.min_quantity ||
    quantity > 1_000_000
  ) {
    throw new CheckoutValidationError("Quantity is outside the allowed range.");
  }

  if (!Array.isArray(product.materials)) {
    throw new CheckoutValidationError("Product material settings are invalid.");
  }
  const material = product.materials.find((option) => option.id === materialId);
  if (product.materials.length > 0 && !material) {
    throw new CheckoutValidationError("Choose a valid product material.");
  }
  const materialMultiplier = material?.multiplier ?? 1;
  if (!Number.isFinite(materialMultiplier) || materialMultiplier <= 0) {
    throw new CheckoutValidationError("The selected material price is invalid.");
  }

  if (
    !Array.isArray(product.volume_tiers) ||
    product.volume_tiers.some(
      (tier) =>
        !Number.isSafeInteger(tier.min_qty) ||
        tier.min_qty < 0 ||
        !Number.isFinite(tier.discount_pct) ||
        tier.discount_pct < 0 ||
        tier.discount_pct > 100
    )
  ) {
    throw new CheckoutValidationError("Product volume discount settings are invalid.");
  }

  const price = calculatePrice({
    widthMm,
    heightMm,
    quantity,
    ratePerCm2: product.rate_per_cm2,
    minUnitPrice: product.min_unit_price,
    baseSetupFee: product.base_setup_fee,
    materialMultiplier,
    vatRate: product.vat_rate,
    volumeTiers: product.volume_tiers,
  });
  const subtotalAmount = round2(price.lineExVat + price.savingsVsFullPrice);
  const totalAmount = round2(
    price.lineIncVat + SHIPPING_AMOUNT
  );

  return {
    widthMm,
    heightMm,
    quantity,
    materialId,
    unitPrice: price.unitPriceAfterDiscount,
    discountPct: price.applicableDiscountPct,
    subtotalAmount,
    discountAmount: price.savingsVsFullPrice,
    vatRate: product.vat_rate,
    vatAmount: price.vatAmount,
    productTotal: price.lineIncVat,
    shippingAmount: SHIPPING_AMOUNT,
    totalAmount,
  };
}

export function poundsToPence(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new CheckoutValidationError("The checkout amount is invalid.");
  }
  const pence = Math.round(amount * 100);
  if (!Number.isSafeInteger(pence)) {
    throw new CheckoutValidationError("The checkout amount is too large.");
  }
  return pence;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new CheckoutValidationError("The saved design configuration is invalid.");
  }
  return value as Record<string, unknown>;
}

function readNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new CheckoutValidationError(`${label} must be a finite number.`);
  }
  return value;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
