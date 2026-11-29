import { createAdminClient } from "@/lib/supabase/admin";

export type OrderEmailEvent = "order_confirmation" | "proof_update" | "pipeline_update" | "job_completed";

export async function sendOrderEmail(input: {
  orderId: string;
  event: OrderEmailEvent;
  subject: string;
  message: string;
  dedupeKey?: string;
}) {
  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from("orders")
    .select("id, order_number, user_id, profiles(email)")
    .eq("id", input.orderId)
    .maybeSingle();
  if (orderError || !order) throw new Error("Could not load the order recipient for email.");

  const relation = (order as unknown as { profiles?: { email?: string } | { email?: string }[] }).profiles;
  const recipient = Array.isArray(relation) ? relation[0]?.email : relation?.email;
  if (!recipient) throw new Error("The customer has no email address on their profile.");

  const dedupeKey = input.event === "proof_update" ? null : input.event === "pipeline_update" ? input.dedupeKey ?? null : `${input.orderId}:${input.event}`;
  const { data: log, error: logError } = await admin
    .from("email_logs")
    .upsert({
      dedupe_key: dedupeKey,
      order_id: input.orderId,
      recipient_email: recipient,
      event_type: input.event,
      subject: input.subject,
      status: "logged_fallback",
      payload: { order_number: (order as { order_number: string }).order_number, message: input.message },
    }, { onConflict: "dedupe_key", ignoreDuplicates: true })
    .select("id")
    .maybeSingle();
  if (logError) throw new Error("Could not persist the email audit record.");
  if (!log) return { status: "already_logged" as const };

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { status: "logged_fallback" as const };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: input.subject,
        text: `${input.message}\n\nOrder ${(order as { order_number: string }).order_number}`,
      }),
    });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok) throw new Error(result.message ?? `Resend returned HTTP ${response.status}.`);
    const { error: updateError } = await admin
      .from("email_logs")
      .update({ status: "sent", provider_message_id: result.id ?? null })
      .eq("id", log.id);
    if (updateError) throw new Error("Resend sent the email, but the email log could not be updated.");
    return { status: "sent" as const };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resend request failed.";
    await admin.from("email_logs").update({ status: "failed", payload: { message: input.message, error: message } }).eq("id", log.id);
    return { status: "failed" as const, error: message };
  }
}
