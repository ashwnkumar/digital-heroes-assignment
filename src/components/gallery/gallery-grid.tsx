"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Award,
  Bike,
  Cpu,
  Hash,
  Layers,
  Stamp,
  Sticker,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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

const DIVISION_ICONS: Record<string, React.ReactNode> = {
  "labels-stickers": <Sticker className="size-4" />,
  "race-event-numbers": <Hash className="size-4" />,
  "mtb-boards": <Bike className="size-4" />,
  stamps: <Stamp className="size-4" />,
  trophies: <Award className="size-4" />,
  "laser-cut-work": <Cpu className="size-4" />,
};

interface GalleryGridProps {
  items: GalleryItem[];
  divisions: Division[];
}

export function GalleryGrid({ items, divisions }: GalleryGridProps) {
  const [activeSlug, setActiveSlug] = useState<string>("all");

  const filtered =
    activeSlug === "all"
      ? items
      : items.filter((item) => item.division_slug === activeSlug);

  return (
    <div className="space-y-6">
      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={activeSlug === "all" ? "default" : "outline"}
          className="font-mono text-xs"
          onClick={() => setActiveSlug("all")}
        >
          <Layers className="mr-1 size-3.5" />
          All Work
        </Button>
        {divisions.map((div) => (
          <Button
            key={div.slug}
            size="sm"
            variant={activeSlug === div.slug ? "default" : "outline"}
            className="font-mono text-xs"
            onClick={() => setActiveSlug(div.slug)}
          >
            {DIVISION_ICONS[div.slug] && (
              <span className="mr-1">{DIVISION_ICONS[div.slug]}</span>
            )}
            {div.name}
          </Button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No gallery items for this division yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <GalleryCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

function GalleryCard({ item }: { item: GalleryItem }) {
  const palette = item.preview_palette;

  return (
    <Card className="group overflow-hidden border-border/80 bg-card transition-all hover:-translate-y-0.5 hover:shadow-md">
      {/* Colour-block preview, replaced with a real image when available */}
      <div
        className="relative flex h-44 items-center justify-center overflow-hidden"
        style={{ background: palette.bg }}
      >
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.title}
            fill
            className="object-cover"
          />
        ) : (
          <div className="space-y-1.5 px-6 text-center">
            <div
              className="font-heading text-lg font-bold leading-tight"
              style={{ color: palette.fg }}
            >
              {item.title}
            </div>
            <div
              className="font-mono text-xs uppercase tracking-widest opacity-70"
              style={{ color: palette.accent }}
            >
              {item.client_label}
            </div>
          </div>
        )}
        <Badge
          className="absolute right-2 top-2 font-mono text-[10px]"
          style={{ background: palette.accent, color: "#fff" }}
        >
          {item.dimensions_label}
        </Badge>
      </div>

      <CardHeader className="space-y-1 pb-1 pt-4">
        <CardTitle className="font-heading text-base">{item.title}</CardTitle>
        <CardDescription className="font-mono text-xs text-[var(--workshop)]">
          {item.client_label}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-2 pb-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {item.specs_summary}
        </p>
        <div className="flex items-center justify-between border-t border-border/60 pt-2 font-mono text-[11px] text-muted-foreground">
          <span>{item.material_label}</span>
          <span>{item.dimensions_label}</span>
        </div>
      </CardContent>
    </Card>
  );
}
