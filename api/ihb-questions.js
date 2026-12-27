// Vercel serverless endpoint. Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
const { applySecurityHeaders, rateLimit } = require('../lib/security');
const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function supabaseGet(path) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    }
  });
  if (!response.ok) throw new Error(`Supabase query failed: ${response.status}`);
  return response.json();
}

module.exports = async function handler(req, res) {
  applySecurityHeaders(res);
  res.setHeader('Vary', 'Authorization');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Medixa content service is not configured yet.' });
  }

  try {
    const allowed = await rateLimit({ req, route: 'ihb-questions', limit: 30, windowSeconds: 60 });
    if (!allowed) return res.status(429).setHeader('Retry-After', '60').json({ error: 'Too many requests. Please wait a minute and try again.' });
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    let user = null;

    if (token) {
      const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` }
      });
      if (authResponse.ok) user = await authResponse.json();
    }

    const products = await supabaseGet('products?slug=eq.ihb-q-bank&select=id,active');
    if (!products.length) return res.status(503).json({ error: 'IHB product has not been seeded.' });
    const product = products[0];
    let premium = false;

    if (user) {
      const now = encodeURIComponent(new Date().toISOString());
      const entitlements = await supabaseGet(
        `entitlements?user_id=eq.${encodeURIComponent(user.id)}&product_id=eq.${product.id}&revoked_at=is.null&starts_at=lte.${now}&select=id,expires_at`
      );
      premium = entitlements.some(e => !e.expires_at || new Date(e.expires_at) > new Date());
    }

    const items = await supabaseGet(
      `learning_items?product_id=eq.${product.id}&published=eq.true&select=content,is_free_preview,sort_order&order=sort_order.asc`
    );
    const visible = premium ? items : items.filter(item => item.is_free_preview).slice(0, 5);
    const questions = visible.map(item => item.content).filter(Boolean);

    return res.status(200).json({
      premium,
      total: items.length,
      available: questions.length,
      questions
    });
  } catch (error) {
    console.error('IHB content endpoint error:', error);
    return res.status(500).json({ error: 'Could not load IHB questions. Please try again.' });
  }
};
