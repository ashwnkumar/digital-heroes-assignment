import type { Division } from "@/types/database";

/**
 * Fallback division metadata shown on the landing shell before Supabase env vars
 * are configured. Once Supabase is connected, pages query `public.divisions` directly.
 */
export const FALLBACK_DIVISIONS: Division[] = [
  {
    id: "div-labels-stickers",
    slug: "labels-stickers",
    name: "Labels & Stickers",
    tagline: "Weatherproof die-cut vinyl & roll labels",
    description:
      "Precision kiss-cut and die-cut vinyl stickers, packaging seals, and industrial asset labels engineered for indoor and outdoor durability.",
    lead_time_label: "2-3 business days",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "div-race-event-numbers",
    slug: "race-event-numbers",
    name: "Race & Event Numbers",
    tagline: "Sequential variable-data bibs & timing plates",
    description:
      "Tear-resistant Tyvek and synthetic bibs with automated CSV variable-data merge for marathons, trail runs, and club meets.",
    lead_time_label: "2-4 business days",
    sort_order: 2,
    is_active: true,
  },
  {
    id: "div-mtb-boards",
    slug: "mtb-boards",
    name: "MTB Boards",
    tagline: "Impact-ready enduro & downhill number plates",
    description:
      "Flexible polypropylene handlebar boards with high-contrast sponsor zones and sequential rider numbers.",
    lead_time_label: "3-4 business days",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "div-stamps",
    slug: "stamps",
    name: "Stamps",
    tagline: "Self-inking & brass-mount workshop stamps",
    description:
      "Crisp laser-engraved rubber dies for packaging, studio branding, inspection marks, and office workflows.",
    lead_time_label: "2-3 business days",
    sort_order: 4,
    is_active: true,
  },
  {
    id: "div-trophies",
    slug: "trophies",
    name: "Trophies",
    tagline: "Custom-cut acrylic, timber & anodised awards",
    description:
      "Architectural event trophies and podium plaques combining layered acrylic, walnut, and UV-printed plates.",
    lead_time_label: "4-5 business days",
    sort_order: 5,
    is_active: true,
  },
  {
    id: "div-laser-cut-work",
    slug: "laser-cut-work",
    name: "Laser-Cut Work",
    tagline: "Precision CNC-laser panels, tags & signage",
    description:
      "Bespoke industrial tags, control panels, stencils, and display lettering cut to exact CAD tolerances.",
    lead_time_label: "3-5 business days",
    sort_order: 6,
    is_active: true,
  },
];
