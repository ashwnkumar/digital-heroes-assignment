import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductConfigurator } from "@/components/configurator/product-configurator";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types/database";

interface PageProps {
  params: Promise<{ divisionSlug: string }>;
}

async function ConfiguratorContent({ divisionSlug }: { divisionSlug: string }) {
  if (!hasSupabaseEnv()) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Add your Supabase keys to <code>.env.local</code> and run the SQL
          migration + seed to load products for this division.
        </p>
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
        className="rounded-lg border border-dashed border-border bg-card p-8 text-center"
      >
        <p className="font-heading text-sm font-semibold">
          The product catalogue could not be loaded.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {catalogueError.code === "PGRST205"
            ? "The Supabase catalogue tables are missing. Run supabase/migrations/0001_initial_schema.sql, then supabase/seed.sql in the configured project."
            : "Check the Supabase connection and catalogue setup, then try again."}
        </p>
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

  if (products.some((product) => !Number.isFinite(product.gst_rate))) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-dashed border-border bg-card p-8 text-center"
      >
        <p className="text-sm text-muted-foreground">
          India pricing is not ready because the database is missing the GST
          field. Apply{" "}
          <code>supabase/migrations/0004_india_market_localization.sql</code>,
          then rerun <code>supabase/seed.sql</code>.
        </p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No active products found for this division. Run{" "}
          <code>supabase/seed.sql</code> to seed the catalogue.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Division description */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              {divisionData.tagline}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {divisionData.description}
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            Lead: {divisionData.lead_time_label}
          </Badge>
        </div>
      </div>

      {/* One configurator per product */}
      {products.map((product) => (
        <section key={product.id} className="space-y-4">
          <div>
            <h2 className="font-heading text-xl font-bold">{product.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {product.description}
            </p>
          </div>
          <ProductConfigurator
            product={product}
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
        {/* Header */}
        <section className="border-b border-border bg-secondary/40 py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="sm" className="font-mono text-xs">
                <Link href="/#divisions">
                  <ArrowLeft className="mr-1 size-3.5" />
                  All Divisions
                </Link>
              </Button>
            </div>
            <div className="mt-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
                Product Configurator
              </p>
              <h1 className="mt-1 font-heading text-3xl font-bold capitalize sm:text-4xl">
                {divisionSlug.replace(/-/g, " ")}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Set dimensions, orientation, material, and quantity — your
                instant price updates live.
              </p>
            </div>
          </div>
        </section>

        {/* Configurator */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-36 animate-pulse rounded-lg border bg-card" />
                  ))}
                </div>
                <div className="h-96 animate-pulse rounded-lg border bg-card" />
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
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <div className="h-96 animate-pulse rounded-lg border bg-card" />
              <div className="h-96 animate-pulse rounded-lg border bg-card" />
            </div>
          </div>
        </div>
      }
    >
      <ConfigurePageShell {...props} />
    </Suspense>
  );
}
