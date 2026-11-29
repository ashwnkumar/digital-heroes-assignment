import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function CheckoutSuccessPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-16 sm:px-6 lg:px-8">
        <section className="w-full space-y-5 rounded-lg border border-border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto size-10 text-[var(--brand)]" aria-hidden="true" />
          <h1 className="font-heading text-3xl font-bold">Payment received</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your order is being recorded. A proof will be prepared for your review
            before production begins.
          </p>
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
