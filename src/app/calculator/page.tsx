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
        <section className="border-b bg-[#f7f7f4] py-12 sm:py-14">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="sm">
                <Link href="/">
                  <ArrowLeft className="mr-1 size-3.5" />
                  Home
                </Link>
              </Button>
            </div>
            <div className="mt-7">
              <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
                What will it cost?
              </h1>
              <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
                Enter your size and quantity to see the price. Volume savings
                apply automatically, with no account required.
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
