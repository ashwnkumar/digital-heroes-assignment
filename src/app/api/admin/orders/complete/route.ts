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
  const { data: order, error: orderError } = await admin.from("orders").select("pipeline_stage,payment_status").eq("id", orderId).maybeSingle();
  if (orderError || !order) return Response.json({ error: "Order not found." }, { status: 404 });
  const currentOrder = order as { pipeline_stage: string; payment_status: string };
  if (currentOrder.pipeline_stage === "COMPLETED") return Response.json({ success: true, alreadyCompleted: true });
  if (currentOrder.pipeline_stage !== "PRODUCTION" || currentOrder.payment_status !== "paid") {
    return Response.json({ error: "The order must be paid and in production before it can be completed." }, { status: 409 });
  }
  const { data: approvedProofs } = await admin.from("proof_versions").select("id").eq("order_id", orderId).eq("status", "approved");
  const approvedProofIds = (approvedProofs ?? []).map((row) => (row as { id: string }).id);
  const { data: outputs } = approvedProofIds.length
    ? await admin.from("production_files").select("id,is_unlocked").in("proof_version_id", approvedProofIds)
    : { data: [] };
  if (!approvedProofIds.length || !outputs?.length || outputs.some((row) => !(row as { is_unlocked: boolean }).is_unlocked)) {
    return Response.json({ error: "An approved proof and unlocked production bundle are required before completion." }, { status: 409 });
  }
  const { data: updatedOrder, error: updateError } = await admin.from("orders").update({ pipeline_stage: "COMPLETED", updated_at: new Date().toISOString() }).eq("id", orderId).eq("pipeline_stage", "PRODUCTION").eq("payment_status", "paid").select("id").maybeSingle();
  if (updateError) return Response.json({ error: "Could not mark the order complete." }, { status: 500 });
  if (!updatedOrder) {
    const { data: latestOrder } = await admin.from("orders").select("pipeline_stage").eq("id", orderId).maybeSingle();
    if ((latestOrder as { pipeline_stage: string } | null)?.pipeline_stage === "COMPLETED") return Response.json({ success: true, alreadyCompleted: true });
    return Response.json({ error: "The order changed while it was being completed. Refresh the jobs list and try again." }, { status: 409 });
  }
  try {
    await sendOrderEmail({ orderId, event: "job_completed", subject: "Your Print House Co. order is complete", message: "Your print order is complete." });
  } catch (mailError) {
    console.error("Completion email could not be logged", mailError);
  }
  return Response.json({ success: true });
}
