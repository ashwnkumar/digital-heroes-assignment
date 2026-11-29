# Phase 5 manual verification guide

Use the connected Supabase test project and Stripe test mode. Sign in with a normal customer account at `/dashboard` and a separate administrator account at `/admin`.

## What needs to be running

- Keep the Next.js development server running.
- Profile updates, invoices, admin reports, catalogue management, and order filtering use the connected Supabase project; they do not need another terminal.
- Reorder starts a new Stripe Checkout session. If the local Stripe webhook listener is not already running, open a second terminal and run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Keep its `STRIPE_WEBHOOK_SECRET` configured in `.env.local` and restart Next.js after changing that value.

## Customer portal (`/dashboard`)

1. Edit the name, phone, or company and select **Save profile**. Reload; the saved values should remain. Email is read-only.
2. Check **Order history**. Existing orders show their placed date, payment status, GBP total, and pipeline stage. Stage counters should match the visible order data.
3. For a paid order, choose **Download PDF**. The invoice should show the order number, billed customer, item and quantity, subtotal, discount, VAT rate and amount, zero shipping, and total paid. Compare amounts with the corresponding order row.
4. Under **Saved designs**, inspect the configuration, readiness score, and CSV row count. Choose **Reorder** on an active product design. It should clone the saved design and proceed directly to Stripe Checkout without reopening the designer. Complete the session in Stripe test mode and verify a new order appears after the webhook is processed.
5. In **Proofs & version history**, check that all versions and statuses are shown. A pending proof should allow preview, approval, or a nonempty change request; already-resolved versions should not show response actions.

## Admin console (`/admin`)

1. Review the metric cards and division throughput. Revenue should include paid GBP orders; completed-job counts should match the completed jobs.
2. In **Production jobs**, search by order number, customer name, email, product, or division. Try each stage filter, division filter, and date range. Archived jobs should be hidden until **Include archived completed jobs** is checked.
3. Advance a job one stage at a time. Attempts to skip a stage or enter production without an approved proof should be rejected. Completion must go through **COMPLETED** after proof approval and unlocked production output; the configured completion email is sent or logged as a fallback.
4. Before approval, production files should show locked and downloads should be unavailable. After proof approval and bundle generation, download the ZIP and its per-row PDF/PNG outputs from the job row. Verify the files match the approved proof and CSV rows.
5. Archive a completed order, confirm it disappears from the default list, then include archived jobs and restore it.
6. Download **Xero CSV** and **Xero JSON**. Check invoice number, customer, line items, GBP, account code, 20% VAT fields, zero shipping, and invoice total against paid orders. These are assessment exports and still require accounting configuration before any live Xero import.
7. Under **User, product & template management**, change a non-current admin account's role (when available), edit a catalogue name, and toggle an item inactive/active. Reload to confirm each saved change. Restore test catalogue values and visibility afterward. Do not demote the only administrator account.

## Expected local checks

TypeScript and ESLint pass for this implementation. The production build result is recorded in [`PHASE6_QA_CHECKLIST.md`](PHASE6_QA_CHECKLIST.md); the build command uses Webpack for a repeatable Windows build. Do not run the production build concurrently with a development server using `.next`.
