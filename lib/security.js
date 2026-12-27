const crypto = require('node:crypto');

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

async function rateLimit({ req, route, limit, windowSeconds, identity }) {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Rate-limit storage is not configured.');

  // Vercel appends the connecting client address to this forwarded chain.
  const forwarded = String(req.headers['x-forwarded-for'] || '');
  const ip = forwarded.split(',').map(v => v.trim()).filter(Boolean).pop() || 'unknown';
  const subject = identity || ip;
  const secret = process.env.RATE_LIMIT_SECRET || serviceKey;
  const keyHash = crypto.createHmac('sha256', secret).update(String(subject)).digest('hex');

  const response = await fetch(`${url}/rest/v1/rpc/consume_api_rate_limit`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      p_key_hash: keyHash,
      p_route: route,
      p_limit: limit,
      p_window_seconds: windowSeconds
    })
  });
  if (!response.ok) throw new Error(`Rate-limit check failed: ${response.status}`);
  return response.json() === true;
}

module.exports = { applySecurityHeaders, rateLimit };
