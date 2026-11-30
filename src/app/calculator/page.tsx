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
        <section className="border-b bg-[#f3f1ec]">
          <div className="mx-auto max-w-[1280px] px-5 py-9 sm:px-8 sm:py-12 lg:px-12">
            <Button asChild variant="link" className="-ml-3 h-auto p-0 text-sm text-muted-foreground">
              <Link href="/#products"><ArrowLeft className="mr-2 size-4" />Back to products</Link>
            </Button>
            <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)] md:items-end">
              <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl lg:text-6xl">
                Work out a price for your print.
              </h1>
              <p className="max-w-md border-l border-foreground/20 pl-5 text-base leading-7 text-muted-foreground">
                Choose what you need, enter a size and quantity, and get an estimate before you place an order.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 sm:py-12 lg:px-12">
          <CalculatorClient />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
