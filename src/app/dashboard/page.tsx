import { Suspense } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileCheck2,
  FolderHeart,
  History,
  Receipt,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAuth } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const CUSTOMER_MODULES = [
  {
    title: "Account & Profile Status",
    description:
      "Verified customer identity, billing contact, and account tier.",
    icon: UserCheck,
    phase: "Active in Phase 1",
  },
  {
    title: "Order History & Live Status",
    description: "Track every job from ORDER through PROOF and COMPLETED.",
    icon: History,
    phase: "Phase 4–5",
  },
  {
    title: "Saved Designs & Config Score",
    description: "Reusable artwork templates with print-readiness scores.",
    icon: FolderHeart,
    phase: "Phase 3 & 5",
  },
  {
    title: "Active Proofs & Version State",
    description: "Review v1/v2 proofs, request changes, or approve for print.",
    icon: FileCheck2,
    phase: "Phase 4–5",
  },
  {
    title: "One-Click Reorder",
    description:
      "Re-place past jobs from approved artwork without redesigning.",
    icon: RefreshCw,
    phase: "Phase 5",
  },
  {
    title: "Downloadable Invoices & Receipts",
    description: "VAT-inclusive receipts aligned with Xero invoice structure.",
    icon: Receipt,
    phase: "Phase 4–5",
  },
];

async function DashboardContent() {
  const { profile, configured } = await requireAuth("/dashboard");

  if (!configured) {
    return (
      <Alert>
        <AlertTitle>Supabase not configured yet</AlertTitle>
        <AlertDescription>
          Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono">
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
          </code>{" "}
          to <code className="font-mono">.env.local</code> to activate customer
          accounts.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">
            Customer Portal
          </p>
          <h1 className="mt-1 font-heading text-3xl font-bold">
            Welcome, {profile?.full_name || profile?.email}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile?.company_name ? `${profile.company_name} · ` : ""}
            {profile?.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-[var(--workshop)] text-white font-mono text-xs uppercase">
            <CheckCircle2 className="mr-1.5 size-3.5" />
            Role: {profile?.role}
          </Badge>
          {profile?.role === "admin" && (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">Open Admin Console</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CUSTOMER_MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Card key={mod.title} className="border-border/90 bg-card">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex size-9 items-center justify-center rounded-md bg-secondary">
                    <Icon className="size-4 text-[var(--brand)]" />
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {mod.phase}
                  </Badge>
                </div>
                <CardTitle className="font-heading text-base">
                  {mod.title}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {mod.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {mod.title === "Account & Profile Status" && (
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-3 font-mono text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">STATUS</span>
                      <span className="uppercase text-[var(--workshop)]">
                        {profile?.account_status ?? "active"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">ROLE</span>
                      <span>{profile?.role}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="h-64 w-full animate-pulse rounded-lg border bg-card" />
          }
        >
          <DashboardContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
