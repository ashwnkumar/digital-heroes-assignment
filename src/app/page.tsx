import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const PRODUCTS = [
  {
    slug: "labels-stickers",
    name: "Custom stickers",
    detail: "For packaging, products and everyday essentials.",
    kind: "sticker",
    tone: "bg-[#e8eee9]",
    mark: "FIELD\nNOTES",
    note: "MATTE VINYL",
  },
  {
    slug: "race-event-numbers",
    name: "Race numbers",
    detail: "Clear, durable numbers for race day and events.",
    kind: "bib",
    tone: "bg-[#f2ebe1]",
    mark: "42",
    note: "RACE SERIES",
  },
  {
    slug: "mtb-boards",
    name: "Bike number plates",
    detail: "Tough plates made for the trail and the start line.",
    kind: "plate",
    tone: "bg-[#e9edf0]",
    mark: "218",
    note: "TRAIL CLUB",
  },
  {
    slug: "stamps",
    name: "Custom stamps",
    detail: "A simple, personal finish for parcels and paper goods.",
    kind: "stamp",
    tone: "bg-[#f0e9df]",
    mark: "YOUR\nMARK",
    note: "WOOD HANDLE",
  },
  {
    slug: "trophies",
    name: "Awards & trophies",
    detail: "Made-to-order awards for teams, events and milestones.",
    kind: "award",
    tone: "bg-[#eeeae0]",
    mark: "1ST",
    note: "CUSTOM AWARD",
  },
  {
    slug: "laser-cut-work",
    name: "Laser-cut pieces",
    detail: "Signs, panels and details cut to the size you need.",
    kind: "panel",
    tone: "bg-[#e7e9e5]",
    mark: "STUDIO\n08",
    note: "CUT TO SIZE",
  },
] as const;

const SERVICE_POINTS = [
  "Materials chosen for the job",
  "Made to your size and quantity",
  "Approve a proof before we print",
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-[1440px] items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-12 lg:py-24">
          <div className="max-w-2xl">
            <h1 className="max-w-xl text-5xl font-semibold leading-[1.02] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
              Great ideas deserve great print.
            </h1>
            <p className="mt-7 max-w-lg text-lg leading-8 text-muted-foreground sm:text-xl">
              From the first sticker on a new package to the awards at the finish
              line, we make custom print for the things you care about.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="h-12 px-6">
                <Link href="#products">
                  Browse products <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Link
                href="/gallery"
                className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary"
              >
                See examples
              </Link>
            </div>
            <p className="mt-8 text-sm text-muted-foreground">
              One-off orders welcome. No subscription needed.
            </p>
          </div>

          <div
            aria-label="Product photography placeholder showing custom print samples"
            className="relative min-h-[330px] overflow-hidden rounded-lg bg-[#eef0eb] p-6 sm:min-h-[430px] sm:p-10"
          >
            <div className="absolute inset-0 opacity-50 [background-image:linear-gradient(to_right,#d7ddd6_1px,transparent_1px),linear-gradient(to_bottom,#d7ddd6_1px,transparent_1px)] [background-size:36px_36px]" />
            <div className="relative mx-auto flex h-full min-h-[282px] max-w-xl items-center justify-center sm:min-h-[350px]">
              <div className="absolute left-[8%] top-[17%] flex h-32 w-36 rotate-[-12deg] flex-col justify-between bg-white p-4 shadow-xl sm:left-[12%] sm:h-44 sm:w-48 sm:p-6">
                <span className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground sm:text-xs">
                  SMALL BATCH
                </span>
                <span className="text-2xl font-semibold leading-none tracking-[-0.06em] sm:text-4xl">
                  made<br />well.
                </span>
              </div>
              <div className="absolute right-[8%] top-[10%] flex h-36 w-28 rotate-[9deg] flex-col items-center justify-center border-[10px] border-primary bg-[#dce7df] text-center shadow-xl sm:right-[12%] sm:h-48 sm:w-36 sm:border-[14px]">
                <span className="mt-2 text-[8px] tracking-[0.14em] sm:text-[10px]">PRINT HOUSE CO.</span>
              </div>
              <div className="absolute bottom-[9%] left-[32%] flex h-24 w-40 rotate-[5deg] flex-col justify-between bg-[#d5dfd5] p-4 shadow-xl sm:bottom-[7%] sm:left-[34%] sm:h-32 sm:w-56 sm:p-5">
                <span className="text-[9px] font-semibold tracking-[0.16em] sm:text-[10px]">A GOOD FINISH</span>
                <span className="text-3xl font-semibold tracking-[-0.07em] sm:text-5xl">42</span>
              </div>
              <span className="absolute bottom-0 right-0 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Product photography placeholder
              </span>
            </div>
          </div>
        </section>

        <section id="products" className="scroll-mt-24 border-y bg-[#f7f7f4]">
          <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
            <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                  Find your next print.
                </h2>
                <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
                  Choose a product to see sizes, materials and a clear price for
                  your order.
                </p>
              </div>
              <Link
                href="/gallery"
                className="inline-flex min-h-10 items-center gap-2 text-sm font-medium hover:text-primary"
              >
                Browse recent work <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {PRODUCTS.map((product) => (
                <Card
                  key={product.slug}
                  className="group gap-0 overflow-hidden rounded-md border-0 bg-transparent py-0 shadow-none ring-0"
                >
                  <ProductPlaceholder
                    kind={product.kind}
                    tone={product.tone}
                    mark={product.mark}
                    note={product.note}
                  />
                  <CardContent className="flex flex-row items-start justify-between gap-4 px-0 pt-4">
                    <div className="space-y-1">
                      <h3 className="text-lg font-semibold tracking-[-0.025em]">
                        {product.name}
                      </h3>
                      <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                        {product.detail}
                      </p>
                      <p className="pt-2 text-xs text-muted-foreground">
                        Choose a size and quantity for pricing
                      </p>
                    </div>
                    <Button
                      asChild
                      size="icon"
                      variant="outline"
                      aria-label={`View ${product.name}`}
                      className="mt-0.5 shrink-0 rounded-sm transition-colors group-hover:border-primary group-hover:text-primary"
                    >
                      <Link href={`/configure/${product.slug}`}>
                        <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="quality" className="mx-auto grid w-full max-w-[1440px] gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-20 lg:px-12">
          <div>
            <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-[-0.045em] sm:text-4xl">
              Made with care, from material to finish.
            </h2>
            <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
              Choose a material and finish that suits your order, then review
              your proof before we print.
            </p>
          </div>
          <ul className="divide-y border-y">
            {SERVICE_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-4 py-5 text-base sm:text-lg">
                <Check className="size-5 shrink-0 text-primary" />
                {point}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function ProductPlaceholder({
  kind,
  tone,
  mark,
  note,
}: {
  kind: (typeof PRODUCTS)[number]["kind"];
  tone: (typeof PRODUCTS)[number]["tone"];
  mark: string;
  note: string;
}) {
  const shapeClass = {
    sticker: "size-44 rounded-full",
    bib: "h-48 w-40 [clip-path:polygon(0_0,100%_0,88%_100%,12%_100%)]",
    plate: "h-40 w-52 rounded-[28%_28%_18%_18%]",
    stamp: "h-36 w-36 rounded-md",
    award: "h-48 w-36 [clip-path:polygon(10%_0,90%_0,100%_76%,50%_100%,0_76%)]",
    panel: "h-36 w-56 rounded-sm",
  }[kind];

  return (
    <div className={`relative flex aspect-[1.35/1] items-center justify-center overflow-hidden ${tone}`}>
      <div className="absolute inset-x-8 bottom-7 h-5 rounded-[50%] bg-black/10 blur-lg" />
      <div className={`${shapeClass} relative flex rotate-[-3deg] flex-col items-center justify-center border border-black/10 bg-white text-center text-foreground shadow-[0_18px_30px_-18px_rgba(20,25,20,0.45)] transition-transform duration-300 group-hover:rotate-0 group-hover:scale-[1.03]`}>
        {kind === "stamp" && (
          <div className="absolute -top-10 h-16 w-10 rounded-t-full bg-[#a9825f] shadow-md sm:-top-14 sm:h-20 sm:w-12" />
        )}
        {kind === "panel" && (
          <div className="absolute inset-3 border border-primary/30">
            <span className="absolute left-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
            <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
            <span className="absolute bottom-1.5 left-1.5 size-1.5 rounded-full bg-primary" />
            <span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
          </div>
        )}
        {kind === "award" && <span className="mb-1 text-3xl text-[#b29a59]">✦</span>}
        <span className="relative whitespace-pre-line text-2xl font-semibold leading-none tracking-[-0.06em] sm:text-3xl">
          {mark}
        </span>
        <span className="relative mt-3 text-[8px] font-semibold tracking-[0.17em] text-muted-foreground sm:text-[9px]">
          {note}
        </span>
      </div>
    </div>
  );
}
