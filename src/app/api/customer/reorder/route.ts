import { createClient } from "@/lib/supabase/server";
import { sameOrigin } from "@/lib/api-auth";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to reorder a saved design." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const savedDesignId = body && typeof body === "object" ? (body as { savedDesignId?: unknown }).savedDesignId : null;
  if (typeof savedDesignId !== "string" || !/^[0-9a-f-]{36}$/i.test(savedDesignId)) return Response.json({ error: "A valid saved design is required." }, { status: 400 });
  const { data: source, error } = await supabase.from("saved_designs").select("*").eq("id", savedDesignId).eq("user_id", user.id).maybeSingle();
  if (error || !source) return Response.json({ error: "Saved design not found." }, { status: 404 });
  const { data: product } = await supabase.from("products").select("slug,is_active").eq("id", source.product_id).maybeSingle();
  if (!product?.is_active) return Response.json({ error: "This product is no longer available for reorder." }, { status: 409 });
  const { data: clone, error: cloneError } = await supabase.from("saved_designs").insert({
    user_id: user.id, product_id: source.product_id, template_id: source.template_id,
    name: `${source.name} (Reorder)`, configuration: source.configuration, design_state: source.design_state,
    uploaded_artwork_path: source.uploaded_artwork_path, uploaded_artwork_type: source.uploaded_artwork_type,
    csv_data_path: source.csv_data_path, csv_row_count: source.csv_row_count, preview_url: source.preview_url,
    readiness_score: source.readiness_score,
  }).select("id").single();
  if (cloneError || !clone) return Response.json({ error: "Could not prepare this design for reorder." }, { status: 500 });
  return Response.json({ savedDesignId: clone.id, productSlug: product.slug });
}
