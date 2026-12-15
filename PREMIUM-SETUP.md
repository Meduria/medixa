# Medixa Premium foundation

This branch adds the first customer-facing pricing page and the database schema for a secure freemium model.

## What is included
- `premium.html`: Free vs Premium comparison and proposed pricing.
- `supabase/schema.sql`: products, purchases, entitlements, and protected learning content with row-level security.
- Homepage navigation link to the Premium page.

## Important: checkout is not live
The Premium page deliberately says payments are launching soon. This repository does not yet have Supabase project credentials, a payment-provider merchant account, verified webhook endpoint, or a secure sign-in flow. Do not advertise the page as accepting payments yet.

## Security requirements before launch
1. Create a Supabase project and run `supabase/schema.sql`.
2. Add Supabase Auth (email verification and password reset).
3. Move question/lesson content out of public HTML and JavaScript into `learning_items`. Static HTML files are public; hiding a button or limiting questions in browser JavaScript is not a paywall.
4. Build server-side checkout-session creation for the chosen provider (Kashier or Paymob). Keep all secret keys in server environment variables.
5. Verify payment signatures on the server/webhook, verify amount/currency/order status with the provider, and make webhook processing idempotent before inserting a paid purchase and entitlement.
6. Make the content API read through Supabase RLS. Never return paid content before entitlement is confirmed.
7. Test failed, cancelled, duplicate, delayed, refunded, and expired payments before enabling live mode.

## Pricing
The EGP 99 monthly price is a hypothesis for testing, not validated market pricing. Test willingness to pay with students before making it a permanent price. The page clearly labels it as proposed.

## Minor / merchant onboarding
Payment providers may require a legally eligible adult or registered business for merchant onboarding. Do not bypass their age, identity, or business-verification requirements; have a parent/legal guardian handle the merchant account where required and confirm eligibility directly with the provider.
