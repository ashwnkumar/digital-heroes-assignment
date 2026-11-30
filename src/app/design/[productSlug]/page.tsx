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
          We’re preparing the online design studio. Please try again shortly.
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
          We couldn’t open this product right now. Please try again shortly.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  const product = productData as Product;
  if (!Number.isFinite(product.vat_rate)) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          Pricing for this product is being updated. Please try again shortly.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  if (!product.supports_designer) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          Online design is not available for this product yet. Browse the other products to continue.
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
          We couldn’t open the design area right now. Please try again shortly.
        </CatalogueMessage>
      </PageFrame>
    );
  }

  if (!templateData) {
    return (
      <PageFrame productSlug={productSlug}>
        <CatalogueMessage>
          The design area for this product is not available yet. Please try again later.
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
    <PageFrame productSlug={productSlug} productName={product.name}>
      <DesignerWorkspace product={product} template={template} initialConfig={config} />
    </PageFrame>
  );
}

function PageFrame({
  productSlug,
  productName,
  children,
}: {
  productSlug: string;
  productName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-[#f3f1ec] py-8 sm:py-10">
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
            <Button asChild variant="link" className="-ml-3 h-auto p-0 text-sm text-muted-foreground">
              <Link href="/#products">
                <ArrowLeft className="mr-2 size-4" />
                Back to products
              </Link>
            </Button>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-[-0.045em] sm:text-5xl">
              Design your {productName ?? formatProductName(productSlug)}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Add your text or artwork, then check the preview before you order.
            </p>
          </div>
        </section>
        <section className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12">
          {children}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function CatalogueMessage({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="max-w-2xl border-y py-7">
      <p className="text-base leading-7 text-muted-foreground">{children}</p>
    </div>
  );
}

function formatProductName(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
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
