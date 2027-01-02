# Medixa Premium rollout

## Product rules
- One membership only: Medixa Premium, EGP 49 per month.
- New accounts receive one three-day trial, created by a database trigger when the Supabase Auth user is inserted.
- Existing accounts do not receive a retroactive trial.
- Trial and paid-period timestamps are stored per user in `public.subscriptions`.
- `GET /api/access` reports the current access status and expiry.
- The IHB content endpoint now requires an active trial or subscription.

## Required deployment steps
1. Configure real Supabase URL and anon key in `supabase-config.js`.
2. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MEDIXA_BASE_URL`, and `RATE_LIMIT_SECRET` in Vercel.
3. Run `supabase/subscriptions.sql` in the Supabase SQL Editor after the existing schema/platform migrations.
4. Deploy and test account creation, email confirmation, login, trial expiry, and inactive membership.
5. Configure a recurring monthly payment product with the payment provider before enabling paid subscriptions. The previous Kashier endpoint was a one-time IHB payment and has been removed; it must not be reused as monthly billing.

## Important incomplete work before charging users
- The current repository does not contain a verified recurring-payment integration. The EGP 49 plan is displayed, but recurring checkout, provider subscription webhooks, renewal retries, cancellation, and payment-failure state transitions still need provider-specific implementation and test credentials.
- Most course/article/question-bank content is still embedded in public static HTML. The shared browser gate improves the user flow but is not a security boundary: static source can be fetched directly. To truly protect every resource, migrate each resource's content to Supabase (or another authenticated server-side content store) and serve it only after checking `has_medixa_premium_access`. The IHB bank already uses server-side content storage.
- Supabase and Vercel environment variables in the deployment must be configured; this repository's browser config may still contain placeholders.
- Do not advertise a paid, auto-renewing subscription as active until provider onboarding, recurring billing and webhook signature verification have been implemented and tested. Payment provider eligibility may require an adult/registered business; complete onboarding lawfully with a parent/guardian where required.
