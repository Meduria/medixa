const { send, guard, db, parseBody, validSlug } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const user = await guard(req, res, { method: req.method === 'POST' ? 'POST' : 'GET', route: 'quiz-attempts', limit: 30 });
    if (!user) return;
    if (req.method === 'GET') {
      const rows = await db(`quiz_attempts?user_id=eq.${user.id}&select=id,quiz_slug,total_questions,correct_answers,score_percent,duration_seconds,completed_at&order=completed_at.desc&limit=100`);
      return send(res, 200, { attempts: rows });
    }
    const b = parseBody(req);
    if (!b || !validSlug(b.quiz_slug) || !Number.isInteger(b.total_questions) || b.total_questions < 1 || b.total_questions > 5000 ||
      !Number.isInteger(b.correct_answers) || b.correct_answers < 0 || b.correct_answers > b.total_questions ||
      !Number.isInteger(b.duration_seconds || 0) || (b.duration_seconds || 0) < 0 || (b.duration_seconds || 0) > 86400) {
      return send(res, 400, { error: 'Invalid quiz attempt.' });
    }
    const answers = Array.isArray(b.answers) ? b.answers.slice(0, 5000) : [];
    const rows = await db('quiz_attempts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      user_id: user.id, quiz_slug: b.quiz_slug, total_questions: b.total_questions,
      correct_answers: b.correct_answers, duration_seconds: b.duration_seconds || 0, answers
    }) });
    return send(res, 201, { attempt: rows[0] });
  } catch (e) { console.error('quiz attempts API:', e); return send(res, 500, { error: 'Could not save quiz results.' }); }
};
