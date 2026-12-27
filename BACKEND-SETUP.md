# Medixa backend and database setup

This repository uses Vercel Node.js serverless functions and Supabase PostgreSQL/Auth. API handlers and SQL migrations are maintained as source files in this repository; no backend framework or ORM is required.

## Architecture
- Static learning pages remain in the existing HTML/CSS/JS frontend.
- `/api/*` runs as Vercel Node.js functions (Node 22+).
- Supabase Auth issues user JWTs. Every account endpoint validates the bearer token against Supabase Auth.
- PostgreSQL stores profiles, course enrollments, learning progress, quiz attempts, focus sessions, planner tasks, purchases, entitlements and protected learning content.
- Service-role credentials are server-only. Browser code must use only the Supabase anon/public key.

## Database migration order
Run these files in the Supabase SQL Editor:
1. `supabase/schema.sql`
2. `supabase/rate-limits.sql`
3. `supabase/platform.sql`
4. `supabase/seed.sql`

Existing installations should back up the database before applying migrations. The SQL is designed to be re-runnable, but always test on a staging project first.

## Vercel environment variables
Required:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `MEDIXA_BASE_URL` (exact canonical origin, e.g. https://medixa-courses.vercel.app)
- `RATE_LIMIT_SECRET` (at least 32 random bytes)

Existing payment pilot variables (only needed for Kashier checkout):
- `KASHIER_SECRET_KEY`
- `KASHIER_PAYMENT_API_KEY`
- `KASHIER_MERCHANT_ID`
- `KASHIER_MODE=test`

Set variables in Vercel Project Settings, never commit actual secrets. Redeploy after changing variables.

## API contract
All endpoints below require a signed-in Supabase session and send `Authorization: Bearer <access_token>`.
- `GET/PATCH /api/me`: read/update the current user's profile.
- `GET/POST /api/progress`: read or upsert a resource progress record.
- `GET/POST /api/quiz-attempts`: list recent results or record an attempt.
- `GET/POST /api/study-sessions`: list or record focus/revision sessions.
- `GET/POST/PATCH/DELETE /api/tasks`: personal study planner tasks.

Every write derives user_id from the verified JWT, never from the request body. The admin-only content publishing API and automated recurring subscriptions are not enabled by this migration.

## Important boundaries before public launch
- Apply all SQL migrations and configure real Supabase/Vercel environment values.
- Configure Supabase Auth redirect allow-list and email confirmation.
- Connect the existing frontend's local progress state to these endpoints and test cross-device synchronization.
- The existing Kashier pilot is a one-time purchase flow, not recurring subscription billing. Do not represent it as auto-renewing.
- Run staging tests for account isolation, invalid JWTs, rate limits, malformed requests, and webhook retries/refunds.
- Existing public Git history may contain old IHB question content. Treat it as public until history cleanup and old deployments are handled.
- No production payment activation or database migration is performed by a Git commit alone.
