'use strict';
const test = require('node:test');
const assert = require('node:assert');
process.env.TZ = 'America/Chicago';
const lib = import('../app/js/plan.mjs'), data = import('../app/js/plan-data.mjs'), merging = import('../app/js/merge.mjs');
const at = (d, h = 20) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00-06:00`);
const base = async (x = {}) => ({ ...(await merging).migrate({ v: 1, updatedAt: 1, answers: [] }), ...x });
const round = (c, day, right, n = 10, x = {}) => ({ id: `${c}-${day}`, c, t: at(day), done: at(day), qs: Array.from({ length: n }, (_, i) => `${c}-${day}-${i}`), res: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${c}-${day}-${i}`, i < right ? 1 : 0])), ...x });
const answers = (sec, day, ok, n) => Array.from({ length: n }, (_, i) => ({ q: `${sec}-${day}-${i}`, c: `${sec}.1`, ok: i < ok ? 1 : 0, t: at(day, 12) + i, ms: 5 }));
const mock = (day, score) => ({ id: day, kind: 'full', status: 'done', finished: at(day, 12), score, qs: [], resp: {} });

test('mastered is 9 of 10 twice, three days apart; a failed second try goes back to the queue', async () => {
  const P = await lib, C = 'common-stock', st = async (...r) => P.standing(await base({ rounds: r }), C);
  assert.equal((await st()).state, 'nuevo');
  assert.equal((await st(round(C, '2026-12-29', 8))).state, 'estudiando');
  const one = await st(round(C, '2026-12-29', 9)); assert.equal(one.state, 'primera'); assert.equal(one.due, '2027-01-01');
  assert.equal((await st(round(C, '2026-12-29', 9), round(C, '2026-12-31', 10))).state, 'primera', 'two days are not three');
  assert.equal((await st(round(C, '2026-12-29', 9), round(C, '2027-01-01', 9))).state, 'dominado');
  assert.equal((await st(round(C, '2026-12-29', 9), round(C, '2027-01-01', 8))).state, 'fila');
  assert.equal((await st({ ...round(C, '2026-12-29', 9), done: 0 })).state, 'nuevo', 'an unfinished round is nothing');
});

test('the queue: the calendar first, one passed waits, one that fell goes behind the week', async () => {
  const P = await lib, s = await base();
  assert.equal(P.tonight(s, '2026-12-29').id, 'common-stock');
  s.rounds = [round('common-stock', '2026-12-29', 9)];
  assert.equal(P.tonight(s, '2026-12-29').id, 'common-stock', 'it does not move during the day');
  assert.equal(P.tonight(s, '2026-12-30').id, 'preferred-stock');
  assert.deepEqual(P.toConfirm(s, '2027-01-01').map((c) => c.id), ['common-stock']);
  s.rounds.push(round('common-stock', '2027-01-01', 5));
  assert.equal(P.tonight(s, '2027-01-02').id, 'preferred-stock');
  assert.ok(P.queue(s, '2027-01-02').some((c) => c.id === 'common-stock'));
});

test('Sunday: share, guesses, the weakest first', async () => {
  const P = await lib, s = await base({ answers: [...answers(2, '2027-01-05', 5, 10), ...answers(4, '2027-01-05', 10, 10), ...answers(3, '2027-01-05', 8, 10)] });
  s.answers.push({ ...s.answers[0], ok: 0, t: at('2027-01-06') }); // a repeated one says nothing
  const index = new Map(s.answers.map((a, i) => [a.q, [i % 2 ? 'margin' : 'adr']])), a = P.adapt(s, '2027-01-11', { index });
  assert.equal(a.secs[2].p, 0.5); assert.deepEqual(a.low, [2]);
  assert.ok(a.share[2] > 50); assert.equal(Object.values(a.share).reduce((x, y) => x + y), 100);
  assert.ok(a.weak.length === 2);
  assert.ok(['margin', 'adr'].includes(P.tonight(s, '2027-01-11', { index }).id));
  s.answers.forEach((x) => { x.g = 1; }); assert.equal(P.adapt(s, '2027-01-11', { index }).secs[4].p, 0);
  const good = await base({ answers: [...answers(4, '2027-01-05', 10, 10), ...answers(4, '2027-01-12', 10, 10)] });
  assert.deepEqual(P.adapt(good, '2027-01-18').kept, [4]); assert.deepEqual(P.adapt(good, '2027-01-11').kept, [], 'one week is not two');
});

test('the date is decided on January 24 with the last two exams', async () => {
  const P = await lib, d = async (a, b, k = '2027-01-24') => P.decision(await base({ mocks: [mock('2027-01-16', a), { ...mock('2027-01-23', b), ext: 'FINRA' }] }), k);
  assert.equal(await d(0.8, 0.8, '2027-01-23'), null);
  assert.equal((await d(0.8, 0.85)).do, 'sigue'); assert.equal((await d(0.9, 0.76)).do, 'foco'); assert.equal((await d(0.74, 0.9)).do, 'mover');
  assert.equal(P.decision(await base(), '2027-01-25').do, 'faltan');
});

test('the days: blocks, hours apart from paper, and what is missing is spread', async () => {
  const P = await lib, s = await base();
  assert.deepEqual(P.blocksOf(s, '2026-12-29'), ['comida', 'casa']); assert.deepEqual(P.blocksOf(s, '2027-01-02'), ['examen']);
  s.mocks = [mock('2027-01-07', 0.6)]; assert.deepEqual(P.blocksOf(s, '2027-01-09'), ['finde']);
  assert.deepEqual(P.blocksOf(s, '2027-02-05'), ['ligero']); assert.deepEqual(P.blocksOf(s, '2027-02-06'), []);
  assert.ok(P.blocksOf(s, '2027-02-02').includes('examen'));
  assert.equal(P.blockNow(s, '2026-12-29', 11), 'comida'); assert.equal(P.blockNow(s, '2026-12-29', 19), 'casa');
  s.time = { '2027-01-04': { d: { practica: 1800, libro: 7200 } } };
  const w = P.week(s, '2027-01-05'); assert.equal(w.goal, 870); assert.equal(w.min, 30); assert.equal(w.book, 120); assert.equal(w.short, 120); assert.equal(w.extra, 25);
  assert.ok(P.week(s, '2027-01-08').extra <= 45);
});

test('the calendar has 24 concepts, and every week keeps its own', async () => {
  const { CONCEPTS, WEEKS, SHARE } = await data, P = await lib, plan = require('../lib/content').load().plan;
  assert.equal(plan.length, CONCEPTS.length);
  for (const c of CONCEPTS) { const w = WEEKS[c.week - 1], n = P.nightOf(c.id); assert.ok(n >= w.from && n <= w.to, c.id); assert.ok(plan.find((p) => p.id === c.id).questions.length >= 20, c.id); }
  assert.equal(Object.values(SHARE).reduce((a, b) => a + b), 100);
});

test('events: clashes, one a week, and the price of the day', async () => {
  const P = await lib, { COURSE, EVENTS } = await data, e = (x) => ({ id: 'a', st: 'interesa', day: '2027-01-12', at: '18:00', to: '20:00', ...x });
  assert.match(P.warnings(e(), [e()], '2027-02-05')[0], /casa/); assert.match(P.warnings(e({ at: '12:00', to: '13:00' }), [], '2027-02-05')[0], /comida/);
  assert.equal(P.warnings(e({ at: '08:00', to: '09:00' }), [e(), e({ id: 'b' })], '2027-02-05').length, 1);
  assert.equal(P.warnings(e({ day: '2027-03-01' }), [], '2027-02-05').length, 0);
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-02-14', '2027-02-15'].map((k) => P.priceOn(COURSE, k).usd), [1500, 1700, 1700, 2000]);
  const s = await base({ events: [{ id: EVENTS[0].id, gone: 1, t: 1 }] }); assert.equal(P.eventsOf(s).length, EVENTS.length - 1);
});

test('two devices: sessions, rounds, books, reflections, events and reports all survive', async () => {
  const { merge } = await merging, a = await base(), b = await base();
  a.updatedAt = 10; b.updatedAt = 20;
  a.rounds = [{ ...round('adr', '2026-12-30', 9), done: 0, res: { x: 1 } }]; b.rounds = [round('adr', '2026-12-30', 9)];
  a.books = { uno: { ch: 3, t: 9 } }; b.books = { uno: { ch: 1, t: 2 } };
  a.reflections = { '2027-01-03': { t: 1, a: ['a'] } }; b.events = [{ id: 'e', day: '2027-01-09', t: 3 }]; a.reports = { q1: { t: 1, why: 'x' } };
  a.sessions = [{ id: 's', b: 'casa', day: '2026-12-30', start: 5, end: 9, sec: { p: 60 }, done: { leer: 1 }, qs: {}, fin: 0 }]; b.sessions = [{ id: 's', b: 'casa', day: '2026-12-30', start: 3, end: 12, sec: { q: 30 }, done: { dia: 2 }, qs: {}, fin: 12 }];
  for (const m of [merge(a, b), merge(b, a)]) {
    assert.ok(m.rounds[0].done); assert.equal(m.books.uno.ch, 3); assert.ok(m.reflections['2027-01-03']); assert.equal(m.events.length, 1); assert.ok(m.reports.q1);
    assert.deepEqual(m.sessions[0].sec, { p: 60, q: 30 }); assert.deepEqual(Object.keys(m.sessions[0].done).sort(), ['dia', 'leer']); assert.equal(m.sessions[0].start, 3);
  }
});

test('reports: undone ones count again, and one passed stays passed', async () => {
  const P = await lib, C = 'fed', r = round(C, '2026-12-29', 10), s = await base({ rounds: [r] }), [a, b] = r.qs;
  s.reports = { [a]: { t: 1 }, [b]: { t: 1 } }; assert.equal(P.result(r, s.reports).n, 8); assert.equal(P.standing(s, C).state, 'primera');
  s.reports[a].gone = 1; assert.equal(P.result(r, s.reports).n, 9);
  s.reports = { x: { t: 1, gone: 1 } }; assert.equal(P.fresh(s, C, [{ id: 'x', pc: C }]).length, 1);
});

test('a concept without new questions is not asked for as if it were late', async () => {
  const P = await lib, s = await base(), questions = Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, pc: 'preferred-stock' }));
  assert.equal(P.behind(s, '2026-12-31'), 2); assert.equal(P.behind(s, '2026-12-31', { questions }), 1);
});

test('the date needs an exam from outside, even if it comes late', async () => {
  const P = await lib, s = await base({ mocks: [mock('2027-01-16', 0.9), mock('2027-01-23', 0.9)] });
  assert.equal(P.outside(s, '2027-01-22'), false); assert.equal(P.outside(s, '2027-01-23'), true);
  assert.equal(P.decision(s, '2027-01-24').do, 'faltan'); assert.match(P.decision(s, '2027-01-24').text, /FINRA o de Kaplan/);
  s.mocks.push({ ...mock('2027-01-25', 0.76), ext: 'Kaplan' });
  assert.equal(P.decision(s, '2027-01-26').do, 'foco'); assert.equal(P.outside(s, '2027-01-26'), false);
  const { merge } = await merging, b = structuredClone(s); b.mocks[2].status = 'void'; b.updatedAt = 1; s.updatedAt = 99;
  assert.equal(P.fullMocks(merge(s, b)).length, 2, 'one erased on another device stays erased');
});

test('books: pages of today, and ahead or behind', async () => {
  const P = await lib, { BOOKS } = await data, b = BOOKS.find((x) => x.id === 'manual'), r = (x, k) => P.reading(b, { pgs: 300, pg: 0, goal: '2027-01-24', d0: { day: '2027-01-04', pg: 0 }, ...x }, k);
  assert.equal(BOOKS.length, 9); assert.equal(r({}, '2027-01-04').left, 20, 'fifteen weekdays'); assert.equal(r({}, '2027-01-04').late, false);
  assert.equal(r({ pg: 4, from: { day: '2027-01-04', pg: 0 } }, '2027-01-04').left, 16, 'reading does not raise the goal of the day');
  assert.equal(r({ pg: 20 }, '2027-01-07').late, true); assert.equal(r({ pg: 100 }, '2027-01-07').early, true);
  assert.equal(r({ pg: 100 }, '2027-01-11').late, false, 'a weekend is not a delay'); assert.equal(r({}, '2027-01-10'), null);
  assert.equal(r({ pgs: 0 }, '2027-01-07'), null); assert.equal(r({ pg: 240 }, '2027-02-01').left, 60);
});

test('late exams, a missed lunch, and a miss reported afterwards', async () => {
  const P = await lib, s = await base();
  assert.equal(P.decision(s, '2027-01-31').do, 'faltan'); assert.equal(P.decision(s, '2027-02-02'), null);
  s.sessions = [{ id: P.sessionId('2026-12-29', 'casa'), fin: 1 }];
  assert.equal(P.blockNow(s, '2026-12-29', 11), 'comida'); assert.equal(P.blockNow(s, '2026-12-29', 20), 'comida');
  const res = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`x${i}`, i < 8 ? 1 : 0]));
  assert.equal(P.result({ res }, { x9: { t: 1 } }).pass, false); assert.equal(P.result({ res: { ...res, x8: 1 } }, { x9: { t: 1 } }).pass, true);
});

test('the book of the evening: Dummies until Kaplan arrives', async () => {
  const P = await lib, s = await base();
  assert.equal(P.evening(s, '2026-12-29').id, 'dummies'); assert.equal(P.evening(s, '2027-01-01').id, 'dummies'); assert.equal(P.evening(s, '2027-01-04').id, 'manual');
  s.books = { manual: { pg: 3 } }; assert.equal(P.evening(s, '2027-01-02').id, 'manual', 'it came early');
  s.books = { dummies: { st: 'terminado', ch: 16 } }; assert.equal(P.evening(s, '2027-01-02').id, 'manual', 'Dummies is finished');
  assert.equal(P.reading(P.evening(await base(), '2026-12-30'), { pgs: 400, pg: 10 }, '2026-12-30'), null, 'Dummies has no pages of the day');
});
