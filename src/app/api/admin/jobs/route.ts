import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/email";

const stages = ["QUOTE", "ORDER", "ARTWORK", "PROOF", "PRODUCTION", "COMPLETED"] as const;

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const data = body as { orderId?: unknown; pipelineStage?: unknown };
  if (typeof data.orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(data.orderId) || typeof data.pipelineStage !== "string" || !stages.includes(data.pipelineStage as typeof stages[number])) return Response.json({ error: "Choose a valid order and pipeline stage." }, { status: 400 });
  if (data.pipelineStage === "COMPLETED") return Response.json({ error: "Use Mark complete after production files are unlocked." }, { status: 409 });
  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id,payment_status,pipeline_stage").eq("id", data.orderId).maybeSingle();
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  const currentIndex = stages.indexOf(order.pipeline_stage as typeof stages[number]);
  const nextIndex = stages.indexOf(data.pipelineStage as typeof stages[number]);
  if (nextIndex !== currentIndex + 1) return Response.json({ error: "Advance the job one pipeline stage at a time." }, { status: 409 });
  if (["PROOF", "PRODUCTION"].includes(data.pipelineStage) && order.payment_status !== "paid") return Response.json({ error: "Only paid orders can enter proof or production." }, { status: 409 });
  if (data.pipelineStage === "PRODUCTION") {
    const { data: approved } = await admin.from("proof_versions").select("id").eq("order_id", data.orderId).eq("status", "approved").limit(1).maybeSingle();
    if (!approved) return Response.json({ error: "An approved proof is required before production." }, { status: 409 });
  }
  const { error } = await admin.from("orders").update({ pipeline_stage: data.pipelineStage, updated_at: new Date().toISOString() }).eq("id", data.orderId);
  if (error) return Response.json({ error: "Could not update the order stage." }, { status: 500 });
  await sendOrderEmail({ orderId: data.orderId, event: "pipeline_update", dedupeKey: `${data.orderId}:stage:${data.pipelineStage}`, subject: `Your Digital Heroes order moved to ${data.pipelineStage}`, message: `Your order status is now ${data.pipelineStage.replaceAll("_", " ")}.` }).catch((mailError) => console.error("Pipeline notification could not be logged", mailError));
  return Response.json({ success: true });
}
