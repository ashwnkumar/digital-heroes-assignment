import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const body = input as { type?: unknown; id?: unknown; values?: unknown };
  if (!body || typeof body.type !== "string" || typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id) || !body.values || typeof body.values !== "object" || Array.isArray(body.values)) return Response.json({ error: "Invalid management request." }, { status: 400 });
  const values = body.values as Record<string, unknown>;
  let table: "profiles" | "products" | "templates";
  let updates: Record<string, unknown>;
  if (body.type === "profile") {
    table = "profiles";
    if (!(values.role === "admin" || values.role === "customer")) return Response.json({ error: "Invalid account role." }, { status: 400 });
    updates = { role: values.role, updated_at: new Date().toISOString() };
  } else if (body.type === "product" || body.type === "template") {
    table = body.type === "product" ? "products" : "templates";
    if (typeof values.is_active !== "boolean" || typeof values.name !== "string" || !values.name.trim() || values.name.trim().length > 120) return Response.json({ error: "Provide a name and active state." }, { status: 400 });
    updates = { name: values.name.trim(), is_active: values.is_active };
    if (body.type === "product") updates.updated_at = new Date().toISOString();
  } else if (body.type === "order") {
    const archive = values.is_archived;
    if (typeof archive !== "boolean") return Response.json({ error: "Invalid archive state." }, { status: 400 });
    const admin = createAdminClient();
    const { data, error } = await admin.from("orders").update({ is_archived: archive }).eq("id", body.id).eq("pipeline_stage", "COMPLETED").select("id").maybeSingle();
    if (error || !data) return Response.json({ error: "Only completed orders can be archived." }, { status: 409 });
    return Response.json({ success: true });
  } else return Response.json({ error: "Unsupported record type." }, { status: 400 });
  if (body.type === "profile" && body.id === actor.user.id && values.role !== "admin") return Response.json({ error: "You cannot remove your own administrator access." }, { status: 409 });
  const admin = createAdminClient();
  const { error } = await admin.from(table).update(updates).eq("id", body.id);
  if (error) return Response.json({ error: "Could not save the management change." }, { status: 500 });
  return Response.json({ success: true });
}
