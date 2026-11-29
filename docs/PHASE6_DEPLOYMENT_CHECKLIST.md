# Phase 6 deployment checklist

This runbook separates local preparation from account-owner steps. Do not deploy with live payment keys for this assessment. Use a new Vercel account and new dedicated Supabase project as required by the PRD. Keep all service credentials inside provider environment settings; never put them in Git or a `NEXT_PUBLIC_` variable.

## Current handoff state

- Phase 5 is pushed to `origin/phase-5-dashboard-admin`.
- Phase 5 has not been merged into `main`. Choose that pushed branch for a preview deployment, or merge it into the intended production branch after review. Do not assume `main` contains Phase 5.
- Local automated checks have passed: 48 unit tests, TypeScript, and ESLint. Production build and connected-environment/manual checks remain.
- Phase 3 private finished-art upload verification remains open.

## Account-owner tasks

### 1. Create the dedicated projects

- Create the new Vercel account/project required by the PRD and import the GitHub repository.
- Create a new, dedicated Supabase project for the assessment. Do not reuse the current disposable database or an unrelated/personal project.
- Decide whether to use the generated Vercel domain or provide a custom domain. The final HTTPS origin is needed for `NEXT_PUBLIC_APP_URL`, Supabase Auth, and the Stripe webhook.

### 2. Apply the database schema

For a fresh assessment/demo project that needs the illustrative six-division catalog, link this checkout to the new Supabase project, inspect the target, then run:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_NEW_PROJECT_REF
npm run db:push:dry-run
npm run db:push:with-seed
```

This applies migrations `0001` through `0007` in order and loads the demo catalog. Do not use `db:reset:remote` for deployment. Supabase documents `--include-seed` for development/staging data and advises against using it on production; if this target will hold a real production catalog, use the migration-only push and separately load company-approved catalog data.

### 3. Create and promote test accounts

- Create separate customer and administrator accounts through `/signup` after the deployment is reachable.
- In Supabase SQL Editor, promote the administrator profile using the SQL from `README.md` or `docs/PHASE4_MANUAL_TEST_GUIDE.md`.
- Store test passwords in a private password manager or another approved private channel. Do not add credentials to this repository.

### 4. Configure Vercel environment variables

Add these values under the Vercel project’s **Production** environment. Add them to **Preview** only if preview deployments are meant to use the same test services. Vercel applies changed environment variables to new deployments, so redeploy after changes.

| Name | Value source |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Final HTTPS Vercel/custom domain, no trailing path |
| `NEXT_PUBLIC_SUPABASE_URL` | New Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | New Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | New Supabase server-side service role key; secret, never public |
| `STRIPE_SECRET_KEY` | Stripe test-mode secret key |
| `STRIPE_WEBHOOK_SECRET` | Added after creating the webhook endpoint in step 5 |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe test-mode publishable key; not currently read by the server-created Checkout flow |
| `RESEND_API_KEY` | Optional Resend API key; omit to use logged fallback |
| `EMAIL_FROM` | Optional verified sender address matching the Resend domain |

The server also accepts `SUPABASE_SECRET_KEY` as an alternative to `SUPABASE_SERVICE_ROLE_KEY`, but use the latter for consistency with `.env.example`.

### 5. Configure Supabase Auth URLs

In Supabase **Authentication → URL Configuration**:

- Set **Site URL** to the final HTTPS app origin.
- Allow the exact production callback URL `https://YOUR_DOMAIN/auth/callback`.
- Add `http://localhost:3000/**` only if local testing against this project is needed.
- Add a narrowly scoped Vercel preview URL pattern only if preview deployment testing is required. Keep production redirects exact rather than using broad wildcards.

Supabase uses Site URL and allowed redirect URLs for confirmation links and post-authentication redirects. Update these settings if the app domain changes.

### 6. Configure Stripe test webhook

After the app has an assigned HTTPS URL, create a webhook endpoint:

```text
https://YOUR_DOMAIN/api/webhooks/stripe
```

Subscribe to:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`

Copy the endpoint’s signing secret into Vercel as `STRIPE_WEBHOOK_SECRET`, then redeploy. Stripe documents these Checkout events as fulfillment signals; this app validates their signatures and finalizes orders in the webhook route. Keep Stripe in test mode for assessment checks.

### 7. Configure optional email delivery

- Verify a sender domain with Resend and set `RESEND_API_KEY` plus `EMAIL_FROM` in Vercel if delivery is desired.
- Without those values, app events are written to `email_logs` as `logged_fallback`; no mail worker or extra process is required.

## Deployment and smoke test

1. Confirm Vercel uses Node.js 20.9 or newer and the repository’s default Next.js build command (`npm run build`).
2. Choose the intended deployment source: the Phase 5 branch for a preview, or the approved production branch after its changes are merged.
3. Deploy and confirm the Vercel build succeeds. After changing any environment variable, create a new deployment.
4. Create/sign in with the customer account and confirm the dashboard, storefront, and an invoice for a paid test order load.
5. Run a Stripe test-mode checkout and confirm the webhook creates exactly one paid GBP order and proof version 1.
6. Sign in as admin and check job search, proof state, approval gate, production bundle/file downloads, stage notifications, completion, and archive behavior.
7. Inspect email logs, Xero CSV/JSON exports, and private Storage access. Confirm customer credentials cannot access admin APIs or production files.
8. Test desktop and mobile layouts, authentication redirects, and a supported finished-art upload into private Storage.

See [`PHASE5_MANUAL_TEST_GUIDE.md`](PHASE5_MANUAL_TEST_GUIDE.md) for the detailed customer/admin walkthrough and [`PHASE4_MANUAL_TEST_GUIDE.md`](PHASE4_MANUAL_TEST_GUIDE.md) for proof/CSV/print specifics.

## Official setup references

- [Vercel: importing a Git repository](https://vercel.com/docs/git)
- [Vercel: environment variables and deployment scopes](https://vercel.com/docs/environment-variables)
- [Supabase: CLI workflows for migrations and seed data](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Supabase: Auth redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls)
- [Stripe: Checkout post-payment webhook events](https://docs.stripe.com/payments/existing-customers?platform=web&ui=stripe-hosted)
