import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { LoginForm } from "@/components/auth/auth-forms";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      redirectTo={params.redirectTo ?? "/dashboard"}
      urlError={params.error}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 bg-muted/20">
        <div className="mx-auto grid min-h-[620px] max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-16 lg:px-12">
          <section className="max-w-xl">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              Orders and artwork, all in one place.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
              Sign in to follow a job, approve a proof or pick up a saved design.
            </p>
            <div className="mt-10 border-t">
              <div className="border-b py-4 text-sm font-medium">See where every order is up to</div>
              <div className="border-b py-4 text-sm font-medium">Review artwork before it goes to print</div>
              <div className="border-b py-4 text-sm font-medium">Return to saved work when you need more</div>
            </div>
          </section>
          <Suspense
            fallback={
              <div className="h-96 w-full animate-pulse rounded-md border bg-card" />
            }
          >
            <LoginContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
