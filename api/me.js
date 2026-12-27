const { send, guard, db, parseBody, validString } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const user = await guard(req, res, { method: req.method === 'PATCH' ? 'PATCH' : 'GET', route: 'me', limit: 30 });
    if (!user) return;
    if (req.method === 'GET') {
      const rows = await db(`profiles?user_id=eq.${user.id}&select=user_id,display_name,university,faculty_year,avatar_url,created_at,updated_at`);
      return send(res, 200, { profile: rows[0] || { user_id: user.id, display_name: user.user_metadata?.full_name || '' }, email: user.email });
    }
    const body = parseBody(req);
    if (!body || Object.keys(body).some(k => !['display_name','university','faculty_year','avatar_url'].includes(k))) return send(res, 400, { error: 'Invalid profile fields.' });
    if (body.display_name !== undefined && (typeof body.display_name !== 'string' || body.display_name.length > 80)) return send(res, 400, { error: 'Display name is too long.' });
    if (body.university !== undefined && (typeof body.university !== 'string' || body.university.length > 120)) return send(res, 400, { error: 'University is too long.' });
    if (body.faculty_year !== undefined && (!Number.isInteger(body.faculty_year) || body.faculty_year < 1 || body.faculty_year > 12)) return send(res, 400, { error: 'Faculty year must be between 1 and 12.' });
    if (body.avatar_url !== undefined && body.avatar_url !== null && (typeof body.avatar_url !== 'string' || body.avatar_url.length > 500 || !/^https:\/\//i.test(body.avatar_url))) return send(res, 400, { error: 'Avatar URL must use HTTPS.' });
    const rows = await db('profiles?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify({ user_id: user.id, ...body }) });
    return send(res, 200, { profile: rows[0] });
  } catch (e) { console.error('me API:', e); return send(res, 500, { error: 'Could not load or update your profile.' }); }
};
