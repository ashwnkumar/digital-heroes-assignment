import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createCheckoutQuote, rupeesToPaise, CheckoutValidationError } from "@/lib/checkout";
import { getStripeClient } from "@/lib/stripe";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import type { Product } from "@/types/database";

interface SavedDesignRecord {
  id: string;
  user_id: string;
  product_id: string;
  configuration: unknown;
}

interface CheckoutRequest {
  savedDesignId: string;
}

export async function POST(request: Request) {
  if (!hasSupabaseEnv()) {
    return Response.json(
      { error: "Supabase is not configured for checkout." },
      { status: 503 }
    );
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    return Response.json(
      { error: "Stripe test-mode checkout is not configured." },
      { status: 503 }
    );
  }
  if (
    !process.env.SUPABASE_SERVICE_ROLE_KEY &&
    !process.env.SUPABASE_SECRET_KEY
  ) {
    return Response.json(
      { error: "Server-side Supabase checkout access is not configured." },
      { status: 503 }
    );
  }

  const appUrl = getAppUrl();
  if (!appUrl) {
    return Response.json(
      { error: "NEXT_PUBLIC_APP_URL must be a valid application URL." },
      { status: 503 }
    );
  }

  const origin = request.headers.get("origin");
  if (!origin || !isSameOrigin(origin, appUrl.origin)) {
    return Response.json({ error: "Invalid checkout request origin." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return Response.json({ error: "Checkout request is too large." }, { status: 413 });
  }

  const bodyText = await request.text();
  if (new TextEncoder().encode(bodyText).byteLength > 4096) {
    return Response.json({ error: "Checkout request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return Response.json({ error: "Checkout request must be valid JSON." }, { status: 400 });
  }

  const savedDesignId = readSavedDesignId(body);
  if (!savedDesignId) {
    return Response.json({ error: "A saved design ID is required." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not authenticate checkout request", { error: authError });
    return Response.json({ error: "Could not verify your account." }, { status: 401 });
  }
  if (!user) {
    return Response.json({ error: "Sign in before starting checkout." }, { status: 401 });
  }
  if (!user.email) {
    return Response.json(
      { error: "Add an email address to your account before checkout." },
      { status: 400 }
    );
  }

  const { data: savedDesignData, error: savedDesignError } = await supabase
    .from("saved_designs")
    .select("*")
    .eq("id", savedDesignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (savedDesignError) {
    console.error("Could not load saved design for checkout", {
      savedDesignId,
      userId: user.id,
      error: savedDesignError,
    });
    return Response.json({ error: "Could not load the saved design." }, { status: 500 });
  }
  if (!savedDesignData) {
    return Response.json(
      { error: "That saved design was not found in your account." },
      { status: 404 }
    );
  }

  const savedDesign = savedDesignData as SavedDesignRecord;
  const { data: productData, error: productError } = await supabase
    .from("products")
    .select("*")
    .eq("id", savedDesign.product_id)
    .eq("is_active", true)
    .maybeSingle();

  if (productError) {
    console.error("Could not load product for checkout", {
      savedDesignId,
      productId: savedDesign.product_id,
      error: productError,
    });
    return Response.json({ error: "Could not load product pricing." }, { status: 500 });
  }
  if (!productData) {
    return Response.json({ error: "This product is no longer available." }, { status: 409 });
  }

  const product = productData as Product;
  let quote;
  try {
    quote = createCheckoutQuote(product, savedDesign.configuration);
  } catch (error) {
    if (error instanceof CheckoutValidationError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }

  const admin = createAdminClient();
  const stripe = getStripeClient();
  const orderId = randomUUID();
  const successUrl = `${appUrl.origin}/checkout/success?order_id=${orderId}&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = new URL(`/design/${product.slug}`, appUrl);
  cancelUrl.searchParams.set("w", String(quote.widthMm));
  cancelUrl.searchParams.set("h", String(quote.heightMm));
  cancelUrl.searchParams.set("qty", String(quote.quantity));
  cancelUrl.searchParams.set("mat", quote.materialId);
  cancelUrl.searchParams.set("checkout", "cancelled");

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: user.email,
      client_reference_id: orderId,
      metadata: { order_id: orderId },
      billing_address_collection: "required",
      shipping_address_collection: { allowed_countries: ["IN"] },
      phone_number_collection: { enabled: true },
      line_items: [
        {
          price_data: {
            currency: "inr",
            unit_amount: rupeesToPaise(quote.productTotal),
            product_data: {
              name: product.name,
              description: `${quote.widthMm} × ${quote.heightMm} mm · ${quote.quantity} units · includes ${(quote.gstRate * 100).toFixed(0)}% demo GST`,
            },
          },
          quantity: 1,
        },
      ],
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            fixed_amount: {
              amount: rupeesToPaise(quote.shippingAmount),
              currency: "inr",
            },
            display_name: "Domestic delivery · India",
          },
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl.toString(),
    });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe could not create a checkout session", {
        userId: user.id,
        error: error.message,
      });
      return Response.json(
        { error: "Stripe could not start checkout. Check the test-mode configuration." },
        { status: 502 }
      );
    }
    throw error;
  }

  if (!session.url) {
    return Response.json(
      { error: "Stripe returned a checkout session without a redirect URL." },
      { status: 502 }
    );
  }

  const { error: orderError } = await admin.rpc("create_pending_checkout_order", {
    p_order_id: orderId,
    p_user_id: user.id,
    p_saved_design_id: savedDesign.id,
    p_stripe_session_id: session.id,
    p_subtotal_amount: quote.subtotalAmount,
    p_discount_amount: quote.discountAmount,
    p_gst_rate: quote.gstRate,
    p_gst_amount: quote.gstAmount,
    p_shipping_amount: quote.shippingAmount,
    p_total_amount: quote.totalAmount,
    p_unit_price: quote.unitPrice,
    p_discount_pct: quote.discountPct,
  });

  if (orderError) {
    console.error("Could not persist pending checkout order", {
      orderId,
      userId: user.id,
      error: orderError,
    });
    try {
      await stripe.checkout.sessions.expire(session.id);
    } catch (error) {
      if (error instanceof Stripe.errors.StripeError) {
        console.error("Could not expire checkout session after order persistence failed", {
          orderId,
          sessionId: session.id,
          error: error.message,
        });
      } else {
        throw error;
      }
    }
    if (orderError.code === "PGRST202" || orderError.code === "42883") {
      return Response.json(
        {
          error:
            "Apply supabase/migrations/0005_inr_checkout.sql before starting checkout.",
        },
        { status: 503 }
      );
    }
    return Response.json(
      { error: "Could not save your order. The checkout session was cancelled." },
      { status: 500 }
    );
  }

  return Response.json({ url: session.url });
}

function readSavedDesignId(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const savedDesignId = (value as Partial<CheckoutRequest>).savedDesignId;
  return typeof savedDesignId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      savedDesignId
    )
    ? savedDesignId
    : null;
}

function getAppUrl(): URL | null {
  const value = process.env.NEXT_PUBLIC_APP_URL;
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.hostname === "localhost" ? url : null;
  } catch {
    return null;
  }
}

function isSameOrigin(origin: string, expectedOrigin: string): boolean {
  try {
    return new URL(origin).origin === expectedOrigin;
  } catch {
    return false;
  }
}
