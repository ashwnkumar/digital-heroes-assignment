import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, UserRound } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatGbp } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { ReorderButton } from "@/components/dashboard/reorder-button";
import { ProofReview, type CustomerProof } from "@/components/proofs/proof-review";

type OrderRow = { id: string; order_number: string; pipeline_stage: string; payment_status: string; total_amount: number; currency: string; created_at: string };
type SavedDesignRow = { id: string; name: string; product_id: string; configuration: unknown; readiness_score: number; csv_row_count: number; last_ordered_at: string | null; updated_at: string };

async function DashboardContent() {
  const { profile, configured } = await requireAuth("/dashboard");
  if (!configured) return <Alert><AlertTitle>Supabase not configured yet</AlertTitle><AlertDescription>Add the Supabase environment variables in .env.local to activate the customer portal.</AlertDescription></Alert>;
  const supabase = await createClient();
  const [{ data: orderData }, { data: designsData }] = await Promise.all([
    supabase.from("orders").select("id,order_number,pipeline_stage,payment_status,total_amount,currency,created_at").eq("user_id", profile!.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("saved_designs").select("id,name,product_id,configuration,readiness_score,csv_row_count,last_ordered_at,updated_at").eq("user_id", profile!.id).order("updated_at", { ascending: false }).limit(100),
  ]);
  const orders = (orderData ?? []) as OrderRow[];
  const designs = (designsData ?? []) as SavedDesignRow[];
  const orderIds = orders.map((order) => order.id);
  const designProductIds = [...new Set(designs.map((design) => design.product_id))];
  const [{ data: proofRows }, { data: itemRows }, { data: productRows }] = await Promise.all([
    orderIds.length ? supabase.from("proof_versions").select("id,order_id,order_item_id,version_number,status,change_request_notes,created_at").in("order_id", orderIds).order("version_number", { ascending: false }) : Promise.resolve({ data: [] }),
    orderIds.length ? supabase.from("order_items").select("id,order_id,product_name,saved_design_id").in("order_id", orderIds) : Promise.resolve({ data: [] }),
    designProductIds.length ? supabase.from("products").select("id,name,slug,is_active").in("id", designProductIds) : Promise.resolve({ data: [] }),
  ]);
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const itemById = new Map((itemRows ?? []).map((item) => [item.id, item as { product_name: string; order_id: string; saved_design_id: string | null }]));
  const productById = new Map((productRows ?? []).map((product) => [product.id, product as { id: string; name: string; slug: string; is_active: boolean }]));
  const proofs: CustomerProof[] = (proofRows ?? []).map((row) => {
    const proof = row as { id: string; order_id: string; order_item_id: string; version_number: number; status: string; change_request_notes: string | null; created_at: string };
    return { id: proof.id, orderNumber: orderById.get(proof.order_id)?.order_number ?? "Order", productName: itemById.get(proof.order_item_id)?.product_name ?? "Order item", version: proof.version_number, status: proof.status, notes: proof.change_request_notes, createdAt: proof.created_at };
  });
  const latestStageCounts = orders.reduce<Record<string, number>>((counts, order) => { counts[order.pipeline_stage] = (counts[order.pipeline_stage] ?? 0) + 1; return counts; }, {});

  return <div className="space-y-9">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end"><div><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">Customer Portal</p><h1 className="mt-1 font-heading text-3xl font-bold">Welcome, {profile?.full_name || profile?.email}</h1><p className="mt-1 text-sm text-muted-foreground">Your profile, orders, designs, proofs and invoices.</p></div><div className="flex items-center gap-2"><Badge variant="outline" className="font-mono text-xs"><CheckCircle2 className="mr-1.5 size-3.5" />{profile?.role}</Badge>{profile?.role === "admin" && <Button asChild variant="outline" size="sm"><Link href="/admin">Open Admin Console</Link></Button>}</div></header>

    <section aria-labelledby="profile-heading"><Card><CardHeader><CardTitle id="profile-heading" className="flex items-center gap-2 font-heading"><UserRound className="size-5 text-[var(--brand)]" />Account & profile</CardTitle><CardDescription>Update your contact and billing details. Your sign-in email is read-only.</CardDescription></CardHeader><CardContent><ProfileForm profile={{ full_name: profile!.full_name, email: profile!.email, phone: profile!.phone, company_name: profile!.company_name }} /></CardContent></Card></section>

    <section aria-labelledby="orders-heading" className="space-y-4"><div className="flex items-end justify-between border-b border-border pb-3"><div><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">Live pipeline</p><h2 id="orders-heading" className="mt-1 font-heading text-2xl font-semibold">Order history</h2></div><Badge variant="outline">{orders.length} orders</Badge></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"].map((stage) => <Card key={stage} className="bg-secondary/30"><CardContent className="flex items-center justify-between p-4"><span className="font-mono text-xs">{stage.replaceAll("_", " ")}</span><span className="font-heading text-xl font-bold">{latestStageCounts[stage] ?? 0}</span></CardContent></Card>)}</div><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-secondary/50 font-mono text-[11px] uppercase"><tr><th className="p-3">Order</th><th className="p-3">Placed</th><th className="p-3">Pipeline</th><th className="p-3">Payment</th><th className="p-3">Total</th><th className="p-3">Invoice</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id} className="border-t"><td className="p-3 font-medium">{order.order_number}</td><td className="p-3">{new Date(order.created_at).toLocaleDateString("en-GB")}</td><td className="p-3"><Badge variant="outline">{order.pipeline_stage.replaceAll("_", " ")}</Badge></td><td className="p-3 capitalize">{order.payment_status}</td><td className="p-3">{order.currency === "GBP" ? formatGbp(Number(order.total_amount)) : `${order.currency} ${Number(order.total_amount).toFixed(2)}`}</td><td className="p-3">{order.payment_status === "paid" && <Button asChild size="sm" variant="outline"><a href={`/api/customer/orders/${order.id}/invoice`}><FileText className="mr-1.5 size-4" />Download PDF</a></Button>}</td></tr>)}</tbody></table>{orders.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Your orders will appear here after checkout.</p>}</div></section>

    <section aria-labelledby="designs-heading" className="space-y-4"><div className="flex items-end justify-between border-b border-border pb-3"><div><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">Reusable artwork</p><h2 id="designs-heading" className="mt-1 font-heading text-2xl font-semibold">Saved designs</h2></div><Badge variant="outline">{designs.length} designs</Badge></div>{designs.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{designs.map((design) => { const product = productById.get(design.product_id); const config = design.configuration && typeof design.configuration === "object" ? design.configuration as Record<string, unknown> : {}; return <Card key={design.id}><CardHeader className="pb-2"><CardTitle className="font-heading text-base">{design.name}</CardTitle><CardDescription>{product?.name ?? "Product"} · {String(config.width_mm ?? "-")} × {String(config.height_mm ?? "-")} mm · Qty {String(config.quantity ?? "-")}</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex flex-wrap gap-2"><Badge variant="outline">Readiness {design.readiness_score}%</Badge>{design.csv_row_count > 0 && <Badge variant="outline">{design.csv_row_count} CSV rows</Badge>}<Badge variant="outline">{product?.is_active ? "Available" : "Product inactive"}</Badge></div><div className="flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Updated {new Date(design.updated_at).toLocaleDateString("en-GB")}</span>{product?.is_active && <ReorderButton savedDesignId={design.id} />}</div></CardContent></Card>; })}</div> : <Card><CardContent className="p-6 text-sm text-muted-foreground">Save a design in the browser to reuse its configuration and artwork here.</CardContent></Card>}</section>

    <section aria-labelledby="proofs-heading" className="space-y-4"><div className="border-b border-border pb-3"><p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand)]">Review and approval</p><h2 id="proofs-heading" className="mt-1 font-heading text-2xl font-semibold">Proofs & version history</h2><p className="mt-1 text-sm text-muted-foreground">Review each proof version and respond to pending requests.</p></div><ProofReview proofs={proofs} /></section>
  </div>;
}

export default function DashboardPage() { return <div className="flex min-h-screen flex-col"><SiteHeader /><main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8"><Suspense fallback={<div className="h-64 animate-pulse rounded-lg border bg-card" />}><DashboardContent /></Suspense></main><SiteFooter /></div>; }
