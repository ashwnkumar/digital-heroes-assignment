# Architectural & Ambiguity Decisions

Where the Digital Heroes PRD (Level 2) is intentionally silent, this document records the chosen engineering decisions and rationale.

## 1. India Market and POC Defaults
- **Market:** India domestic orders only, dispatched from Pune, Maharashtra. International checkout is out of scope for the POC.
- **Currency:** INR, formatted using Indian digit grouping.
- **Demo pricing:** Existing seed amounts were treated as GBP-scale values and multiplied by ₹100 to produce illustrative INR prices. This is a fixed POC conversion, not a live exchange rate or a cost/margin study; replace it with approved Indian costs and margins before launch.
- **GST:** Seeded products use an 18% demo placeholder, with ex-GST amount, GST amount, and inclusive total shown. This is not a tax determination: actual rates depend on product HSN/classification and the applicable place-of-supply rules. Confirm with a qualified tax professional before real orders; Phase 4 must support the correct tax treatment for the destination.
- **Shipping:** ₹99 flat per domestic order is a demo placeholder. No courier API, pincode serviceability, or verified freight/tax treatment is implemented yet.
- **Accounting:** Keep the requested Xero-ready export. Confirm the India Xero organization’s GST tax-code mapping before production use.
- **Data preservation:** India localization is applied through a forward migration so existing profiles and saved designs are preserved. A database reset is unnecessary for this change.

## 2. Parameterized Pricing Formula (PRD §04–05)
- **Decision:** Every product stores `base_setup_fee`, `rate_per_cm2`, `min_unit_price`, material `multiplier`, `volume_tiers`, and `gst_rate` (18% demo default).
- **Formula:**
  1. `area_cm2 = (width_mm / 10) * (height_mm / 10)`
  2. `unit_ex_gst = max(min_unit_price, area_cm2 * rate_per_cm2)`
  3. Apply the material multiplier.
  4. Apply highest matching `volume_tier` discount (`quantity >= min_qty`).
  5. `line_ex_gst = discounted_unit * quantity + base_setup_fee`
  6. `gst_amount = line_ex_gst * gst_rate`; add the ₹99 demo shipping amount separately at checkout.
  7. Calculate the same GST totals in `src/lib/pricing.ts` for live previews and server-side checkout verification.
- **Rationale:** Zero SKU-per-size duplication; pricing updates instantaneously in-browser and cannot be tampered with during checkout.

## 3. Uploaded Artwork Handling: PDF, SVG, AI, PNG (PRD §06)
- **Decision:** Server & client validate extensions/MIME types for `.pdf`, `.svg`, `.ai`, `.png`. PNG/SVG/PDF render live previews in the browser; `.ai` (proprietary Adobe Illustrator binary/PDF-stream) is stored verbatim in private `artwork-uploads` storage with a structured file card preview and attached directly to the admin production package.
- **Rationale:** Preserves true original vector artwork for pre-press operators while keeping browser previews fast and dependency-free.

## 4. Proof Lifecycle & Approval Gate (PRD §08, §11)
- **Decision:** Payment capture automatically generates Proof `v1` (`pending_review`) and places the order into `PROOF`. Customers can **Approve** (`v1` → `approved`, unlocking production files and advancing order readiness) or **Request Changes** (`v1` → `changes_requested` + logged audit entry; admin or updated artwork issues `v2`).
- **Security Gate:** `production_files` is protected by strict admin-only Postgres RLS and Storage policies. Customers can never read or download production output files.

## 5. Server-Side Print & CSV Variable-Data Engine (PRD §07)
- **Decision:** Print-ready PDFs/PNGs (with configured `bleed_mm`, trim marks, and target `dpi`) and per-row CSV variable-data outputs are generated exclusively on the server and grouped under `OrderID_ProductType_Date_Output/`.
- **Per-Placeholder Fitting Rules:** The browser preview and server renderer share `src/lib/fitting.ts` for `min_font_pt` / `max_font_pt`, shrink-to-fit, and `tracking_em`. The current server POC measures with standard Helvetica and renders an Arial fallback; exact font metrics may differ from the browser's locally available font until production font files are bundled.
- **CSV source:** The complete CSV is stored privately in `artwork-uploads` with the saved design; production merging is capped at 500 rows per bundle. Each row produces one PNG and one PDF.
- **POC output format:** Designer text/image layers are rasterized at the configured product DPI, and the PNG is embedded at matching physical size in the PDF. The original PDF/AI source is preserved in the production bundle when uploaded directly.

## 6. Payment & Accounting (PRD §05, §14)
- **Decision:** Single-payment transactional Stripe Checkout (Test Mode) with webhook persistence — zero subscription/recurring billing. New orders use INR and store a structured `xero_export_payload` (`Contact`, `InvoiceNumber`, `AccountCode`, `TaxType`, `LineItems`) ready for CSV/JSON export or future Xero OAuth API sync. The India GST tax-code mapping remains a production prerequisite.

## 7. Email Notifications (PRD §13)
- **Decision:** Transactional emails via Resend API on order capture, proof status changes, and pipeline completion, with every notification persisted in `email_logs` (falling back gracefully to logged preview in local/test mode if no domain is verified).

## 8. Extensibility (PRD §14)
- **Decision:** Data model includes `organizations` and `orders.organization_id` for future corporate multi-account ordering, pure TypeScript domain services under `src/lib/` for future mobile API reuse, and clean division/product config tables so new print divisions can be added via data without code rework.
