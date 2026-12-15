# Medixa Premium + IHB pilot

This branch builds the first end-to-end *content-access foundation* for the IHB question bank. It is not a live payment integration.

## Implemented
- `premium.html`: Free/Premium plan comparison. The EGP 99 monthly figure is only a proposed price.
- `IHB-q-bank.html`: Supabase email sign-up/sign-in, and loads question data from a server endpoint rather than embedding the 500 questions in the page.
- `api/ihb-questions.js`: Vercel serverless endpoint. Anonymous and non-premium users receive the first five preview questions. Signed-in users with an active entitlement receive all questions.
- `api/create-kashier-session.js`: authenticated, server-created one-time checkout for the IHB bank.
- `api/kashier-webhook.js`: validates Kashier's HMAC signature, checks amount/currency/order, and grants or revokes access idempotently.
- `payment-return.html`: neutral return page; it never unlocks content based on a browser redirect.
- `supabase/schema.sql`: products, purchases, entitlements, and learning items with row-level security.
- `supabase/seed.sql`: creates the IHB product.
- `scripts/migrate-ihb-from-github.js`: one-time local migration of the original 500 questions into Supabase.
- `supabase-config.js`: public browser config placeholders. Only the Supabase URL and anon/public key belong here.

## Setup required before the IHB page can work
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`, then `supabase/seed.sql`.
3. Edit `supabase-config.js` with the project URL and anon/public key. The anon key is designed for browser use; never put the service-role key in this file.
4. In Vercel Project Settings → Environment Variables, add:
   - `SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = the service-role key (server-side only; never commit it)
   - `MEDIXA_BASE_URL` = the exact public site origin, e.g. `https://medixa-courses.vercel.app`
   - `KASHIER_SECRET_KEY` = Kashier test secret key
   - `KASHIER_PAYMENT_API_KEY` = Kashier test Payment API Key
   - `KASHIER_MERCHANT_ID` = your eligible merchant ID
   - `KASHIER_MODE` = `test` while testing (the code defaults to test)
5. Redeploy the Vercel project.
6. Run the one-time migration locally from a trusted computer with Node 18+:
   - Set local environment variables `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
   - Run `npm run migrate:ihb`.
   - The script downloads the historical original IHB page from this repository's pre-migration commit, extracts its 500-question array, and uploads it in batches. You can also pass a local HTML source path as an argument.
7. In Supabase Auth settings, configure the site's allowed redirect URLs and email confirmation settings.
8. Set the browser Supabase URL and anon key in `supabase-config.js`, then test in a separate account: anonymous preview (5), signed-in non-premium preview (5), and a test account with a manually granted entitlement (all 500).
9. Configure the Kashier test merchant account and ensure its payment webhook points to `/api/kashier-webhook` (the checkout session also passes this per-payment webhook URL). Use test keys only. The IHB checkout is a one-time EGP 99 payment, not an auto-renewing subscription.
10. Complete a full test payment and verify that the webhook grants exactly one entitlement. Test failure, duplicate webhook, wrong amount, wrong currency, and refund before considering live mode.

## Important security limitation: public Git history
The original 500 questions were committed in the repository before this migration. Removing them from the latest HTML does **not** erase them from the public Git history or old deployed copies. Until the repository history is cleaned or the repository is made private, assume the old question content can still be recovered. Rewriting history is destructive to repository clones and links, so it has not been done automatically. Before selling this question bank, decide on a Git-history cleanup and redeploy.

## Still not implemented
- Automatic subscription renewals and subscription cancellation.
- Admin tools for manually granting/revoking access.
- Moving other courses and articles into protected storage.
- End-to-end test execution: no merchant credentials or Supabase project were available in this coding session, so the integration has syntax-checked but not been connected to a live or test account.

Do not enable checkout or advertise paid access until those pieces are implemented and tested. A success/return URL alone must never grant access.

## Merchant onboarding
Payment providers may require a legally eligible adult or registered business. Do not bypass age, identity, or business verification requirements; involve a parent/legal guardian where required and confirm eligibility directly with the provider.
