# Digital Heroes Web-to-Print — Phase Tracker & Agent Handoff

> **Purpose:** Single living progress tracker for the 48-hour build of the **Digital Heroes PRD (Level 2)** web-to-print platform. Any developer or AI agent picking up this repo can read this file + `DECISIONS.md` + `AGENTS.md` and resume immediately without re-discovering architecture, conventions, or gotchas.

**Last Updated:** 2026-11-30  
**Current Status:** **The redesign is merged to `main`; local QA and the PRD source audit are complete. Connected-environment QA and account-owner deployment remain.** Phase 3 private-upload verification remains open. The PRD E2E checklist and known manual checks are in `docs/PRD_END_TO_END_TEST_CHECKLIST.md`.

---

## 1. Project Context & Non-Negotiable Constraints

- **Product:** Subscription-free, transactional custom web-to-print platform with **6 print divisions** under one roof:
  1. `labels-stickers` (Labels & Stickers)
  2. `race-event-numbers` (Race & Event Numbers)
  3. `mtb-boards` (MTB Boards)
  4. `stamps` (Stamps)
  5. `trophies` (Trophies)
  6. `laser-cut-work` (Laser-Cut Work)
- **Market Defaults (POC):** UK-oriented GBP checkout, 20% VAT, and no separate shipping fee. Catalog prices are illustrative GBP demo values; see `DECISIONS.md`.
- **Roles & Security Boundary:**
  - **Visitor:** Browse product ranges, work gallery, instant calculator; initiate signup/order.
  - **Customer:** Manage profile, configure/design/upload, approve or request changes on proofs, view order history, one-click reorder, download invoices. **Must NEVER see `production_files` or other customers' data.**
  - **Administrator:** Manage users/orders/products/templates, advance pipeline (`QUOTE` → `ORDER` → `ARTWORK` → `PROOF` → `PRODUCTION` → `COMPLETED`), download approval-gated print files & per-row CSV merge outputs, view reports & Xero-ready exports.
- **Deployment Constraints (PRD §15):**
  - Deploy to a **new Vercel account** and a **new Supabase project** (never personal/existing).
  - Never commit `.env.local` or secrets.
- **Ambiguity Decisions:** Documented in `DECISIONS.md` (pricing formula, `.ai`/`.pdf`/`.svg`/`.png` upload handling, proof-after-checkout approval gate, server-side PDF/PNG + CSV merge under `OrderID_ProductType_Date_Output/`, Stripe Test Mode, Resend with `email_logs` fallback, Xero-ready schema).

---

## 2. Tech Stack & Critical Next.js 16 / Windows Gotchas

Read `AGENTS.md` and `node_modules/next/dist/docs/` before modifying Next.js APIs. Important repo specifics already configured:

1. **Framework Versions (`package.json`):**
   - `next`: `16.4.6` (App Router + Turbopack)
   - `react` / `react-dom`: `19.3.0`
   - `tailwindcss`: `4.3.3` + `@tailwindcss/turbopack`: `4.3.3`
   - `@supabase/supabase-js` + `@supabase/ssr`
   - Stripe server SDK for test-mode Checkout and signed webhooks
   - `shadcn`: `4.23.1` (`radix-nova` style, `radix-ui`, `lucide-react`, `sonner`, `next-themes`)
   - Phase 3 canvas/data tools: `konva`, `react-konva`, and `papaparse`
2. **Next.js 16 `proxy.ts` (NOT `middleware.ts`):**
   - `src/proxy.ts` exports `async function proxy(request: NextRequest)`. Do **not** recreate `middleware.ts`.
3. **Next.js 16 `cacheComponents: true` + `partialPrefetching: true` (`next.config.ts`):**
   - Any Server Component or Layout calling dynamic APIs (`cookies()`, `headers()`, `searchParams`, `createClient()`, `requireAuth()`, `requireAdmin()`) **must** be wrapped in `<Suspense>` inside its page/component shell so `next build` succeeds without `Uncached data was accessed outside of <Suspense>` errors.
4. **Windows Turbopack CSS Fix (`next.config.ts`):**
   - `experimental.turbopackPluginRuntimeStrategy: "workerThreads"` is set in `next.config.ts` to prevent Turbopack child-process crashes when compiling Tailwind v4 CSS on Windows. Keep this setting intact.
5. **shadcn/ui v4 (`components.json`):**
   - Components use `import { cn } from "cn"` (the `cn` npm package, re-exported in `src/lib/utils.ts`) and `radix-ui` unified imports.
   - To add more shadcn components on Windows without `npx` PATH errors, prefer:
     `.\node_modules\.bin\shadcn.cmd add <component> -y`

---

## 3. Environment & Database State

### Required `.env.local` Variables (see `.env.example`)

- **Active in Phase 1–3:**
  - `NEXT_PUBLIC_APP_URL` (`http://localhost:3000`)
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
- **Needed in Phase 4:**
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
  - `RESEND_API_KEY`, `EMAIL_FROM`

### Supabase SQL Migrations (`supabase/`)

- `supabase/migrations/0001_initial_schema.sql` — creates:
  - Enums: `user_role`, `pipeline_stage`, `payment_status`, `proof_status`
  - Tables: `organizations`, `profiles`, `divisions`, `products`, `templates`, `gallery_items`, `saved_designs`, `orders`, `order_items`, `proof_versions`, `proof_approval_logs`, `production_files`, `email_logs`
  - Triggers/Functions: `handle_new_user()` (defaults new signups to `'customer'`), `is_admin()` (`SECURITY DEFINER`)
  - Strict RLS policies across all tables + private Storage buckets (`artwork-uploads`, `proof-previews`, `production-outputs` [admin-only])
- `supabase/seed.sql` — seeds all **6 divisions**, **6 parameter-driven products** (with dynamic dimension bounds, bleed/DPI specs, materials, volume discount tiers), **6 templates** (with printable zone & per-placeholder fitting rules), and **6 gallery items**.
- `supabase/migrations/0002_artwork_storage_limits.sql` — applies private artwork bucket MIME and 25 MB file-size limits; run after `0001`.
- `supabase/migrations/0003_backfill_auth_profiles.sql` — ensures the auth-user profile trigger exists and creates missing customer profiles for existing Auth users; safe to rerun.
- Historical: `supabase/migrations/0004_india_market_localization.sql` — renames VAT fields to GST, changes new-order currency to INR, adds the ₹99 POC shipping amount, and updates seeded catalog prices. Keep in the applied migration chain; `0007_gbp_vat_checkout.sql` restores GBP/VAT afterward.
- `supabase/migrations/0005_inr_checkout.sql` — restricts customer-side order writes and adds service-role-only, transactional order creation/payment-finalization functions. Run after `0004`. Existing proof-response policies remain unchanged until their replacement API is implemented. (historical India/INR implementation; GBP/VAT behavior is restored by `0007_gbp_vat_checkout.sql`).
- `supabase/migrations/0006_proof_print_email.sql` - Phase 4 proof, print-output, and email workflow schema.
- `supabase/migrations/0007_gbp_vat_checkout.sql` - forward recovery migration: restores VAT column names and 20% defaults, GBP orders, zero shipping, and GBP validation in checkout functions. Apply after `0006`.
- Apply migrations `0001` through `0007` before testing checkout; run `supabase/seed.sql` after `0007` when loading or refreshing the demo catalogue.

---

## 4. Phase-by-Phase Roadmap & Current Progress

### Phase 1: Foundation, Schema, Auth & Boutique-Industrial Shell — **DONE**

- [x] Initialize Next.js 16 + TypeScript + Tailwind v4 + `shadcn/ui` (`radix-nova`)
- [x] Create `DECISIONS.md` and `.env.example`
- [x] Author complete database schema, RLS policies, and storage buckets (`supabase/migrations/0001_initial_schema.sql`)
- [x] Author seed data for 6 divisions, parameter-driven products, templates, and gallery (`supabase/seed.sql`)
- [x] Implement Supabase SSR clients (`src/lib/supabase/env.ts`, `client.ts`, `server.ts`, `admin.ts`)
- [x] Implement Next.js 16 session refresh & route guard (`src/proxy.ts`) + server RBAC helpers (`src/lib/auth.ts`)
- [x] Implement Auth Server Actions (`src/app/actions/auth.ts`) + `/login`, `/signup`, `/auth/callback`
- [x] Implement Boutique-Industrial theme (`src/app/globals.css`, `src/app/layout.tsx`, `src/components/layout/*`)
- [x] Build Landing Hub (`src/app/page.tsx`), Customer Dashboard shell (`src/app/dashboard/page.tsx`), and Admin Console shell (`src/app/admin/page.tsx`)
- [x] Verified `npm run build` (exit 0) and `npm run lint` (exit 0)

**Files created in Phase 1:**

- Config & Docs: `next.config.ts`, `components.json`, `.env.example`, `DECISIONS.md`, `docs/PHASE_PROGRESS.md`
- Database: `supabase/migrations/0001_initial_schema.sql`, `supabase/seed.sql`
- Types & Libs: `src/types/database.ts`, `src/lib/auth.ts`, `src/lib/catalogue-fallback.ts`, `src/lib/utils.ts`, `src/lib/supabase/{env,client,server,admin}.ts`
- Routing & Auth: `src/proxy.ts`, `src/app/actions/auth.ts`, `src/app/auth/callback/route.ts`, `src/app/login/page.tsx`, `src/app/signup/page.tsx`, `src/components/auth/auth-forms.tsx`
- Layout & Pages: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/admin/page.tsx`, `src/components/layout/{brand-logo,site-header,site-footer}.tsx`, `src/components/ui/*`

---

### Phase 2: Storefront, Gallery, Dynamic Configurator & Pricing Engine — **DONE**

Goal: Make the 6 divisions interactive, wire the live work gallery, and build a shared, unit-tested pricing engine.

- [x] Create `src/lib/pricing.ts` — pure deterministic pricing calculator (area cm2, setup fee, material multiplier, volume discount tiers, VAT-inclusive totals, Xero line-item calculation) shared by client UI & server checkout API
- [x] Add unit tests for `src/lib/pricing.ts` (verify min prices, dynamic sizes, volume discount floors, VAT math)
- [x] Build Live Work Gallery component (`#gallery` on `/` + `/gallery` or filter tabs by division reading `public.gallery_items`)
- [x] Build Dynamic Product Configurator route (`/configure/[divisionSlug]` or `/products/[slug]`):
  - Dynamic width/height inputs clamped to `min/max_width_mm` & `min/max_height_mm`
  - Orientation selector (`landscape` / `portrait` / `square`)
  - Material selector showing multiplier & finish
  - Quantity selector + quick volume-tier pills showing automatic discount savings
  - Live instant pricing breakdown (unit price, discount %, ex-VAT, VAT, VAT-inclusive total in GBP)
  - Entry CTAs: **"Design in Browser"** (→ Phase 3) and **"Upload Finished Artwork"** (→ Phase 3)
- [x] Add standalone Instant Price Calculator surface accessible from header/home (`/calculator`)
- [x] Verify pricing tests, lint, and production build (Phase 2)

---

### Phase 3: Constrained Web-to-Print Designer & Artwork Upload — **SAVE VERIFIED · REMAINING QA**

Goal: In-browser artwork creation locked to printable zones + per-placeholder fitting + CSV preview + file upload path.

- [x] Create shared placeholder fitting helper (`src/lib/fitting.ts`) implementing shrink-to-fit, horizontal tracking (`tracking_em`), and `min_font_pt`/`max_font_pt` clamping (reused in Phase 4 server PDF/PNG generator)
- [x] Build Web-to-Print Canvas Designer (`/design/[productSlug]`) with Konva:
  - Load template `printable_zone`, bleed margin, and safe zone guides
  - Add/edit text and local logo/image layers; move/resize/rotate — **hard-clamped inside printable zone**
  - Real-time proof preview toggle
  - CSV variable-data upload, column mapping, and selected-row canvas preview
- [x] Build Finished Artwork Upload path (`PDF`, `SVG`, `AI`, `PNG`) with client validation, private Storage upload, file preview, and bucket-side MIME/size limits
- [x] Implement **Save Design** to `public.saved_designs` with configuration snapshot, canvas state, artwork paths, and readiness score
- [x] Test fitting and designer geometry; browser-verify drag, CSV row preview, and guest sign-in guards
- [x] Apply `0003_backfill_auth_profiles.sql` and verify authenticated saved-design persistence in Supabase (user confirmed the saved row)
- [ ] Confirm `0002_artwork_storage_limits.sql` is applied and verify authenticated private finished-art upload
- [x] Run a clean `npx tsc --noEmit` and `npm run build`

---

### Phase 4: Checkout, Proof Versioning & Server-Side Print Engine — **COMPLETE · USER VERIFIED**

Goal: Transactional Stripe checkout, versioned proof approvals, and server-side 300 DPI print output + CSV merge.

- [x] Add server-side quote validation/recomputation and a **Save & continue to checkout** path using GBP Stripe Checkout (pence) without a separate shipping charge (`src/lib/checkout.ts`, `/api/checkout`).
- [x] Add signed Stripe webhook handling and transactional, idempotent payment completion: persist GBP orders/items, billing address when available, Xero payload with VAT mapping flagged for configuration, and Proof `v1` plus its creation log (`/api/webhooks/stripe`, `0005_inr_checkout.sql` followed by GBP/VAT restoration in `0007_gbp_vat_checkout.sql`).
- [x] Reset/reseed the disposable Supabase database through migrations `0001`-`0007`; user confirmed migration/catalog checks and a successful GBP Stripe test payment.
- [x] Build Proof Review & Versioning flow:
  - Customer can **Approve** (`approved`) or **Request Changes** (`changes_requested` + notes), with server-side ownership checks and audit logs
  - Admin can issue `v2`, `v3`, ... with revised snapshot data; customer dashboard shows version history
  - **Approval Gate:** database trigger and service RPC keep production files locked until their proof is `approved`
- [x] Build **Server-Side Print-File & CSV Merge Engine** (`src/lib/print-engine.ts` + admin API using `pdf-lib` + `sharp` + `jszip`):
  - High-resolution `PDF` and `PNG` with configured `bleed_mm`, trim marks, and `dpi`
  - Per-row CSV merge generating PNG/PDF for each row using `src/lib/fitting.ts` (maximum 500 rows per bundle)
  - Deterministic folder/bundle naming: `OrderID_ProductType_Date_Output/` stored in private `production-outputs` bucket
- [x] Implement transactional email helper (`src/lib/email.ts`) using Resend with `email_logs` persistence on order confirmation, proof updates, and job completion; logs a fallback when Resend is not configured and deduplicates order/completion notifications
- [x] Add print-engine unit coverage for approval gating, physical output sizing, and per-row CSV output
- [x] Apply `supabase/migrations/0006_proof_print_email.sql` and `0007_gbp_vat_checkout.sql` through the remote reset workflow.
- [x] End-to-end verify proof response/versioning, approval-gated outputs, CSV bundle generation, and email delivery/log fallback in the connected environment (user confirmed the tested flow works; usability follow-ups are deferred below).

---

### Phase 5: Customer Dashboard & Admin Production Console — **MERGED TO MAIN · MANUAL QA PENDING**

Goal: Complete all 6 Customer Dashboard modules (PRD §10) and all 6 Admin Console capabilities (PRD §11).

- [x] **Customer Dashboard (`/dashboard`):**
  1. Account & profile editor with ownership-safe update action
  2. Order history with pipeline counts, payment state, and GBP totals
  3. Saved designs library with configuration, CSV row count, and readiness score
  4. Active proofs & version history with approve / request changes
  5. **One-click reorder** clones an owned saved design and goes directly to checkout
  6. Downloadable paid-order PDF invoices with VAT breakdown
- [x] **Admin Production Console (`/admin`):**
  1. Searchable job database filtered by stage, customer, date, division, and product
  2. Production lock indicators and server-checked unlocks tied to proof approval
  3. Authenticated downloads for generated ZIP/PDF/PNG and per-row CSV merge outputs
  4. One-stage-at-a-time pipeline advancement, with approval/output checks and completion email trigger
  5. Order/revenue/throughput metrics plus Xero-shaped CSV and JSON exports
  6. Completed job archive and admin controls for account roles, product names/availability, and template names/availability
- [ ] User-led manual QA in `docs/PHASE5_MANUAL_TEST_GUIDE.md` against the connected Supabase / Stripe test environment. Phase 5 is included in `main`.

---

### Phase 6: QA, Verification, Documentation & Final Deploy — **IN PROGRESS · SOURCE AUDIT COMPLETE, CONNECTED QA OPEN**

Goal: Full verification against PRD §16 Testing Checklist and clean handover.

- [x] Re-run local automated QA after the print fixes: 52 tests pass across 7 files; TypeScript and ESLint pass; production build passes with Next.js Webpack mode and local fonts.
- [x] Replace starter README with project setup, environment, schema, architecture, account, testing, and deployment guidance. Test account creation is documented; passwords are intentionally kept out of Git.
- [x] Prepare `docs/PHASE6_QA_CHECKLIST.md`, `docs/PHASE6_DEPLOYMENT_CHECKLIST.md`, and `docs/PRD_END_TO_END_TEST_CHECKLIST.md` for remaining manual checks and account-owner tasks.
- [ ] Complete connected-environment PRD §16 checks (signup/login, RBAC isolation, live pricing, designer constraints, private uploads, proofs/approval, server print/CSV output including the corrected customer artwork placement, reorder, admin pipeline, mobile/desktop, edge cases).
- [ ] Deploy the approved code branch to the **new Vercel account** with the **new dedicated Supabase project**, configure environment variables and Stripe webhook, then smoke-test the live URL. Account/project creation and production credentials are user-owned tasks.

---

## Deferred UX Polish Backlog (Address After All Phases)

Review these reported usability issues during final QA. Confirm whether they were resolved in the redesign before removing them from the backlog. The preview issue was reported with screenshots in the task history.

- [x] Improve the proof preview: preview files use their actual generated format, and raster artwork opens inline with a full-size view.
- [x] Replace the blank-tab print-bundle flow with a same-tab attachment download after generation completes.
- [x] Give the downloaded ZIP and its top-level folder readable product/date names without exposing the internal order UUID.
- [x] Clarify the post-approval admin action as **Complete order**; the admin proof controls do not offer a second approval action.

---

## 5. How the Next Agent Should Resume

1. Read `AGENTS.md`, `DECISIONS.md`, and this file (`docs/PHASE_PROGRESS.md`).
2. Check whether migrations `0001` through `0007` and `seed.sql` have been applied to the Supabase project.
3. Run Phase 5 user-led manual QA using `docs/PHASE5_MANUAL_TEST_GUIDE.md`; checkout tests need the local Stripe listener if it is not already running.
4. Finish Phase 3 verification with a signed-in test account: upload a supported file, confirm private ownership in Storage, save a design, and verify its `saved_designs` row.
5. Phase 4 migrations are already applied to the user-confirmed test database. Do not reset it again without explicit direction.
6. Before production, validate catalog prices and the approved VAT treatment against the PRD/company, and configure the correct Xero tax mapping.
7. After each phase, update this file and share clear verification steps. Phase 6 owns full end-to-end QA and production build.


## GBP/VAT Restoration Checklist

- [x] Reset/reseed the disposable Supabase database through the remote CLI workflow (user-confirmed).
- [x] Confirm the seed catalog and restored GBP/VAT schema/defaults (user-confirmed).
- [x] Complete a GBP Stripe test payment successfully (user-confirmed).
- [ ] Verify persisted order VAT/zero-shipping values, proof creation, and the Xero payload in the remote database.
