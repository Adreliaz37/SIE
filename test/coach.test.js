'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sie-coach-'));
const coach = require('../lib/coach');
const content = require('../lib/content');
const lib = import('../app/js/ladder.mjs');
const D = 864e5, T = new Date(2027, 0, 10, 12).getTime();
const at = (id, p, l, x = {}) => ({ t: T, id, p, l, conf: 'seguro', ok1: 1, ...x });

test('the samples have the shape, the depth rules and known concepts', async () => {
  const { PAIR } = await lib, { cases, concepts } = content.get(), ids = new Set(concepts.map((c) => c.id));
  assert.equal(cases.length, 10); assert.equal(new Set(cases.map((c) => c.id)).size, 10);
  for (const c of cases) {
    assert.equal(coach.flaws(c), '', c.id); assert.ok(PAIR.has(c.pair)); assert.ok(coach.official(c.source.url), c.source.url);
    for (const k of c.concepts) assert.ok(ids.has(k), `${c.id}: ${k}`);
  }
  for (const p of PAIR.values()) for (const k of p.concepts) assert.ok(ids.has(k), k);
  const longest = cases.filter((c) => c.choices.every((x) => x.length <= c.choices[c.answer].length)).length;
  assert.ok(longest <= 4, `${longest} of 10 have the right option as the longest`);
});

test('mastery asks for three rungs, new cases and two days; a guess or a repeat does not count', async () => {
  const { standing, rungFor, measures } = await lib;
  const a = at('1', 'fed', 'caso', { tw: 1 }), b = at('2', 'fed', 'contraste', { tw: 1 });
  assert.equal(standing([a, b], 'fed').mastered, false, 'one day');
  assert.equal(standing([a, { ...b, t: T + D }], 'fed').mastered, true);
  assert.equal(standing([a, { ...b, t: T + D, conf: 'adivine' }], 'fed').mastered, false, 'guessed');
  assert.equal(standing([a, { ...b, t: T + D, id: '1' }], 'fed').mastered, false, 'the same case again');
  assert.equal(standing([a, { ...b, t: T + D }, at('3', 'fed', 'caso', { t: T + 2 * D, ok1: 0, tw: 0 })], 'fed').mastered, false, 'a later miss');
  assert.equal(rungFor(standing([at('3', 'fed', 'caso', { ok1: 0 })], 'fed')), 'porque', 'a miss goes back to the why');
  const m = measures([a, { ...a, t: T + 5 }, at('4', 'fed', 'caso', { conf: 'adivine' })], []);
  assert.deepEqual([m.cases, m.guessed, m.repN], [2, 1, 1]);
  const bank = Array.from({ length: 24 }, (_, i) => ({ q: `q${i % 12}`, t: i, ok: i < 12 ? (i < 5 ? 1 : 0) : 1 }));
  assert.equal(measures([], bank).memorizing, true);
});

test('the next case: samples in order, a second case of the same idea, then another idea', async () => {
  const { nextCase, wanted } = await lib, S = content.get().cases;
  assert.equal(nextCase(S, [], T, { sample: true }).q.id, S[0].id);
  assert.equal(nextCase(S, S.map((c) => at(c.id, c.pair, c.level)), T, { sample: true }), null);
  const mk = (id, pair, level) => ({ id, pair, level }), xs = [mk('a', 'fed', 'caso'), mk('b', 'fed', 'porque'), mk('c', 'roth', 'caso'), mk('d', 'fed', 'contraste')];
  assert.equal(nextCase(xs, [at('a', 'fed', 'caso', { ok1: 0 })], T + 6e4).q.id, 'b');
  assert.equal(nextCase(xs, [at('a', 'fed', 'caso'), at('b', 'fed', 'porque', { t: T + 1 })], T + 6e4).q.id, 'c');
  assert.equal(nextCase([xs[0]], [at('a', 'fed', 'caso')], T + D), null, 'not again so soon');
  assert.equal(nextCase([xs[0]], [at('a', 'fed', 'caso')], T + 3 * D).again, true);
  assert.ok(wanted(S, [], T).every((w) => !S.some((c) => c.pair === w.pair && c.level === w.level)));
});

const reply = (content2, stop = 'end_turn') => ({ content: content2, stop_reason: stop, usage: { input_tokens: 1000, output_tokens: 100 } });
const text = (x) => reply([{ type: 'text', text: JSON.stringify(x) }]);
const use = (fn) => { const calls = []; coach._use({ beta: { messages: { create: async (r) => { calls.push(r); return fn(r, calls.length); } } } }); return calls; };

test('a hint never carries the right option, and bad requests are refused', async () => {
  const c = content.get().cases[0], calls = use(() => text({ pista: '¿Qué te asegura?' }));
  assert.deepEqual(await coach.turn('ana', { tipo: 'pista', caso: c.id, eleccion: (c.answer + 1) % 4, texto: 'x' }), { pista: '¿Qué te asegura?' });
  assert.match(calls[0].messages[0].content, /No digas cuál es la correcta/);
  for (const b of [{ tipo: 'nada' }, { tipo: 'constructor' }, { tipo: 'libre', caso: 'x', texto: 'a' }, { tipo: 'libre', caso: c.id, texto: ' ' }, { tipo: 'pista', caso: c.id, eleccion: c.answer }]) await assert.rejects(coach.turn('ana', b), coach.Off);
  use(() => reply([], 'refusal'));
  await assert.rejects(coach.turn('ana', { tipo: 'facil', caso: c.id }), coach.Off);
});

test('nothing is written before the samples are approved', async () => {
  const calls = use(() => text({}));
  await coach.stock('ana', { deep: [], sample: { fb: {} } });
  assert.equal(calls.length, 0);
});

test('a new case is kept only when the second reader agrees and found the official page', async () => {
  const base = content.get().cases.find((c) => c.pair === 'roth'), url = 'https://www.irs.gov/x';
  const draft = { ...base, stem: 'A nurse in Pilsen wonders whether her retirement plan at work leaves her any reason to open another account by herself this year. What should she weigh first before deciding where the next dollar goes?', errors_es: base.errors_es.map((e) => e || '') };
  const v = { answer_index: draft.answer, only_one: true, needs_reasoning: true, twist_changes: draft.twist.changes, rule_ok: true, source_url: url, source_label: 'IRS', problem: '' };
  const found = { type: 'web_search_tool_result', content: [{ type: 'web_search_result', url }] };
  const run = (verdict, seen = [found]) => { use((r, n) => (n === 1 ? text(draft) : reply([...seen, { type: 'tool_use', name: 'verdict', input: verdict }], 'tool_use'))); return coach._write('ana', { pair: 'roth', level: 'caso' }); };
  assert.ok((await run({ ...v, answer_index: (draft.answer + 1) % 4 })).bad);
  assert.ok((await run({ ...v, only_one: false })).bad);
  assert.ok((await run({ ...v, needs_reasoning: false })).bad);
  assert.ok((await run(v, [])).bad, 'a page it never searched');
  assert.ok((await run({ ...v, source_url: 'https://irs.gov.evil.com/x' }, [{ type: 'web_search_result', url: 'https://irs.gov.evil.com/x' }])).bad);
  assert.equal(coach.info('ana').cases.length, 0);
  const ok = await run(v);
  assert.equal(ok.done?.source.url, url, ok.bad);
  assert.equal(coach.info('ana').cases.length, 1);
  assert.equal(coach.info('otro').cases.length, 0);
  assert.ok(coach.info('ana').spent > 0);
});

test('attempts from two devices add up, and approving on one approves on both', async () => {
  const { merge, blankState } = await import('../app/js/merge.mjs');
  const a = { ...blankState(), updatedAt: 1, deep: [at('1', 'fed', 'caso')], sample: { fb: { 1: { v: 'si', t: 1 } }, okAt: 5 } };
  const b = { ...blankState(), updatedAt: 2, deep: [at('1', 'fed', 'caso', { tw: 1 }), at('2', 'fed', 'caso', { t: T + 1 })], sample: { fb: { 2: { v: 'si', t: 2 } } } };
  for (const m of [merge(a, b), merge(b, a)]) { assert.equal(m.deep.length, 2); assert.equal(m.sample.okAt, 5); assert.equal(Object.keys(m.sample.fb).length, 2); }
  assert.equal(merge(a, b).deep[0].tw, 1);
});

test('the day stops at its budget', async () => {
  use(() => ({ ...text({ texto: 'a', ejemplo: 'b' }), usage: { output_tokens: 1e6 } }));
  await coach.turn('ana', { tipo: 'facil', caso: content.get().cases[0].id });
  await assert.rejects(coach.turn('ana', { tipo: 'facil', caso: content.get().cases[0].id }), (e) => e.status === 429);
  assert.equal(coach.info('ana').tope, true);
});
