"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ProductVisual } from "@/components/catalog/product-visual";
import { calculatePrice } from "@/lib/pricing";
import { formatGbp } from "@/lib/currency";
import type { Product } from "@/types/database";

const PRODUCT_COPY: Record<string, string> = {
  "custom-vinyl-sticker": "Durable custom stickers for packaging, products and everyday use.",
  "tyvek-race-bib": "Race numbers for running events, club meets and race days.",
  "enduro-mtb-plate": "Lightweight handlebar number plates for enduro and downhill riders.",
  "custom-workshop-stamp": "A practical custom stamp for packaging, stationery and your workspace.",
  "architectural-event-trophy": "Made-to-order awards for teams, events and special milestones.",
  "laser-cut-panel-tag": "Signs, panels and labels made to the size you need.",
};

interface ProductConfiguratorProps {
  product: Product;
  divisionSlug: string;
  divisionLeadTimeLabel?: string;
}

export function ProductConfigurator({
  product,
  divisionSlug,
  divisionLeadTimeLabel,
}: ProductConfiguratorProps) {
  const [widthMm, setWidthMm] = useState(product.default_width_mm);
  const [heightMm, setHeightMm] = useState(product.default_height_mm);
  const [quantity, setQuantity] = useState(product.min_quantity);
  const [orientation, setOrientation] = useState<string>(product.orientations[0] ?? "square");
  const [materialId, setMaterialId] = useState<string>(product.materials[0]?.id ?? "");

  const selectedMaterial = product.materials.find((material) => material.id === materialId);
  const pricing = calculatePrice({
    widthMm,
    heightMm,
    quantity,
    ratePerCm2: product.rate_per_cm2,
    minUnitPrice: product.min_unit_price,
    baseSetupFee: product.base_setup_fee,
    materialMultiplier: selectedMaterial?.multiplier ?? 1,
    vatRate: product.vat_rate,
    volumeTiers: product.volume_tiers,
  });
  const vatRatePercent = Math.round(product.vat_rate * 100);

  const clampWidth = useCallback(
    (value: number) => Math.min(product.max_width_mm, Math.max(product.min_width_mm, value)),
    [product]
  );
  const clampHeight = useCallback(
    (value: number) => Math.min(product.max_height_mm, Math.max(product.min_height_mm, value)),
    [product]
  );

  const handleOrientation = (nextOrientation: string) => {
    setOrientation(nextOrientation);
    if (nextOrientation === "square") {
      const side = Math.min(widthMm, heightMm, product.max_width_mm, product.max_height_mm);
      setWidthMm(clampWidth(side));
      setHeightMm(clampHeight(side));
    } else if (nextOrientation === "landscape" && heightMm > widthMm) {
      setWidthMm(clampWidth(heightMm));
      setHeightMm(clampHeight(widthMm));
    } else if (nextOrientation === "portrait" && widthMm > heightMm) {
      setWidthMm(clampWidth(heightMm));
      setHeightMm(clampHeight(widthMm));
    }
  };

  const designHref = `/design/${product.slug}?w=${widthMm}&h=${heightMm}&qty=${quantity}&mat=${materialId}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] xl:grid-cols-[minmax(240px,0.72fr)_minmax(330px,1fr)_340px]">
      <Card className="gap-0 overflow-hidden rounded-md border-0 bg-transparent py-0 shadow-none ring-0">
        <ProductVisual divisionSlug={divisionSlug} className="rounded-sm" />
        <CardContent className="gap-2 px-0 pt-5">
          <h2 className="text-2xl font-semibold tracking-[-0.04em]">{product.name}</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {PRODUCT_COPY[product.slug] ?? product.description}
          </p>
          <p className="mt-2 border-t pt-3 text-sm text-muted-foreground">
            Made to order <span aria-hidden="true">·</span> Usually ready in {divisionLeadTimeLabel ?? "a few business days"}
          </p>
        </CardContent>
      </Card>

      <div className="space-y-7 rounded-md border bg-card p-5 sm:p-6">
        <div className="border-b pb-4">
          <h3 className="text-lg font-semibold">Make it yours</h3>
          <p className="mt-1 text-sm text-muted-foreground">Choose a size, material and quantity.</p>
        </div>

        <section aria-labelledby={`dimensions-title-${product.id}`} className="space-y-4">
          <div>
            <h3 id={`dimensions-title-${product.id}`} className="text-sm font-semibold">Size</h3>
            <p className="mt-1 text-sm text-muted-foreground">Enter the finished width and height.</p>
          </div>

          {product.orientations.length > 1 && (
            <div className="flex flex-wrap gap-2" aria-label="Product orientation">
              {product.orientations.map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={orientation === option ? "secondary" : "outline"}
                  aria-pressed={orientation === option}
                  onClick={() => handleOrientation(option)}
                  className="min-w-24 capitalize"
                >
                  {option}
                </Button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <DimensionInput idPrefix={`width-${product.id}`} label="Width" value={widthMm} min={product.min_width_mm} max={product.max_width_mm} unit="mm" onChange={(value) => setWidthMm(clampWidth(value))} />
            <DimensionInput idPrefix={`height-${product.id}`} label="Height" value={heightMm} min={product.min_height_mm} max={product.max_height_mm} unit="mm" onChange={(value) => setHeightMm(clampHeight(value))} />
          </div>
        </section>

        {product.materials.length > 0 && (
          <section aria-labelledby={`material-title-${product.id}`} className="space-y-4 border-t pt-5">
            <div>
              <h3 id={`material-title-${product.id}`} className="text-sm font-semibold">Material and finish</h3>
              <p className="mt-1 text-sm text-muted-foreground">Choose how the finished piece should feel.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {product.materials.map((material) => (
                <Button
                  key={material.id}
                  type="button"
                  variant="outline"
                  aria-pressed={materialId === material.id}
                  onClick={() => setMaterialId(material.id)}
                  className={`h-auto min-h-16 flex-col items-start justify-center whitespace-normal rounded-sm px-3 py-3 text-left ${materialId === material.id ? "border-primary bg-secondary" : "hover:border-foreground/35"}`}
                >
                  <span className="text-sm font-medium text-foreground">{material.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">{material.finish}</span>
                </Button>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby={`quantity-title-${product.id}`} className="space-y-4 border-t pt-5">
          <div>
            <h3 id={`quantity-title-${product.id}`} className="text-sm font-semibold">Quantity</h3>
            <p className="mt-1 text-sm text-muted-foreground">The total updates as you change the number.</p>
          </div>
          <div className="flex max-w-xs items-center gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Reduce quantity" disabled={quantity <= product.min_quantity} onClick={() => setQuantity(Math.max(product.min_quantity, quantity - 1))}>
              <Minus className="size-4" />
            </Button>
            <div className="min-w-0 flex-1">
              <Label htmlFor={`quantity-${product.id}`} className="sr-only">Quantity</Label>
              <Input
                id={`quantity-${product.id}`}
                type="number"
                inputMode="numeric"
                min={product.min_quantity}
                value={quantity}
                onChange={(event) => {
                  const value = Number.parseInt(event.target.value, 10);
                  if (Number.isFinite(value)) setQuantity(Math.max(product.min_quantity, value));
                }}
                className="text-center"
              />
            </div>
            <Button type="button" variant="outline" size="icon" aria-label="Add one to quantity" onClick={() => setQuantity(quantity + 1)}>
              <Plus className="size-4" />
            </Button>
          </div>
          {product.volume_tiers.some((tier) => tier.discount_pct > 0) && (
            <div className="max-w-sm border-t pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Order more and save</p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {[...product.volume_tiers].filter((tier) => tier.discount_pct > 0).sort((a, b) => a.min_qty - b.min_qty).map((tier) => (
                  <li key={tier.min_qty} className={`flex justify-between gap-3 ${pricing.applicableDiscountPct === tier.discount_pct ? "font-semibold text-primary" : ""}`}>
                    <span>{tier.min_qty} items or more</span>
                    <span>{tier.discount_pct}% off</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <Card className="gap-0 rounded-md border border-foreground/15 bg-card py-0 lg:col-span-2 xl:sticky xl:top-24 xl:col-span-1">
        <CardHeader className="border-b px-5 py-4">
          <CardTitle className="text-base font-semibold">Order summary</CardTitle>
          <p className="text-sm text-muted-foreground">{quantity} items, {widthMm} × {heightMm} mm</p>
        </CardHeader>
        <CardContent className="space-y-4 px-5 py-5">
          <div className="flex items-end justify-between gap-3">
            <span className="text-sm font-medium">Estimated total</span>
            <span className="text-3xl font-semibold tracking-[-0.05em] text-primary">{formatGbp(pricing.lineIncVat)}</span>
          </div>
          <div className="space-y-2 text-sm">
            <PriceRow label="Price per item after savings" value={formatGbp(pricing.unitPriceAfterDiscount)} />
            <PriceRow label="Setup" value={formatGbp(pricing.setupFee)} />
            {pricing.applicableDiscountPct > 0 && (
              <PriceRow label={`Quantity saving (${pricing.applicableDiscountPct}%)`} value={`-${formatGbp(pricing.savingsVsFullPrice)}`} />
            )}
            <PriceRow label="Subtotal" value={formatGbp(pricing.lineExVat)} />
            <PriceRow label={`VAT (${vatRatePercent}%)`} value={formatGbp(pricing.vatAmount)} />
          </div>
          <Separator />
          <p className="text-xs leading-5 text-muted-foreground">Estimate includes VAT. Final pricing is confirmed before payment.</p>
          <Button asChild className="w-full">
            <Link href={designHref}>Continue to artwork <ArrowRight className="ml-2 size-4" /></Link>
          </Button>
          <Button asChild variant="link" className="h-auto w-full py-0 text-muted-foreground">
            <Link href="/#products">Back to all products</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PriceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-muted-foreground">
      <span>{label}</span>
      <span className="shrink-0 text-foreground">{value}</span>
    </div>
  );
}

function DimensionInput({
  idPrefix,
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  idPrefix: string;
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={idPrefix}>{label} ({unit})</Label>
      <Input
        id={idPrefix}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
      <p className="text-xs text-muted-foreground">{min} to {max} {unit}</p>
    </div>
  );
}
