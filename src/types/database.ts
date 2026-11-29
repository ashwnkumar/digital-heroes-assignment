export type UserRole = "customer" | "admin";

export type PipelineStage =
  | "QUOTE"
  | "ORDER"
  | "ARTWORK"
  | "PROOF"
  | "PRODUCTION"
  | "COMPLETED";

export type PaymentStatus = "unpaid" | "pending" | "paid" | "refunded";

export type ProofStatus =
  | "pending_review"
  | "changes_requested"
  | "approved"
  | "superseded";

export interface MaterialOption {
  id: string;
  name: string;
  multiplier: number;
  finish: string;
}

export interface VolumeTier {
  min_qty: number;
  discount_pct: number;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  lead_time_label: string;
  sort_order: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  division_id: string;
  slug: string;
  name: string;
  description: string;
  base_setup_fee: number;
  rate_per_cm2: number;
  min_unit_price: number;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  min_quantity: number;
  bleed_mm: number;
  safe_margin_mm: number;
  dpi: number;
  supports_designer: boolean;
  supports_upload: boolean;
  supports_csv_merge: boolean;
  materials: MaterialOption[];
  orientations: string[];
  volume_tiers: VolumeTier[];
  gst_rate: number;
  xero_account_code: string;
  is_active: boolean;
}

export interface TemplatePlaceholder {
  key: string;
  label: string;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  min_font_pt: number;
  max_font_pt: number;
  default_font_pt: number;
  shrink_to_fit: boolean;
  tracking_em: number;
  align: "left" | "center" | "right";
  color: string;
  font_family: string;
  sample_text: string;
}

export interface PrintTemplate {
  id: string;
  division_id: string;
  product_id: string;
  slug: string;
  name: string;
  description: string | null;
  canvas_width_mm: number;
  canvas_height_mm: number;
  printable_zone: {
    x_mm: number;
    y_mm: number;
    width_mm: number;
    height_mm: number;
  };
  placeholders: TemplatePlaceholder[];
  base_layers: Record<string, unknown>[];
  is_active: boolean;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  company_name: string | null;
  role: UserRole;
  organization_id: string | null;
  account_status: string;
}
