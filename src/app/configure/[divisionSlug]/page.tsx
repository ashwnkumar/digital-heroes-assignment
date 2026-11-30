import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { ProductConfigurator } from "@/components/configurator/product-configurator";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types/database";

interface PageProps {
  params: Promise<{ divisionSlug: string }>;
}

const CUSTOMER_DIVISION_COPY: Record<string, string> = {
  "labels-stickers": "Weather-resistant stickers and labels for products and packaging.",
  "race-event-numbers": "Custom numbers for races, running events and club meets.",
  "mtb-boards": "Custom number plates for enduro and downhill riders.",
  stamps: "Personalised stamps for packaging, stationery and small businesses.",
  trophies: "Custom awards for teams, events and special milestones.",
  "laser-cut-work": "Made-to-size signs, labels and panels.",
};

async function ConfiguratorContent({ divisionSlug }: { divisionSlug: string }) {
  if (!hasSupabaseEnv()) {
    return (
      <div className="rounded-md border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Product details are unavailable right now. Please try again later.</p>
      </div>
    );
  }

  const supabase = await createClient();

  const [
    { data: divisionData, error: divisionError },
    { data: productsData, error: productsError },
  ] = await Promise.all([
    supabase
      .from("divisions")
      .select("id, slug, name, tagline, description, lead_time_label")
      .eq("slug", divisionSlug)
      .eq("is_active", true)
      .single(),
    supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  const catalogueError = divisionError ?? productsError;
  if (catalogueError) {
    console.error("Failed to load configurator catalogue", {
      divisionSlug,
      error: catalogueError,
    });

    return (
      <div
        role="alert"
        className="rounded-md border bg-card p-8 text-center"
      >
        <p className="font-heading text-sm font-semibold">We couldn’t load this product range.</p>
        <p className="mt-2 text-sm text-muted-foreground">Please try again in a little while.</p>
      </div>
    );
  }

  if (!divisionData) {
    notFound();
  }

  // Filter products belonging to this division
  const products: Product[] = (productsData ?? []).filter(
    (p) => p.division_id === divisionData.id
  );

  if (products.some((product) => !Number.isFinite(product.vat_rate))) {
    return (
      <div
        role="alert"
        className="rounded-md border bg-card p-8 text-center"
      >
        <p className="text-sm text-muted-foreground">Pricing for this range is being updated. Please check back soon.</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-md border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">This product range is not available right now.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <Button asChild variant="ghost" size="sm" className="-ml-3 mb-5">
          <Link href="/#products"><ArrowLeft className="mr-1.5 size-4" />All products</Link>
        </Button>
        <h1 className="text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">{divisionData.name}</h1>
        <p className="mt-4 text-lg leading-7 text-muted-foreground">
          {CUSTOMER_DIVISION_COPY[divisionData.slug] ?? divisionData.tagline}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">Made to order, usually ready in {divisionData.lead_time_label}.</p>
      </header>

      {products.map((product) => (
        <section key={product.id} className="border-t pt-8">
          <ProductConfigurator
            product={product}
            divisionSlug={divisionData.slug}
            divisionLeadTimeLabel={divisionData.lead_time_label}
          />
        </section>
      ))}
    </div>
  );
}

async function ConfigurePageShell({ params }: PageProps) {
  const { divisionSlug } = await params;
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
          <Suspense
            fallback={
              <div className="grid gap-8 lg:grid-cols-[0.8fr_1fr_320px]">
                <div className="aspect-[1.2/1] animate-pulse rounded-md bg-muted" />
                <div className="h-[460px] animate-pulse rounded-md bg-muted" />
                <div className="h-80 animate-pulse rounded-md bg-muted" />
              </div>
            }
          >
            <ConfiguratorContent divisionSlug={divisionSlug} />
          </Suspense>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

export default function ConfigurePage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="h-10 w-64 animate-pulse rounded-md bg-muted" />
            <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1fr_320px]">
              <div className="aspect-[1.2/1] animate-pulse rounded-md bg-muted" />
              <div className="h-96 animate-pulse rounded-md bg-muted" />
              <div className="h-80 animate-pulse rounded-md bg-muted" />
            </div>
          </div>
        </div>
      }
    >
      <ConfigurePageShell {...props} />
    </Suspense>
  );
}
