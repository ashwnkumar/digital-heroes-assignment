import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/email";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Request must be valid JSON." }, { status: 400 }); }
  const data = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const orderItemId = typeof data.orderItemId === "string" ? data.orderItemId : "";
  const notes = typeof data.notes === "string" ? data.notes.slice(0, 2000) : null;
  const submittedSnapshot = data.snapshotJson;
  if (submittedSnapshot !== undefined && (!submittedSnapshot || typeof submittedSnapshot !== "object" || Array.isArray(submittedSnapshot) || JSON.stringify(submittedSnapshot).length > 100_000)) {
    return Response.json({ error: "Updated proof artwork data must be a JSON object under 100 KB." }, { status: 400 });
  }
  if (!/^[0-9a-f-]{36}$/i.test(orderItemId)) return Response.json({ error: "A valid order item ID is required." }, { status: 400 });
  const admin = createAdminClient();
  const { data: item, error: itemError } = await admin.from("order_items").select("id,order_id,design_state,configuration,uploaded_artwork_path,uploaded_artwork_type").eq("id", orderItemId).maybeSingle();
  if (itemError || !item) return Response.json({ error: "Order item was not found." }, { status: 404 });
  const orderItem = item as unknown as { order_id: string; configuration: unknown; design_state: unknown; uploaded_artwork_path: string | null; uploaded_artwork_type: string | null };
  const { data: proofId, error } = await admin.rpc("issue_proof_version", {
    p_order_item_id: orderItemId,
    p_snapshot_json: submittedSnapshot ?? { configuration: orderItem.configuration, design_state: orderItem.design_state, uploaded_artwork_path: orderItem.uploaded_artwork_path, uploaded_artwork_type: orderItem.uploaded_artwork_type },
    p_actor_id: actor.user.id,
    p_actor_email: actor.user.email ?? "admin",
    p_notes: notes,
  });
  if (error) return Response.json({ error: error.message }, { status: 409 });
  void sendOrderEmail({ orderId: orderItem.order_id, event: "proof_update", subject: "A new proof is ready for review", message: "A revised proof has been issued. Sign in to your Digital Heroes account to review it." }).catch((mailError: unknown) => console.error("Proof email could not be logged", mailError));
  return Response.json({ success: true, proofId: proofId as string });
}
