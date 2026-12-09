#!/usr/bin/env node
// Validates content/units/*.json against content/SCHEMA.md and prints coverage by outline code.
// Usage: node scripts/check-content.mjs [file ...]   (exit 1 on errors; warnings do not fail)
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'content', 'units');
export const CODES = ['1.1', '1.2', '1.3', '1.4', '2.1.1', '2.1.2', '2.1.3', '2.1.4', '2.1.5', '2.1.6', '2.1.7', '2.1.8', '2.1.9', '2.2',
  '3.1', '3.2.1', '3.2.2', '3.2.3', '3.2.4', '3.2.5', '3.3', '4.1', '4.2'];
const FORMATS = ['direct', 'except', 'roman', 'scenario', 'calc'];
const REL = ['regulates', 'part-of', 'type-of', 'opposes', 'replaces', 'requires', 'calculates', 'protects', 'related', 'example-of', 'governs'];

const args = process.argv.slice(2);
const files = args.length ? args : readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => join(DIR, f));
const errors = [], warns = [];
const ids = new Map(), concepts = new Set(), rels = [];
const qByCode = {}, fmt = {};
const isUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);
const str = (x) => typeof x === 'string' && x.trim().length > 0;

for (const file of files) {
  const name = basename(file);
  let data;
  try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { errors.push(`${name}: invalid JSON (${e.message})`); continue; }
  const err = (m) => errors.push(`${name}: ${m}`), warn = (m) => warns.push(`${name}: ${m}`);
  const id = (kind, x) => { if (!str(x.id)) return err(`${kind} without id`); if (ids.has(x.id)) { if (kind === 'question' || ids.get(x.id) === name) err(`duplicate id ${x.id} (also in ${ids.get(x.id)})`); else warn(`${kind} ${x.id} also in ${ids.get(x.id)}: merged, the first file wins`); } ids.set(x.id, name); };
  const code = (kind, x) => { if (!CODES.includes(x.code)) err(`${kind} ${x.id || x.term || ''}: bad code "${x.code}"`); };
  for (const t of data.topics || []) { code('topic', t); if (!str(t.lesson_es) || t.lesson_es.length < 1500) warn(`topic ${t.code}: short lesson`); }
  for (const c of data.concepts || []) {
    id('concept', c); code('concept', c); concepts.add(c.id);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(c.id || '')) err(`concept id not kebab: ${c.id}`);
    for (const f of ['term', 'def_en', 'explain_es']) if (!str(c[f])) err(`concept ${c.id}: missing ${f}`);
  }
  for (const r of data.relations || []) { if (!REL.includes(r.type)) err(`relation ${r.from}->${r.to}: bad type ${r.type}`); rels.push([name, r]); }
  for (const q of data.questions || []) {
    id('question', q); code('question', q);
    if (!FORMATS.includes(q.format)) err(`${q.id}: bad format ${q.format}`);
    if (!Array.isArray(q.choices) || q.choices.length !== 4 || !q.choices.every(str)) err(`${q.id}: needs 4 choices`);
    else if (new Set(q.choices).size !== 4) err(`${q.id}: repeated choices`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) err(`${q.id}: bad answer index`);
    if (!str(q.stem) || !str(q.why_es)) err(`${q.id}: missing stem/why_es`);
    if (!Array.isArray(q.distractors_es) || q.distractors_es.length !== 4) err(`${q.id}: distractors_es must have 4 entries`);
    else q.distractors_es.forEach((d, i) => { if (i !== q.answer && !str(d)) warn(`${q.id}: distractor ${i} unexplained`); });
    if (q.source && q.source.url && !isUrl(q.source.url)) warn(`${q.id}: source url not https`);
    qByCode[q.code] = (qByCode[q.code] || 0) + 1; fmt[q.format] = (fmt[q.format] || 0) + 1;
  }
  for (const k of ['traps', 'formulas', 'figures', 'rules', 'laws']) for (const x of data[k] || []) { id(k, x); code(k, x); }
  for (const r of data.rules || []) if (!isUrl(r.url)) warn(`rule ${r.id}: url`);
  for (const l of data.laws || []) if (!isUrl(l.url)) warn(`law ${l.id}: url`);
}
// dangling relations only matter when checking the whole set
if (!args.length) for (const [name, r] of rels) for (const end of [r.from, r.to]) if (!concepts.has(end) && !ids.has(end)) warns.push(`${name}: relation points to unknown "${end}"`);

const counts = {};
for (const [, f] of ids) counts[f] = (counts[f] || 0) + 1;
console.log('Questions by code:', Object.fromEntries(CODES.map((c) => [c, qByCode[c] || 0])));
console.log('Formats:', fmt, '· concepts:', concepts.size, '· relations:', rels.length);
if (warns.length) console.log(`\n${warns.length} warnings:\n` + warns.slice(0, 60).join('\n') + (warns.length > 60 ? '\n…' : ''));
if (errors.length) { console.error(`\n${errors.length} ERRORS:\n` + errors.join('\n')); process.exit(1); }
console.log('\nOK');
