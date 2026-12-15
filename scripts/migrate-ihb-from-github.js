// One-time local migration helper. Reads the original IHB question bank and uploads it to Supabase.
// Run locally only. Never commit the source HTML or the service-role key.
const fs = require('node:fs');
const path = require('node:path');

const sourcePath = process.argv[2] || path.join(__dirname, '..', 'IHB-q-bank-source.html');
const historicalSourceUrl = 'https://raw.githubusercontent.com/Meduria/medixa/786243417fd76407eac2173b0ebfcb9fa650eb3b/IHB-q-bank.html';
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your local environment.');
}

async function loadSource() {
  if (fs.existsSync(sourcePath)) return fs.readFileSync(sourcePath, 'utf8');
  const response = await fetch(historicalSourceUrl);
  if (!response.ok) {
    throw new Error(`Could not download original IHB source: ${response.status}. Pass a local source file path as the first argument.`);
  }
  return response.text();
}

function extractQuestions(html) {
  const marker = 'const QUESTIONS = ';
  const start = html.indexOf(marker);
  if (start < 0) throw new Error('Could not locate the original QUESTIONS array.');

  const arrayStart = html.indexOf('[', start + marker.length);
  if (arrayStart < 0) throw new Error('The QUESTIONS array opening bracket is missing.');

  // Find the matching closing bracket while respecting quoted strings and escapes.
  let depth = 0;
  let quote = null;
  let escaped = false;
  let arrayEnd = -1;
  for (let i = arrayStart; i < html.length; i++) {
    const char = html[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\\\') escaped = true;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (char === '[') depth++;
    if (char === ']') {
      depth--;
      if (depth === 0) { arrayEnd = i; break; }
    }
  }
  if (arrayEnd < 0) throw new Error('Could not find the end of the QUESTIONS array.');

  const raw = html.slice(arrayStart, arrayEnd + 1);
  let questions;
  try {
    questions = JSON.parse(raw);
  } catch {
    throw new Error('The original question array is not valid JSON. No data was uploaded.');
  }
  if (!Array.isArray(questions) || questions.length !== 500) {
    throw new Error(`Expected 500 IHB questions, found ${Array.isArray(questions) ? questions.length : 'non-array'}.`);
  }
  return questions;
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
  const html = await loadSource();
  const questions = extractQuestions(html);
  console.log(`Validated ${questions.length} source questions.`);

  const lookup = await fetch(`${url}/rest/v1/products?slug=eq.ihb-q-bank&select=id`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!lookup.ok) throw new Error(`Product lookup failed: ${await lookup.text()}`);
  const products = await lookup.json();
  if (!products.length) throw new Error('Run supabase/seed.sql first.');
  const productId = products[0].id;

  const rows = questions.map((question, index) => ({
    product_id: productId,
    item_type: 'question',
    topic: question.category || 'Uncategorized',
    content: question,
    sort_order: index + 1,
    is_free_preview: index < 5,
    published: true
  }));

  for (let i = 0; i < rows.length; i += 50) {
    await rest('learning_items?on_conflict=product_id,sort_order', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(i, i + 50))
    });
    console.log(`Uploaded ${Math.min(i + 50, rows.length)} / ${rows.length}`);
  }
  console.log('IHB migration complete. Verify the free preview and entitled account before launch.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
