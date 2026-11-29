import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { sendOrderEmail } from "@/lib/email";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || !actor.profile) return Response.json({ error: "Sign in before responding to a proof." }, { status: 401 });
  if (actor.profile.role !== "customer") return Response.json({ error: "Only the order customer can respond to this proof." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Request must be valid JSON." }, { status: 400 }); }
  const value = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const proofId = typeof value.proofId === "string" ? value.proofId : "";
  const action = value.action === "approved" || value.action === "changes_requested" ? value.action : "";
  const notes = typeof value.notes === "string" ? value.notes.slice(0, 2000) : null;
  if (!/^[0-9a-f-]{36}$/i.test(proofId) || !action) return Response.json({ error: "Choose a valid proof and response." }, { status: 400 });

  const { data: proof } = await actor.supabase.from("proof_versions").select("order_id").eq("id", proofId).maybeSingle();
  if (!proof) return Response.json({ error: "Proof not found." }, { status: 404 });
  const { error } = await actor.supabase.rpc("respond_to_proof", { p_proof_id: proofId, p_action: action, p_notes: notes });
  if (error) return Response.json({ error: error.message }, { status: 409 });
  const orderId = (proof as { order_id: string }).order_id;
  const email = sendOrderEmail({
    orderId,
    event: "proof_update",
    subject: action === "approved" ? "Your proof has been approved" : "Your proof change request was received",
    message: action === "approved" ? "Thank you. Your approved proof is cleared for production." : `Your change request was recorded: ${notes ?? ""}`,
  }).catch((error: unknown) => console.error("Proof notification could not be logged", error));
  await email;
  return Response.json({ success: true });
}
