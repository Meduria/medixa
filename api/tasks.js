const { send, guard, db, parseBody, validSlug, validString } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const method = ['POST','PATCH','DELETE'].includes(req.method) ? req.method : 'GET';
    const user = await guard(req, res, { method, route: 'tasks', limit: 60 });
    if (!user) return;
    if (method === 'GET') {
      const rows = await db(`study_tasks?user_id=eq.${user.id}&select=id,title,subject_slug,due_at,completed,completed_at,created_at,updated_at&order=due_at.asc.nullslast&limit=300`);
      return send(res, 200, { tasks: rows });
    }
    const b = parseBody(req);
    if (method === 'POST') {
      if (!validString(b?.title) || b.title.trim().length > 180 || (b.subject_slug && !validSlug(b.subject_slug)) ||
        (b.due_at && !Number.isFinite(Date.parse(b.due_at)))) return send(res, 400, { error: 'Invalid task.' });
      const rows = await db('study_tasks', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
        user_id: user.id, title: b.title.trim(), subject_slug: b.subject_slug || null, due_at: b.due_at || null
      }) });
      return send(res, 201, { task: rows[0] });
    }
    const id = String(req.query?.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'A valid task id is required.' });
    if (method === 'DELETE') {
      await db(`study_tasks?id=eq.${id}&user_id=eq.${user.id}`, { method: 'DELETE' });
      return send(res, 200, { deleted: true });
    }
    if (typeof b?.completed !== 'boolean') return send(res, 400, { error: 'Completed must be true or false.' });
    const rows = await db(`study_tasks?id=eq.${id}&user_id=eq.${user.id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      completed: b.completed, completed_at: b.completed ? new Date().toISOString() : null
    }) });
    return send(res, 200, { task: rows[0] || null });
  } catch (e) { console.error('tasks API:', e); return send(res, 500, { error: 'Could not update study tasks.' }); }
};
