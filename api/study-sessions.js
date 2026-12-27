const { send, guard, db, parseBody, validSlug } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const user = await guard(req, res, { method: req.method === 'POST' ? 'POST' : 'GET', route: 'study-sessions', limit: 60 });
    if (!user) return;
    if (req.method === 'GET') {
      const rows = await db(`study_sessions?user_id=eq.${user.id}&select=id,subject_slug,duration_seconds,session_type,started_at,ended_at&order=started_at.desc&limit=200`);
      return send(res, 200, { sessions: rows });
    }
    const b = parseBody(req);
    const start = Date.parse(b?.started_at);
    const end = Date.parse(b?.ended_at);
    const duration = b?.duration_seconds;
    if (!b || !Number.isFinite(start) || !Number.isFinite(end) || end < start ||
      !Number.isInteger(duration) || duration < 1 || duration > 86400 ||
      Math.abs((end - start) / 1000 - duration) > 90 ||
      !['focus','break','revision'].includes(b.session_type || 'focus') ||
      (b.subject_slug && !validSlug(b.subject_slug))) return send(res, 400, { error: 'Invalid study session.' });
    const rows = await db('study_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      user_id: user.id, subject_slug: b.subject_slug || null, duration_seconds: duration,
      session_type: b.session_type || 'focus', started_at: new Date(start).toISOString(), ended_at: new Date(end).toISOString()
    }) });
    return send(res, 201, { session: rows[0] });
  } catch (e) { console.error('study sessions API:', e); return send(res, 500, { error: 'Could not save study session.' }); }
};
