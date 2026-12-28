/* The plan's concepts (content/plan/*.json): is everything there and does nothing give the answer away?
     node scripts/check-plan.mjs [id ...]          every flaw, by file
     node scripts/check-plan.mjs --blind id ...    the questions alone, options mixed, to solve them without the answers */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONCEPTS } from '../app/js/plan-data.mjs';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'plan');
const args = process.argv.slice(2), blind = args[0] === '--blind', ids = (blind ? args.slice(1) : args), all = ids.length ? ids : CONCEPTS.map((c) => c.id);
const s = (x, lo, hi) => typeof x === 'string' && x.trim().length >= lo && x.length <= hi;
export function flaws(d, id) {
  const out = [], no = (ok, why) => { if (!ok) out.push(why); };
  no(d.id === id, 'id');
  for (const [k, lo, hi] of [['book_es', 10, 260], ['what_es', 40, 420], ['analogy_es', 40, 380], ['how_es', 40, 520], ['why_es', 40, 420], ['who_es', 40, 420], ['say_es', 20, 200]]) no(s(d[k], lo, hi), `${k}: ${String(d[k] || '').length} characters, ${lo} to ${hi}`);
  no(Array.isArray(d.concepts) && d.concepts.length, 'concepts');
  no(Array.isArray(d.flow) && d.flow.length >= 2 && d.flow.length <= 5 && d.flow.every((f) => s(f.from, 1, 32) && s(f.to, 1, 32) && s(f.what, 2, 60) && ['dinero', 'derecho', 'riesgo'].includes(f.kind)), 'flow');
  no(d.flow?.some((f) => f.kind === 'riesgo'), 'flow: who carries the risk');
  no(Array.isArray(d.change) && d.change.length === 3 && d.change.every((c) => s(c.if_es, 8, 120) && s(c.then_es, 10, 200) && s(c.why_es, 10, 300)), 'change');
  no(s(d.confused?.with, 2, 60) && s(d.confused?.es, 20, 320) && d.confused?.rows?.length >= 3 && d.confused.rows.every((r) => r.length === 3 && r.every((x) => s(x, 1, 110))), 'confused');
  no(/^https:\/\//.test(d.source?.url || '') && s(d.source?.label, 4, 120), 'source');
  const qs = d.questions || [], by = { 3: 0, 4: 0, 5: 0 }, seen = new Set();
  no(qs.length === 20, `${qs.length} questions, 20 needed`);
  let long = 0;
  for (const q of qs) {
    const w = (why) => out.push(`${q.id}: ${why}`), L = (q.choices || []).map((x) => x.length), n = String(q.stem || '').split(/\s+/).length;
    if (seen.has(q.id) || !q.id?.startsWith(id + '-')) w('id'); seen.add(q.id);
    by[q.level]++;
    if (n < 10 || n > 60) w(`stem of ${n} words, 10 to 60`);
    if (L.length !== 4 || new Set(q.choices.map((x) => x.trim().toLowerCase())).size !== 4) { w('choices'); continue; }
    if (!(q.answer >= 0 && q.answer < 4)) w('answer');
    if (/\b(EXCEPT|NOT|LEAST)\b/.test(q.stem) || /\bI{2,3}\b|\bIV\b/.test(q.stem + q.choices.join(' ')) || /all of the above|none of the above|both [ab]\b/i.test(q.choices.join(' '))) w('format');
    if (L.every((x, i) => i === q.answer || x < L[q.answer])) long++;
    if (L[q.answer] > Math.max(...L.filter((_, i) => i !== q.answer)) * 1.25) w('the right option stands out by its length');
    if (!s(q.why_es, 30, 480)) w('why_es');
    if (q.errors_es?.length !== 4 || q.errors_es.some((e, i) => (i === q.answer ? e !== null : !s(e, 12, 260)))) w('errors_es: null for the right one, a reason for each other');
    if (/\b(opci[oó]n|option|respuesta) [A-D]\b/i.test(q.why_es + (q.errors_es || []).join(' '))) w('names an option by its letter');
    if (/—/.test(JSON.stringify(q))) w('em dash');
  }
  no(by[3] === 7 && by[4] === 7 && by[5] === 6, `levels ${JSON.stringify(by)}, needed 7, 7 and 6`);
  no(long <= 8, `the right option is the longest in ${long} of 20 (8 at most)`);
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const id of all) {
    let d; try { d = JSON.parse(fs.readFileSync(path.join(DIR, `${id}.json`), 'utf8')); } catch (e) { console.log(`${id}: ${e.message}`); bad++; continue; }
    if (blind) { for (const q of d.questions) { const k = [...q.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4; console.log(`\n${q.id}\n${q.stem}\n${q.choices.map((_, i) => `  ${i + 1}. ${q.choices[(i + k) % 4]}`).join('\n')}`); } continue; }
    const f = flaws(d, id); bad += f.length;
    console.log(f.length ? `${id}:\n  ${f.join('\n  ')}` : `${id}: OK`);
  }
  process.exit(bad ? 1 : 0);
}
