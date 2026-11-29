"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Info,
  Minus,
  Plus,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { calculatePrice } from "@/lib/pricing";
import { formatGbp } from "@/lib/currency";
import type { Product } from "@/types/database";

interface ProductConfiguratorProps {
  product: Product;
  divisionLeadTimeLabel?: string;
}

export function ProductConfigurator({
  product,
  divisionLeadTimeLabel,
}: ProductConfiguratorProps) {
  const [widthMm, setWidthMm] = useState(product.default_width_mm);
  const [heightMm, setHeightMm] = useState(product.default_height_mm);
  const [quantity, setQuantity] = useState(product.min_quantity);
  const [orientation, setOrientation] = useState<string>(
    product.orientations[0] ?? "square"
  );
  const [materialId, setMaterialId] = useState<string>(
    product.materials[0]?.id ?? ""
  );

  const selectedMaterial = product.materials.find((m) => m.id === materialId);
  const materialMultiplier = selectedMaterial?.multiplier ?? 1.0;

  const pricing = calculatePrice({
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
  const vatRatePercent = Math.round(product.vat_rate * 100);

  const clampWidth = useCallback(
    (v: number) =>
      Math.min(product.max_width_mm, Math.max(product.min_width_mm, v)),
    [product]
  );
  const clampHeight = useCallback(
    (v: number) =>
      Math.min(product.max_height_mm, Math.max(product.min_height_mm, v)),
    [product]
  );

  const handleOrientation = (newOri: string) => {
    setOrientation(newOri);
    if (newOri === "square") {
      const sq = Math.min(widthMm, heightMm, product.max_width_mm, product.max_height_mm);
      setWidthMm(sq);
      setHeightMm(sq);
    } else if (newOri === "landscape") {
      if (heightMm > widthMm) {
        setWidthMm(clampWidth(heightMm));
        setHeightMm(clampHeight(widthMm));
      }
    } else if (newOri === "portrait") {
      if (widthMm > heightMm) {
        setWidthMm(clampWidth(heightMm));
        setHeightMm(clampHeight(widthMm));
      }
    }
  };

  return (
    <TooltipProvider>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── Left: Controls ── */}
        <div className="space-y-6">
          {/* Dimensions */}
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider">
              Dimensions
            </h3>

            {/* Orientation pills */}
            {product.orientations.length > 1 && (
              <div className="flex gap-2">
                {product.orientations.map((ori) => (
                  <button
                    key={ori}
                    onClick={() => handleOrientation(ori)}
                    className={`rounded-md border px-3 py-1 font-mono text-xs capitalize transition-colors ${
                      orientation === ori
                        ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                        : "border-border bg-background text-muted-foreground hover:border-[var(--brand)]/60"
                    }`}
                  >
                    {ori}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <DimensionInput
                label="Width (mm)"
                value={widthMm}
                min={product.min_width_mm}
                max={product.max_width_mm}
                onChange={(v) => setWidthMm(clampWidth(v))}
              />
              <DimensionInput
                label="Height (mm)"
                value={heightMm}
                min={product.min_height_mm}
                max={product.max_height_mm}
                onChange={(v) => setHeightMm(clampHeight(v))}
              />
            </div>

            <p className="font-mono text-xs text-muted-foreground">
              Bounds: {product.min_width_mm}–{product.max_width_mm} mm ×{" "}
              {product.min_height_mm}–{product.max_height_mm} mm · Bleed:{" "}
              {product.bleed_mm} mm · DPI: {product.dpi}
            </p>
          </section>

          {/* Material */}
          {product.materials.length > 0 && (
            <section className="space-y-3 rounded-lg border border-border bg-card p-5">
              <h3 className="font-heading text-sm font-semibold uppercase tracking-wider">
                Material
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {product.materials.map((mat) => (
                  <button
                    key={mat.id}
                    onClick={() => setMaterialId(mat.id)}
                    className={`flex flex-col items-start rounded-md border px-3 py-2.5 text-left transition-colors ${
                      materialId === mat.id
                        ? "border-[var(--brand)] bg-[var(--brand)]/5"
                        : "border-border hover:border-[var(--brand)]/50"
                    }`}
                  >
                    <span className="text-sm font-medium">{mat.name}</span>
                    <span className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {mat.finish}
                      {mat.multiplier !== 1.0 && (
                        <span className="ml-1 text-[var(--workshop)]">
                          ×{mat.multiplier.toFixed(2)}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Quantity + Volume tiers */}
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider">
              Quantity
            </h3>
            <div className="flex items-center gap-3">
              <button
                onClick={() =>
                  setQuantity(Math.max(product.min_quantity, quantity - 1))
                }
                className="flex size-8 items-center justify-center rounded-md border border-border hover:border-[var(--brand)]/60"
              >
                <Minus className="size-3.5" />
              </button>
              <input
                type="number"
                value={quantity}
                min={product.min_quantity}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!isNaN(v)) setQuantity(Math.max(product.min_quantity, v));
                }}
                className="w-24 rounded-md border border-border bg-background px-3 py-1.5 text-center font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
              />
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="flex size-8 items-center justify-center rounded-md border border-border hover:border-[var(--brand)]/60"
              >
                <Plus className="size-3.5" />
              </button>
            </div>

            {/* Volume tier pills */}
            {product.volume_tiers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {product.volume_tiers.map((tier) => {
                  const active = quantity >= tier.min_qty;
                  return (
                    <button
                      key={tier.min_qty}
                      onClick={() => setQuantity(tier.min_qty)}
                      className={`rounded-full border px-3 py-0.5 font-mono text-xs transition-colors ${
                        pricing.applicableDiscountPct === tier.discount_pct &&
                        tier.discount_pct > 0
                          ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                          : active && tier.discount_pct > 0
                          ? "border-[var(--workshop)] text-[var(--workshop)]"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {tier.min_qty}+
                      {tier.discount_pct > 0 && ` → ${tier.discount_pct}% off`}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* ── Right: Price Summary ── */}
        <div className="space-y-5">
          <Card className="sticky top-6 border-[var(--brand)]/30 bg-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="font-heading text-base">
                  Live Price
                </CardTitle>
                <Badge className="bg-[var(--brand)] font-mono text-[11px] text-white">
                  <Zap className="mr-1 size-3" />
                  {pricing.applicableDiscountPct > 0
                    ? `${pricing.applicableDiscountPct}% off`
                    : "No discount yet"}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 font-mono text-sm">
              {/* Breakdown rows */}
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <div className="flex justify-between">
                  <span>
                    Area: {pricing.areaCm2.toFixed(2)} cm²
                  </span>
                  <span>
                    Unit (ex-VAT): {formatGbp(pricing.unitPriceExVat)}
                  </span>
                </div>
                {selectedMaterial && selectedMaterial.multiplier !== 1.0 && (
                  <div className="flex justify-between">
                    <span>Material: ×{selectedMaterial.multiplier.toFixed(2)}</span>
                    <span>After material: {formatGbp(pricing.unitPriceAfterMaterial)}</span>
                  </div>
                )}
                {pricing.applicableDiscountPct > 0 && (
                  <div className="flex justify-between text-[var(--workshop)]">
                    <span>Volume discount ({pricing.applicableDiscountPct}%)</span>
                    <span>−{formatGbp(pricing.savingsVsFullPrice)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Setup fee</span>
                  <span>{formatGbp(pricing.setupFee)}</span>
                </div>
              </div>

              <Separator />

              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal (ex-VAT)</span>
                <span>{formatGbp(pricing.lineExVat)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>
                  VAT ({vatRatePercent}% demo)
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="ml-1 inline size-3 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      The {vatRatePercent}% VAT rate is a demo placeholder.
                      Confirm product HSN rates and tax treatment before real
                      orders.
                    </TooltipContent>
                  </Tooltip>
                </span>
                <span>{formatGbp(pricing.vatAmount)}</span>
              </div>

              <Separator />

              <div className="flex items-baseline justify-between">
                <span className="text-base font-bold text-foreground">
                  Total (inc. VAT)
                </span>
                <span className="text-2xl font-bold text-[var(--brand)]">
                  {formatGbp(pricing.lineIncVat)}
                </span>
              </div>

              {pricing.savingsVsFullPrice > 0 && (
                <p className="rounded-md bg-[var(--workshop)]/10 px-3 py-1.5 text-center text-xs text-[var(--workshop)]">
                  You save {formatGbp(pricing.savingsVsFullPrice)} with volume pricing
                </p>
              )}

              <Separator />

              {/* CTAs */}
              <div className="flex flex-col gap-2 pt-1">
                <Button
                  asChild
                  className="w-full bg-[var(--brand)] font-heading text-white hover:bg-[var(--brand)]/90"
                >
                  <Link
                    href={`/design/${product.slug}?w=${widthMm}&h=${heightMm}&qty=${quantity}&mat=${materialId}`}
                  >
                    Design in Browser
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="w-full font-heading"
                >
                  <Link
                    href={`/upload/${product.slug}?w=${widthMm}&h=${heightMm}&qty=${quantity}&mat=${materialId}`}
                  >
                    Upload Finished Artwork
                  </Link>
                </Button>
              </div>

              <p className="text-center text-[11px] text-muted-foreground">
                {divisionLeadTimeLabel ??
                  `${product.dpi} DPI · ${product.bleed_mm}mm bleed`}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </TooltipProvider>
  );
}

/* ── Helper: Dimension input with inline stepper ── */
function DimensionInput({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="font-mono text-xs text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(value - 1)}
          className="flex size-7 shrink-0 items-center justify-center rounded border border-border hover:border-[var(--brand)]/60"
        >
          <Minus className="size-3" />
        </button>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          onChange={(e) => {
            const v = parseInt(e.target.value, 10);
            if (!isNaN(v)) onChange(v);
          }}
          className="w-full rounded border border-border bg-background px-2 py-1 text-center font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
        />
        <button
          onClick={() => onChange(value + 1)}
          className="flex size-7 shrink-0 items-center justify-center rounded border border-border hover:border-[var(--brand)]/60"
        >
          <Plus className="size-3" />
        </button>
      </div>
      <p className="font-mono text-[10px] text-muted-foreground">
        {min}–{max} mm
      </p>
    </div>
  );
}
