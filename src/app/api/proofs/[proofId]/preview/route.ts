import { createAdminClient } from "@/lib/supabase/admin";
import { getApiActor } from "@/lib/api-auth";
import { generatePrintOutputs, type PrintItem, type PrintProof } from "@/lib/print-engine";
import type { PrintTemplate, Product } from "@/types/database";

export async function GET(_request: Request, context: RouteContext<"/api/proofs/[proofId]/preview">) {
  const { proofId } = await context.params;
  const actor = await getApiActor();
  if (!actor.user || !actor.profile) return Response.json({ error: "Sign in to view this proof." }, { status: 401 });
  const admin = createAdminClient();
  const { data: proofData } = await admin.from("proof_versions").select("*").eq("id", proofId).maybeSingle();
  if (!proofData) return Response.json({ error: "Proof not found." }, { status: 404 });
  const proofRow = proofData as unknown as PrintProof & { order_id: string; order_item_id: string; preview_path: string | null };
  const { data: orderData } = await admin.from("orders").select("id,user_id,order_number").eq("id", proofRow.order_id).maybeSingle();
  if (!orderData || (actor.profile.role !== "admin" && (orderData as { user_id: string }).user_id !== actor.user.id)) {
    return Response.json({ error: "You cannot view this proof." }, { status: 403 });
  }
  // Older previews could contain PNG bytes saved with a PDF/AI extension.
  // The generated proof preview is now consistently a PNG, so refresh those
  // stale cached objects instead of handing the browser a mismatched format.
  let path = proofRow.preview_path?.toLowerCase().endsWith(".png") ? proofRow.preview_path : null;
  if (!path) {
    const { data: itemData } = await admin.from("order_items").select("*").eq("id", proofRow.order_item_id).maybeSingle();
    if (!itemData) return Response.json({ error: "The order item for this proof is missing." }, { status: 404 });
    const item = itemData as unknown as PrintItem;
    const [{ data: productData }, { data: templateData }] = await Promise.all([
      admin.from("products").select("*").eq("id", item.product_id).maybeSingle(),
      item.template_id ? admin.from("templates").select("*").eq("id", item.template_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    if (!productData) return Response.json({ error: "The product settings for this proof are missing." }, { status: 409 });
    const outputs = await generatePrintOutputs({
      item,
      proof: { ...proofRow, status: "approved" },
      product: productData as Product,
      template: templateData as PrintTemplate | null,
      allowUnapproved: true,
      downloadStorageFile: async (storagePath) => {
        const { data, error } = await admin.storage.from("artwork-uploads").download(storagePath);
        if (error || !data) throw new Error(`Could not load artwork source: ${error?.message ?? "not found"}`);
        return Buffer.from(await data.arrayBuffer());
      },
    });
    const preview = outputs.find((output) => output.fileType === "png") ?? outputs[0];
    if (!preview) return Response.json({ error: "A proof preview could not be generated for this file." }, { status: 409 });
    const isPdf = preview.fileType === "pdf";
    const extension = isPdf ? "pdf" : "png";
    path = `${(orderData as { user_id: string }).user_id}/orders/${proofRow.order_id}/${proofRow.id}.${extension}`;
    const contentType = isPdf ? "application/pdf" : "image/png";
    const { error: uploadError } = await admin.storage.from("proof-previews").upload(path, preview.bytes, { contentType, upsert: true });
    if (uploadError) return Response.json({ error: `Could not store proof preview: ${uploadError.message}` }, { status: 500 });
    await admin.from("proof_versions").update({ preview_path: path }).eq("id", proofRow.id);
  }
  const { data: signed, error } = await admin.storage.from("proof-previews").createSignedUrl(path, 60 * 10);
  if (error || !signed) return Response.json({ error: "Could not create a preview link." }, { status: 500 });
  return Response.json({ url: signed.signedUrl, isPdf: path.endsWith(".pdf") });
}
