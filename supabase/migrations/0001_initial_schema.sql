-- Digital Heroes Web-to-Print Platform
-- Migration 0001: Core Schema, RBAC & RLS Policies
-- Architecture notes:
--   - Parameter-driven products (no SKU-per-size bloat)
--   - Strict customer vs. admin RLS isolation (customers never access production_files)
--   - Proof versioning + approval gate locking production_files
--   - Extensible organization_id for future multi-account corporate ordering

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. ENUMS
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('customer', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pipeline_stage AS ENUM (
    'QUOTE',
    'ORDER',
    'ARTWORK',
    'PROOF',
    'PRODUCTION',
    'COMPLETED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('unpaid', 'pending', 'paid', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.proof_status AS ENUM (
    'pending_review',
    'changes_requested',
    'approved',
    'superseded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- 2. ORGANIZATIONS & PROFILES
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  vat_number TEXT,
  billing_email TEXT,
  xero_contact_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  company_name TEXT,
  role public.user_role NOT NULL DEFAULT 'customer',
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  account_status TEXT NOT NULL DEFAULT 'active',
  default_shipping_address JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Security-definer helper so RLS never recurses on profiles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Trigger to auto-create profile on Supabase Auth signup (always defaults to 'customer')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, company_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 3. CATALOGUE: DIVISIONS, PARAMETER-DRIVEN PRODUCTS, TEMPLATES, GALLERY
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  lead_time_label TEXT NOT NULL DEFAULT '2-4 business days',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  -- Pricing & dynamic dimension parameters (no SKU-per-size bloat)
  base_setup_fee NUMERIC(10, 2) NOT NULL DEFAULT 12.00,
  rate_per_cm2 NUMERIC(10, 4) NOT NULL DEFAULT 0.0450,
  min_unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0.25,
  min_width_mm INT NOT NULL DEFAULT 20,
  max_width_mm INT NOT NULL DEFAULT 1000,
  min_height_mm INT NOT NULL DEFAULT 20,
  max_height_mm INT NOT NULL DEFAULT 1000,
  default_width_mm INT NOT NULL DEFAULT 100,
  default_height_mm INT NOT NULL DEFAULT 100,
  min_quantity INT NOT NULL DEFAULT 1,
  -- Print engineering specs
  bleed_mm NUMERIC(5, 2) NOT NULL DEFAULT 3.0,
  safe_margin_mm NUMERIC(5, 2) NOT NULL DEFAULT 4.0,
  dpi INT NOT NULL DEFAULT 300,
  -- Capabilities
  supports_designer BOOLEAN NOT NULL DEFAULT TRUE,
  supports_upload BOOLEAN NOT NULL DEFAULT TRUE,
  supports_csv_merge BOOLEAN NOT NULL DEFAULT FALSE,
  -- Flexible options
  materials JSONB NOT NULL DEFAULT '[]'::jsonb,
  orientations JSONB NOT NULL DEFAULT '["landscape","portrait","square"]'::jsonb,
  volume_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  vat_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.2000,
  xero_account_code TEXT NOT NULL DEFAULT '200',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  canvas_width_mm NUMERIC(8, 2) NOT NULL,
  canvas_height_mm NUMERIC(8, 2) NOT NULL,
  printable_zone JSONB NOT NULL, -- { x_mm, y_mm, width_mm, height_mm }
  placeholders JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ key, label, x_mm, y_mm, width_mm, height_mm, min_font_pt, max_font_pt, shrink_to_fit, tracking_em, ... }]
  base_layers JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES public.divisions(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  client_label TEXT NOT NULL,
  specs_summary TEXT NOT NULL,
  dimensions_label TEXT NOT NULL,
  material_label TEXT NOT NULL,
  preview_palette JSONB NOT NULL DEFAULT '{"bg":"#181A1F","fg":"#F6F4EF","accent":"#D95D24"}'::jsonb,
  image_url TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. SAVED DESIGNS & ORDERS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  template_id UUID REFERENCES public.templates(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  configuration JSONB NOT NULL, -- { width_mm, height_mm, orientation, material_id, quantity }
  design_state JSONB NOT NULL DEFAULT '{}'::jsonb, -- canvas elements + fitting rules
  uploaded_artwork_path TEXT,
  uploaded_artwork_type TEXT, -- pdf, svg, ai, png
  preview_url TEXT,
  readiness_score INT NOT NULL DEFAULT 100,
  last_ordered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1001;

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE DEFAULT ('DH-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.order_number_seq')::TEXT, 4, '0')),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  pipeline_stage public.pipeline_stage NOT NULL DEFAULT 'ORDER',
  payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT,
  subtotal_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vat_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vat_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.2000,
  currency TEXT NOT NULL DEFAULT 'GBP',
  xero_invoice_number TEXT,
  xero_export_payload JSONB,
  shipping_address JSONB,
  customer_notes TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  template_id UUID REFERENCES public.templates(id) ON DELETE SET NULL,
  saved_design_id UUID REFERENCES public.saved_designs(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  division_slug TEXT NOT NULL,
  configuration JSONB NOT NULL,
  design_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  uploaded_artwork_path TEXT,
  uploaded_artwork_type TEXT,
  csv_data_path TEXT,
  csv_row_count INT NOT NULL DEFAULT 0,
  unit_price NUMERIC(10, 4) NOT NULL,
  discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 5. PROOFS, APPROVAL LOGS, PRODUCTION FILES & EMAIL LOGS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.proof_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  status public.proof_status NOT NULL DEFAULT 'pending_review',
  preview_path TEXT,
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  change_request_notes TEXT,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_item_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.proof_approval_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  proof_version_id UUID NOT NULL REFERENCES public.proof_versions(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  action TEXT NOT NULL, -- 'created' | 'changes_requested' | 'approved'
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.production_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  proof_version_id UUID NOT NULL REFERENCES public.proof_versions(id) ON DELETE CASCADE,
  output_folder TEXT NOT NULL, -- OrderID_ProductType_Date_Output
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL, -- 'pdf' | 'png' | 'csv_row_pdf' | 'csv_row_png' | 'source_upload'
  storage_path TEXT NOT NULL,
  dpi INT NOT NULL DEFAULT 300,
  bleed_mm NUMERIC(5, 2) NOT NULL DEFAULT 3.0,
  row_index INT,
  is_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'logged_fallback',
  provider_message_id TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 6. INDEXES
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_division ON public.products(division_id);
CREATE INDEX IF NOT EXISTS idx_templates_product ON public.templates(product_id);
CREATE INDEX IF NOT EXISTS idx_saved_designs_user ON public.saved_designs(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_stage ON public.orders(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_proof_versions_order ON public.proof_versions(order_id);
CREATE INDEX IF NOT EXISTS idx_production_files_order ON public.production_files(order_id);

-- ---------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS)
-- ---------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_approval_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- Public read access for active catalogue & gallery
CREATE POLICY "Public can read active divisions"
  ON public.divisions FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage divisions"
  ON public.divisions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public can read active products"
  ON public.products FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage products"
  ON public.products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public can read active templates"
  ON public.templates FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admins manage templates"
  ON public.templates FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public can read gallery items"
  ON public.gallery_items FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage gallery items"
  ON public.gallery_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles: users read/update own (role change blocked unless admin)
CREATE POLICY "Users read own profile or admin reads all"
  ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Admins manage all profiles"
  ON public.profiles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Organizations
CREATE POLICY "Admins manage organizations"
  ON public.organizations FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Saved designs: owner or admin
CREATE POLICY "Users manage own saved designs"
  ON public.saved_designs FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Orders: owner reads/creates own; admin manages all
CREATE POLICY "Users read own orders"
  ON public.orders FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users create own orders"
  ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins manage all orders"
  ON public.orders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Order items: via order ownership
CREATE POLICY "Users read own order items"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Users create own order items"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Admins manage all order items"
  ON public.order_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Proof versions & approval logs: customer reads/updates own order proofs; admin manages all
CREATE POLICY "Users read own proofs"
  ON public.proof_versions FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Users respond to own proofs"
  ON public.proof_versions FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Admins manage all proofs"
  ON public.proof_versions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users read own proof logs"
  ON public.proof_approval_logs FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Users append own proof logs"
  ON public.proof_approval_logs FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Admins manage all proof logs"
  ON public.proof_approval_logs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Production files: STRICTLY ADMIN-ONLY (PRD §10: customer never sees production files)
CREATE POLICY "Admins only for production files"
  ON public.production_files FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Email logs: admin only
CREATE POLICY "Admins only for email logs"
  ON public.email_logs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 8. STORAGE BUCKETS
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('artwork-uploads', 'artwork-uploads', FALSE),
  ('proof-previews', 'proof-previews', FALSE),
  ('production-outputs', 'production-outputs', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users manage own artwork uploads"
  ON storage.objects FOR ALL
  USING (bucket_id = 'artwork-uploads' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin()))
  WITH CHECK (bucket_id = 'artwork-uploads' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin()));

CREATE POLICY "Users read own proof previews"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'proof-previews' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin()));
CREATE POLICY "Admins manage proof previews"
  ON storage.objects FOR ALL
  USING (bucket_id = 'proof-previews' AND public.is_admin())
  WITH CHECK (bucket_id = 'proof-previews' AND public.is_admin());

CREATE POLICY "Admins only for production outputs bucket"
  ON storage.objects FOR ALL
  USING (bucket_id = 'production-outputs' AND public.is_admin())
  WITH CHECK (bucket_id = 'production-outputs' AND public.is_admin());
