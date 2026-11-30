# Phase 6 QA checklist

Run these checks against a dedicated Supabase assessment project and Stripe test mode. Use separate customer and admin accounts. Record the date, branch/deployment URL, account role, and pass/fail notes without recording passwords or secret keys.

## Automated checks

- [x] Unit tests: 52 tests across 7 files pass, including print placement, custom color, uploaded logos, uploaded PDF rasterization, and readable production bundle naming.
- [x] TypeScript: `npx tsc --noEmit` passes.
- [x] ESLint: `npm run lint` passes.
- [x] Production build: `npm run build` uses Next.js Webpack mode and completed successfully after allowing the build worker to write nested `.next` prerender output in the OneDrive workspace.

## Phase 1: auth and access control

- [ ] Create a customer account, sign out, and sign back in.
- [ ] Promote a separate test account to admin and verify `/admin` loads.
- [ ] Verify a customer cannot load `/admin` or call admin routes successfully.
- [ ] Verify one customer cannot see another customer's profiles, saved designs, orders, proofs, invoices, or uploads.
- [ ] Verify customer routes cannot read `production_files` or objects in `production-outputs`.
- [ ] Verify logged-out users are redirected or receive 401/403 responses on protected routes.

## Phase 2: storefront and pricing

- [ ] Browse all six seeded divisions, product pages, and gallery items.
- [ ] Compare configurator pricing at minimum and default dimensions with the calculator.
- [ ] Verify material multiplier and volume-discount thresholds update unit price, discount, 20% VAT, and GBP total correctly.
- [ ] Try values below/above dimension and quantity limits; confirm the UI clamps or rejects them and the server rejects invalid checkout configuration.
- [ ] Verify no separate shipping charge is applied.

## Phase 3: designer and private artwork

- [ ] Design from a seeded template; add/edit/move/rotate elements and confirm they stay within the printable zone.
- [ ] Check placeholder fit rules and save/reload a design.
- [ ] Upload a supported finished-art file as an authenticated customer. Verify the object is in private `artwork-uploads` storage under that customer's folder and not publicly readable.
- [ ] Try an unsupported type and an oversized file; confirm they are rejected.
- [ ] Upload the synthetic CSV fixture, map columns, preview different rows, save, and confirm the CSV reference and row count persist.
- [ ] Verify a different customer cannot read or download the private upload.

## Phase 4: checkout, proof, and production output

- [ ] Use Stripe test mode and verify the signed webhook creates one paid GBP order, item, proof v1, and proof-created audit row.
- [ ] Deliver the same webhook event twice or use Stripe's retry mechanism; verify payment finalization is idempotent and does not duplicate orders/proofs.
- [ ] Confirm the customer can preview a pending proof, request changes with a note, and approve a new version.
- [ ] Confirm admin can issue a later version only in the allowed state and that the customer sees version history.
- [ ] Confirm output generation is rejected before approval and allowed after approval.
- [ ] Generate the CSV print bundle and inspect all row PDFs/PNGs for correct values, print dimensions, bleed, and resolution.
- [ ] Confirm unlocked production metadata is associated only with approved proofs; customer access remains blocked.
- [ ] Mark a complete production job complete and inspect the email log (`sent` or `logged_fallback`).

Use [`PHASE4_MANUAL_TEST_GUIDE.md`](PHASE4_MANUAL_TEST_GUIDE.md) for the detailed proof/CSV sequence and read-only evidence queries.

## Phase 5: customer and admin dashboards

- [ ] Update customer profile fields and confirm they persist without allowing role changes.
- [ ] Confirm order history, pipeline counts, totals, and paid-order PDF invoice values match the order record.
- [ ] Reorder a saved design. Confirm a clone is created and checkout begins without reopening the designer.
- [ ] Check proof history and ensure actions appear only for pending proofs.
- [ ] Search admin jobs by order, customer, email, product, and division; apply stage/division/date filters.
- [ ] Verify stage changes only advance one step and invalid production/completion transitions are rejected.
- [ ] Verify approved/unapproved locks, admin file downloads, completion notifications, and completed-job archive/restore.
- [ ] Export Xero CSV and JSON. Compare customer, line values, currency, VAT, account code, and totals with paid records. Confirm exports are not imported into a real accounting system before mapping is approved.
- [ ] Change and restore a test account role, product name/availability, and template name/availability.

Use [`PHASE5_MANUAL_TEST_GUIDE.md`](PHASE5_MANUAL_TEST_GUIDE.md) for the detailed dashboard walkthrough.

## Responsive and edge-case checks

- [ ] Inspect main pages at a narrow mobile viewport and desktop width: home, gallery, calculator, configurator/designer, login/signup, dashboard, and admin.
- [ ] Test expired/invalid proof IDs, order IDs, and production-file IDs.
- [ ] Test missing or invalid Supabase/Stripe configuration and confirm errors are understandable without exposing secrets.
- [ ] Test missing CSV, malformed CSV, invalid mapping, zero/one/many rows, and the configured maximum of 500 rows.
- [ ] Verify failed email delivery is logged as `failed` and does not undo a successful payment or pipeline update.

## Deployment acceptance

- [ ] Deploy from the approved branch to the new Vercel account and new dedicated Supabase project.
- [ ] Set the exact production Auth Site URL and `/auth/callback` redirect allowlist.
- [ ] Configure the Stripe test webhook at `/api/webhooks/stripe` and verify event delivery.
- [ ] Confirm Resend delivery or documented fallback, then re-run the core production smoke test.
- [ ] Obtain user/company sign-off for illustrative catalog pricing, VAT treatment, and Xero tax/account mapping.
- [ ] Keep the assessment in Stripe test mode unless there is a separate explicit decision and approved live-payment setup.
