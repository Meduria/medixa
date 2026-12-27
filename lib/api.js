const { applySecurityHeaders, rateLimit } = require('./security');

const URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function send(res, status, payload) { return res.status(status).json(payload); }

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = process.env.MEDIXA_BASE_URL;
  if (!allowed) return false;
  try { return new URL(origin).origin === new URL(allowed).origin; } catch { return false; }
}

async function authenticate(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || !URL || !SERVICE_KEY) return null;
  const response = await fetch(`${URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` }
  });
  if (!response.ok) return null;
  return response.json();
}

async function db(path, options = {}) {
  const response = await fetch(`${URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await response.text();
  if (!response.ok) {
    const error = new Error('Database operation failed');
    error.status = response.status;
    throw error;
  }
  return body ? JSON.parse(body) : null;
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}

async function guard(req, res, { method, route, limit = 60, windowSeconds = 60 } = {}) {
  applySecurityHeaders(res);
  res.setHeader('Cache-Control', 'no-store');
  if (!originAllowed(req)) { send(res, 403, { error: 'Origin not allowed.' }); return null; }
  if (method && req.method !== method) { res.setHeader('Allow', method); send(res, 405, { error: 'Method not allowed.' }); return null; }
  if (!URL || !SERVICE_KEY) { send(res, 503, { error: 'Backend is not configured.' }); return null; }
  const user = await authenticate(req);
  if (!user) { send(res, 401, { error: 'Please sign in again.' }); return null; }
  const allowed = await rateLimit({ req, route, limit, windowSeconds, identity: user.id });
  if (!allowed) { res.setHeader('Retry-After', String(windowSeconds)); send(res, 429, { error: 'Too many requests. Try again shortly.' }); return null; }
  return user;
}

function validSlug(value) { return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value); }
function validString(value, max = 180) { return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max; }

module.exports = { send, guard, db, parseBody, validSlug, validString, authenticate };
