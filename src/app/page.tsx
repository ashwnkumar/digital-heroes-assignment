import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ProductVisual } from "@/components/catalog/product-visual";

const PRODUCTS = [
  {
    slug: "labels-stickers",
    name: "Custom stickers",
    detail: "For packaging, products and everyday essentials.",
  },
  {
    slug: "race-event-numbers",
    name: "Race numbers",
    detail: "Clear, durable numbers for race day and events.",
  },
  {
    slug: "mtb-boards",
    name: "Bike number plates",
    detail: "Tough plates made for the trail and the start line.",
  },
  {
    slug: "stamps",
    name: "Custom stamps",
    detail: "A simple, personal finish for parcels and paper goods.",
  },
  {
    slug: "trophies",
    name: "Awards & trophies",
    detail: "Made-to-order awards for teams, events and milestones.",
  },
  {
    slug: "laser-cut-work",
    name: "Laser-cut pieces",
    detail: "Signs, panels and details cut to the size you need.",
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

          <div className="grid aspect-[1.2/1] min-h-[330px] grid-cols-2 grid-rows-2 gap-3 sm:min-h-[430px] sm:gap-4" role="group" aria-label="A selection of custom print products">
            {["labels-stickers", "race-event-numbers", "mtb-boards", "trophies"].map((slug) => (
              <ProductVisual key={slug} divisionSlug={slug} className="h-full w-full aspect-auto rounded-md" />
            ))}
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
                  <ProductVisual divisionSlug={product.slug} className="aspect-[1.35/1] rounded-md" />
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
