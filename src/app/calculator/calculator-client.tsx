"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ProductVisual } from "@/components/catalog/product-visual";
import { calculatePrice, DEFAULT_DEMO_VAT_RATE } from "@/lib/pricing";
import { formatGbp } from "@/lib/currency";

type CalculatorProduct = {
  label: string;
  detail: string;
  slug: string;
  ratePerCm2: number;
  minUnitPrice: number;
  baseSetupFee: number;
  defaultW: number;
  defaultH: number;
  defaultQty: number;
  tiers: Array<{ min_qty: number; discount_pct: number }>;
};

const PRODUCTS: CalculatorProduct[] = [
  { label: "Custom stickers", detail: "Product and packaging labels", slug: "labels-stickers", ratePerCm2: 0.014, minUnitPrice: 0.28, baseSetupFee: 14, defaultW: 80, defaultH: 80, defaultQty: 25, tiers: [{ min_qty: 25, discount_pct: 0 }, { min_qty: 100, discount_pct: 15 }, { min_qty: 250, discount_pct: 25 }, { min_qty: 500, discount_pct: 35 }] },
  { label: "Race numbers", detail: "Bibs for events and race day", slug: "race-event-numbers", ratePerCm2: 0.0085, minUnitPrice: 0.75, baseSetupFee: 22, defaultW: 210, defaultH: 150, defaultQty: 10, tiers: [{ min_qty: 10, discount_pct: 0 }, { min_qty: 100, discount_pct: 18 }, { min_qty: 500, discount_pct: 30 }, { min_qty: 1000, discount_pct: 40 }] },
  { label: "Bike number plates", detail: "For enduro and downhill", slug: "mtb-boards", ratePerCm2: 0.0125, minUnitPrice: 1.5, baseSetupFee: 20, defaultW: 190, defaultH: 170, defaultQty: 20, tiers: [{ min_qty: 20, discount_pct: 0 }, { min_qty: 100, discount_pct: 15 }, { min_qty: 300, discount_pct: 28 }] },
  { label: "Custom stamps", detail: "For packaging and stationery", slug: "stamps", ratePerCm2: 0, minUnitPrice: 18, baseSetupFee: 10, defaultW: 85, defaultH: 45, defaultQty: 1, tiers: [{ min_qty: 1, discount_pct: 0 }, { min_qty: 5, discount_pct: 12 }] },
  { label: "Awards and trophies", detail: "For teams and special events", slug: "trophies", ratePerCm2: 0.012, minUnitPrice: 12, baseSetupFee: 25, defaultW: 130, defaultH: 210, defaultQty: 5, tiers: [{ min_qty: 5, discount_pct: 0 }, { min_qty: 18, discount_pct: 10 }, { min_qty: 50, discount_pct: 18 }] },
  { label: "Laser-cut panels", detail: "Signs, labels and custom panels", slug: "laser-cut-work", ratePerCm2: 0.0115, minUnitPrice: 3.5, baseSetupFee: 20, defaultW: 150, defaultH: 80, defaultQty: 10, tiers: [{ min_qty: 10, discount_pct: 0 }, { min_qty: 50, discount_pct: 14 }, { min_qty: 120, discount_pct: 22 }] },
];

export function CalculatorClient() {
  const [productIndex, setProductIndex] = useState(0);
  const product = PRODUCTS[productIndex];
  const [widthMm, setWidthMm] = useState<number>(product.defaultW);
  const [heightMm, setHeightMm] = useState<number>(product.defaultH);
  const [quantity, setQuantity] = useState<number>(product.defaultQty);

  const chooseProduct = (index: number) => {
    setProductIndex(index);
    setWidthMm(PRODUCTS[index].defaultW);
    setHeightMm(PRODUCTS[index].defaultH);
    setQuantity(PRODUCTS[index].defaultQty);
  };

  const pricing = calculatePrice({
    widthMm,
    heightMm,
    quantity,
    ratePerCm2: product.ratePerCm2,
    minUnitPrice: product.minUnitPrice,
    baseSetupFee: product.baseSetupFee,
    materialMultiplier: 1,
    vatRate: DEFAULT_DEMO_VAT_RATE,
    volumeTiers: product.tiers,
  });

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-12">
      <div className="space-y-8">
        <section aria-labelledby="product-choice-title">
          <div className="mb-4 flex items-end justify-between gap-4 border-b pb-3">
            <div>
              <h2 id="product-choice-title" className="text-xl font-semibold">1. Choose a product</h2>
              <p className="mt-1 text-sm text-muted-foreground">Pick the item you want us to make.</p>
            </div>
            <span className="pb-1 text-sm text-muted-foreground">{PRODUCTS.length} product types</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {PRODUCTS.map((item, index) => (
              <Button
                key={item.slug}
                type="button"
                variant="outline"
                aria-pressed={productIndex === index}
                onClick={() => chooseProduct(index)}
                className={`group h-auto min-w-0 flex-col items-stretch overflow-hidden whitespace-normal rounded-md p-0 text-left transition-colors ${productIndex === index ? "border-primary bg-secondary/40" : "hover:border-foreground/40"}`}
              >
                <ProductVisual divisionSlug={item.slug} className="w-full border-b border-border/70" />
                <span className="flex flex-col gap-1 px-3 py-3">
                  <span className="text-sm font-semibold text-foreground">{item.label}</span>
                  <span className="text-xs font-normal leading-5 text-muted-foreground">{item.detail}</span>
                </span>
              </Button>
            ))}
          </div>
        </section>

        <section aria-labelledby="calculator-size-title" className="grid gap-5 border-t pt-7 sm:grid-cols-[1fr_1fr]">
          <div>
            <h2 id="calculator-size-title" className="text-xl font-semibold">2. Add your size</h2>
            <p className="mt-1 max-w-xs text-sm leading-6 text-muted-foreground">Enter the finished width and height. Use millimetres.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="estimate-width">Width (mm)</Label>
              <Input id="estimate-width" type="number" inputMode="numeric" min={1} value={widthMm} onChange={(event) => { const value = Number.parseInt(event.target.value, 10); if (Number.isFinite(value) && value > 0) setWidthMm(value); }} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="estimate-height">Height (mm)</Label>
              <Input id="estimate-height" type="number" inputMode="numeric" min={1} value={heightMm} onChange={(event) => { const value = Number.parseInt(event.target.value, 10); if (Number.isFinite(value) && value > 0) setHeightMm(value); }} />
            </div>
          </div>
        </section>

        <section aria-labelledby="calculator-quantity-title" className="grid gap-5 border-t pt-7 sm:grid-cols-[1fr_1fr]">
          <div>
            <h2 id="calculator-quantity-title" className="text-xl font-semibold">3. Set the quantity</h2>
            <p className="mt-1 max-w-xs text-sm leading-6 text-muted-foreground">The price updates as you change the number of items.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="estimate-quantity">Number of items</Label>
            <Input id="estimate-quantity" type="number" inputMode="numeric" min={1} value={quantity} onChange={(event) => { const value = Number.parseInt(event.target.value, 10); if (Number.isFinite(value) && value >= 1) setQuantity(value); }} />
            <div className="border-t pt-3">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">Quantity discounts</span>
                {pricing.applicableDiscountPct > 0 ? (
                  <span className="font-semibold text-primary">{pricing.applicableDiscountPct}% saving included</span>
                ) : (
                  <span className="text-muted-foreground">Available on larger orders</span>
                )}
              </div>
              <div className="mt-2 divide-y border-y">
                {[...product.tiers].filter((tier) => tier.discount_pct > 0).sort((a, b) => a.min_qty - b.min_qty).map((tier) => {
                  const active = pricing.applicableDiscountPct === tier.discount_pct;
                  return (
                    <Button
                      key={tier.min_qty}
                      type="button"
                      variant="ghost"
                      aria-pressed={active}
                      onClick={() => setQuantity(tier.min_qty)}
                      className={`h-auto w-full justify-between rounded-none px-2 py-2 text-sm ${active ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground"}`}
                    >
                      <span>{tier.min_qty}+ items</span>
                      <span>Save {tier.discount_pct}%</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      <Card className="gap-0 rounded-md border border-foreground/15 bg-card py-0 lg:sticky lg:top-24">
        <CardHeader className="border-b px-5 py-4">
          <CardTitle className="text-base font-semibold">Price estimate</CardTitle>
          <p className="text-sm text-muted-foreground">{product.label}, {quantity} items</p>
        </CardHeader>
        <CardContent className="space-y-4 px-5 py-5">
          <div className="flex items-end justify-between gap-3">
            <span className="text-sm font-medium">Estimated total</span>
            <span className="text-3xl font-semibold tracking-[-0.05em] text-primary">{formatGbp(pricing.lineIncVat)}</span>
          </div>
          <div className="space-y-2 text-sm">
            <PriceRow label="Price per item after savings" value={formatGbp(pricing.unitPriceAfterDiscount)} />
            <PriceRow label="Setup" value={formatGbp(pricing.setupFee)} />
            {pricing.applicableDiscountPct > 0 && <PriceRow label={`Quantity saving (${pricing.applicableDiscountPct}%)`} value={`-${formatGbp(pricing.savingsVsFullPrice)}`} />}
            <PriceRow label="Subtotal" value={formatGbp(pricing.lineExVat)} />
            <PriceRow label={`VAT (${Math.round(DEFAULT_DEMO_VAT_RATE * 100)}%)`} value={formatGbp(pricing.vatAmount)} />
          </div>
          <Separator />
          <p className="text-xs leading-5 text-muted-foreground">This is an estimate. We’ll confirm the final price before payment.</p>
          <Button asChild className="w-full">
            <Link href={`/configure/${product.slug}`}>Choose your options <ArrowRight className="ml-2 size-4" /></Link>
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
