import { Suspense } from "react";
import Link from "next/link";
import { Menu, ShieldCheck, UserRound } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getCurrentUserProfile } from "@/lib/auth";
import { signOutAction } from "@/app/actions/auth";

const NAV_LINKS = [
  { href: "/#products", label: "Shop" },
  { href: "/gallery", label: "Our work" },
  { href: "/#quality", label: "Our standards" },
];

async function HeaderAuthActions() {
  const { userId, profile, configured } = await getCurrentUserProfile();

  if (!configured) {
    return (
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  if (!userId || !profile) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild size="sm" className="px-4">
          <Link href="/#products">Start an order</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {profile.role === "admin" && (
        <Button asChild variant="outline" size="sm">
          <Link href="/admin">
            <ShieldCheck className="mr-1.5 size-4" />
            Production
          </Link>
        </Button>
      )}
      <Button asChild variant="secondary" size="sm">
        <Link href="/dashboard">
          <UserRound className="mr-1.5 size-4" />
          My account
        </Link>
      </Button>
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
          Sign out
        </Button>
      </form>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
        <BrandLogo />

        <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Suspense fallback={<div className="h-9 w-28 animate-pulse rounded-md bg-muted" />}>
            <HeaderAuthActions />
          </Suspense>
        </div>

        <div className="lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Open menu">
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(88vw,360px)] bg-background">
              <SheetHeader>
                <SheetTitle className="text-left">Menu</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="mt-6 flex flex-col px-4">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="border-b py-4 text-base font-medium"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-6 px-4">
                <Suspense fallback={<div className="h-10 animate-pulse rounded-md bg-muted" />}>
                  <HeaderAuthActions />
                </Suspense>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
