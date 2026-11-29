"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { calculatePrice, DEFAULT_DEMO_GST_RATE } from "@/lib/pricing";
import { formatInr } from "@/lib/currency";

const DIVISION_PRESETS = [
  {
    label: "Vinyl Sticker",
    slug: "labels-stickers",
    ratePerCm2: 1.4,
    minUnitPrice: 28,
    baseSetupFee: 1400,
    defaultW: 80,
    defaultH: 80,
    defaultQty: 25,
    tiers: [
      { min_qty: 25, discount_pct: 0 },
      { min_qty: 100, discount_pct: 15 },
      { min_qty: 250, discount_pct: 25 },
      { min_qty: 500, discount_pct: 35 },
    ],
  },
  {
    label: "Race Bib",
    slug: "race-event-numbers",
    ratePerCm2: 0.85,
    minUnitPrice: 75,
    baseSetupFee: 2200,
    defaultW: 210,
    defaultH: 150,
    defaultQty: 10,
    tiers: [
      { min_qty: 10, discount_pct: 0 },
      { min_qty: 100, discount_pct: 18 },
      { min_qty: 500, discount_pct: 30 },
      { min_qty: 1000, discount_pct: 40 },
    ],
  },
  {
    label: "MTB Board",
    slug: "mtb-boards",
    ratePerCm2: 1.25,
    minUnitPrice: 140,
    baseSetupFee: 2000,
    defaultW: 190,
    defaultH: 170,
    defaultQty: 10,
    tiers: [
      { min_qty: 10, discount_pct: 0 },
      { min_qty: 100, discount_pct: 15 },
      { min_qty: 250, discount_pct: 26 },
    ],
  },
  {
    label: "Workshop Stamp",
    slug: "stamps",
    ratePerCm2: 0,
    minUnitPrice: 1400,
    baseSetupFee: 1600,
    defaultW: 60,
    defaultH: 30,
    defaultQty: 1,
    tiers: [
      { min_qty: 1, discount_pct: 0 },
      { min_qty: 10, discount_pct: 12 },
      { min_qty: 50, discount_pct: 22 },
    ],
  },
  {
    label: "Trophy",
    slug: "trophies",
    ratePerCm2: 16,
    minUnitPrice: 2200,
    baseSetupFee: 2800,
    defaultW: 130,
    defaultH: 210,
    defaultQty: 1,
    tiers: [
      { min_qty: 1, discount_pct: 0 },
      { min_qty: 10, discount_pct: 10 },
      { min_qty: 25, discount_pct: 18 },
      { min_qty: 100, discount_pct: 28 },
    ],
  },
  {
    label: "Laser-Cut Panel",
    slug: "laser-cut-work",
    ratePerCm2: 8.5,
    minUnitPrice: 350,
    baseSetupFee: 1800,
    defaultW: 150,
    defaultH: 80,
    defaultQty: 5,
    tiers: [
      { min_qty: 5, discount_pct: 0 },
      { min_qty: 50, discount_pct: 14 },
      { min_qty: 100, discount_pct: 22 },
      { min_qty: 250, discount_pct: 32 },
    ],
  },
];

export function CalculatorClient() {
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = DIVISION_PRESETS[presetIdx];

  const [widthMm, setWidthMm] = useState(preset.defaultW);
  const [heightMm, setHeightMm] = useState(preset.defaultH);
  const [quantity, setQuantity] = useState(preset.defaultQty);

  const handlePreset = (idx: number) => {
    setPresetIdx(idx);
    setWidthMm(DIVISION_PRESETS[idx].defaultW);
    setHeightMm(DIVISION_PRESETS[idx].defaultH);
    setQuantity(DIVISION_PRESETS[idx].defaultQty);
  };

  const pricing = calculatePrice({
    widthMm,
    heightMm,
    quantity,
    ratePerCm2: preset.ratePerCm2,
    minUnitPrice: preset.minUnitPrice,
    baseSetupFee: preset.baseSetupFee,
    materialMultiplier: 1.0,
    gstRate: DEFAULT_DEMO_GST_RATE,
    volumeTiers: preset.tiers,
  });

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Controls */}
      <div className="space-y-6">
        {/* Product picker */}
        <div className="space-y-2">
          <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
            Product Type
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DIVISION_PRESETS.map((p, idx) => (
              <button
                key={p.slug}
                onClick={() => handlePreset(idx)}
                className={`rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors ${
                  presetIdx === idx
                    ? "border-[var(--brand)] bg-[var(--brand)]/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-[var(--brand)]/50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dimensions */}
        <div className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h3 className="font-heading text-sm font-semibold uppercase tracking-wider">
            Dimensions
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="font-mono text-xs text-muted-foreground">Width (mm)</Label>
              <input
                type="number"
                value={widthMm}
                min={1}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!isNaN(v) && v > 0) setWidthMm(v);
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="font-mono text-xs text-muted-foreground">Height (mm)</Label>
              <input
                type="number"
                value={heightMm}
                min={1}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!isNaN(v) && v > 0) setHeightMm(v);
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
              />
            </div>
          </div>
        </div>

        {/* Quantity */}
        <div className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h3 className="font-heading text-sm font-semibold uppercase tracking-wider">
            Quantity
          </h3>
          <input
            type="number"
            value={quantity}
            min={1}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v) && v >= 1) setQuantity(v);
            }}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {preset.tiers.map((tier) => (
              <button
                key={tier.min_qty}
                onClick={() => setQuantity(tier.min_qty)}
                className={`rounded-full border px-3 py-0.5 font-mono text-xs transition-colors ${
                  quantity >= tier.min_qty && tier.discount_pct > 0 &&
                  pricing.applicableDiscountPct === tier.discount_pct
                    ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                    : "border-border text-muted-foreground hover:border-[var(--brand)]/50"
                }`}
              >
                {tier.min_qty}+{tier.discount_pct > 0 && ` (${tier.discount_pct}% off)`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Price output */}
      <div>
        <Card className="sticky top-6 border-[var(--brand)]/30 bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-base">
                Instant Price Estimate
              </CardTitle>
              <Badge className="bg-[var(--brand)] font-mono text-[11px] text-white">
                <Zap className="mr-1 size-3" />
                Live
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 font-mono text-sm">
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>Area</span>
                <span>{pricing.areaCm2.toFixed(2)} cm²</span>
              </div>
              <div className="flex justify-between">
                <span>Unit price (ex-GST)</span>
                <span>{formatInr(pricing.unitPriceExGst)}</span>
              </div>
              {pricing.applicableDiscountPct > 0 && (
                <div className="flex justify-between text-[var(--workshop)]">
                  <span>Volume discount ({pricing.applicableDiscountPct}%)</span>
                  <span>−{formatInr(pricing.savingsVsFullPrice)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Setup fee</span>
                <span>{formatInr(pricing.setupFee)}</span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal (ex-GST)</span>
              <span>{formatInr(pricing.lineExGst)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>              GST ({Math.round(DEFAULT_DEMO_GST_RATE * 100)}% demo)</span>
              <span>{formatInr(pricing.gstAmount)}</span>
            </div>

            <Separator />

            <div className="flex items-baseline justify-between">
              <span className="text-base font-bold text-foreground">Total (inc. GST)</span>
              <span className="text-3xl font-bold text-[var(--brand)]">
                {formatInr(pricing.lineIncGst)}
              </span>
            </div>

            {pricing.savingsVsFullPrice > 0 && (
              <p className="rounded-md bg-[var(--workshop)]/10 px-3 py-1.5 text-center text-xs text-[var(--workshop)]">
                Volume saving: {formatInr(pricing.savingsVsFullPrice)}
              </p>
            )}

            <Separator />

            <Button
              asChild
              className="w-full bg-[var(--brand)] font-heading text-white hover:bg-[var(--brand)]/90"
            >
              <Link href={`/configure/${preset.slug}`}>
                Configure & Order
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">
              Demo INR pricing with 18% placeholder GST. Confirm HSN-specific
              rates before real orders.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
