import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { DesignerWorkspace } from "@/components/designer/designer-workspace";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { PrintTemplate, Product } from "@/types/database";

interface PageProps {
  params: Promise<{ productSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function DesignerPageContent({ params, searchParams }: PageProps) {
  const [{ productSlug }, query] = await Promise.all([params, searchParams]);

  if (!hasSupabaseEnv()) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          Add your Supabase keys, run the schema migration and seed the
          catalogue before opening the designer.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  const supabase = await createClient();
  const { data: productData, error: productError } = await supabase
    .from("products")
    .select("*")
    .eq("slug", productSlug)
    .eq("is_active", true)
    .single();

  if (productError) {
    if (productError.code === "PGRST116") {
      notFound();
    }

    console.error("Failed to load designer product", {
      productSlug,
      error: productError,
    });

    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          The product could not be loaded. Check the Supabase catalogue and try
          again.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  const product = productData as Product;
  if (!Number.isFinite(product.gst_rate)) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          India pricing is not ready because the database is missing the GST
          field. Apply{" "}
          <code>supabase/migrations/0004_india_market_localization.sql</code>,
          then rerun <code>supabase/seed.sql</code>.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  if (!product.supports_designer) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          This product does not support browser-based design.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  const { data: templateData, error: templateError } = await supabase
    .from("templates")
    .select("*")
    .eq("product_id", product.id)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (templateError) {
    console.error("Failed to load designer template", {
      productSlug,
      error: templateError,
    });

    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          The design template could not be loaded. Check the Supabase catalogue
          and try again.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  if (!templateData) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          No active design template is available for this product yet.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  const template = templateData as PrintTemplate;
  const requestedMaterialId = parseQueryString(query.mat);
  const config = {
    widthMm: parseBoundedNumber(
      query.w,
      product.default_width_mm,
      product.min_width_mm,
      product.max_width_mm
    ),
    heightMm: parseBoundedNumber(
      query.h,
      product.default_height_mm,
      product.min_height_mm,
      product.max_height_mm
    ),
    quantity: parseBoundedNumber(
      query.qty,
      product.min_quantity,
      product.min_quantity,
      1000000
    ),
    materialId:
      requestedMaterialId &&
      product.materials.some((material) => material.id === requestedMaterialId)
        ? requestedMaterialId
        : product.materials[0]?.id ?? "",
  };

  return (
    <PageFrame productSlug={productSlug}>
      <DesignerWorkspace product={product} template={template} initialConfig={config} />
    </PageFrame>
  );
}

function PageFrame({
  productSlug,
  children,
}: {
  productSlug: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-secondary/40 py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Button asChild variant="ghost" size="sm" className="font-mono text-xs">
              <Link href="/#divisions">
                <ArrowLeft className="mr-1 size-3.5" />
                Browse products
              </Link>
            </Button>
            <p className="mt-4 font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
              Artwork Designer
            </p>
            <h1 className="mt-1 font-heading text-3xl font-bold capitalize sm:text-4xl">
              {productSlug.replace(/-/g, " ")}
            </h1>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function CatalogueMessage({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function parseBoundedNumber(
  value: string | string[] | undefined,
  fallback: number,
  minimum: number,
  maximum: number
): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  return Number.isFinite(parsed)
    ? Math.min(maximum, Math.max(minimum, parsed))
    : fallback;
}

function parseQueryString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function DesignPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="h-10 w-64 animate-pulse rounded-md bg-muted" />
            <div className="mt-8 h-[34rem] animate-pulse rounded-lg border bg-card" />
          </div>
        </div>
      }
    >
      <DesignerPageContent {...props} />
    </Suspense>
  );
}
