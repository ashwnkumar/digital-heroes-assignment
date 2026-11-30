# Print House Co.

Print House Co. is a Level 2 web-to-print assessment project. It provides a GBP storefront for six print product families, a browser designer, Stripe test checkout, customer proof review, and an admin production workflow.

## Project status

- The redesign and customer/admin workflows are on `main`.
- Phase 6 local QA and the PRD source audit are complete. Connected-environment QA and account-owner deployment remain; private finished-art upload verification is still open. Track the work in [`docs/PHASE_PROGRESS.md`](docs/PHASE_PROGRESS.md), [`docs/PHASE6_QA_CHECKLIST.md`](docs/PHASE6_QA_CHECKLIST.md), [`docs/PHASE6_DEPLOYMENT_CHECKLIST.md`](docs/PHASE6_DEPLOYMENT_CHECKLIST.md), and the Phase 4/5 manual test guides.
- Use Stripe test mode for this assessment. Catalog prices are illustrative; validate the company-approved prices, VAT treatment, and Xero account/tax mapping before any real transactions.
- The homepage, calculator, configurator, and gallery use the six product photos in `public/images/products/`. The shared map is `src/lib/product-images.ts`; replacing a photo does not require a database reset.

## Requirements

- Node.js 20.9 or newer (the installed Next.js package declares `>=20.9.0`).
- npm.
- A Supabase project. For the assessment/deployment, create a dedicated project and account as required by the PRD; do not reuse a personal or unrelated project.
- Stripe test-mode credentials and the Stripe CLI for local checkout webhook testing.
- Resend API key and a verified sending domain are required for real customer email delivery. The sender domain must be owned/controlled so its DNS records can be verified; the Vercel `*.vercel.app` hostname is not a valid sender domain. Without a verified sender, this POC records email events in `email_logs` as `logged_fallback` and does not deliver them to customer inboxes.

## Local setup

1. Install packages:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Supabase values and local app URL. Add Stripe test keys to exercise checkout. Keep `.env.local` and all secrets out of Git.

3. Link the Supabase CLI to the dedicated project and apply the complete migration chain plus seed catalog. See [Database setup](#database-setup).

4. Start the app:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000`.

### Environment variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Canonical app origin; `http://localhost:3000` locally | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key used by the browser and SSR client | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side admin/database/storage access; keep secret | Yes for checkout, webhooks, admin tools, and production output |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe test publishable key; reserved for browser-side Stripe integrations | Not currently read by the hosted Checkout redirect flow |
| `STRIPE_SECRET_KEY` | Stripe test secret key; keep secret | Checkout and webhook |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the local Stripe listener or hosted webhook | Checkout and webhook |
| `RESEND_API_KEY` | Resend API key; keep secret | Required for real email delivery |
| `EMAIL_FROM` | Sender address on a verified Resend domain | Required for real email delivery |

The server also accepts `SUPABASE_SECRET_KEY` as an alternative service credential in checkout/admin code. Prefer the service-role key expected by the current setup. Never expose either key to a client component or commit it.

## Database setup

The Supabase schema is versioned in `supabase/migrations/`. The historical migration chain includes the earlier INR/VAT localization and the forward migration that restores the intended GBP/VAT setup. Apply migrations in order; do not skip `0007_gbp_vat_checkout.sql`.

For a new, dedicated assessment/demo project:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npm run db:push:dry-run
npm run db:push:with-seed
```

`db:push:with-seed` applies unapplied migrations and loads the six demo divisions, products, templates, and gallery entries. Routine migrations can use `npm run db:push:remote`; that does not refresh the seed catalog.

The seed catalog contains illustrative assessment values. Supabase recommends not loading seed data into a production database; for a real production catalog, use the migration-only push and load company-approved catalog data through a separately reviewed process.

`npm run db:reset:remote` is destructive: it drops user-created objects in the linked remote database, replays migrations, and seeds data. Use it only for the explicitly disposable test project after checking the CLI target. Never use it for the deployment database.

Core schema:

- `profiles`, `organizations`: customer/admin accounts and organization billing context.
- `divisions`, `products`, `templates`, `gallery_items`: storefront catalog and design templates.
- `saved_designs`: reusable product configuration, canvas state, artwork references, CSV reference, and readiness score.
- `orders`, `order_items`: payment, GBP/VAT totals, configuration snapshot, and production source data.
- `proof_versions`, `proof_approval_logs`: customer proof decisions, version history, and audit trail.
- `production_files`: generated PDF/PNG/ZIP metadata and approval-gated download state.
- `email_logs`: Resend delivery state or local fallback audit events.

Storage buckets are private: `artwork-uploads`, `proof-previews`, and `production-outputs`. Customer row-level security limits access to owned records. Production outputs and admin views require the administrator role.

## Accounts and roles

Create separate customer and administrator test accounts through `/signup`. New profiles start as `customer`. Promote the designated test administrator in the Supabase SQL Editor, replacing the email:

```sql
UPDATE public.profiles AS p
SET role = 'admin'
FROM auth.users AS u
WHERE p.id = u.id
  AND lower(u.email) = lower('admin@example.com')
RETURNING p.id, p.email, p.role;
```

Sign out and back in after changing the role. Use `/dashboard` for customer workflows and `/admin` for administrator workflows. Do not store test passwords in this repository; share them with the assessment team through an approved private channel or password manager. Do not demote the only admin account.

## Stripe test checkout

For local payments, keep the Next.js server running and start a second terminal:

```powershell
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the printed `whsec_...` listener secret into `.env.local` as `STRIPE_WEBHOOK_SECRET`, then restart Next.js. Use a Stripe test payment method only. The webhook handles `checkout.session.completed` and `checkout.session.async_payment_succeeded`, verifies the event signature, and finalizes the order through a service-only database function.

The customer dashboard supports profile edits, order tracking, saved designs, one-click reorder, and paid-order VAT invoices. Artwork proofs are shown in an ordered table; opening a proof gives the customer its preview, print-team notes, and approve/request-changes actions. The admin console supports job filters and stage advancement, proof versioning and print generation, production downloads, completion/archive controls, reports, Xero-shaped CSV/JSON exports, and account/catalog controls.

## Verification

Automated checks:

```powershell
npm run test
npm run lint
npx tsc --noEmit
npm run build
```

`npm run build` uses Next.js Webpack mode. This build completed successfully in the Windows development environment; the default Turbopack production build attempted to create a Windows junction for `sharp` and was denied by the sandbox. The development server continues to use the configured Turbopack setup.

Manual workflows:

- Phase 4 proof, CSV, print, and email checks: [`docs/PHASE4_MANUAL_TEST_GUIDE.md`](docs/PHASE4_MANUAL_TEST_GUIDE.md).
- Phase 5 dashboard and admin checks: [`docs/PHASE5_MANUAL_TEST_GUIDE.md`](docs/PHASE5_MANUAL_TEST_GUIDE.md).
- Phase 3 private finished-art upload verification remains an open Phase 6 task.

## Architecture map

- Next.js App Router pages: `src/app/`.
- Auth, Supabase clients, pricing, fitting, checkout, email, and print generation: `src/lib/`.
- Reusable dashboard, proof, designer, and admin UI: `src/components/`.
- Database migrations and catalog seed: `supabase/migrations/`, `supabase/seed.sql`.
- Product photography: `public/images/products/`, mapped by `src/lib/product-images.ts`. Gallery rows can still override the local product image with their `image_url`.
- Types: `src/types/database.ts`.

The designer saves a customer-owned design. Checkout recomputes its quote server-side, creates a Stripe Checkout session, and persists a pending order. A signed webhook finalizes payment and creates proof version 1. Customers approve a proof or request revisions; admin-issued versions return to customer review. Production output is generated server-side after approval and remains private behind storage policies and the database approval gate.

## Deployment handoff

Deployment must use the new Vercel account and new dedicated Supabase project described by the PRD. The project owner must create/access those accounts, enter private keys, and configure the Stripe webhook after the Vercel URL is assigned. To deliver PRD email notifications to customer inboxes, the project owner also needs access to a domain's DNS settings, must add Resend's verification records, then set `RESEND_API_KEY` and a matching `EMAIL_FROM` in Vercel. The Vercel `*.vercel.app` hostname cannot be used as the sender domain. Until a sender domain is verified, notifications are recorded as `logged_fallback` only. Follow [`docs/PHASE6_DEPLOYMENT_CHECKLIST.md`](docs/PHASE6_DEPLOYMENT_CHECKLIST.md). Keep deployment in Stripe test mode for the assessment and verify the production catalog and tax mappings before any real payment configuration.
