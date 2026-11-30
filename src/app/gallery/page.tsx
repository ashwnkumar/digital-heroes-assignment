import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { GalleryGrid } from "@/components/gallery/gallery-grid";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function GalleryContent() {
  if (!hasSupabaseEnv()) {
    return <GalleryGrid items={[]} divisions={[]} />;
  }

  const supabase = await createClient();
  const [{ data: divisionsData }, { data: galleryData }] = await Promise.all([
    supabase
      .from("divisions")
      .select("id, slug, name")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("gallery_items")
      .select("id, title, client_label, specs_summary, dimensions_label, material_label, preview_palette, image_url, sort_order, division_id, divisions!inner(slug)")
      .eq("is_featured", true)
      .order("sort_order", { ascending: true }),
  ]);

  const divisions = divisionsData ?? [];
  const items = (galleryData ?? []).map((item) => {
    const division = item.divisions as unknown as { slug: string } | null;
    return { ...item, division_slug: division?.slug ?? undefined };
  });

  return (
    <GalleryGrid
      items={items}
      divisions={divisions.map((division) => ({
        id: division.id,
        slug: division.slug,
        name: division.name,
      }))}
    />
  );
}

export default function GalleryPage() {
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
                Made for shops, teams and race day.
              </h1>
              <p className="max-w-md border-l border-foreground/20 pl-5 text-base leading-7 text-muted-foreground">
                Browse finished print by product type. See the material and size, then explore options for your own order.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 sm:py-12 lg:px-12">
          <Suspense
            fallback={
              <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} className="aspect-[1.16/1] animate-pulse rounded-sm bg-muted" />
                ))}
              </div>
            }
          >
            <GalleryContent />
          </Suspense>
        </section>

        <section className="border-t bg-[#f3f1ec]">
          <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-5 px-5 py-10 sm:flex-row sm:items-center sm:px-8 lg:px-12">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Find the right product for your job.</h2>
              <p className="mt-1 text-sm text-muted-foreground">Compare sizes, materials and pricing before you order.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild><Link href="/#products">Browse products <ArrowRight className="ml-2 size-4" /></Link></Button>
              <Button asChild variant="outline"><Link href="/calculator">Get a price estimate</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
