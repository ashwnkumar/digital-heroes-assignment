import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function CheckoutSuccessPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 items-center justify-center px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
        <Card className="w-full max-w-2xl rounded-md border-border shadow-none">
          <CardContent className="items-center gap-7 p-7 text-center sm:p-12">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </div>
            <div className="max-w-xl space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Thank you for your order</h1>
              <p className="text-base leading-7 text-muted-foreground">
                Your payment has been received. We’ll prepare an artwork proof for you to review before anything goes to print.
              </p>
            </div>
            <div className="w-full max-w-xl border-y py-5">
              <h2 className="text-sm font-semibold">What happens next</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                We’ll let you know when your proof is ready. You can approve it or request a change from your account.
              </p>
            </div>
            <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <Button asChild className="w-full sm:w-auto">
                <Link href="/dashboard">View your account</Link>
              </Button>
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link href="/">Continue shopping</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
