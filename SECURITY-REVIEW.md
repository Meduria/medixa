# Medixa security review

## Changes in this review
- Added a geometric SVG brand mark and used it in the shared navigation.
- Added common API response headers and a database-backed, atomic rate limiter.
- Limited IHB content reads to 30 requests/minute per IP and checkout creation to 5 requests/10 minutes per signed-in user. The signed payment webhook is not throttled so provider retries are not blocked.
- Removed an HTML injection sink from the IHB missed-answer review; database question text is now inserted with `textContent`.
- Added Vercel security headers, including HSTS, frame protection, referrer policy, permissions policy, and a Content Security Policy.
- Pinned the browser Supabase SDK to an exact release and raised the Node runtime floor to 22.
- No third-party npm dependencies are declared in this repository; the Supabase browser SDK is loaded from jsDelivr.

## Apply before testing
1. In the Supabase SQL Editor, run `supabase/rate-limits.sql`. The API rate limiter intentionally fails closed until this table and RPC exist.
2. In Vercel Project Settings, set `RATE_LIMIT_SECRET` to a newly generated random value (at least 32 random bytes). Keep it server-side. The helper falls back to the service-role key if this optional value is absent.
3. Confirm `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and the Kashier credentials are configured only as Vercel environment variables. Never paste the service-role or Kashier secret keys into browser files.
4. Redeploy Vercel after the SQL migration and environment variables are ready.
5. Test anonymous preview, signed-in preview, premium entitlement, checkout throttling, valid/invalid webhook signatures, wrong amount/currency, duplicate webhook delivery, and refund revocation.

## 18-point status

| # | Control | Status / boundary |
|---|---|---|
| 1 | Hide API keys | Browser config is explicitly anon/public only; service-role and Kashier secrets are server-only. Confirm actual Vercel values and rotate any exposed keys. |
| 2 | Environment variables | Added rate-limit secret to the example; real environment values are not accessible from this repository review. |
| 3 | Secure admin routes | No admin route exists in the current tree. Do not add one without server-side role checks. |
| 4 | Authentication | Supabase Auth is used for the IHB purchase flow; other public learning pages do not require accounts. |
| 5 | Per-user data isolation | Purchases and entitlements have RLS policies keyed to auth.uid(); learning progress is currently local to each browser, not account-synced. |
| 6 | Form sanitization | IHB review output is text-only. Review any future form-to-database rendering before launch. |
| 7 | XSS | Fixed the identified database-content-to-innerHTML sink in IHB review. A full dynamic-data review of every future page remains necessary. |
| 8 | Rate limiting | Added atomic Supabase-backed limits for content reads and checkout creation; requires the SQL migration above. |
| 9 | CORS | No permissive CORS headers are enabled; browser APIs are same-origin. Keep it that way unless a specific trusted origin is required. |
| 10 | Security headers | Added at Vercel and API response level. CSP allows inline scripts because legacy pages currently contain inline JS; migrate those to external scripts/nonces to tighten it further. |
| 11 | Debug mode | No debug-mode switch was found in the checked runtime/config files. |
| 12 | Dependencies | No npm dependencies are declared. Supabase browser SDK is pinned to 2.121.0; Node floor is 22. Run checks after deployment. |
| 13 | Remove unnecessary files | No files were deleted: without build/deployment evidence, unused-file deletion risks breaking existing course links. |
| 14 | Exposed files | `.env.example` contains placeholders only. A repo scan cannot inspect Vercel environment values or private deployment artifacts. |
| 15 | Database security | RLS is enabled for products, purchases, entitlements, and learning_items; client writes to payment/access tables are intentionally absent. |
| 16 | Password hashing | Password handling is delegated to Supabase Auth; no custom password storage/hash implementation exists in this frontend repo. |
| 17 | Git history | The existing setup notes that old IHB questions remain recoverable from earlier public commits. Do not sell/protect that question bank as secret until history is purged or repo made private and old deployments are removed. |
| 18 | Full audit | Static repository review only. Live penetration testing, Supabase policy verification, Vercel config inspection, payment-provider validation, and secret scanning require access to those services. |

## Important unresolved launch work
- Apply the SQL migration and set the Vercel environment variable before expecting the new rate-limited APIs to respond successfully.
- Verify Supabase Auth settings, email confirmation, redirect allow-list, and password policy in the Supabase dashboard.
- Inspect and clean the public Git history before treating the old IHB question bank as protected intellectual property. Rewriting Git history is destructive and has intentionally not been done automatically.
- Verify the actual deployed security headers and run a live security test. A code commit is not proof of a secure production deployment.
