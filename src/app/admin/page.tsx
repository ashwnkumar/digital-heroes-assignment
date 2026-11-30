import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages, fetchRowsByIdBatches } from "@/lib/supabase/fetch-all-pages";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { PageLoadingSkeleton } from "@/components/layout/page-loading-skeleton";
import type { AdminProofRecord } from "@/components/admin/phase-four-controls";
import type { AdminJobRow } from "@/components/admin/phase-five-jobs";

type OrderData = { id: string; order_number: string; user_id: string; pipeline_stage: string; payment_status: string; total_amount: number; currency: string; created_at: string; is_archived: boolean };
type ItemData = { id: string; order_id: string; product_id: string; product_name: string; division_slug: string; saved_design_id: string | null; configuration: unknown; design_state: unknown; uploaded_artwork_path: string | null; uploaded_artwork_type: string | null };
const stages = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"];
const productFamilies: Record<string, string> = {
  labels: "Labels & stickers", stickers: "Labels & stickers", "race-numbers": "Race & event numbers", "race-numbers-bibs": "Race & event numbers",
  "mtb-boards": "MTB boards", stamps: "Stamps", trophies: "Trophies", "laser-cut": "Laser-cut work",
};

async function AdminContent() {
  const { profile, configured } = await requireAdmin();
  if (!configured) return <Alert><AlertTitle>Supabase not configured</AlertTitle><AlertDescription>Connect the Supabase project and promote an admin profile to enter the console.</AlertDescription></Alert>;
  const admin = createAdminClient();
  const [orders, profileRows, productRows, templateRows, proofs] = await Promise.all([
    fetchAllPages<OrderData>((from, to) => admin.from("orders").select("id,order_number,user_id,pipeline_stage,payment_status,total_amount,currency,created_at,is_archived").order("created_at", { ascending: false }).order("id").range(from, to)),
    fetchAllPages<{ id: string; email: string; full_name: string | null; role: string }>((from, to) => admin.from("profiles").select("id,email,full_name,role").order("full_name", { ascending: true, nullsFirst: false }).order("email", { ascending: true }).range(from, to)),
    fetchAllPages<{ id: string; name: string; is_active: boolean }>((from, to) => admin.from("products").select("id,name,is_active").order("name").order("id").range(from, to)),
    fetchAllPages<{ id: string; name: string; is_active: boolean }>((from, to) => admin.from("templates").select("id,name,is_active").order("name").order("id").range(from, to)),
    fetchAllPages<{ id: string; order_id: string; order_item_id: string; version_number: number; status: string; change_request_notes: string | null; created_at: string; snapshot_json: unknown }>((from, to) => admin.from("proof_versions").select("id,order_id,order_item_id,version_number,status,change_request_notes,created_at,snapshot_json").order("version_number", { ascending: false }).order("id").range(from, to)),
  ]);
  const orderIds = orders.map((order) => order.id);
  const [items, fileData] = await Promise.all([
    fetchRowsByIdBatches<ItemData>(orderIds, (batch, from, to) => admin.from("order_items").select("id,order_id,product_id,product_name,division_slug,saved_design_id,configuration,design_state,uploaded_artwork_path,uploaded_artwork_type").in("order_id", batch).order("id").range(from, to)),
    fetchRowsByIdBatches<{ id: string; order_id: string; proof_version_id: string; file_name: string; file_type: string; is_unlocked: boolean }>(orderIds, (batch, from, to) => admin.from("production_files").select("id,order_id,proof_version_id,file_name,file_type,is_unlocked").in("order_id", batch).order("generated_at", { ascending: false }).order("id").range(from, to)),
  ]);
  const customerById = new Map(profileRows.map((row) => [row.id, row as { id: string; email: string; full_name: string | null }]));
  const itemById = new Map(items.map((item) => [item.id, item]));
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const latestProofs = new Map<string, typeof proofs[number]>();
  for (const proof of proofs) if (!latestProofs.has(proof.order_item_id)) latestProofs.set(proof.order_item_id, proof);
  const approvedOrders = new Set(proofs.filter((proof) => proof.status === "approved").map((proof) => proof.order_id));
  const filesByOrder = new Map<string, AdminJobRow["files"]>();
  for (const file of fileData) {
    const list = filesByOrder.get(file.order_id) ?? [];
    list.push({ id: file.id, name: file.file_name, type: file.file_type, unlocked: file.is_unlocked });
    filesByOrder.set(file.order_id, list);
  }
  const jobs: AdminJobRow[] = orders.map((order) => {
    const item = items.find((row) => row.order_id === order.id);
    const customer = customerById.get(order.user_id);
    return { id: order.id, orderNumber: order.order_number, customerName: customer?.full_name ?? "Customer", customerEmail: customer?.email ?? "", stage: order.pipeline_stage, paymentStatus: order.payment_status, total: Number(order.total_amount), currency: order.currency, createdAt: order.created_at, division: item?.division_slug ?? "", product: item?.product_name ?? "", archived: order.is_archived, approvedProof: approvedOrders.has(order.id), files: filesByOrder.get(order.id) ?? [] };
  });
  const phaseFourProofs: AdminProofRecord[] = [...latestProofs.values()].filter((proof) => ["pending_review", "changes_requested", "approved"].includes(proof.status)).map((proof) => {
    const item = itemById.get(proof.order_item_id); const order = orderById.get(proof.order_id);
    const proofFiles = fileData.filter((file) => file.order_id === proof.order_id && file.proof_version_id === proof.id);
    return { id: proof.id, orderId: proof.order_id, orderNumber: order?.order_number ?? "Order", orderItemId: proof.order_item_id, productName: item?.product_name ?? "Order item", version: proof.version_number, status: proof.status, orderStage: order?.pipeline_stage ?? "ORDER", productionFilesUnlocked: proofFiles.length > 0 && proofFiles.every((file) => file.is_unlocked), createdAt: proof.created_at, snapshotJson: JSON.stringify({ configuration: item?.configuration ?? {}, design_state: item?.design_state ?? {}, uploaded_artwork_path: item?.uploaded_artwork_path ?? null, uploaded_artwork_type: item?.uploaded_artwork_type ?? null }, null, 2) };
  });

  const paidOrders = orders.filter((order) => order.payment_status === "paid");
  const paidRevenue = paidOrders.reduce((sum, order) => sum + (order.currency === "GBP" ? Number(order.total_amount) : 0), 0);
  const activeOrders = orders.filter((order) => !order.is_archived);
  const openJobs = activeOrders.filter((order) => order.pipeline_stage !== "COMPLETED").length;
  const pendingProofs = [...latestProofs.values()].filter((proof) => proof.status === "pending_review").length;
  const pipeline = stages.map((stage) => ({ stage: stage[0] + stage.slice(1).toLowerCase(), orders: activeOrders.filter((order) => order.pipeline_stage === stage).length }));
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, index) => new Date(now.getFullYear(), now.getMonth() - 11 + index, 1));
  const monthlyRevenue = months.map((month) => {
    const year = month.getFullYear(); const monthIndex = month.getMonth();
    const revenue = paidOrders.filter((order) => {
      const created = new Date(order.created_at);
      return order.currency === "GBP" && created.getFullYear() === year && created.getMonth() === monthIndex;
    }).reduce((sum, order) => sum + Number(order.total_amount), 0);
    return { month: month.toLocaleDateString("en-GB", { month: "short" }), revenue };
  });
  const completedOrderIds = new Set(orders.filter((order) => order.pipeline_stage === "COMPLETED" && !order.is_archived).map((order) => order.id));
  const throughputCounts = new Map<string, number>();
  for (const item of items.filter((item) => completedOrderIds.has(item.order_id))) {
    const family = productFamilies[item.division_slug] ?? item.division_slug.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    throughputCounts.set(family, (throughputCounts.get(family) ?? 0) + 1);
  }
  const throughput = [...throughputCounts].map(([division, jobs]) => ({ division, jobs })).sort((a, b) => b.jobs - a.jobs);
  const accounts = profileRows.map((row) => { const item = row as { id: string; full_name: string | null; email: string; role: string }; return { id: item.id, name: item.full_name || "Not provided", email: item.email, role: item.role }; });
  const products = productRows.map((row) => ({ id: row.id, name: row.name, active: row.is_active }));
  const templates = templateRows.map((row) => ({ id: row.id, name: row.name, active: row.is_active }));

  return <AdminDashboard profileEmail={profile?.email ?? ""} jobs={jobs} proofs={phaseFourProofs} accounts={accounts} products={products} templates={templates}
    metrics={{ orders: orders.length, openJobs, paidRevenue, proofsToReview: pendingProofs }} reports={{ monthlyRevenue, pipeline, throughput }} />;
}

export default function AdminPage() { return <div className="flex min-h-screen flex-col"><SiteHeader /><main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6 lg:px-10"><Suspense fallback={<PageLoadingSkeleton kind="dashboard" />}><AdminContent /></Suspense></main><SiteFooter /></div>; }
