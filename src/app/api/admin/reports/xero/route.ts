import { getApiActor } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";

const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export async function GET(request: Request) {
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  const admin = createAdminClient();
  const { data: orders, error } = await admin.from("orders").select("id,order_number,user_id,created_at,currency,subtotal_amount,discount_amount,vat_rate,vat_amount,shipping_amount,total_amount,xero_export_payload").eq("payment_status", "paid").order("created_at", { ascending: false }).limit(5000);
  if (error) return Response.json({ error: "Could not load paid orders for export." }, { status: 500 });
  const format = new URL(request.url).searchParams.get("format") ?? "csv";
  if (format === "json") {
    return new Response(JSON.stringify((orders ?? []).map((order) => ({ ...order.xero_export_payload as Record<string, unknown>, OrderNumber: order.order_number, Date: order.created_at, CurrencyCode: order.currency, Subtotal: order.subtotal_amount, Discount: order.discount_amount, VatRate: order.vat_rate, VatAmount: order.vat_amount, ShippingAmount: order.shipping_amount, Total: order.total_amount })), null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": "attachment; filename=digital-heroes-xero-export.json" } });
  }
  const orderIds = (orders ?? []).map((order) => order.id);
  const userIds = [...new Set((orders ?? []).map((order) => order.user_id))];
  const [{ data: items }, { data: profiles }] = await Promise.all([
    orderIds.length ? admin.from("order_items").select("order_id,product_id,product_name,configuration,unit_price,line_total").in("order_id", orderIds) : Promise.resolve({ data: [] }),
    userIds.length ? admin.from("profiles").select("id,full_name,company_name,email").in("id", userIds) : Promise.resolve({ data: [] }),
  ]);
  const productIds = [...new Set((items ?? []).map((item) => item.product_id))];
  const { data: products } = productIds.length ? await admin.from("products").select("id,xero_account_code").in("id", productIds) : { data: [] };
  const accountByProduct = new Map((products ?? []).map((product) => [product.id, product.xero_account_code]));
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const orderById = new Map((orders ?? []).map((order) => [order.id, order]));
  const rows = [["InvoiceNumber", "Date", "Contact", "Email", "Currency", "Description", "Quantity", "UnitAmount", "LineAmount", "AccountCode", "VatRate", "VatAmount", "ShippingAmount", "InvoiceTotal"]];
  for (const item of items ?? []) {
    const order = orderById.get(item.order_id); if (!order) continue;
    const profile = profileById.get(order.user_id);
    const config = item.configuration && typeof item.configuration === "object" ? item.configuration as Record<string, unknown> : {};
    rows.push([order.order_number, order.created_at, profile?.company_name || profile?.full_name || "Customer", profile?.email, order.currency, item.product_name, config.quantity, item.unit_price, item.line_total, accountByProduct.get(item.product_id) ?? "", order.vat_rate, order.vat_amount, order.shipping_amount, order.total_amount].map(csvCell));
  }
  const csv = rows.map((row) => Array.isArray(row) ? row.join(",") : row).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=digital-heroes-xero-export.csv" } });
}
