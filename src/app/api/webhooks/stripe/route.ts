import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { sendOrderEmail } from "@/lib/email";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !webhookSecret || !process.env.STRIPE_SECRET_KEY) {
    return Response.json(
      { error: "Stripe webhook configuration is incomplete." },
      { status: 503 }
    );
  }

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripeClient().webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.warn("Rejected Stripe webhook signature or payload", error);
    return Response.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return Response.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") {
    return Response.json({ received: true, paymentPending: true });
  }

  const orderId = session.metadata?.order_id;
  const shippingDetails = session.collected_information?.shipping_details;
  const address = shippingDetails?.address;
  if (
    !orderId ||
    !address ||
    address.country !== "IN" ||
    !address.state ||
    !address.postal_code ||
    !session.amount_total ||
    !session.currency
  ) {
    console.error("Paid checkout session is missing required India order data", {
      sessionId: session.id,
      orderId,
    });
    return Response.json(
      { error: "Paid checkout session is missing required order data." },
      { status: 500 }
    );
  }

  const shippingAddress = {
    name: shippingDetails?.name ?? session.customer_details?.name ?? null,
    phone: session.customer_details?.phone ?? null,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    postal_code: address.postal_code,
    country: address.country,
  };
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  const admin = createAdminClient();
  const { error } = await admin.rpc("finalize_stripe_checkout", {
    p_order_id: orderId,
    p_stripe_session_id: session.id,
    p_payment_intent_id: paymentIntentId,
    p_amount_total: session.amount_total,
    p_currency: session.currency,
    p_shipping_address: shippingAddress,
  });

  if (error) {
    console.error("Could not finalize paid Stripe checkout", {
      orderId,
      sessionId: session.id,
      error,
    });
    return Response.json({ error: "Could not record paid order." }, { status: 500 });
  }

  try {
    await sendOrderEmail({
      orderId,
      event: "order_confirmation",
      subject: "Your Digital Heroes order is confirmed",
      message: "Your payment was received. We will prepare a proof for your review before production begins.",
    });
  } catch (emailError) {
    console.error("Order confirmation email could not be logged", emailError);
  }

  return Response.json({ received: true });
}
