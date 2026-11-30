import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAllPages, fetchRowsByIdBatches } from "@/lib/supabase/fetch-all-pages";
import { formatGbp } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { ReorderButton } from "@/components/dashboard/reorder-button";
import { ProofReview, type CustomerProof } from "@/components/proofs/proof-review";
import { PageLoadingSkeleton } from "@/components/layout/page-loading-skeleton";

type OrderRow = {
  id: string;
  order_number: string;
  pipeline_stage: string;
  payment_status: string;
  total_amount: number;
  currency: string;
  created_at: string;
};

type SavedDesignRow = {
  id: string;
  name: string;
  product_id: string;
  configuration: unknown;
  readiness_score: number;
  csv_row_count: number;
  last_ordered_at: string | null;
  updated_at: string;
};

async function DashboardContent() {
  const { profile, configured } = await requireAuth("/dashboard");
  if (!configured) {
    return (
      <Alert>
        <AlertTitle>Account access is unavailable</AlertTitle>
        <AlertDescription>Please try again later.</AlertDescription>
      </Alert>
    );
  }

  const supabase = await createClient();
  const [orders, designs] = await Promise.all([
    fetchAllPages<OrderRow>((from, to) => supabase.from("orders").select("id,order_number,pipeline_stage,payment_status,total_amount,currency,created_at").eq("user_id", profile!.id).order("created_at", { ascending: false }).order("id").range(from, to)),
    fetchAllPages<SavedDesignRow>((from, to) => supabase.from("saved_designs").select("id,name,product_id,configuration,readiness_score,csv_row_count,last_ordered_at,updated_at").eq("user_id", profile!.id).order("updated_at", { ascending: false }).order("id").range(from, to)),
  ]);
  const orderIds = orders.map((order) => order.id);
  const designProductIds = [...new Set(designs.map((design) => design.product_id))];
  const [proofRows, itemRows, productRows] = await Promise.all([
    fetchRowsByIdBatches<{ id: string; order_id: string; order_item_id: string; version_number: number; status: string; change_request_notes: string | null; created_at: string }>(orderIds, (batch, from, to) => supabase.from("proof_versions").select("id,order_id,order_item_id,version_number,status,change_request_notes,created_at").in("order_id", batch).order("version_number", { ascending: false }).order("id").range(from, to)),
    fetchRowsByIdBatches<{ id: string; order_id: string; product_name: string; saved_design_id: string | null }>(orderIds, (batch, from, to) => supabase.from("order_items").select("id,order_id,product_name,saved_design_id").in("order_id", batch).order("id").range(from, to)),
    fetchRowsByIdBatches<{ id: string; name: string; slug: string; is_active: boolean }>(designProductIds, (batch, from, to) => supabase.from("products").select("id,name,slug,is_active").in("id", batch).order("id").range(from, to)),
  ]);

  const orderById = new Map(orders.map((order) => [order.id, order]));
  const itemById = new Map(itemRows.map((item) => [item.id, item as { product_name: string; order_id: string; saved_design_id: string | null }]));
  const productById = new Map(productRows.map((product) => [product.id, product as { id: string; name: string; slug: string; is_active: boolean }]));
  const proofs: CustomerProof[] = proofRows.map((row) => {
    const proof = row as { id: string; order_id: string; order_item_id: string; version_number: number; status: string; change_request_notes: string | null; created_at: string };
    return {
      id: proof.id,
      orderNumber: orderById.get(proof.order_id)?.order_number ?? "Order",
      productName: itemById.get(proof.order_item_id)?.product_name ?? "Order item",
      version: proof.version_number,
      status: proof.status,
      notes: proof.change_request_notes,
      createdAt: proof.created_at,
    };
  }).sort((left, right) => {
    const priority = (status: string) => status === "pending_review" ? 0 : status === "changes_requested" ? 1 : status === "approved" ? 2 : 3;
    const byAction = priority(left.status) - priority(right.status);
    return byAction || Date.parse(right.createdAt) - Date.parse(left.createdAt) || right.version - left.version;
  });
  const pendingProofCount = proofs.filter((proof) => proof.status === "pending_review").length;

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-5 border-b pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold leading-tight tracking-[-0.045em] sm:text-4xl">Your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">Hello, {profile?.full_name?.split(" ")[0] || "there"}. Manage orders, proofs, saved designs and your details.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile?.role === "admin" && (
            <Button asChild variant="outline"><Link href="/admin">Open admin</Link></Button>
          )}
          <Button asChild><Link href="/#products">Shop products <ArrowRight className="ml-2 size-4" /></Link></Button>
        </div>
      </header>

      <Tabs defaultValue="orders" orientation="vertical" className="flex-col gap-4 md:flex-row md:gap-6">
        <TabsList className="h-fit w-full shrink-0 md:w-56">
          <TabsTrigger value="orders" className="justify-between">Orders <span className="text-xs text-muted-foreground">{orders.length}</span></TabsTrigger>
          <TabsTrigger value="designs" className="justify-between">Saved designs <span className="text-xs text-muted-foreground">{designs.length}</span></TabsTrigger>
          <TabsTrigger value="proofs" className="justify-between">Artwork proofs <span className="text-xs text-muted-foreground">{pendingProofCount}</span></TabsTrigger>
          <TabsTrigger value="account">Account details</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="min-w-0 flex-1 space-y-4">
          <SectionHeading id="orders-heading" title="Your orders" detail="Order progress, payment and invoices." />
          {orders.length === 0 ? (
            <Card className="rounded-md border shadow-none">
              <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-medium">No orders yet</p><p className="mt-1 text-sm text-muted-foreground">Your order history will appear here after checkout.</p></div>
                <Button asChild><Link href="/#products">Browse products</Link></Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="space-y-3 md:hidden">{orders.map((order) => <OrderCard key={order.id} order={order} />)}</div>
              <div className="hidden overflow-hidden rounded-md border md:block">
                <Table>
                  <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Placed</TableHead><TableHead>Status</TableHead><TableHead>Payment</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Invoice</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.order_number}</TableCell>
                        <TableCell>{formatDate(order.created_at)}</TableCell>
                        <TableCell><OrderStatus stage={order.pipeline_stage} /></TableCell>
                        <TableCell className="capitalize">{formatStatus(order.payment_status)}</TableCell>
                        <TableCell className="text-right">{formatOrderTotal(order)}</TableCell>
                        <TableCell className="text-right">{order.payment_status === "paid" && <Button asChild size="sm" variant="outline"><a href={`/api/customer/orders/${order.id}/invoice`}><FileText className="mr-2 size-4" />Invoice</a></Button>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="designs" className="min-w-0 flex-1 space-y-4">
          <SectionHeading id="designs-heading" title="Saved designs" detail="Pick up previous work when you need another run." />
          {designs.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {designs.map((design) => {
                const product = productById.get(design.product_id);
                const config = design.configuration && typeof design.configuration === "object" ? design.configuration as Record<string, unknown> : {};
                return (
                  <Card key={design.id} className="rounded-md border shadow-none">
                    <CardHeader className="gap-1 px-5 pb-2 pt-5"><CardTitle className="text-base font-semibold">{design.name}</CardTitle><CardDescription>{product?.name ?? "Custom print"}</CardDescription></CardHeader>
                    <CardContent className="gap-4 px-5 pb-5">
                      <div className="grid grid-cols-2 border-y py-3 text-sm">
                        <div><p className="text-xs text-muted-foreground">Size</p><p className="mt-1 font-medium">{String(config.width_mm ?? "-")} × {String(config.height_mm ?? "-")} mm</p></div>
                        <div><p className="text-xs text-muted-foreground">Quantity</p><p className="mt-1 font-medium">{String(config.quantity ?? "-")} items</p></div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-muted-foreground">Updated {formatDate(design.updated_at)}</p>
                        {product?.is_active ? <ReorderButton savedDesignId={design.id} /> : <span className="text-xs text-muted-foreground">This product is unavailable</span>}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="max-w-2xl rounded-md border shadow-none">
              <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-medium">No saved designs</p><p className="mt-1 text-sm text-muted-foreground">Save a design during checkout to use it again later.</p></div>
                <Button asChild variant="outline"><Link href="/#products">Browse products</Link></Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="proofs" className="min-w-0 flex-1 space-y-4">
          <SectionHeading id="proofs-heading" title="Artwork proofs" detail="Review a proof, approve it for production, or request a change." />
          <ProofReview proofs={proofs} />
        </TabsContent>

        <TabsContent value="account" className="min-w-0 flex-1 space-y-4">
          <SectionHeading id="account-heading" title="Account details" detail="Update your contact and business details. Your sign-in email is read-only." />
          <Card className="max-w-3xl rounded-md border shadow-none">
            <CardContent className="p-5 sm:p-6">
              <ProfileForm profile={{ full_name: profile!.full_name, email: profile!.email, phone: profile!.phone, company_name: profile!.company_name }} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SectionHeading({ id, title, detail }: { id: string; title: string; detail: string }) {
  return (
    <div className="border-b pb-3">
      <h2 id={id} className="text-2xl font-semibold tracking-[-0.03em]">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

function OrderCard({ order }: { order: OrderRow }) {
  return (
    <Card className="rounded-md border shadow-none">
      <CardContent className="gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div><p className="font-semibold">{order.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(order.created_at)}</p></div>
          <OrderStatus stage={order.pipeline_stage} />
        </div>
        <div className="flex items-end justify-between border-t pt-3">
          <div><p className="text-xs text-muted-foreground">Payment</p><p className="mt-1 text-sm capitalize">{formatStatus(order.payment_status)}</p></div>
          <p className="font-semibold">{formatOrderTotal(order)}</p>
        </div>
        {order.payment_status === "paid" && (
          <Button asChild size="sm" variant="outline" className="w-full">
            <a href={`/api/customer/orders/${order.id}/invoice`}><FileText className="mr-2 size-4" />Download invoice</a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function OrderStatus({ stage }: { stage: string }) {
  const label = stage === "PRODUCTION"
    ? "In production"
    : stage === "COMPLETED"
      ? "Complete"
      : stage === "QUOTE"
        ? "Quote"
        : formatStatus(stage);
  return <Badge variant="outline" className="font-normal">{label}</Badge>;
}

function formatOrderTotal(order: OrderRow) {
  return order.currency === "GBP"
    ? formatGbp(Number(order.total_amount))
    : `${order.currency} ${Number(order.total_amount).toFixed(2)}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatStatus(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-9 sm:px-8 sm:py-12 lg:px-12">
        <Suspense fallback={<PageLoadingSkeleton kind="dashboard" />}>
          <DashboardContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
