import { getApiActor } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const actor = await getApiActor();
  if (!actor.user || actor.profile?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  const fileId = new URL(request.url).searchParams.get("fileId");
  if (!fileId || !/^[0-9a-f-]{36}$/i.test(fileId)) return Response.json({ error: "Valid production file ID required." }, { status: 400 });
  const admin = createAdminClient();
  const { data: file } = await admin.from("production_files").select("id,storage_path,file_name,is_unlocked,proof_version_id").eq("id", fileId).maybeSingle();
  if (!file) return Response.json({ error: "Production file not found." }, { status: 404 });
  if (!file.is_unlocked) return Response.json({ error: "This file is locked until its proof is approved." }, { status: 409 });
  const { data: proof } = await admin.from("proof_versions").select("status").eq("id", file.proof_version_id).maybeSingle();
  if (proof?.status !== "approved") return Response.json({ error: "This file is not linked to an approved proof." }, { status: 409 });
  const { data: signed, error } = await admin.storage.from("production-outputs").createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !signed?.signedUrl) return Response.json({ error: "Could not create a download link." }, { status: 500 });
  return Response.json({ url: signed.signedUrl });
}
