import { getApiActor, sameOrigin } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateProductionBundle, type PrintItem, type PrintProof } from "@/lib/print-engine";
import type { PrintTemplate, Product } from "@/types/database";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Request must be valid JSON." }, { status: 400 }); }
  const proofId = body && typeof body === "object" && typeof (body as Record<string, unknown>).proofId === "string" ? (body as Record<string, string>).proofId : "";
  if (!/^[0-9a-f-]{36}$/i.test(proofId)) return Response.json({ error: "A valid approved proof ID is required." }, { status: 400 });
  const admin = createAdminClient();
  const { data: proofData } = await admin.from("proof_versions").select("*").eq("id", proofId).maybeSingle();
  if (!proofData) return Response.json({ error: "Proof not found." }, { status: 404 });
  const proof = proofData as unknown as PrintProof & { order_id: string; order_item_id: string };
  if (proof.status !== "approved") return Response.json({ error: "Production files are locked until the proof is approved." }, { status: 409 });
  const [{ data: orderData }, { data: itemData }] = await Promise.all([
    admin.from("orders").select("id,order_number,payment_status").eq("id", proof.order_id).maybeSingle(),
    admin.from("order_items").select("*").eq("id", proof.order_item_id).maybeSingle(),
  ]);
  if (!orderData || (orderData as { payment_status: string }).payment_status !== "paid" || !itemData) return Response.json({ error: "Paid order data is required to generate output." }, { status: 409 });
  const item = itemData as unknown as PrintItem;
  const [{ data: productData }, { data: templateData }] = await Promise.all([
    admin.from("products").select("*").eq("id", item.product_id).maybeSingle(),
    item.template_id ? admin.from("templates").select("*").eq("id", item.template_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!productData) return Response.json({ error: "Product settings were not found." }, { status: 409 });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: Record<string, unknown>) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      void (async () => {
        try {
          const result = await generateProductionBundle({
            orderId: proof.order_id,
            item,
            proof,
            product: productData as Product,
            template: templateData as PrintTemplate | null,
            downloadStorageFile: async (path) => {
              const { data, error } = await admin.storage.from("artwork-uploads").download(path);
              if (error || !data) throw new Error(`Could not load production source: ${error?.message ?? "not found"}`);
              return Buffer.from(await data.arrayBuffer());
            },
            onProgress: (progress) => send({ type: "progress", ...progress }),
          });
          const bundlePath = `${proof.order_id}/${result.folderName}/${result.folderName}.zip`;
          const fileRows = result.outputs.map((output) => ({
            order_id: proof.order_id,
            order_item_id: proof.order_item_id,
            proof_version_id: proof.id,
            output_folder: result.folderName,
            file_name: output.fileName,
            file_type: output.fileType,
            storage_path: `${proof.order_id}/${result.folderName}/${output.fileName}`,
            dpi: (productData as Product).dpi,
            bleed_mm: (productData as Product).bleed_mm,
            row_index: output.rowIndex,
            is_unlocked: false,
          }));
          const totalUploads = result.outputs.length + 1;
          send({ type: "progress", phase: "upload", completed: 0, total: totalUploads });
          for (const [index, output] of result.outputs.entries()) {
            const { error } = await admin.storage.from("production-outputs").upload(`${proof.order_id}/${result.folderName}/${output.fileName}`, output.bytes, { upsert: true });
            if (error) throw new Error(`Could not store ${output.fileName}: ${error.message}`);
            send({ type: "progress", phase: "upload", completed: index + 1, total: totalUploads });
          }
          const { error: bundleError } = await admin.storage.from("production-outputs").upload(bundlePath, result.zipBytes, { contentType: "application/zip", upsert: true });
          if (bundleError) throw new Error(`Could not store output bundle: ${bundleError.message}`);
          send({ type: "progress", phase: "upload", completed: totalUploads, total: totalUploads });
          fileRows.push({
            order_id: proof.order_id, order_item_id: proof.order_item_id, proof_version_id: proof.id,
            output_folder: result.folderName, file_name: result.downloadFileName, file_type: "bundle",
            storage_path: bundlePath, dpi: (productData as Product).dpi, bleed_mm: (productData as Product).bleed_mm,
            row_index: null, is_unlocked: false,
          });
          const { error: insertError } = await admin.from("production_files").insert(fileRows);
          if (insertError) throw new Error(`Could not record generated files: ${insertError.message}`);
          send({ type: "progress", phase: "unlock" });
          const { error: unlockError } = await admin.rpc("set_production_files_unlocked", { p_proof_id: proof.id, p_unlocked: true });
          if (unlockError) throw new Error(`Files were generated but the approval gate could not unlock them: ${unlockError.message}`);
          const { data: signed } = await admin.storage.from("production-outputs").createSignedUrl(bundlePath, 60 * 10, { download: result.downloadFileName });
          if (!signed?.signedUrl) throw new Error("Files were generated, but a download link could not be created.");
          send({ type: "done", data: { success: true, folderName: result.folderName, downloadFileName: result.downloadFileName, fileCount: result.outputs.length, downloadUrl: signed.signedUrl } });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not generate print output.";
          send({ type: "error", error: message });
        } finally {
          controller.close();
        }
      })();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
