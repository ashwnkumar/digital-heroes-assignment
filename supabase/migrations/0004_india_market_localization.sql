DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'products'
      AND column_name = 'vat_rate'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'products'
      AND column_name = 'gst_rate'
  ) THEN
    ALTER TABLE public.products RENAME COLUMN vat_rate TO gst_rate;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'vat_amount'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'gst_amount'
  ) THEN
    ALTER TABLE public.orders RENAME COLUMN vat_amount TO gst_amount;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'vat_rate'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'gst_rate'
  ) THEN
    ALTER TABLE public.orders RENAME COLUMN vat_rate TO gst_rate;
  END IF;
END;
$$;

ALTER TABLE public.products
  ALTER COLUMN gst_rate SET DEFAULT 0.1800;

ALTER TABLE public.orders
  ALTER COLUMN gst_rate SET DEFAULT 0.1800,
  ALTER COLUMN currency SET DEFAULT 'INR';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;

ALTER TABLE public.orders
  ALTER COLUMN shipping_amount SET DEFAULT 99.00;

UPDATE public.products
SET gst_rate = 0.1800
WHERE gst_rate = 0.2000;

UPDATE public.products AS products
SET
  base_setup_fee = prices.base_setup_fee,
  rate_per_cm2 = prices.rate_per_cm2,
  min_unit_price = prices.min_unit_price
FROM (
  VALUES
    ('custom-vinyl-sticker', 1400.00, 1.4000, 28.00),
    ('tyvek-race-bib', 2200.00, 0.8500, 75.00),
    ('enduro-mtb-plate', 2000.00, 1.2500, 140.00),
    ('custom-workshop-stamp', 1600.00, 42.0000, 1400.00),
    ('architectural-event-trophy', 2800.00, 16.0000, 2200.00),
    ('laser-cut-panel-tag', 1800.00, 8.5000, 350.00)
) AS prices(slug, base_setup_fee, rate_per_cm2, min_unit_price)
WHERE products.slug = prices.slug;
