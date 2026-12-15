# Medixa Premium + IHB pilot

This branch builds the first end-to-end *content-access foundation* for the IHB question bank. It is not a live payment integration.

## Implemented
- `premium.html`: Free/Premium plan comparison. The EGP 99 monthly figure is only a proposed price.
- `IHB-q-bank.html`: Supabase email sign-up/sign-in, and loads question data from a server endpoint rather than embedding the 500 questions in the page.
- `api/ihb-questions.js`: Vercel serverless endpoint. Anonymous users receive the first five preview questions. Signed-in users receive all questions only if an active entitlement exists.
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
5. Redeploy the Vercel project.
6. Run the one-time migration locally from a trusted computer with Node 18+:
   - Set local environment variables `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
   - Run `npm run migrate:ihb`.
   - The script downloads the historical original IHB page from this repository's pre-migration commit, extracts its 500-question array, and uploads it in batches. You can also pass a local HTML source path as an argument.
7. In Supabase Auth settings, configure the site's allowed redirect URLs and email confirmation settings.
8. Test in a separate test account: anonymous preview (5), signed-in non-premium preview (5), and a test account with a manually granted entitlement (all 500).

## Important security limitation: public Git history
The original 500 questions were committed in the repository before this migration. Removing them from the latest HTML does **not** erase them from the public Git history or old deployed copies. Until the repository history is cleaned or the repository is made private, assume the old question content can still be recovered. Rewriting history is destructive to repository clones and links, so it has not been done automatically. Before selling this question bank, decide on a Git-history cleanup and redeploy.

## Still not implemented
- Kashier/Paymob checkout session creation.
- Signed webhook verification and idempotent payment processing.
- Automated entitlement creation after a verified payment.
- Refund/revocation and subscription renewal handling.
- Moving other courses and articles into protected storage.

Do not enable checkout or advertise paid access until those pieces are implemented and tested. A success/return URL alone must never grant access.

## Merchant onboarding
Payment providers may require a legally eligible adult or registered business. Do not bypass age, identity, or business verification requirements; involve a parent/legal guardian where required and confirm eligibility directly with the provider.
