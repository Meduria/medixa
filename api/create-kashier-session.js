// Creates a Kashier hosted checkout for the signed-in user.
// Required server env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// KASHIER_SECRET_KEY, KASHIER_PAYMENT_API_KEY, KASHIER_MERCHANT_ID,
// MEDIXA_BASE_URL. Use Kashier TEST credentials until fully verified.
const { randomUUID } = require('node:crypto');
const { applySecurityHeaders, rateLimit } = require('../lib/security');

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function db(path, options = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}): ${text}`);
  return text ? JSON.parse(text) : null;
}

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const required = ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','KASHIER_SECRET_KEY','KASHIER_PAYMENT_API_KEY','KASHIER_MERCHANT_ID','MEDIXA_BASE_URL'];
  if (required.some(name => !process.env[name])) return res.status(503).json({ error: 'Checkout is not configured yet.' });

  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sign in before purchasing.' });
    const auth = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${token}` }
    });
    if (!auth.ok) return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
    const user = await auth.json();
    const allowed = await rateLimit({ req, route: 'create-checkout', limit: 5, windowSeconds: 600, identity: user.id });
    if (!allowed) return res.status(429).setHeader('Retry-After', '600').json({ error: 'Too many checkout attempts. Please try again in ten minutes.' });

    const products = await db('products?slug=eq.ihb-q-bank&active=eq.true&select=id,name,price_egp');
    if (!products.length) return res.status(404).json({ error: 'IHB purchase is not available.' });
    const product = products[0];

    const existing = await db(`entitlements?user_id=eq.${encodeURIComponent(user.id)}&product_id=eq.${product.id}&revoked_at=is.null&select=id,expires_at`);
    if (existing.some(e => !e.expires_at || new Date(e.expires_at) > new Date())) {
      return res.status(409).json({ error: 'You already have access to this question bank.' });
    }

    const order = `MX-IHB-${randomUUID()}`;
    const purchaseRows = await db('purchases', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: user.id,
        product_id: product.id,
        provider: 'kashier',
        provider_order_id: order,
        amount_egp: product.price_egp,
        currency: 'EGP',
        status: 'pending'
      })
    });
    if (!purchaseRows?.[0]?.id) throw new Error('Could not create pending purchase.');

    const mode = process.env.KASHIER_MODE === 'live' ? 'live' : 'test';
    const apiBase = mode === 'live' ? 'https://api.kashier.io' : 'https://test-api.kashier.io';
    const baseUrl = process.env.MEDIXA_BASE_URL.replace(/\/$/, '');
    const checkoutPayload = {
      expireAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      maxFailureAttempts: 3,
      paymentType: 'credit',
      amount: Number(product.price_egp).toFixed(2),
      currency: 'EGP',
      order,
      merchantRedirect: encodeURIComponent(`${baseUrl}/payment-return.html`),
      merchantId: process.env.KASHIER_MERCHANT_ID,
      type: 'one-time',
      allowedMethods: 'card,wallet',
      failureRedirect: true,
      description: 'Medixa IHB Question Bank',
      customer: { email: user.email, reference: user.id },
      serverWebhook: `${baseUrl}/api/kashier-webhook`
    };

    const checkout = await fetch(`${apiBase}/v3/payment/sessions`, {
      method: 'POST',
      headers: {
        Authorization: process.env.KASHIER_SECRET_KEY,
        'api-key': process.env.KASHIER_PAYMENT_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(checkoutPayload)
    });
    const checkoutResult = await checkout.json();
    if (!checkout.ok || !checkoutResult.sessionUrl) {
      await db(`purchases?id=eq.${purchaseRows[0].id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'failed' })
      });
      console.error('Kashier session creation failed:', checkout.status);
      return res.status(502).json({ error: 'The payment page could not be created. No charge was made; please try again.' });
    }

    return res.status(200).json({ checkoutUrl: checkoutResult.sessionUrl });
  } catch (error) {
    console.error('Checkout error:', error);
    return res.status(500).json({ error: 'Could not start checkout. Please try again.' });
  }
};
