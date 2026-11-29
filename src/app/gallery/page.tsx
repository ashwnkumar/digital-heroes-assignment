import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bike,
  Cpu,
  Hash,
  Layers,
  Stamp,
  Sticker,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GalleryGrid } from "@/components/gallery/gallery-grid";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const DIVISION_ICONS: Record<string, React.ReactNode> = {
  "labels-stickers": <Sticker className="size-4" />,
  "race-event-numbers": <Hash className="size-4" />,
  "mtb-boards": <Bike className="size-4" />,
  stamps: <Stamp className="size-4" />,
  trophies: <Award className="size-4" />,
  "laser-cut-work": <Cpu className="size-4" />,
};

async function GalleryContent() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Add your Supabase keys to <code>.env.local</code> and run the SQL
          migration + seed to view live gallery items.
        </p>
      </div>
    );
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
      .select(
        "id, title, client_label, specs_summary, dimensions_label, material_label, preview_palette, image_url, sort_order, division_id, divisions!inner(slug)"
      )
      .eq("is_featured", true)
      .order("sort_order", { ascending: true }),
  ]);

  const divisions = (divisionsData ?? []) as Array<{
    id: string;
    slug: string;
    name: string;
  }>;

  // Flatten division slug onto each gallery item
  const items = (galleryData ?? []).map((item) => {
    const divRef = item.divisions as unknown as { slug: string } | null;
    return {
      ...item,
      division_slug: divRef?.slug ?? undefined,
    };
  });

  return (
    <GalleryGrid
      items={items}
      divisions={divisions.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
      }))}
    />
  );
}

export default function GalleryPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="border-b border-border bg-secondary/40 py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="sm" className="font-mono text-xs">
                <Link href="/">
                  <ArrowLeft className="mr-1 size-3.5" />
                  Home
                </Link>
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
                  Live Work Gallery
                </p>
                <h1 className="mt-1 font-heading text-3xl font-bold sm:text-4xl">
                  Real prints. Real clients.
                </h1>
                <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                  Every item in this gallery has been produced through the
                  Digital Heroes platform — parameterised, proofed, and printed
                  to 300 DPI.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(DIVISION_ICONS).map(([slug, icon]) => (
                  <Badge
                    key={slug}
                    variant="outline"
                    className="font-mono text-[10px]"
                  >
                    {icon}
                  </Badge>
                ))}
                <Badge variant="outline" className="font-mono text-[10px]">
                  <Layers className="size-3.5" />
                </Badge>
              </div>
            </div>
          </div>
        </section>

        {/* Gallery grid */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-lg border bg-card"
                  />
                ))}
              </div>
            }
          >
            <GalleryContent />
          </Suspense>
        </section>

        {/* CTA */}
        <section className="border-t border-border bg-secondary/40 py-10">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 text-center sm:px-6 lg:px-8">
            <p className="font-heading text-xl font-bold">
              Ready to configure your print job?
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Pick a division, set your dimensions, choose your material, and
              get an instant price — no account required.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
                <Link href="/#divisions">
                  Browse Divisions
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/calculator">Instant Price Calculator</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
