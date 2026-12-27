const { send, guard, db, parseBody, validSlug } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const user = await guard(req, res, { method: req.method === 'POST' ? 'POST' : 'GET', route: 'progress', limit: 90 });
    if (!user) return;
    if (req.method === 'GET') {
      const rows = await db(`learning_progress?user_id=eq.${user.id}&select=resource_slug,resource_type,status,progress_percent,last_position,last_opened_at,completed_at,updated_at&order=updated_at.desc&limit=500`);
      return send(res, 200, { progress: rows });
    }
    const b = parseBody(req);
    if (!b || !validSlug(b.resource_slug) || !['course','lesson','article','question_bank'].includes(b.resource_type) ||
      !['not_started','in_progress','completed'].includes(b.status || 'in_progress') ||
      !Number.isInteger(b.progress_percent) || b.progress_percent < 0 || b.progress_percent > 100 ||
      (b.last_position !== undefined && (typeof b.last_position !== 'object' || b.last_position === null || Array.isArray(b.last_position)))) {
      return send(res, 400, { error: 'Invalid progress payload.' });
    }
    const status = b.status || (b.progress_percent === 100 ? 'completed' : 'in_progress');
    const rows = await db('learning_progress?on_conflict=user_id,resource_slug', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        user_id: user.id, resource_slug: b.resource_slug, resource_type: b.resource_type,
        status, progress_percent: b.progress_percent, last_position: b.last_position || {},
        last_opened_at: new Date().toISOString(), completed_at: status === 'completed' ? new Date().toISOString() : null
      })
    });
    return send(res, 200, { progress: rows[0] });
  } catch (e) { console.error('progress API:', e); return send(res, 500, { error: 'Could not save learning progress.' }); }
};
