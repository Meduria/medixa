# Medixa platform setup and launch checklist

This guide covers the platform foundations already present in the repository and the manual configuration required before they can work across accounts and devices.

## What is already in the codebase

- Email/password account UI and Supabase authentication wiring on the library page.
- Server API routes for profiles, learning progress, quiz attempts, study sessions, and study tasks.
- Supabase SQL for profiles, course enrollments, progress, quiz history, focus sessions, and tasks.
- A progress dashboard with a focus timer, task list, weekly activity, and quiz activity. Its current dashboard data is stored locally in the browser.
- A paid-access database foundation and access-control work. This is not a production payment/subscription system yet.

## 1. Create and configure Supabase

1. Create a Supabase project.
2. In **Project Settings → API**, copy the Project URL and the public anon key.
3. In the Supabase SQL Editor, run these files in order:
   - `supabase/schema.sql`
   - `supabase/rate-limits.sql`
   - `supabase/platform.sql`
4. In **Authentication → URL Configuration**, set the production Site URL to your Vercel domain and add the local development URL to Redirect URLs if you use one.
5. In **Authentication → Providers**, enable Email. Choose whether email confirmation is required and configure the email templates.
6. In `supabase-config.js`, replace the two placeholders with the Project URL and public anon key.

Never put the Supabase service-role key in `supabase-config.js`, HTML, or any browser-side JavaScript.

## 2. Configure Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key |
| `MEDIXA_BASE_URL` | Exact production origin, e.g. `https://medixa-courses.vercel.app` |

Add them to Production (and Preview only if you have separate preview configuration). Redeploy after saving them. Keep the service-role key private.

## 3. Test accounts and profile

1. Deploy the project after configuring the variables.
2. Create a test account using the account dialog.
3. Confirm the email if email confirmation is enabled.
4. Sign out and sign back in.
5. Open the browser Network panel and confirm authenticated requests to `/api/me` work.
6. Check that a profile row is created/updated in Supabase.

Do not use real student data while testing. Use test accounts.

## 4. Verify learning records

The API routes are available, but the dashboard currently displays local browser storage. Before describing progress as cloud-synced, the front end must be connected to the APIs and tested end-to-end.

Endpoints:
- `GET/PATCH /api/me` — profile.
- `GET/POST /api/progress` — resource progress.
- `GET/POST /api/quiz-attempts` — quiz results.
- `GET/POST /api/study-sessions` — completed focus/revision sessions.
- `GET/POST/PATCH/DELETE /api/tasks` — study tasks.

For each endpoint, test signed-out rejection, signed-in success, invalid payload rejection, and user isolation (a second test account must not see the first account's records).

## 5. Question banks and courses

- Check that each question bank records one completed attempt with the correct total, correct count, duration, and answers.
- Check that question feedback is consistent and that repeated clicks do not create duplicate answers.
- The current HTML question/course pages are public static files. A front-end lock does not protect their source or content. Do not place paid question text or explanations in public HTML/JS.
- Before selling access, move paid learning content into Supabase `learning_items` (or another server-controlled store) and serve it only after server-side entitlement checks. Keep only genuinely free previews public.

## 6. Premium access and payments

The current pricing page describes a proposed one-time IHB purchase; it is not an active checkout. Do not enable payment links or advertise paid access as live until all of these are complete:

- Choose and onboard a payment provider for the business/account that will legally receive payments.
- Implement server-created payment orders with server-side price lookup.
- Verify provider webhook signatures and transaction status on the server.
- Make webhook processing idempotent and grant entitlements only after verified successful payment.
- Handle refunds, failed payments, duplicate webhooks, and support/reconciliation.
- Test the full purchase and access lifecycle in the provider's test environment before production.

Do not trust a browser redirect or a client-supplied “paid” flag as proof of payment.

## 7. Final release checks

- Test desktop and mobile layouts.
- Test light and dark themes on every main page.
- Test sign-up, email confirmation, sign-in, sign-out, and expired sessions.
- Test account isolation with two test users.
- Test progress, quiz attempts, tasks, and focus sessions after refreshing and on a second device.
- Check Vercel deployment logs and Supabase logs for errors.
- Add a privacy policy and terms before opening accounts to the public.
- Keep a backup/export plan for the database.

## Important current limitations

A successful deployment does not mean every feature is production-ready. In particular, local dashboard storage is not account sync, static paid content is not protected, and the proposed premium price is not a live payment offer. Complete and verify the relevant steps above before announcing those capabilities.
