import { Suspense } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAdmin } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const STAGES = [
  "QUOTE",
  "ORDER",
  "ARTWORK",
  "PROOF",
  "PRODUCTION",
  "COMPLETED",
] as const;

async function AdminContent() {
  const { profile, configured } = await requireAdmin();

  if (!configured) {
    return (
      <Alert>
        <AlertTitle>Supabase not configured yet</AlertTitle>
        <AlertDescription>
          Connect your Supabase project in <code className="font-mono">.env.local</code>{" "}
          and promote an admin user in <code className="font-mono">public.profiles</code>{" "}
          to enter the Production Console.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--workshop)]">
            <ShieldCheck className="size-4" />
            Internal Production Console
          </div>
          <h1 className="mt-1 font-heading text-3xl font-bold">
            Quote-to-Production Pipeline
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as administrator: {profile?.email}
          </p>
        </div>
        <Badge className="bg-[#14161a] text-[#f5f3ee] font-mono text-xs">
          <Lock className="mr-1.5 size-3.5 text-[#d95d24]" />
          Admin RBAC Enforced
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {STAGES.map((stage, i) => (
          <Card key={stage} className="border-border/90 bg-card">
            <CardHeader className="pb-2">
              <CardDescription className="font-mono text-[11px]">
                STAGE 0{i + 1}
              </CardDescription>
              <CardTitle className="font-heading text-base">{stage}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold">0</p>
              <p className="text-[11px] text-muted-foreground">active jobs</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-dashed border-border bg-card">
        <CardHeader>
          <CardTitle className="font-heading text-lg">
            Phase 5 Production Capabilities Ready to Wire
          </CardTitle>
          <CardDescription>
            Database schema &amp; admin-only RLS policies are in place for:
            searchable job database, approval-gated file unlock indicators,
            high-res PDF/PNG &amp; per-row CSV merge downloads, pipeline stage
            advancement, revenue/throughput reports, and Xero-ready export.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="h-64 w-full animate-pulse rounded-lg border bg-card" />
          }
        >
          <AdminContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
