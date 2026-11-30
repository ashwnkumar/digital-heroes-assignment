import { Suspense } from "react";
import type { ReactNode } from "react";
import { Archive, BarChart3, BriefcaseBusiness, Download, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatGbp } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PhaseFourControls, type AdminProofRecord } from "@/components/admin/phase-four-controls";
import { PhaseFiveJobs, type AdminJobRow } from "@/components/admin/phase-five-jobs";
import { PhaseFiveManagement } from "@/components/admin/phase-five-management";

type OrderData = { id: string; order_number: string; user_id: string; pipeline_stage: string; payment_status: string; total_amount: number; currency: string; created_at: string; is_archived: boolean };
type ItemData = { id: string; order_id: string; product_id: string; product_name: string; division_slug: string; saved_design_id: string | null; configuration: unknown; design_state: unknown; uploaded_artwork_path: string | null; uploaded_artwork_type: string | null };

async function AdminContent() {
  const { profile, configured } = await requireAdmin();
  if (!configured) return <Alert><AlertTitle>Supabase not configured</AlertTitle><AlertDescription>Connect the Supabase project and promote an admin profile to enter the console.</AlertDescription></Alert>;
  const admin = createAdminClient();
  const [{ data: orderRows }, { data: profileRows }, { data: productRows }, { data: templateRows }, { data: proofRows }] = await Promise.all([
    admin.from("orders").select("id,order_number,user_id,pipeline_stage,payment_status,total_amount,currency,created_at,is_archived").order("created_at", { ascending: false }).limit(1000),
    admin.from("profiles").select("id,email,full_name,role").order("created_at", { ascending: false }).limit(1000),
    admin.from("products").select("id,name,is_active").order("name").limit(500),
    admin.from("templates").select("id,name,is_active").order("name").limit(500),
    admin.from("proof_versions").select("id,order_id,order_item_id,version_number,status,change_request_notes,created_at,snapshot_json").order("version_number", { ascending: false }).limit(2000),
  ]);
  const orders = (orderRows ?? []) as OrderData[];
  const orderIds = orders.map((order) => order.id);
  const profileIds = [...new Set(orders.map((order) => order.user_id))];
  const [{ data: itemsData }, { data: fileData }, { data: orderProfiles }] = await Promise.all([
    orderIds.length ? admin.from("order_items").select("id,order_id,product_id,product_name,division_slug,saved_design_id,configuration,design_state,uploaded_artwork_path,uploaded_artwork_type").in("order_id", orderIds).limit(3000) : Promise.resolve({ data: [] }),
    orderIds.length ? admin.from("production_files").select("id,order_id,proof_version_id,file_name,file_type,is_unlocked").in("order_id", orderIds).order("generated_at", { ascending: false }).limit(5000) : Promise.resolve({ data: [] }),
    profileIds.length ? admin.from("profiles").select("id,email,full_name").in("id", profileIds) : Promise.resolve({ data: [] }),
  ]);
  const items = (itemsData ?? []) as ItemData[];
  const customerById = new Map((orderProfiles ?? []).map((row) => [row.id, row as { id: string; email: string; full_name: string | null }]));
  const itemById = new Map(items.map((item) => [item.id, item]));
  const proofs = (proofRows ?? []) as { id: string; order_id: string; order_item_id: string; version_number: number; status: string; change_request_notes: string | null; created_at: string; snapshot_json: unknown }[];
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const latestProofs = new Map<string, typeof proofs[number]>();
  for (const proof of proofs) if (!latestProofs.has(proof.order_item_id)) latestProofs.set(proof.order_item_id, proof);
  const approvedOrders = new Set(proofs.filter((proof) => proof.status === "approved").map((proof) => proof.order_id));
  const filesByOrder = new Map<string, AdminJobRow["files"]>();
  for (const file of fileData ?? []) {
    const list = filesByOrder.get(file.order_id) ?? [];
    list.push({ id: file.id, name: file.file_name, type: file.file_type, unlocked: file.is_unlocked });
    filesByOrder.set(file.order_id, list);
  }
  const jobs: AdminJobRow[] = orders.map((order) => {
    const item = items.find((row) => row.order_id === order.id);
    const customer = customerById.get(order.user_id);
    return { id: order.id, orderNumber: order.order_number, customerName: customer?.full_name ?? "Customer", customerEmail: customer?.email ?? "", stage: order.pipeline_stage, paymentStatus: order.payment_status, total: Number(order.total_amount), currency: order.currency, createdAt: order.created_at, division: item?.division_slug ?? "", product: item?.product_name ?? "", archived: order.is_archived, approvedProof: approvedOrders.has(order.id), files: filesByOrder.get(order.id) ?? [] };
  });
  const phaseFourProofs: AdminProofRecord[] = [...latestProofs.values()].filter((proof) => ["pending_review", "changes_requested", "approved"].includes(proof.status)).slice(0, 500).map((proof) => {
    const item = itemById.get(proof.order_item_id); const order = orderById.get(proof.order_id);
    return { id: proof.id, orderId: proof.order_id, orderNumber: order?.order_number ?? "Order", orderItemId: proof.order_item_id, productName: item?.product_name ?? "Order item", version: proof.version_number, status: proof.status, snapshotJson: JSON.stringify({ configuration: item?.configuration ?? {}, design_state: item?.design_state ?? {}, uploaded_artwork_path: item?.uploaded_artwork_path ?? null, uploaded_artwork_type: item?.uploaded_artwork_type ?? null }, null, 2) };
  });
  const paidOrders = orders.filter((order) => order.payment_status === "paid");
  const revenue = paidOrders.reduce((sum, order) => sum + (order.currency === "GBP" ? Number(order.total_amount) : 0), 0);
  const completed = orders.filter((order) => order.pipeline_stage === "COMPLETED").length;
  const pendingProofs = proofs.filter((proof) => proof.status === "pending_review").length;
  const throughput = new Map<string, number>();
  for (const order of orders.filter((item) => item.pipeline_stage === "COMPLETED")) { const division = items.find((item) => item.order_id === order.id)?.division_slug ?? "unknown"; throughput.set(division, (throughput.get(division) ?? 0) + 1); }
  const accounts = (profileRows ?? []).map((row) => { const item = row as { id: string; full_name: string | null; email: string; role: string }; return { id: item.id, name: item.full_name || "Not provided", email: item.email, role: item.role }; });
  const products = (productRows ?? []).map((row) => ({ id: row.id, name: row.name, active: row.is_active }));
  const templates = (templateRows ?? []).map((row) => ({ id: row.id, name: row.name, active: row.is_active }));

  return <div className="space-y-9">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--workshop)]"><ShieldCheck className="size-4" />Internal Production Console</div><h1 className="mt-1 font-heading text-3xl font-bold">Admin production console</h1><p className="mt-1 text-sm text-muted-foreground">Signed in as administrator: {profile?.email}</p></div><Badge className="bg-[#14161a] font-mono text-xs text-[#f5f3ee]"><LockKeyhole className="mr-1.5 size-3.5 text-[#d95d24]" />Admin access enforced</Badge></header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Order reports"><Metric icon={<BriefcaseBusiness className="size-4" />} label="Total jobs" value={String(orders.length)} /><Metric icon={<BarChart3 className="size-4" />} label="Paid revenue" value={formatGbp(revenue)} /><Metric icon={<Archive className="size-4" />} label="Completed jobs" value={String(completed)} /><Metric icon={<Users className="size-4" />} label="Proofs awaiting review" value={String(pendingProofs)} /></section>
    <Card><CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4"><div><CardTitle className="font-heading">Division throughput</CardTitle><CardDescription>Completed jobs by product family.</CardDescription></div><div className="flex gap-2"><Button asChild variant="outline" size="sm"><a href="/api/admin/reports/xero?format=csv"><Download className="mr-1.5 size-4" />Xero CSV</a></Button><Button asChild variant="outline" size="sm"><a href="/api/admin/reports/xero?format=json"><Download className="mr-1.5 size-4" />Xero JSON</a></Button></div></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...throughput.entries()].map(([division, count]) => <div key={division} className="flex items-center justify-between rounded-md border p-3"><span className="text-sm">{division.replaceAll("-", " ")}</span><Badge variant="outline">{count} completed</Badge></div>)}{throughput.size === 0 && <p className="text-sm text-muted-foreground">Completed-job throughput will appear after the first production job is completed.</p>}</div></CardContent></Card>
    <section className="space-y-4" aria-labelledby="jobs-heading"><div className="border-b border-border pb-3"><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--workshop)]">Search and workflow</p><h2 id="jobs-heading" className="mt-1 font-heading text-2xl font-semibold">Production jobs</h2><p className="mt-1 text-sm text-muted-foreground">Filter by stage, customer, date and product family. Production downloads remain locked until proof approval.</p></div><PhaseFiveJobs orders={jobs} /></section>
    <section className="space-y-4" aria-labelledby="proofs-heading"><div className="border-b border-border pb-3"><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--workshop)]">Phase 4 workflow</p><h2 id="proofs-heading" className="mt-1 font-heading text-2xl font-semibold">Proof versions & print generation</h2></div><PhaseFourControls proofs={phaseFourProofs} /></section>
    <section className="space-y-4" aria-labelledby="management-heading"><div className="border-b border-border pb-3"><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--workshop)]">Catalogue and access</p><h2 id="management-heading" className="mt-1 font-heading text-2xl font-semibold">User, product & template management</h2></div><PhaseFiveManagement accounts={accounts} products={products} templates={templates} /></section>
  </div>;
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) { return <Card><CardContent className="p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div><p className="mt-2 font-heading text-2xl font-bold">{value}</p></CardContent></Card>; }

export default function AdminPage() { return <div className="flex min-h-screen flex-col"><SiteHeader /><main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8"><Suspense fallback={<div className="h-64 animate-pulse rounded-lg border bg-card" />}><AdminContent /></Suspense></main><SiteFooter /></div>; }
