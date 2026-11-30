import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SignupForm } from "@/components/auth/auth-forms";

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 bg-muted/20">
        <div className="mx-auto grid min-h-[680px] max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-16 lg:px-12">
          <section className="max-w-xl">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              Make your next order easier.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
              Create an account to keep your orders, artwork and approvals together.
            </p>
            <div className="mt-10 border-t">
              <div className="border-b py-4 text-sm font-medium">Save designs for another run</div>
              <div className="border-b py-4 text-sm font-medium">Keep an eye on order progress</div>
              <div className="border-b py-4 text-sm font-medium">Review proofs in your account</div>
            </div>
          </section>
          <SignupForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
