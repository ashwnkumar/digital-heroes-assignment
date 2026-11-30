"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductVisual } from "@/components/catalog/product-visual";
import { ArrowUpRight } from "lucide-react";

export interface GalleryItem {
  id: string;
  title: string;
  client_label: string;
  specs_summary: string;
  dimensions_label: string;
  material_label: string;
  preview_palette: { bg: string; fg: string; accent: string };
  image_url: string | null;
  division_slug?: string;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
}

export function GalleryGrid({
  items,
  divisions,
}: {
  items: GalleryItem[];
  divisions: Division[];
}) {
  if (items.length === 0) {
    return (
      <div className="border-y py-14 text-center">
        <h2 className="text-xl font-semibold tracking-tight">Examples are on the way.</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Browse the product range to find the right print for your project.
        </p>
        <Button asChild className="mt-5">
          <Link href="/#products">Browse products</Link>
        </Button>
      </div>
    );
  }

  return (
    <Tabs defaultValue="all">
      <TabsList>
        <TabsTrigger value="all">All examples</TabsTrigger>
        {divisions.map((division) => (
          <TabsTrigger key={division.slug} value={division.slug}>
            {division.name}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="all">
        <GalleryCards items={items} />
      </TabsContent>
      {divisions.map((division) => (
        <TabsContent key={division.slug} value={division.slug}>
          <GalleryCards items={items.filter((item) => item.division_slug === division.slug)} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function GalleryCards({ items }: { items: GalleryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="border-y py-12 text-center">
        <p className="text-sm text-muted-foreground">No examples in this range yet.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => <GalleryCard key={item.id} item={item} />)}
    </div>
  );
}

function GalleryCard({ item }: { item: GalleryItem }) {
  const description = getCustomerDescription(item.division_slug, item.specs_summary);

  return (
    <Card className="group gap-0 overflow-hidden rounded-sm border bg-card py-0 shadow-none ring-0 transition-colors hover:border-foreground/35">
      <div className="relative aspect-[1.16/1] overflow-hidden bg-muted">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.title}
            fill
            sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
          />
        ) : (
          <ProductVisual divisionSlug={item.division_slug ?? ""} className="h-full w-full aspect-auto" />
        )}
      </div>
      <CardContent className="gap-4 px-4 pb-4 pt-4">
        <div>
          <h2 className="text-lg font-semibold leading-snug tracking-[-0.025em]">{item.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Made for {item.client_label}</p>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <dl className="grid grid-cols-2 border-y text-sm">
          <div className="border-r py-3 pr-3">
            <dt className="text-xs text-muted-foreground">Material</dt>
            <dd className="mt-1 font-medium">{item.material_label}</dd>
          </div>
          <div className="py-3 pl-3">
            <dt className="text-xs text-muted-foreground">Size</dt>
            <dd className="mt-1 font-medium">{item.dimensions_label}</dd>
          </div>
        </dl>
      </CardContent>
      {item.division_slug && (
        <CardFooter className="border-t px-4 py-2">
          <Button asChild variant="ghost" className="-ml-3 w-full justify-between px-3">
            <Link href={`/configure/${item.division_slug}`}>
              See options and pricing <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

function getCustomerDescription(slug: string | undefined, fallback: string) {
  const descriptions: Record<string, string> = {
    "labels-stickers": "Custom vinyl stickers for packaging and products.",
    "race-event-numbers": "Numbered bibs made for race day and running events.",
    "mtb-boards": "Custom number plates for enduro and downhill riders.",
    stamps: "A custom stamp for packaging, stationery and everyday use.",
    trophies: "Made-to-order awards for teams and special events.",
    "laser-cut-work": "Custom cut panels and labels for equipment and signage.",
  };

  return descriptions[slug ?? ""] ?? fallback;
}
