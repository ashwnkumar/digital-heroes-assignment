import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/email";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Request must be valid JSON." }, { status: 400 }); }
  const orderId = body && typeof body === "object" && typeof (body as Record<string, unknown>).orderId === "string" ? (body as Record<string, string>).orderId : "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return Response.json({ error: "A valid order ID is required." }, { status: 400 });
  const admin = createAdminClient();
  const { data: approved } = await admin.from("proof_versions").select("id").eq("order_id", orderId).eq("status", "approved").limit(1).maybeSingle();
  const { data: outputs } = await admin.from("production_files").select("id,is_unlocked").eq("order_id", orderId);
  if (!approved || !outputs?.length || outputs.some((row) => !(row as { is_unlocked: boolean }).is_unlocked)) {
    return Response.json({ error: "An approved proof and unlocked production bundle are required before completion." }, { status: 409 });
  }
  const { error } = await admin.from("orders").update({ pipeline_stage: "COMPLETED", updated_at: new Date().toISOString() }).eq("id", orderId).eq("payment_status", "paid");
  if (error) return Response.json({ error: "Could not mark the order complete." }, { status: 500 });
  try {
    await sendOrderEmail({ orderId, event: "job_completed", subject: "Your Digital Heroes order is complete", message: "Your print job has been marked complete." });
  } catch (mailError) {
    console.error("Completion email could not be logged", mailError);
  }
  return Response.json({ success: true });
}
