import { Suspense } from "react";
import Link from "next/link";
import { Menu, ShieldCheck, User } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  { href: "/#divisions", label: "Divisions" },
  { href: "/#pipeline", label: "Production Flow" },
  { href: "/#gallery", label: "Work Gallery" },
  { href: "/calculator", label: "Instant Calculator" },
];

async function HeaderAuthActions() {
  const { userId, profile, configured } = await getCurrentUserProfile();

  if (!configured) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="font-mono text-[11px] border-amber-600/40 text-amber-800 bg-amber-50">
          Setup Pending
        </Badge>
        <Button asChild size="sm" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
          <Link href="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (!userId || !profile) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Sign In</Link>
        </Button>
        <Button
          asChild
          size="sm"
          className="bg-[var(--brand)] text-[var(--brand-foreground)] hover:bg-[var(--brand)]/90"
        >
          <Link href="/signup">Create Account</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {profile.role === "admin" && (
        <Button asChild variant="outline" size="sm" className="font-mono text-xs">
          <Link href="/admin">
            <ShieldCheck className="mr-1.5 size-3.5 text-[var(--workshop)]" />
            Admin Console
          </Link>
        </Button>
      )}
      <Button asChild variant="secondary" size="sm">
        <Link href="/dashboard">
          <User className="mr-1.5 size-3.5" />
          Dashboard
        </Link>
      </Button>
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
          Sign Out
        </Button>
      </form>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-6">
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
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Suspense
            fallback={
              <div className="h-8 w-32 animate-pulse rounded-md bg-muted" />
            }
          >
            <HeaderAuthActions />
          </Suspense>
        </div>

        <div className="md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon-sm" aria-label="Open menu">
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 bg-background">
              <SheetHeader>
                <SheetTitle className="text-left font-heading">
                  Navigation
                </SheetTitle>
              </SheetHeader>
              <div className="mt-6 flex flex-col gap-4 px-2">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="border-b border-border/60 pb-2 text-sm font-medium text-foreground"
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="pt-2 flex flex-col gap-2">
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/login">Sign In</Link>
                  </Button>
                  <Button
                    asChild
                    className="w-full bg-[var(--brand)] text-[var(--brand-foreground)]"
                  >
                    <Link href="/signup">Create Account</Link>
                  </Button>
                  <Button asChild variant="secondary" className="w-full">
                    <Link href="/dashboard">Customer Dashboard</Link>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
