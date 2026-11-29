import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Bike,
  CheckCircle2,
  Cpu,
  Hash,
  Layers,
  ShieldCheck,
  Stamp,
  Sticker,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { FALLBACK_DIVISIONS } from "@/lib/catalogue-fallback";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Division } from "@/types/database";

const DIVISION_ICONS: Record<string, React.ReactNode> = {
  "labels-stickers": <Sticker className="size-5 text-[var(--brand)]" />,
  "race-event-numbers": <Hash className="size-5 text-[var(--brand)]" />,
  "mtb-boards": <Bike className="size-5 text-[var(--brand)]" />,
  stamps: <Stamp className="size-5 text-[var(--brand)]" />,
  trophies: <Award className="size-5 text-[var(--brand)]" />,
  "laser-cut-work": <Cpu className="size-5 text-[var(--brand)]" />,
};

const PIPELINE_STEPS = [
  { code: "01", label: "QUOTE", detail: "Instant parameter pricing" },
  { code: "02", label: "ORDER", detail: "Per-order Stripe capture" },
  { code: "03", label: "ARTWORK", detail: "Constrained editor or upload" },
  { code: "04", label: "PROOF", detail: "Versioned v1/v2 approval gate" },
  { code: "05", label: "PRODUCTION", detail: "300 DPI PDF + CSV merge" },
  { code: "06", label: "COMPLETED", detail: "Archived for 1-click reorder" },
];

async function DivisionsAndStatus() {
  const configured = hasSupabaseEnv();
  let divisions: Division[] = FALLBACK_DIVISIONS;
  let dbConnected = false;

  if (configured) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("divisions")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (!error && data && data.length > 0) {
        divisions = data as Division[];
        dbConnected = true;
      }
    } catch {
      // Fallback to local division specs until schema migration is applied
    }
  }

  return (
    <div className="space-y-8">
      {!configured && (
        <Alert className="border-[var(--brand)]/40 bg-card">
          <ShieldCheck className="size-4 text-[var(--brand)]" />
          <AlertTitle className="font-heading">
            Phase 1 Environment Ready for Supabase Keys
          </AlertTitle>
          <AlertDescription className="text-xs sm:text-sm">
            Copy <code className="font-mono">.env.example</code> to{" "}
            <code className="font-mono">.env.local</code>, add your new
            Supabase project credentials, and run{" "}
            <code className="font-mono">
              supabase/migrations/0001_initial_schema.sql
            </code>{" "}
            + <code className="font-mono">supabase/seed.sql</code> to enable live
            auth &amp; database queries.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
            01 · Product Hub
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">
            Six divisions. One parameter-driven engine.
          </h2>
        </div>
        <Badge
          variant="outline"
          className="font-mono text-[11px] uppercase tracking-wider"
        >
          {dbConnected ? "Live Supabase Catalogue" : "Preview Catalogue Specs"}
        </Badge>
      </div>

      {/* Equal-weight 6-tile product hub (PRD §12) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {divisions.map((div, idx) => (
          <Card
            key={div.id}
            className="group flex flex-col justify-between border-border/90 bg-card transition-all hover:-translate-y-0.5 hover:border-[var(--brand)]/60 hover:shadow-md"
          >
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex size-10 items-center justify-center rounded-md border border-border bg-secondary/70">
                  {DIVISION_ICONS[div.slug] ?? (
                    <Layers className="size-5 text-[var(--brand)]" />
                  )}
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  DIV 0{idx + 1}
                </span>
              </div>
              <div>
                <CardTitle className="font-heading text-lg">
                  {div.name}
                </CardTitle>
                <CardDescription className="mt-1 font-mono text-xs text-[var(--workshop)]">
                  {div.tagline}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {div.description}
              </p>
              <div className="flex items-center justify-between border-t border-border/70 pt-3 font-mono text-xs">
                <span className="text-muted-foreground">
                  Lead: {div.lead_time_label}
                </span>
                <Link
                  href={`/configure/${div.slug}`}
                  className="inline-flex items-center font-medium text-foreground group-hover:text-[var(--brand)]"
                >
                  Configure
                  <ArrowRight className="ml-1 size-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-border bg-[#14161a] text-[#f5f3ee]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80">
                <span className="size-2 rounded-full bg-[#d95d24]" />
                Subscription-Free · Transactional Print Platform
              </div>
              <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                Boutique-industrial print,{" "}
                <span className="text-[#d95d24]">engineered to ship.</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
                Configure dynamic dimensions, design inside locked printable
                zones, approve versioned proofs, and trigger automated 300 DPI
                print-ready outputs &amp; CSV variable-data merges.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  asChild
                  size="lg"
                  className="bg-[#d95d24] text-white hover:bg-[#d95d24]/90"
                >
                  <Link href="#divisions">
                    Explore 6 Divisions
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/25 bg-transparent text-[#f5f3ee] hover:bg-white/10 hover:text-white"
                >
                  <Link href="/login">Customer &amp; Admin Sign In</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-lg border border-white/15 bg-white/[0.04] p-5 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 text-white/60">
                  <span>SPEC SHEET · ENGINE STATUS</span>
                  <span className="text-[#d95d24]">PHASE 3 ONLINE</span>
                </div>
                <dl className="mt-4 space-y-3">
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">PRODUCT LOGIC</dt>
                    <dd className="text-right text-white">
                      Parameter-driven (No SKU bloat)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">PROOF GATE</dt>
                    <dd className="text-right text-white">
                      v1/v2 Approval Lock Enforced
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">OUTPUT ENGINE</dt>
                    <dd className="text-right text-white">
                      Server PDF/PNG + CSV Row Merge
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/55">ACCOUNTING</dt>
                    <dd className="text-right text-white">
                      VAT-Inclusive + Xero-Ready Schema
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* 6-Division Product Hub */}
        <section
          id="divisions"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          <Suspense
            fallback={
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-lg border bg-card"
                  />
                ))}
              </div>
            }
          >
            <DivisionsAndStatus />
          </Suspense>
        </section>

        {/* Production Pipeline Overview */}
        <section
          id="pipeline"
          className="border-y border-border bg-secondary/45 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
              02 · Quote to Production
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">
              One pipeline, strict approval gates.
            </h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              {PIPELINE_STEPS.map((step) => (
                <div
                  key={step.code}
                  className="rounded-md border border-border bg-card p-4"
                >
                  <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                    <span>{step.code}</span>
                    <CheckCircle2 className="size-3.5 text-[var(--workshop)]" />
                  </div>
                  <p className="mt-2 font-heading text-sm font-bold tracking-wide">
                    {step.label}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Gallery & Calculator — Live in Phase 2 */}
        <section
          id="gallery"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                03 · Live Work Gallery &amp; Instant Price Calculator
              </p>
              <h3 className="mt-1 font-heading text-xl font-bold">
                See real prints. Get an instant quote.
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Filterable gallery of real client work across all six divisions,
                plus a live dimension-and-quantity price calculator.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
                <Link href="/gallery">
                  View Gallery
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/calculator">Instant Calculator</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
