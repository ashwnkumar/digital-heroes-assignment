import Link from "next/link";
import { BrandLogo } from "./brand-logo";

const PRODUCTS = [
  ["Labels & stickers", "labels-stickers"],
  ["Race numbers", "race-event-numbers"],
  ["Bike number plates", "mtb-boards"],
  ["Custom stamps", "stamps"],
  ["Awards & trophies", "trophies"],
  ["Laser-cut pieces", "laser-cut-work"],
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-[#f7f7f4]">
      <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 lg:px-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm space-y-4">
            <BrandLogo />
            <p className="text-sm leading-6 text-muted-foreground">
              Custom print for launches, events, teams and everyday business.
            </p>
          </div>
          <div className="space-y-3 text-sm">
            <h2 className="font-semibold">Shop</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-muted-foreground">
              {PRODUCTS.map(([name, slug]) => (
                <li key={slug}>
                  <Link className="transition-colors hover:text-foreground" href={`/configure/${slug}`}>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 text-sm">
            <h2 className="font-semibold">Explore</h2>
            <ul className="space-y-2 text-muted-foreground">
              <li><Link className="transition-colors hover:text-foreground" href="/gallery">Recent work</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/calculator">Price calculator</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/login">Sign in</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/signup">Create an account</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-2 border-t pt-5 text-xs text-muted-foreground sm:flex-row">
          <span>Print House Co.</span>
          <span>Made to order, with care.</span>
        </div>
      </div>
    </footer>
  );
}
