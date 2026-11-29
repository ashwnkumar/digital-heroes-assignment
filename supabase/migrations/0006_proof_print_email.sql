-- Phase 4 proof lifecycle, production output gate, and email audit support.
ALTER TABLE public.saved_designs
  ADD COLUMN IF NOT EXISTS csv_data_path TEXT,
  ADD COLUMN IF NOT EXISTS csv_row_count INT NOT NULL DEFAULT 0;
ALTER TABLE public.email_logs ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_email_logs_dedupe_key
  ON public.email_logs(dedupe_key);

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf', 'image/svg+xml', 'application/illustrator',
  'application/postscript', 'application/vnd.adobe.illustrator',
  'image/png', 'image/jpeg', 'image/webp', 'text/csv'
]
WHERE id = 'artwork-uploads';

CREATE OR REPLACE FUNCTION public.copy_saved_design_csv_to_order_item()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.saved_design_id IS NOT NULL THEN
    UPDATE public.order_items oi SET
      csv_data_path = sd.csv_data_path,
      csv_row_count = sd.csv_row_count
    FROM public.saved_designs sd
    WHERE oi.id = NEW.id AND sd.id = NEW.saved_design_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS copy_saved_design_csv_to_order_item ON public.order_items;
CREATE TRIGGER copy_saved_design_csv_to_order_item
AFTER INSERT ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.copy_saved_design_csv_to_order_item();

DROP POLICY IF EXISTS "Users respond to own proofs" ON public.proof_versions;
DROP POLICY IF EXISTS "Users append own proof logs" ON public.proof_approval_logs;

UPDATE public.production_files pf
SET is_unlocked = FALSE
WHERE NOT EXISTS (
  SELECT 1 FROM public.proof_versions pv
  WHERE pv.id = pf.proof_version_id AND pv.status = 'approved'
);

CREATE OR REPLACE FUNCTION public.enforce_production_file_approval_gate()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.is_unlocked AND NOT EXISTS (
    SELECT 1 FROM public.proof_versions WHERE id = NEW.proof_version_id AND status = 'approved'
  ) THEN RAISE EXCEPTION 'Production files require an approved proof.'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS production_file_approval_gate ON public.production_files;
CREATE TRIGGER production_file_approval_gate
BEFORE INSERT OR UPDATE OF is_unlocked, proof_version_id ON public.production_files
FOR EACH ROW EXECUTE FUNCTION public.enforce_production_file_approval_gate();

CREATE OR REPLACE FUNCTION public.respond_to_proof(
  p_proof_id UUID,
  p_action TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_proof public.proof_versions%ROWTYPE;
  target_order public.orders%ROWTYPE;
  current_email TEXT;
BEGIN
  SELECT * INTO target_proof FROM public.proof_versions WHERE id = p_proof_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Proof was not found.'; END IF;
  SELECT * INTO target_order FROM public.orders WHERE id = target_proof.order_id FOR UPDATE;
  IF NOT FOUND OR target_order.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You cannot respond to this proof.';
  END IF;
  IF target_order.payment_status <> 'paid' OR target_proof.status <> 'pending_review' THEN
    RAISE EXCEPTION 'This proof is no longer awaiting review.';
  END IF;
  IF p_action NOT IN ('approved', 'changes_requested') THEN
    RAISE EXCEPTION 'Choose approve or request changes.';
  END IF;
  IF p_action = 'changes_requested' AND NULLIF(BTRIM(p_notes), '') IS NULL THEN
    RAISE EXCEPTION 'Add a note describing the requested changes.';
  END IF;

  SELECT email INTO current_email FROM public.profiles WHERE id = auth.uid();
  UPDATE public.proof_versions
  SET status = p_action::public.proof_status,
      change_request_notes = CASE WHEN p_action = 'changes_requested' THEN BTRIM(p_notes) ELSE NULL END,
      requested_by = CASE WHEN p_action = 'changes_requested' THEN auth.uid() ELSE requested_by END,
      approved_by = CASE WHEN p_action = 'approved' THEN auth.uid() ELSE NULL END,
      approved_at = CASE WHEN p_action = 'approved' THEN NOW() ELSE NULL END
  WHERE id = target_proof.id;

  INSERT INTO public.proof_approval_logs(order_id, proof_version_id, version_number, action, actor_id, actor_email, notes)
  VALUES (target_order.id, target_proof.id, target_proof.version_number, p_action, auth.uid(), COALESCE(current_email, 'unknown'), NULLIF(BTRIM(p_notes), ''));

  IF p_action = 'approved' THEN
    UPDATE public.production_files SET is_unlocked = TRUE
    WHERE order_id = target_order.id AND proof_version_id = target_proof.id;
    UPDATE public.orders SET pipeline_stage = 'PRODUCTION', updated_at = NOW()
    WHERE id = target_order.id;
  END IF;
  RETURN target_order.id;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_proof(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_proof(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.issue_proof_version(
  p_order_item_id UUID,
  p_snapshot_json JSONB,
  p_actor_id UUID,
  p_actor_email TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_item public.order_items%ROWTYPE;
  target_order public.orders%ROWTYPE;
  previous_proof public.proof_versions%ROWTYPE;
  new_proof_id UUID;
  next_version INT;
BEGIN
  IF auth.role() <> 'service_role' OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin'
  ) THEN RAISE EXCEPTION 'Only an administrator can issue a proof version.'; END IF;
  SELECT * INTO target_item FROM public.order_items WHERE id = p_order_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order item was not found.'; END IF;
  SELECT * INTO target_order FROM public.orders WHERE id = target_item.order_id FOR UPDATE;
  IF target_order.payment_status <> 'paid' THEN RAISE EXCEPTION 'Only paid orders can have proof versions.'; END IF;
  SELECT * INTO previous_proof FROM public.proof_versions
    WHERE order_item_id = target_item.id ORDER BY version_number DESC LIMIT 1 FOR UPDATE;
  next_version := COALESCE(previous_proof.version_number, 0) + 1;
  IF previous_proof.id IS NOT NULL AND previous_proof.status = 'approved' THEN
    RAISE EXCEPTION 'An approved proof cannot be superseded.';
  END IF;
  IF previous_proof.id IS NOT NULL THEN
    UPDATE public.proof_versions SET status = 'superseded' WHERE id = previous_proof.id;
  END IF;
  UPDATE public.production_files SET is_unlocked = FALSE WHERE order_item_id = target_item.id;
  INSERT INTO public.proof_versions(order_id, order_item_id, version_number, status, snapshot_json, change_request_notes)
  VALUES (target_order.id, target_item.id, next_version, 'pending_review', COALESCE(p_snapshot_json, '{}'::jsonb), NULLIF(BTRIM(p_notes), ''))
  RETURNING id INTO new_proof_id;
  INSERT INTO public.proof_approval_logs(order_id, proof_version_id, version_number, action, actor_id, actor_email, notes)
  VALUES (target_order.id, new_proof_id, next_version, 'created', p_actor_id, COALESCE(p_actor_email, 'admin'), NULLIF(BTRIM(p_notes), ''));
  UPDATE public.orders SET pipeline_stage = 'PROOF', updated_at = NOW() WHERE id = target_order.id;
  RETURN new_proof_id;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_proof_version(UUID, JSONB, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_proof_version(UUID, JSONB, UUID, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.set_production_files_unlocked(p_proof_id UUID, p_unlocked BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Production file generation requires the service role.'; END IF;
  IF p_unlocked AND NOT EXISTS (
    SELECT 1 FROM public.proof_versions WHERE id = p_proof_id AND status = 'approved'
  ) THEN RAISE EXCEPTION 'Production files require an approved proof.'; END IF;
  UPDATE public.production_files SET is_unlocked = p_unlocked WHERE proof_version_id = p_proof_id;
END;
$$;
REVOKE ALL ON FUNCTION public.set_production_files_unlocked(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_production_files_unlocked(UUID, BOOLEAN) TO service_role;
