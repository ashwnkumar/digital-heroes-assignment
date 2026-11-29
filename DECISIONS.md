# Architectural and Implementation Decisions

Where the Digital Heroes PRD (Level 2) is intentionally silent, this document records the selected engineering assumptions.

## 1. Market and POC Defaults
- **Market and currency:** UK-oriented assessment POC using GBP throughout customer pricing, Stripe Checkout, and Xero-ready export.
- **VAT:** Product pricing uses the requested 20% assumption, carried as `vat_rate` / `vat_amount` and included in displayed totals. This is an assessment assumption, not tax advice.
- **Demo pricing:** Restore original GBP-scale seed values. They are illustrative and are not approved commercial prices or a cost/margin study.
- **Shipping:** No separate shipping charge is added because the PRD does not specify one. The legacy order column remains for schema compatibility and is set to zero.
- **Accounting:** Keep the requested Xero-ready export in GBP with VAT fields. Confirm the exact Xero tax-code mapping before production use.
- **Data:** Assessment database data is disposable. The forward migration restores GBP/VAT after historical localization; the seed resets catalog records to GBP-scale demo values.

## 2. Parameterized Pricing Formula (PRD Sections 04-05)
- **Decision:** Each product stores `base_setup_fee`, `rate_per_cm2`, `min_unit_price`, material `multiplier`, `volume_tiers`, and `vat_rate` (20% POC assumption).
- **Formula:**
  1. `area_cm2 = (width_mm / 10) * (height_mm / 10)`
  2. `unit_ex_vat = max(min_unit_price, area_cm2 * rate_per_cm2)`
  3. Apply the material multiplier.
  4. Apply the highest matching `volume_tier` discount (`quantity >= min_qty`).
  5. `line_ex_vat = discounted_unit * quantity + base_setup_fee`
  6. `vat_amount = line_ex_vat * vat_rate`
  7. `line_inc_vat = line_ex_vat + vat_amount`
  8. Checkout total equals the VAT-inclusive product line; separate shipping is zero.
- **Rationale:** Avoids SKU-per-size duplication; prices update in the browser and are recomputed by the server during checkout.

## 3. Uploaded Artwork Handling: PDF, SVG, AI, PNG (PRD Section 06)
- **Decision:** Server and client validate supported extensions/MIME types for `.pdf`, `.svg`, `.ai`, and `.png`. PNG/SVG/PDF render previews in the browser; `.ai` is stored verbatim in private `artwork-uploads` storage with a structured file card and attached to the admin production package.
- **Rationale:** Preserves original vector artwork for pre-press while keeping browser previews fast.

## 4. Proof Lifecycle and Approval Gate (PRD Sections 08, 11)
- **Decision:** Payment capture creates Proof `v1` (`pending_review`) and moves the order to `PROOF`. Customers can approve it or request changes with notes. Admin or revised artwork can issue `v2`, `v3`, and later versions with audit history.
- **Security gate:** `production_files` is protected by admin-only Postgres RLS and Storage policies. Customers cannot read or download production output files before proof approval.

## 5. Server-Side Print and CSV Variable-Data Engine (PRD Section 07)
- **Decision:** Print-ready PDFs/PNGs with configured bleed, trim marks, and DPI, plus per-row CSV variable-data outputs, are generated server-side and grouped under `OrderID_ProductType_Date_Output/`.
- **Per-placeholder fitting:** Browser preview and server renderer share `src/lib/fitting.ts` rules for minimum/maximum font size, shrink-to-fit, and tracking. The current server POC uses standard Helvetica/Arial fallback metrics, which may differ from browser fonts until production fonts are bundled.
- **CSV source:** CSV is stored privately in `artwork-uploads` with the saved design. Production merging is capped at 500 rows per bundle; each row produces one PNG and one PDF.
- **POC output:** Designer text/image layers are rasterized at product DPI and embedded at matching physical size in the PDF. Original PDF/AI source files are preserved in the production bundle when uploaded directly.

## 6. Payment and Accounting (PRD Sections 05, 14)
- **Decision:** Single-payment transactional Stripe Checkout in Test Mode with webhook persistence; no recurring billing. Orders use GBP and store a structured Xero-ready payload (`Contact`, `InvoiceNumber`, `AccountCode`, `TaxType`, `LineItems`) with VAT amounts.
- **Accounting setup:** Exact Xero VAT tax-code mapping remains a production prerequisite.

## 7. Email Notifications (PRD Section 13)
- **Decision:** Transactional emails via Resend on order capture, proof status changes, and pipeline completion. Notifications are persisted in `email_logs`; local/test mode falls back to a logged preview when no verified domain is configured.

## 8. Extensibility (PRD Section 14)
- **Decision:** The data model includes `organizations` and `orders.organization_id` for future corporate multi-account ordering. Domain services live under `src/lib/` for reuse, and division/product configuration is data-driven so divisions can be added without code rework.
