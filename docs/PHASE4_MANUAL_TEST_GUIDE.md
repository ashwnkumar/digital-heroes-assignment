# Phase 4 manual verification guide

This guide covers the Phase 4 proof review, variable-data CSV print merge, approval gate, admin production bundle, completion email, and email/audit records. It uses synthetic data only. Use a test Supabase project and Stripe test mode.

## What needs to be running

- Keep the Next.js terminal you already have running. No second terminal is needed to use an existing paid test order, promote an admin, review proofs, issue a version, generate the bundle, or inspect the email logs.
- The app uses the hosted Supabase project from `.env.local`; you do not need to start a local Supabase/Docker stack for these checks.
- To create a **new** paid order locally, Stripe must forward the checkout webhook to this Next.js server. If you do not already have a webhook forwarder running, open a second terminal, authenticate the Stripe CLI once with `stripe login`, then keep this running while you test checkout:

  ```powershell
  stripe listen --forward-to localhost:3000/api/webhooks/stripe
  ```

  The listener prints a webhook signing secret beginning with `whsec_`. Put that value in the local `.env.local` as `STRIPE_WEBHOOK_SECRET`, then restart the Next.js server so it loads the value. Keep the Stripe listener running while paying. Stripe documents the CLI as its tool for forwarding events to a local webhook endpoint: [Stripe CLI](https://docs.stripe.com/stripe-cli).
- Email does not need a separate process. With `RESEND_API_KEY` and `EMAIL_FROM` absent, the app records `logged_fallback` rows in `email_logs`. If Resend is configured, use a test inbox you control and check delivery there.

For the admin workflow, use two accounts: one operator account promoted to `admin` with the SQL below, and one normal `customer` account to create the order and respond to proofs. The app intentionally rejects proof responses from admin accounts.

## 1. Create an admin login

The app does not provide public admin registration. Sign up through the normal app first; new profiles deliberately start as `customer`. Then promote your own test profile from the Supabase Dashboard:

1. Open the app and create an account at `/signup` with an email you control. Confirm the email if your Supabase Auth settings require it.
2. In the Supabase Dashboard for this project, open **SQL Editor** and run the following, replacing the email with that exact signup email:

   ```sql
   UPDATE public.profiles AS p
   SET role = 'admin'
   FROM auth.users AS u
   WHERE p.id = u.id
     AND lower(u.email) = lower('you@example.com')
   RETURNING p.id, p.email, p.role;
   ```

3. Confirm one row is returned with `role = admin`. If no row is returned, confirm signup exists under **Authentication → Users** and that you used the same email.
4. Sign out and sign back in so the app refreshes your session. Open `/admin`; the admin dashboard should load. A customer account should not be able to use admin actions.

This SQL requires a project-owner/operator session in Supabase SQL Editor. Do not put a Supabase service-role key in browser code or share it. To revoke test admin access later, run:

```sql
UPDATE public.profiles AS p
SET role = 'customer'
FROM auth.users AS u
WHERE p.id = u.id
  AND lower(u.email) = lower('you@example.com')
RETURNING p.email, p.role;
```

## 2. Prepare a paid test order with CSV data

Payment has already been verified, so reuse an existing paid test order with a pending proof for proof review, versioning, approval, print generation, and email-log checks. To test CSV merge, the order's saved design must have the CSV attached; a prior payment made without a CSV does not cover variable-data output. If no suitable order exists, create a new customer order with the CSV below and follow the Stripe listener instructions above.

1. Sign in with a **customer** test account (keep it separate from the admin account).
2. Open the Tyvek Race Bib product/design flow and choose the **Marathon Variable Bib** template (`marathon-bib-pro`). This seeded template uses `category`, `bib_number`, and `runner_name` placeholders.
3. In **Variable-data CSV**, choose [`race-bib-three-row-test.csv`](test-fixtures/race-bib-three-row-test.csv). Map each matching placeholder to the header with the same name. Preview each row and verify the values change on the canvas.
4. Save/continue through checkout and, only if you need a new order, complete payment in Stripe test mode. Do not use a real card/payment method for this test.
5. Open `/dashboard`. The paid order should show a proof awaiting review. Use its preview control to open the proof.

Expected: the uploaded CSV is retained for the order, and the proof flow is available after successful payment. The fixture contains three fictitious rows; resulting variable-data output should contain `row-0001` through `row-0003` in PDF and PNG formats.

## 3. Test request-changes, versioning, and approval

1. While signed in as the customer, open the pending proof preview. Choose **Request changes** and enter a specific note, for example “Test request: update the bib number placement.” A blank note should not be accepted.
2. Sign in as admin and open `/admin`. Locate that proof. It should show the change request. Use the version control to issue the next proof version; add a clear test note. For a visible revision, edit one `textElements` entry in the JSON snapshot (for example, change the bib number text) and keep the JSON valid.
3. Return to the customer `/dashboard`, reload, and review the new version. Approve it.
4. Return to `/admin` and reload. The proof should now be approved, and production generation should be available.

Expected: customer actions are recorded in proof history; the admin can issue the next version after a change request; the customer can approve the pending new version. Production generation is only offered after approval.

## 4. Generate and inspect the production bundle

1. From the approved proof in `/admin`, select **Generate Print Bundle**.
2. Download/open the generated ZIP. For the three CSV rows, expect six row outputs: `row-0001.pdf` and `.png`, through `row-0003.pdf` and `.png`.
3. Open several outputs and verify each has the corresponding category, bib number, and participant name from the CSV. Ensure the different row files actually contain different values.
4. The admin can mark the order complete after production generation. Use that action only after inspecting the bundle; it sends or logs the completion notification.

The generation API also rejects a non-approved proof (HTTP 409); the UI hides the action until approval. Production files are private and should remain locked until the proof has status `approved`.

## 5. Check database evidence and email outcomes

Run these read-only queries in the Supabase SQL Editor after the UI checks:

```sql
-- Latest proofs and their review state
select pv.id, pv.order_id, pv.order_item_id, pv.version_number, pv.status,
       pv.change_request_notes, pv.created_at
from public.proof_versions pv
order by pv.created_at desc
limit 20;

-- Proof review/version audit trail
select l.order_id, l.proof_version_id, l.version_number, l.action,
       l.actor_email, l.notes, l.created_at
from public.proof_approval_logs l
order by l.created_at desc
limit 30;

-- Generated production files; unlocked files must belong to an approved proof
select pf.file_name, pf.file_type, pf.row_index, pf.is_unlocked,
       pv.version_number, pv.status, pf.generated_at
from public.production_files pf
join public.proof_versions pv on pv.id = pf.proof_version_id
order by pf.generated_at desc
limit 40;

-- Recent email delivery/fallback log
select recipient_email, event_type, subject, status, provider_message_id, created_at
from public.email_logs
order by created_at desc
limit 30;
```

Email status `sent` means Resend accepted the message; verify receipt in the test inbox (and spam folder). `logged_fallback` means email sending is not configured and the event was recorded locally in `email_logs`. `failed` indicates a configured send attempt failed; inspect the server log for its error. The proof lifecycle should have audit rows for the request, version creation, and approval; completion should create the corresponding email log.

## Acceptance checklist

- [ ] Customer signup creates a customer profile; only the operator-promoted account opens `/admin`.
- [ ] Pending proof can be previewed; requesting changes requires a note.
- [ ] Admin can issue the next version after a change request.
- [ ] Customer can approve the new pending version.
- [ ] Production generation is unavailable before approval and available after approval.
- [ ] CSV bundle contains per-row PDFs and PNGs with the correct values.
- [ ] Production file rows are unlocked only for approved proof versions.
- [ ] Proof actions and email attempts appear in their audit/log tables.
- [ ] Admin completion action succeeds after generation and records an email outcome.
