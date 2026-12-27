// Kashier webhook. Grants access only after HMAC signature and amount/currency checks.
const crypto = require('node:crypto');
const { applySecurityHeaders } = require('../lib/security');
const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const paymentApiKey = process.env.KASHIER_PAYMENT_API_KEY;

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
  const body = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}): ${body}`);
  return body ? JSON.parse(body) : null;
}

function validSignature(data, supplied) {
  if (!Array.isArray(data.signatureKeys) || !supplied || !paymentApiKey) return false;
  const payload = [...data.signatureKeys].sort().map(key =>
    `${key}=${encodeURIComponent(String(data[key] ?? ''))}`
  ).join('&');
  const expected = crypto.createHmac('sha256', paymentApiKey).update(payload).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(String(supplied), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);
  if (req.method !== 'POST') return res.status(405).end();
  if (!supabaseUrl || !serviceKey || !paymentApiKey) return res.status(503).end();

  try {
    const event = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const data = event?.data;
    if (!data || !validSignature(data, req.headers['x-kashier-signature'])) {
      return res.status(401).end();
    }

    const order = data.merchantOrderId;
    if (!order) return res.status(400).end();
    const purchases = await db(
      `purchases?provider=eq.kashier&provider_order_id=eq.${encodeURIComponent(order)}&select=id,user_id,product_id,amount_egp,currency,status`
    );
    if (!purchases.length) return res.status(404).end();
    const purchase = purchases[0];

    if (String(data.currency).toUpperCase() !== purchase.currency ||
        Number(data.amount) !== Number(purchase.amount_egp)) {
      console.error('Kashier amount/currency mismatch for order:', order);
      return res.status(409).end();
    }

    if (data.status === 'SUCCESS' && ['pay', 'capture'].includes(event.event)) {
      if (purchase.status !== 'refunded') {
        await db(`purchases?id=eq.${purchase.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'paid',
            provider_transaction_id: data.transactionId || null,
            paid_at: new Date().toISOString()
          })
        });
        await db('entitlements?on_conflict=purchase_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify({
            user_id: purchase.user_id,
            product_id: purchase.product_id,
            purchase_id: purchase.id,
            starts_at: new Date().toISOString()
          })
        });
      }
    } else if (data.status === 'SUCCESS' && ['refund', 'partial_refund'].includes(event.event)) {
      const fullyRefunded = event.event === 'refund' ||
        (Number(data.refundedAmount || 0) >= Number(purchase.amount_egp));
      if (fullyRefunded) {
        await db(`purchases?id=eq.${purchase.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'refunded' })
        });
        await db(`entitlements?purchase_id=eq.${purchase.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ revoked_at: new Date().toISOString() })
        });
      }
    } else if (data.status === 'FAILURE' && purchase.status === 'pending') {
      await db(`purchases?id=eq.${purchase.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'failed' })
      });
    }

    return res.status(200).end();
  } catch (error) {
    console.error('Kashier webhook processing error:', error);
    return res.status(500).end();
  }
};
