// One-time local migration helper. It reads the historical public HTML version
// and uploads questions to Supabase. Do not commit the source HTML or service key.
const fs = require('node:fs');
const path = require('node:path');

const sourcePath = process.argv[2] || path.join(__dirname, '..', 'IHB-q-bank-source.html');
const historicalSourceUrl = 'https://raw.githubusercontent.com/Meduria/medixa/786243417fd76407eac2173b0ebfcb9fa650eb3b/IHB-q-bank.html';
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your local environment.');
async function loadSource() {
  if (fs.existsSync(sourcePath)) return fs.readFileSync(sourcePath, 'utf8');
  const response = await fetch(historicalSourceUrl);
  if (!response.ok) throw new Error(`Could not download original IHB source: ${response.status}. Pass a local source file path as the first argument.`);
  return response.text();
}

let html;
const marker = 'const QUESTIONS = ';
const start = html.indexOf(marker);
const end = html.indexOf('\n;\n\nconst CATEGORIES', start);
if (start < 0 || end < 0) throw new Error('Could not locate the original QUESTIONS array.');
const questions = JSON.parse(html.slice(start + marker.length, end));
if (!Array.isArray(questions) || questions.length !== 500) {
  throw new Error(`Expected 500 IHB questions, found ${questions.length}.`);
}

async function rest(pathname, options = {}) {
  const response = await fetch(`${url}/rest/v1/${pathname}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
      ...(options.headers || {})
    }
  });
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${await response.text()}`);
  return response;
}

(async () => {
  html = await loadSource();
  const lookup = await fetch(`${url}/rest/v1/products?slug=eq.ihb-q-bank&select=id`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!lookup.ok) throw new Error(await lookup.text());
  const products = await lookup.json();
  if (!products.length) throw new Error('Run supabase/seed.sql first.');
  const productId = products[0].id;

  const rows = questions.map((question, index) => ({
    product_id: productId,
    item_type: 'question',
    topic: question.category,
    content: question,
    sort_order: index + 1,
    is_free_preview: index < 5,
    published: true
  }));

  // Upsert in batches to stay below request-size limits.
  for (let i = 0; i < rows.length; i += 50) {
    await rest('learning_items?on_conflict=product_id,sort_order', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(i, i + 50))
    });
    console.log(`Uploaded ${Math.min(i + 50, rows.length)} / ${rows.length}`);
  }
  console.log('IHB migration complete. Verify preview and Premium access before launch.');
})().catch(error => { console.error(error); process.exitCode = 1; });
