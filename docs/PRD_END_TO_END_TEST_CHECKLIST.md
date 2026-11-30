# PRD end-to-end verification checklist

Use this checklist first against a dedicated Supabase assessment project and Stripe test mode, then repeat the applicable checks against the deployed HTTPS site before launch. Run each flow with separate customer and administrator accounts. Record date, commit/deployment URL, browser/device, role, test data, result, and issue link. Never record passwords, tokens, payment data, or secret keys here.

## Audit status before testing

This is a source-code audit, not a connected-environment sign-off. The following code gaps have been closed; the unchecked items still require manual verification in the connected environment:

- [x] **Print text placement and appearance:** text now aligns within its saved field, uses selected Space Grotesk/IBM Plex Mono fonts and selected color, with local licensed fonts available to browser and server renderers. Pixel-level renderer tests cover centered bib number placement and custom color. Compare approved proofs to downloaded output during manual QA.
- [x] **Uploaded PDF/AI production files:** single-page PDFs and PDF-compatible Illustrator files are rasterized with PDF.js, sized to the configured product, given edge-extended bleed and trim marks, and emitted as production PNG/PDF alongside the retained source. Aspect-ratio mismatch and unsupported/multipage files return clear errors. Manual QA still needs representative customer uploads.
- [x] **Record limits:** customer history, admin dashboard, and Xero export now retrieve all pages and batch large ID filters instead of stopping at the previous 100/1,000/5,000 row caps. Verify with more records than a page and filter batch in the connected database.
- [ ] **Private upload setup:** confirm migration `0002_artwork_storage_limits.sql` is applied and verify private authenticated upload in the target Supabase project.
- [ ] **Connected environment:** signup, permissions, payment webhook, emails, storage policies, and account isolation must be exercised in the configured Supabase/Stripe environment. Local automated checks do not establish this.
- [x] **Handoff docs:** updated to record the merge to `main`, the current verification results, and the remaining connected-environment QA.

The home/gallery sample art is intentionally placeholder artwork per the user's direction. Replace it only when approved product photography is available.

## Test setup

- [ ] Select a disposable assessment Supabase project and apply migrations `0001` through `0007` in order; load `supabase/seed.sql` only for the assessment catalog.
- [ ] Confirm schema version, six divisions, active products, materials, templates, and gallery examples are present.
- [ ] Configure the app URL, Supabase URL and keys, Stripe test keys and webhook secret, and optional Resend settings. Confirm no secrets are committed or exposed in browser-visible variables.
- [ ] Create a customer account and a separate administrator account. Promote only the latter through the documented admin procedure.
- [ ] Prepare a tiny synthetic CSV (3 rows with distinct names/numbers), a valid PNG/SVG, valid PDF/AI files, an unsupported file, and an over-limit file. Keep test files non-sensitive.
- [ ] Record the expected product dimensions, material multipliers, quantity tiers, VAT treatment, and test totals from the seeded catalog.

## A. Public storefront, catalogue, gallery, and pricing

- [ ] Open the home page signed out. Confirm all six product families are discoverable, product links work, and no private/customer information appears.
- [ ] Open each family and product configurator. Confirm active products show and inactive products are not offered for purchase.
- [ ] Open the gallery and use every family tab/filter, including “All”. Confirm items change correctly, empty states are understandable, and controls work with keyboard navigation.
- [ ] For every product family, calculate a quote at minimum, default, and maximum allowed dimensions and quantity. Confirm displayed dimensions, unit/subtotal, setup, discount, VAT, and GBP total update together.
- [ ] For a product with materials, select every material. Confirm price reflects its multiplier and the selected material is clear.
- [ ] Test one quantity immediately below, exactly at, and immediately above each discount threshold. Confirm the applied tier and savings are correct.
- [ ] Compare calculator and configurator for matching size/quantity assumptions. Confirm no shipping charge is added.
- [ ] Enter blank, zero, negative, decimal, nonnumeric, and extreme dimension/quantity values. Confirm the UI remains usable and checkout cannot bypass server validation.
- [ ] Follow the estimate-to-configure-to-design route and confirm chosen product/options are carried forward where intended.

## B. Account creation, sign-in, roles, and access boundaries

- [ ] Sign up as a new customer, follow any configured email-confirmation step, sign out, and sign back in.
- [ ] Try invalid email/password, duplicate signup, expired/invalid auth callback, and passwordless/confirmation behavior as configured. Confirm clear recovery paths and no server details leak.
- [ ] Confirm customer can access their dashboard and own saved designs, orders, proofs, profile, and invoices.
- [ ] Confirm customer cannot open `/admin`, use admin APIs, change their own role, or access another customer's record by changing an ID.
- [ ] Confirm signed-out requests to protected pages/APIs redirect or return 401/403 as appropriate.
- [ ] With two customers, verify each cannot read, update, enumerate, or download the other's profile, design, order, proof, invoice, CSV, or artwork upload.
- [ ] Confirm customers cannot read production-file metadata or objects in the private `production-outputs` bucket, including by reusing a copied URL after it expires.
- [ ] Confirm admin can access admin pages and APIs but cannot accidentally mutate customer-owned content outside the documented admin actions.

## C. Browser designer, artwork uploads, save, and restore

- [ ] Start a design from each supported template/product type. Confirm the template, configured size, bleed/safe-area guides, and printable region match the selected product.
- [ ] Edit text; change typeface, size, and color; move, resize, and rotate text/image layers. Confirm each stays within the printable zone, including at edges and after rotation.
- [ ] Exercise placeholder min/max font size, shrink-to-fit, and tracking behavior with short and long values. Confirm text remains legible and fits without clipping.
- [ ] Upload a supported PNG/SVG and PDF/AI file. Confirm preview, format validation, private upload, and the relevant design state. Try unsupported MIME/type, empty file, and size-limit violations; confirm safe rejection.
- [ ] From a second customer, attempt to read the first customer's upload path. Confirm access is denied.
- [ ] For products with spreadsheet merge, upload the synthetic CSV, map each required field, preview first/middle/last rows, and verify values correspond to the correct columns.
- [ ] Try malformed CSV, missing columns, blank rows, duplicate headers, a file over 5 MB, and more than 500 rows. Confirm useful errors and that no invalid design can proceed silently.
- [ ] Save the design, leave the page, reopen it from the dashboard, and confirm dimensions, material, quantity, text, images, mappings, upload references, and readiness state restore correctly.
- [ ] Confirm the same design can be edited and saved again without duplicating or losing the original unexpectedly.

## D. Checkout, payment, proof lifecycle, and email

- [ ] Start checkout as a customer from a saved design. Confirm the server recalculates the quote and the Stripe test checkout shows GBP, correct total/VAT treatment, and no separate shipping charge.
- [ ] Try tampering with price, quantity, dimensions, product/material IDs, owner/design IDs, and return URLs in the request. Confirm server validation rejects invalid or unauthorized values.
- [ ] Complete a Stripe test payment. Confirm success returns to the site and exactly one paid order, order item, proof version 1, and proof-created audit event are persisted.
- [ ] Replay the same successful webhook event or use Stripe retry. Confirm idempotency: no duplicate order, item, proof, or email action.
- [ ] Test a cancelled checkout and failed/async payment path. Confirm unpaid orders are not treated as paid and no production output unlocks.
- [ ] As the customer, view the pending proof, inspect its preview, request changes with a note, and confirm status, note, actor, timestamp, and notification are recorded.
- [ ] As admin, issue the next proof version with revised content. Confirm prior version remains visible and version numbering/history is correct.
- [ ] As customer, approve the current version. Confirm the approval actor/time is recorded, the approved version is identifiable, and subsequent change requests are not offered for that version.
- [ ] Try generating or downloading production files before approval. Confirm the server blocks it even if the UI is bypassed.
- [ ] Confirm configured email events for order confirmation, proof update, pipeline update, and completion reach the intended address once; with email unconfigured, confirm `logged_fallback` records are clear and no false “sent” status is shown.

## E. Print generation and production files

- [ ] For a browser-designed item, generate output only after approval. Inspect PDF and PNG page size, effective DPI, bleed, trim marks, orientation, text placement, images, color, font, and content against the approved proof.
- [ ] Use designs with every supported typeface and a non-default color. Confirm output matches the approved designer/proof.
- [ ] For a three-row CSV, confirm exactly three corresponding row PDFs and PNGs are generated, row values map correctly, long values fit, and row filenames are unambiguous.
- [ ] For CSV output, verify physical dimensions, DPI, bleed, and trim marks at full resolution, not only the thumbnail.
- [ ] Upload PDF and AI source artwork and generate production files. Confirm the source is retained and production PNG/PDF are rasterized with the configured dimensions, bleed, DPI, preview-to-output fidelity, and readable download naming. The implementation now rasterizes PDF-compatible AI files; verify this connected flow before sign-off.
- [ ] Confirm output bundle folder follows `OrderID_ProductType_Date_Output`, downloads are authenticated, and production file records point to the approved proof version.
- [ ] Confirm archive/lock behavior does not allow replacing, deleting, or exposing generated files through customer APIs.

## F. Customer dashboard and reorder

- [ ] Update profile name/contact fields and reload. Confirm changes persist and role/account ID cannot be changed by customer input.
- [ ] Confirm order list, totals, statuses, pipeline counts, saved designs, active proofs, and proof history match the database for the signed-in customer.
- [ ] Open a paid invoice. Check customer/order details, GBP amount, subtotal, discount, VAT rate/amount, and total against the paid order.
- [ ] Reorder an eligible saved design. Confirm an owned clone is created with expected settings and checkout starts without reopening the designer.
- [ ] Try reorder with another customer's saved-design ID, a deactivated product, and an invalid design. Confirm safe denial and no order is created.
- [ ] Confirm empty states for new customers and customers with no saved designs/proofs are actionable.
- [ ] If the account has more than 500 orders or saved designs, verify the full history/library is reachable and page boundaries do not duplicate or omit rows.

## G. Admin dashboard, people/catalogue, operations, and exports

- [ ] Confirm overview metrics for orders, open jobs, revenue, proof queue, product-family throughput, and charts match independent database totals for the same date range/status definitions.
- [ ] Search jobs by order number, customer name/email, product, and division. Combine stage/date/family filters and clear filters; confirm correct results.
- [ ] Open a job and verify customer/order/payment details, proof versions, production readiness, and available files are correct.
- [ ] Try advancing each production stage. Confirm only permitted next-stage transitions work and unapproved/missing-output jobs cannot move through a gated stage.
- [ ] Complete a job. Confirm stage, timestamp/audit, and customer completion notification/email log update once.
- [ ] Archive and unarchive a completed order. Confirm it appears in the expected active/archive views and remains searchable.
- [ ] Edit a product/template display name inline, save, reload, and confirm the storefront/dashboard label updates without changing the underlying product identity.
- [ ] Toggle product/template availability off and on. Confirm public catalogue/configure/checkout behavior follows availability; existing order history remains intelligible.
- [ ] Change a customer's role only through the admin control, reload, and verify the role change works and is audited/permission-safe.
- [ ] Export Xero-shaped CSV and JSON. Compare order IDs, dates, GBP currency, subtotal, discounts, VAT mappings, totals, and row counts to paid orders; confirm unpaid/duplicate records are handled correctly.
- [ ] Check email log states for sent/fallback/failed cases without exposing secrets or message contents unnecessarily.
- [ ] Create enough test records to cross a 500-row query page and 100-ID filter batch, or inspect full database counts. Verify admin results, chart totals, and Xero exports include every matching record.

## H. Responsive, accessibility, performance, and failure handling

- [ ] Repeat core storefront, configurator, designer, dashboard, proof, and admin actions at desktop, tablet, and narrow mobile widths.
- [ ] Check no horizontal overflow, clipped controls, hidden save/checkout actions, broken tab navigation, or unusable table/card content.
- [ ] Use keyboard only for navigation, dialogs, tabs, form controls, designer non-canvas actions, and confirmation flows. Confirm focus is visible and labels/errors are announced.
- [ ] Check contrast, zoom to 200%, and browser text scaling on public and authenticated pages.
- [ ] Verify loading, empty, stale-session, network-error, missing catalog, missing environment, expired signed URL, and server-error states are understandable and recoverable.
- [ ] Confirm protected pages do not flash private data while authentication resolves, and sign-out invalidates access to protected content.
- [ ] Check initial page load and core interactions on a throttled mobile connection; confirm no severe delays or repeated requests block checkout.

## I. Deployment smoke pass

Run these after deployment to the new Vercel account and dedicated Supabase project, using Stripe test mode:

- [ ] Verify deployed commit, HTTPS, canonical app URL, and successful production build.
- [ ] Confirm migrations/seeds, Supabase Auth Site URL/callback allowlist, storage buckets/policies, and Stripe webhook endpoint/signing secret match the deployed URL.
- [ ] Sign up/in as the deployment customer and admin accounts. Repeat the access-boundary checks in section B.
- [ ] Repeat one complete customer flow: catalogue → configure → design/upload → save → Stripe test checkout → proof change request/version → approval → production output → completion.
- [ ] Repeat one variable-data CSV order end-to-end and inspect each generated row file.
- [ ] Repeat admin search, stage advancement, archive, role/catalogue edit, metrics, and Xero export.
- [ ] Confirm Stripe webhook retry is idempotent and emails or fallback logs work in the deployment environment.
- [ ] Confirm private bucket objects and production outputs cannot be fetched anonymously or by another customer.
- [ ] Review Vercel and Supabase logs for errors, leaked secrets, or unexpected public access. Verify backup/restore expectations before real customer data is stored.
- [ ] Record every failed check, fix and redeploy, then rerun the failed check plus impacted end-to-end flow. Do not use live payment keys until test mode is signed off.

## Sign-off

- [ ] All known audit gaps above are fixed or explicitly accepted with documented behavior.
- [ ] All applicable local/staging checks have recorded results and no unresolved release-blocking failures.
- [ ] All deployment smoke checks have recorded results.
- [ ] PRD requirement owner has reviewed remaining scope and approved the release decision.
