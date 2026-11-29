import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { CalculatorClient } from "./calculator-client";

export default function CalculatorPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="border-b border-border bg-secondary/40 py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="sm" className="font-mono text-xs">
                <Link href="/">
                  <ArrowLeft className="mr-1 size-3.5" />
                  Home
                </Link>
              </Button>
            </div>
            <div className="mt-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
                Instant Price Calculator
              </p>
              <h1 className="mt-1 font-heading text-3xl font-bold sm:text-4xl">
                What will it cost?
              </h1>
              <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                Enter your dimensions and quantity — volume discounts apply
                automatically. No account required.
              </p>
            </div>
          </div>
        </section>

        {/* Calculator */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <CalculatorClient />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
