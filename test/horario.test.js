const test = require('node:test');
const assert = require('node:assert');
process.env.TZ = 'America/Chicago';
const lib = import('../app/js/plan.mjs'), merging = import('../app/js/merge.mjs'), decks = import('../app/js/deck.mjs');
const base = async () => (await merging).migrate({ v: 1, updatedAt: 1, answers: [] });

test('the week: lunch and evening, Saturday from two to four, Sunday free', async () => {
  const P = await lib, s = await base();
  assert.equal(P.dayGoal(s, '2027-01-05'), 180); assert.equal(P.planned(s, '2027-01-05'), 150);
  assert.deepEqual(P.blocksOf(s, '2027-01-09'), ['examen']); assert.equal(P.dayGoal(s, '2027-01-09'), 120);
  assert.deepEqual(P.blocksOf(s, '2027-01-10'), []); assert.equal(P.dayGoal(s, '2027-01-10'), 0);
  assert.equal(P.blockNow(s, '2027-01-05', 13), 'comida'); assert.equal(P.blockNow(s, '2027-01-05', 14), 'casa');
  assert.equal(P.whenOf('2027-01-05', 'casa'), '6 a 8'); assert.equal(P.whenOf('2027-01-09', 'examen'), '2 a 4');
  for (const b of Object.values(P.BLOCKS)) assert.ok(b.min <= 120);
  const { CONCEPTS } = await import('../app/js/plan-data.mjs');
  for (const c of CONCEPTS) assert.ok(!P.isWeekend(P.nightOf(c.id)), `${c.id} on a weekend`);
  assert.equal(new Set(CONCEPTS.map((c) => P.nightOf(c.id))).size, CONCEPTS.length);
});
test('the date the hours are reached moves with what is done and with the cards', async () => {
  const P = await lib, s = await base(), a = P.reach(s, '2026-12-29'), b = P.reach(s, '2026-12-29', 30);
  assert.ok(b < a); assert.ok(a > '2027-02-05' && a < '2027-03-01', a);
  s.settings.hoursGoal = 2; assert.equal(P.reach(s, '2026-12-29'), '2026-12-29');
});
test('a hand of cards: due and missed first, no repeats, nothing without a card', async () => {
  const { hand, KEY } = await decks, bank = Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, swipe: i === 5 ? undefined : { p: `p${i === 7 ? 6 : i}`, a: 'x', b: 'y' } }));
  const srs = { [KEY('q1')]: { due: 10 }, [KEY('q2')]: { due: 12 } }, h = hand({ bank, srs, today: 10, errors: ['q40', 'q5', 'q41'], topic: (q) => (q.id === 'q50' ? 1 : 0) }).map((q) => q.id);
  assert.equal(h.length, 20); assert.equal(new Set(h).size, 20);
  for (const id of ['q1', 'q40', 'q41', 'q50']) assert.ok(h.includes(id), id);
  assert.ok(!h.includes('q5')); assert.ok(!h.includes('q2')); assert.ok(!(h.includes('q6') && h.includes('q7')));
  assert.equal(hand({ bank: bank.slice(0, 3), srs, today: 1 }).length, 3, 'a small bank still deals what it has');
});
test('every question has its card, and the figures are its own', () => {
  const c = require('../lib/content.js').get(), all = [...c.questions, ...c.plan.flatMap((p) => p.questions)];
  assert.deepEqual(all.filter((q) => !q.swipe).map((q) => q.id), []);
  for (const q of all) {
    const { p, a, b } = q.swipe; assert.ok(p && a && b && a.toLowerCase() !== b.toLowerCase(), q.id); assert.ok(p.length <= 95 && a.length <= 34 && b.length <= 34, q.id);
    const src = [q.stem, ...q.choices, q.why_es, q.nugget].join(' ').replace(/,/g, '');
    for (const n of `${p} ${a}`.replace(/,/g, '').match(/\d+(\.\d+)?/g) || []) assert.ok(src.includes(n), `${q.id}: ${n} is not in the question`);
  }
});
