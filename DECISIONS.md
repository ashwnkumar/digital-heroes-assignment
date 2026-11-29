# Architectural & Ambiguity Decisions

Where the Digital Heroes PRD (Level 2) is intentionally silent, this document records the chosen engineering decisions and rationale.

## 1. Parameterized Pricing Formula (PRD §04–05)
- **Decision:** Every product stores `base_setup_fee`, `rate_per_cm2`, `min_unit_price`, material `multiplier`, `volume_tiers`, and `vat_rate` (default `0.20`).
- **Formula:**
  1. `area_cm2 = (width_mm / 10) * (height_mm / 10)`
  2. `raw_unit = max(min_unit_price, (base_setup_fee / quantity) + (area_cm2 * rate_per_cm2)) * material_multiplier`
  3. Apply highest matching `volume_tier` discount (`quantity >= min_qty`).
  4. Calculate VAT-inclusive totals identically in `src/lib/pricing.ts` for both live UI preview and server-side checkout verification.
- **Rationale:** Zero SKU-per-size duplication; pricing updates instantaneously in-browser and cannot be tampered with during checkout.

## 2. Uploaded Artwork Handling: PDF, SVG, AI, PNG (PRD §06)
- **Decision:** Server & client validate extensions/MIME types for `.pdf`, `.svg`, `.ai`, `.png`. PNG/SVG/PDF render live previews in the browser; `.ai` (proprietary Adobe Illustrator binary/PDF-stream) is stored verbatim in private `artwork-uploads` storage with a structured file card preview and attached directly to the admin production package.
- **Rationale:** Preserves true original vector artwork for pre-press operators while keeping browser previews fast and dependency-free.

## 3. Proof Lifecycle & Approval Gate (PRD §08, §11)
- **Decision:** Payment capture automatically generates Proof `v1` (`pending_review`) and places the order into `PROOF`. Customers can **Approve** (`v1` → `approved`, unlocking production files and advancing order readiness) or **Request Changes** (`v1` → `changes_requested` + logged audit entry; admin or updated artwork issues `v2`).
- **Security Gate:** `production_files` is protected by strict admin-only Postgres RLS and Storage policies. Customers can never read or download production output files.

## 4. Server-Side Print & CSV Variable-Data Engine (PRD §07)
- **Decision:** Print-ready PDFs/PNGs (with configured `bleed_mm`, trim marks, and target `dpi`) and per-row CSV variable-data outputs are generated exclusively on the server and grouped under `OrderID_ProductType_Date_Output/`.
- **Per-Placeholder Fitting Rules:** Shared deterministic text-fitting algorithm applies `min_font_pt` / `max_font_pt`, shrink-to-fit width calculation, and `tracking_em` constraints identically in both the browser designer preview and server-side PDF generator.

## 5. Payment & Accounting (PRD §05, §14)
- **Decision:** Single-payment transactional Stripe Checkout (Test Mode) with webhook persistence — zero subscription/recurring billing. Order records store a structured `xero_export_payload` (`Contact`, `InvoiceNumber`, `AccountCode`, `TaxType`, `LineItems`) ready for CSV/JSON export or future Xero OAuth API sync.

## 6. Email Notifications (PRD §13)
- **Decision:** Transactional emails via Resend API on order capture, proof status changes, and pipeline completion, with every notification persisted in `email_logs` (falling back gracefully to logged preview in local/test mode if no domain is verified).

## 7. Extensibility (PRD §14)
- **Decision:** Data model includes `organizations` and `orders.organization_id` for future corporate multi-account ordering, pure TypeScript domain services under `src/lib/` for future mobile API reuse, and clean division/product config tables so new print divisions can be added via data without code rework.
