# Digital Heroes Web-to-Print — Phase Tracker & Agent Handoff

> **Purpose:** Single living progress tracker for the 48-hour build of the **Digital Heroes PRD (Level 2)** web-to-print platform. Any developer or AI agent picking up this repo can read this file + `DECISIONS.md` + `AGENTS.md` and resume immediately without re-discovering architecture, conventions, or gotchas.

**Last Updated:** 2026-11-29  
**Current Status:** **Phase 2 Complete** · **Phase 3 In Progress** (designer + CSV preview underway)

---

## 1. Project Context & Non-Negotiable Constraints

- **Product:** Subscription-free, transactional custom web-to-print platform with **6 print divisions** under one roof:
  1. `labels-stickers` (Labels & Stickers)
  2. `race-event-numbers` (Race & Event Numbers)
  3. `mtb-boards` (MTB Boards)
  4. `stamps` (Stamps)
  5. `trophies` (Trophies)
  6. `laser-cut-work` (Laser-Cut Work)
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
  - Live instant pricing breakdown (unit price, discount %, ex-VAT, VAT, VAT-inclusive total)
  - Entry CTAs: **"Design in Browser"** (→ Phase 3) and **"Upload Finished Artwork"** (→ Phase 3)
- [x] Add standalone Instant Price Calculator surface accessible from header/home (`/calculator`)
- [x] Verify `tsc`, `lint`, `build`, and pricing tests

---

### Phase 3: Constrained Web-to-Print Designer & Artwork Upload — **IN PROGRESS**

Goal: In-browser artwork creation locked to printable zones + per-placeholder fitting + CSV preview + file upload path.

- **Implementation choice:** Konva / react-konva canvas with the existing Boutique-Industrial design system; Papa Parse for local CSV preview.
- [x] Create shared placeholder fitting helper (`src/lib/fitting.ts`) implementing shrink-to-fit, horizontal tracking (`tracking_em`), and `min_font_pt`/`max_font_pt` clamping (reused in Phase 4 server PDF/PNG generator)
- [x] Add unit tests for shared placeholder fitting, including minimum-font overflow and disabled shrink-to-fit behavior
- [ ] Build Web-to-Print Canvas Designer (`/design/[productSlug]`, implemented with Konva / react-konva):
  - [x] Load template `printable_zone`, bleed margin, and safe zone guides
  - [x] Add/edit text, choose font/size/color, move/resize/rotate text — **hard-clamped inside printable zone**
  - [ ] Upload logo/image and constrain it inside the printable zone
  - [x] Real-time proof preview toggle (same design elements with production guides hidden)
  - [x] CSV variable-data upload (`papaparse`) for products where `supports_csv_merge = true` (`race-event-numbers`, `mtb-boards`, `trophies`, `laser-cut-work`), column selectors & first-five-row table preview
  - [ ] Apply selected CSV mappings to the canvas and preview a selected merged row
- [x] Smoke-test designer route, text editing, adding text, proof preview, CSV row preview, and mobile overflow
- [ ] Build Finished Artwork Upload path (`PDF`, `SVG`, `AI`, `PNG`) with validation, private upload to `artwork-uploads` bucket, and preview card
- [ ] Implement **Save Design** to `public.saved_designs` with configuration snapshot & readiness score
- [ ] Verify print-area constraint clamping, CSV preview, upload validation, and `next build`

---

### Phase 4: Checkout, Proof Versioning & Server-Side Print Engine — **PENDING**

Goal: Transactional Stripe checkout, versioned proof approvals, and server-side 300 DPI print output + CSV merge.

- [ ] Integrate Stripe Checkout Session (`/api/checkout`) with server-side price recomputation via `src/lib/pricing.ts` + webhook handler (`/api/webhooks/stripe`)
- [ ] On payment capture: create `orders` (`ORDER` → `PROOF`), `order_items`, Xero-ready invoice payload, and Proof `v1` (`pending_review`) + `proof_approval_logs` entry
- [ ] Build Proof Review & Versioning flow:
  - Customer can **Approve** (`approved`) or **Request Changes** (`changes_requested` + notes)
  - Admin/designer can issue `v2`, `v3`, ...
  - **Approval Gate:** `production_files` remain locked (`is_unlocked = false`) until a proof version is `approved`
- [ ] Build **Server-Side Print-File & CSV Merge Engine** (`src/lib/print-engine.ts` + API route using `pdf-lib` + `sharp` + `archiver`/`jszip`):
  - High-resolution `PDF` and `PNG` with configured `bleed_mm`, trim marks, and `dpi`
  - Per-row CSV merge generating one artwork file per row using `src/lib/fitting.ts`
  - Deterministic folder/bundle naming: `OrderID_ProductType_Date_Output/` stored in private `production-outputs` bucket
- [ ] Implement transactional email helper (`src/lib/email.ts`) using Resend with `email_logs` persistence on order confirmation, proof updates, and job completion

---

### Phase 5: Customer Dashboard & Admin Production Console — **PENDING**

Goal: Complete all 6 Customer Dashboard modules (PRD §10) and all 6 Admin Console capabilities (PRD §11).

- [ ] **Customer Dashboard (`/dashboard`):**
  1. Account & profile editor
  2. Order history with live pipeline status badges
  3. Saved designs library with configuration & readiness score
  4. Active proofs & version history (approve / request changes)
  5. **One-click reorder** (clones saved design + config directly into checkout without redesigning)
  6. Downloadable VAT-inclusive invoices/receipts
- [ ] **Admin Production Console (`/admin`):**
  1. Searchable job database (filter by pipeline stage, customer, date, division/product)
  2. Ready-for-production lock/unlock indicators tied to proof approval
  3. Download high-res PDFs/PNGs & per-row CSV merged outputs (`OrderID_ProductType_Date_Output`)
  4. Advance pipeline (`QUOTE` → `ORDER` → `ARTWORK` → `PROOF` → `PRODUCTION` → `COMPLETED`) with email triggers
  5. Reports & analytics (order totals, revenue, product-family throughput) + Xero-ready CSV/JSON export
  6. Completed job archive + user/product/template management

---

### Phase 6: QA, Verification, Documentation & Final Deploy — **PENDING**

Goal: Full verification against PRD §16 Testing Checklist and clean handover.

- [ ] Verify every §16 checklist item end-to-end (signup/login, RBAC isolation, live pricing & volume discounts, designer constraints, proof versioning & approval gate, server print/CSV output, reorder flow, admin pipeline, mobile & desktop responsiveness, edge cases)
- [ ] Write comprehensive `README.md` with setup, schema documentation, architecture overview, and test Customer/Admin credentials
- [ ] Deploy to the **new Vercel account**, configure all production env vars + Stripe webhook endpoint, and smoke-test the live URL

---

## 5. How the Next Agent Should Resume

1. Read `AGENTS.md`, `DECISIONS.md`, and this file (`docs/PHASE_PROGRESS.md`).
2. Check if `.env.local` exists and whether `0001_initial_schema.sql` + `seed.sql` have been applied to the user's Supabase project.
3. Continue **Phase 3** by building the template-backed designer and CSV preview, then implement private artwork upload and saved-design persistence.
4. After completing each phase, run `npx tsc --noEmit`, `npm run lint`, and `npm run build`, update this file (`docs/PHASE_PROGRESS.md`), and share clear verification steps with the user.
