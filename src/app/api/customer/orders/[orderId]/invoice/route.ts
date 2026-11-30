import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const [{ data: order }, { data: items }, { data: profile }] = await Promise.all([
    supabase.from("orders").select("id,order_number,created_at,payment_status,subtotal_amount,discount_amount,vat_amount,vat_rate,shipping_amount,total_amount,currency,shipping_address").eq("id", orderId).eq("user_id", user.id).maybeSingle(),
    supabase.from("order_items").select("product_name,configuration,unit_price,line_total").eq("order_id", orderId),
    supabase.from("profiles").select("full_name,company_name,email").eq("id", user.id).maybeSingle(),
  ]);
  if (!order || order.payment_status !== "paid") return new Response("Paid order not found", { status: 404 });
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.08, 0.09, 0.1); const muted = rgb(0.38, 0.4, 0.42); const accent = rgb(0.82, 0.28, 0.11);
  const draw = (text: string, x: number, y: number, size = 11, font = regular, color = ink) => page.drawText(text, { x, y, size, font, color, maxWidth: 500 });
  draw("PRINT HOUSE CO.", 48, 782, 12, bold, accent); draw("VAT INVOICE / RECEIPT", 48, 744, 23, bold);
  draw(`Invoice: ${order.order_number}`, 48, 713, 11, bold); draw(`Date: ${new Date(order.created_at).toLocaleDateString("en-GB")}`, 48, 695, 10, regular, muted); draw(`Payment status: ${order.payment_status}`, 48, 677, 10, regular, muted);
  draw("BILLED TO", 48, 635, 9, bold, muted); draw(profile?.company_name || profile?.full_name || profile?.email || user.email || "Customer", 48, 617, 11, bold); draw(profile?.email || user.email || "", 48, 599, 10, regular, muted);
  draw("ITEM", 48, 554, 9, bold, muted); draw("QTY", 380, 554, 9, bold, muted); draw("LINE TOTAL", 460, 554, 9, bold, muted);
  page.drawLine({ start: { x: 48, y: 545 }, end: { x: 547, y: 545 }, thickness: 1, color: rgb(0.82, 0.83, 0.84) });
  let y = 520;
  for (const item of items ?? []) {
    const config = item.configuration && typeof item.configuration === "object" ? item.configuration as Record<string, unknown> : {};
    draw(String(item.product_name).slice(0, 42), 48, y, 10, bold);
    draw(`${String(config.width_mm ?? "-")} x ${String(config.height_mm ?? "-")} mm`, 48, y - 16, 9, regular, muted);
    draw(String(config.quantity ?? "-"), 380, y, 10); draw(`${order.currency} ${Number(item.line_total).toFixed(2)}`, 460, y, 10); y -= 52;
  }
  y = Math.min(y - 15, 310);
  page.drawLine({ start: { x: 330, y: y + 10 }, end: { x: 547, y: y + 10 }, thickness: 1, color: rgb(0.82, 0.83, 0.84) });
  draw("Subtotal", 350, y - 8, 10, regular, muted); draw(`${order.currency} ${Number(order.subtotal_amount).toFixed(2)}`, 460, y - 8, 10);
  draw("Discount", 350, y - 28, 10, regular, muted); draw(`-${order.currency} ${Number(order.discount_amount).toFixed(2)}`, 460, y - 28, 10);
  draw(`VAT (${(Number(order.vat_rate) * 100).toFixed(0)}%)`, 350, y - 48, 10, regular, muted); draw(`${order.currency} ${Number(order.vat_amount).toFixed(2)}`, 460, y - 48, 10);
  draw("Shipping", 350, y - 68, 10, regular, muted); draw(`${order.currency} ${Number(order.shipping_amount).toFixed(2)}`, 460, y - 68, 10);
  draw("Total paid", 350, y - 98, 12, bold); draw(`${order.currency} ${Number(order.total_amount).toFixed(2)}`, 460, y - 98, 12, bold);
  draw("Thank you for your order.", 48, 72, 10, regular, muted);
  const bytes = await pdf.save();
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${order.order_number}-invoice.pdf"`, "Cache-Control": "private, no-store" } });
}
