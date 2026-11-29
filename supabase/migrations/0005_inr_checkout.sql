-- Migration 0005: service-controlled INR checkout and payment completion.

DROP POLICY IF EXISTS "Users create own orders" ON public.orders;
DROP POLICY IF EXISTS "Users create own order items" ON public.order_items;

CREATE OR REPLACE FUNCTION public.create_pending_checkout_order(
  p_order_id UUID,
  p_user_id UUID,
  p_saved_design_id UUID,
  p_stripe_session_id TEXT,
  p_subtotal_amount NUMERIC,
  p_discount_amount NUMERIC,
  p_gst_rate NUMERIC,
  p_gst_amount NUMERIC,
  p_shipping_amount NUMERIC,
  p_total_amount NUMERIC,
  p_unit_price NUMERIC,
  p_discount_pct NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  saved_design public.saved_designs%ROWTYPE;
  product_name TEXT;
  division_slug TEXT;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Checkout order creation requires the service role.';
  END IF;

  IF p_order_id IS NULL
    OR p_user_id IS NULL
    OR p_saved_design_id IS NULL
    OR NULLIF(p_stripe_session_id, '') IS NULL
  THEN
    RAISE EXCEPTION 'Checkout order identifiers are required.';
  END IF;

  IF p_subtotal_amount < 0
    OR p_discount_amount < 0
    OR p_discount_amount > p_subtotal_amount
    OR p_gst_rate < 0
    OR p_gst_rate > 1
    OR p_gst_amount < 0
    OR p_shipping_amount <> 99.00
    OR p_unit_price < 0
    OR p_discount_pct < 0
    OR p_discount_pct > 100
    OR ROUND(
      p_subtotal_amount - p_discount_amount + p_gst_amount + p_shipping_amount,
      2
    ) <> ROUND(p_total_amount, 2)
  THEN
    RAISE EXCEPTION 'Checkout amounts failed server validation.';
  END IF;

  SELECT sd.*
  INTO saved_design
  FROM public.saved_designs AS sd
  JOIN public.products AS p ON p.id = sd.product_id AND p.is_active
  WHERE sd.id = p_saved_design_id
    AND sd.user_id = p_user_id
  FOR SHARE OF sd;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Saved design is unavailable for this customer.';
  END IF;

  SELECT p.name, d.slug
  INTO product_name, division_slug
  FROM public.products AS p
  JOIN public.divisions AS d ON d.id = p.division_id
  WHERE p.id = saved_design.product_id
    AND p.is_active
    AND d.is_active;

  IF product_name IS NULL OR division_slug IS NULL THEN
    RAISE EXCEPTION 'The saved design product is unavailable.';
  END IF;

  INSERT INTO public.orders (
    id,
    user_id,
    pipeline_stage,
    payment_status,
    stripe_session_id,
    subtotal_amount,
    discount_amount,
    gst_amount,
    gst_rate,
    shipping_amount,
    total_amount,
    currency
  )
  VALUES (
    p_order_id,
    p_user_id,
    'ORDER',
    'pending',
    p_stripe_session_id,
    p_subtotal_amount,
    p_discount_amount,
    p_gst_amount,
    p_gst_rate,
    p_shipping_amount,
    p_total_amount,
    'INR'
  );

  INSERT INTO public.order_items (
    order_id,
    product_id,
    template_id,
    saved_design_id,
    product_name,
    division_slug,
    configuration,
    design_state,
    uploaded_artwork_path,
    uploaded_artwork_type,
    unit_price,
    discount_pct,
    line_total
  )
  VALUES (
    p_order_id,
    saved_design.product_id,
    saved_design.template_id,
    saved_design.id,
    product_name,
    division_slug,
    saved_design.configuration,
    saved_design.design_state,
    saved_design.uploaded_artwork_path,
    saved_design.uploaded_artwork_type,
    p_unit_price,
    p_discount_pct,
    ROUND(p_subtotal_amount - p_discount_amount, 2)
  );

  RETURN p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_pending_checkout_order(
  UUID, UUID, UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC,
  NUMERIC, NUMERIC
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_pending_checkout_order(
  UUID, UUID, UUID, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC,
  NUMERIC, NUMERIC
) TO service_role;

CREATE OR REPLACE FUNCTION public.finalize_stripe_checkout(
  p_order_id UUID,
  p_stripe_session_id TEXT,
  p_payment_intent_id TEXT,
  p_amount_total BIGINT,
  p_currency TEXT,
  p_shipping_address JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  checkout_order public.orders%ROWTYPE;
  order_item RECORD;
  proof_id UUID;
  customer_email TEXT;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Checkout finalization requires the service role.';
  END IF;

  SELECT *
  INTO checkout_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR checkout_order.stripe_session_id <> p_stripe_session_id THEN
    RAISE EXCEPTION 'Stripe session does not match the checkout order.';
  END IF;

  IF LOWER(p_currency) <> 'inr'
    OR p_amount_total <> ROUND(checkout_order.total_amount * 100)::BIGINT
    OR p_shipping_address->>'country' <> 'IN'
    OR NULLIF(BTRIM(p_shipping_address->>'state'), '') IS NULL
    OR NULLIF(BTRIM(p_shipping_address->>'postal_code'), '') IS NULL
  THEN
    RAISE EXCEPTION 'Stripe payment does not match the INR order.';
  END IF;

  IF checkout_order.payment_status = 'paid' THEN
    RETURN checkout_order.id;
  END IF;

  IF checkout_order.payment_status <> 'pending' THEN
    RAISE EXCEPTION 'Checkout order is not awaiting payment.';
  END IF;

  SELECT email
  INTO customer_email
  FROM public.profiles
  WHERE id = checkout_order.user_id;

  UPDATE public.orders
  SET
    payment_status = 'paid',
    pipeline_stage = 'PROOF',
    stripe_payment_intent_id = p_payment_intent_id,
    shipping_address = p_shipping_address,
    xero_export_payload = jsonb_build_object(
      'CurrencyCode', 'INR',
      'InvoiceNumber', checkout_order.order_number,
      'TaxMappingRequired', TRUE,
      'ShippingAmount', checkout_order.shipping_amount,
      'LineItems', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'Description', item.product_name,
          'Quantity', (item.configuration->>'quantity')::INTEGER,
          'UnitAmount', item.unit_price,
          'LineAmount', item.line_total,
          'AccountCode', product.xero_account_code,
          'GstRate', checkout_order.gst_rate,
          'GstAmount', ROUND(item.line_total * checkout_order.gst_rate, 2)
        ))
        FROM public.order_items AS item
        JOIN public.products AS product ON product.id = item.product_id
        WHERE item.order_id = checkout_order.id
      ), '[]'::jsonb)
    ),
    updated_at = NOW()
  WHERE id = checkout_order.id;

  FOR order_item IN
    SELECT *
    FROM public.order_items
    WHERE order_id = checkout_order.id
  LOOP
    INSERT INTO public.proof_versions (
      order_id,
      order_item_id,
      version_number,
      status,
      snapshot_json
    )
    VALUES (
      checkout_order.id,
      order_item.id,
      1,
      'pending_review',
      jsonb_build_object(
        'configuration', order_item.configuration,
        'design_state', order_item.design_state,
        'uploaded_artwork_path', order_item.uploaded_artwork_path,
        'uploaded_artwork_type', order_item.uploaded_artwork_type
      )
    )
    ON CONFLICT (order_item_id, version_number) DO NOTHING
    RETURNING id INTO proof_id;

    IF proof_id IS NOT NULL THEN
      INSERT INTO public.proof_approval_logs (
        order_id,
        proof_version_id,
        version_number,
        action,
        actor_id,
        actor_email
      )
      VALUES (
        checkout_order.id,
        proof_id,
        1,
        'created',
        checkout_order.user_id,
        COALESCE(customer_email, 'unknown')
      );
    END IF;

    UPDATE public.saved_designs
    SET last_ordered_at = NOW(), updated_at = NOW()
    WHERE id = order_item.saved_design_id;
  END LOOP;

  RETURN checkout_order.id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_stripe_checkout(
  UUID, TEXT, TEXT, BIGINT, TEXT, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_stripe_checkout(
  UUID, TEXT, TEXT, BIGINT, TEXT, JSONB
) TO service_role;
