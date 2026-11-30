import { getApiActor } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages, fetchRowsByIdBatches } from "@/lib/supabase/fetch-all-pages";

const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export async function GET(request: Request) {
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  const admin = createAdminClient();
  let orders: { id: string; order_number: string; user_id: string; created_at: string; currency: string; subtotal_amount: number; discount_amount: number; vat_rate: number; vat_amount: number; shipping_amount: number; total_amount: number; xero_export_payload: unknown }[];
  try {
    orders = await fetchAllPages((from, to) => admin.from("orders").select("id,order_number,user_id,created_at,currency,subtotal_amount,discount_amount,vat_rate,vat_amount,shipping_amount,total_amount,xero_export_payload").eq("payment_status", "paid").order("created_at", { ascending: false }).order("id").range(from, to));
  } catch {
    return Response.json({ error: "Could not load paid orders for export." }, { status: 500 });
  }
  const format = new URL(request.url).searchParams.get("format") ?? "csv";
  if (format === "json") {
    return new Response(JSON.stringify(orders.map((order) => ({ ...order.xero_export_payload as Record<string, unknown>, OrderNumber: order.order_number, Date: order.created_at, CurrencyCode: order.currency, Subtotal: order.subtotal_amount, Discount: order.discount_amount, VatRate: order.vat_rate, VatAmount: order.vat_amount, ShippingAmount: order.shipping_amount, Total: order.total_amount })), null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": "attachment; filename=digital-heroes-xero-export.json" } });
  }
  const orderIds = orders.map((order) => order.id);
  const userIds = [...new Set(orders.map((order) => order.user_id))];
  let items: { order_id: string; product_id: string; product_name: string; configuration: unknown; unit_price: number; line_total: number }[];
  let profiles: { id: string; full_name: string | null; company_name: string | null; email: string }[];
  try {
    [items, profiles] = await Promise.all([
      fetchRowsByIdBatches(orderIds, (batch, from, to) => admin.from("order_items").select("order_id,product_id,product_name,configuration,unit_price,line_total").in("order_id", batch).order("order_id").order("id").range(from, to)),
      fetchRowsByIdBatches(userIds, (batch, from, to) => admin.from("profiles").select("id,full_name,company_name,email").in("id", batch).order("id").range(from, to)),
    ]);
  } catch {
    return Response.json({ error: "Could not load order details for export." }, { status: 500 });
  }
  const productIds = [...new Set(items.map((item) => item.product_id))];
  const products = await fetchRowsByIdBatches(productIds, (batch, from, to) => admin.from("products").select("id,xero_account_code").in("id", batch).order("id").range(from, to));
  const accountByProduct = new Map(products.map((product) => [product.id, product.xero_account_code]));
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const rows = [["InvoiceNumber", "Date", "Contact", "Email", "Currency", "Description", "Quantity", "UnitAmount", "LineAmount", "AccountCode", "VatRate", "VatAmount", "ShippingAmount", "InvoiceTotal"]];
  for (const item of items) {
    const order = orderById.get(item.order_id); if (!order) continue;
    const profile = profileById.get(order.user_id);
    const config = item.configuration && typeof item.configuration === "object" ? item.configuration as Record<string, unknown> : {};
    rows.push([order.order_number, order.created_at, profile?.company_name || profile?.full_name || "Customer", profile?.email, order.currency, item.product_name, config.quantity, item.unit_price, item.line_total, accountByProduct.get(item.product_id) ?? "", order.vat_rate, order.vat_amount, order.shipping_amount, order.total_amount].map(csvCell));
  }
  const csv = rows.map((row) => Array.isArray(row) ? row.join(",") : row).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=digital-heroes-xero-export.csv" } });
}
