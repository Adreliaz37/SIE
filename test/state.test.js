'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sie-state-'));
process.env.DATA_DIR = DIR;
delete process.env.STATE_REPO;
const state = require('../lib/state');
const lib = import('../app/js/merge.mjs');

const v1 = () => ({
  v: 1, updatedAt: 1000, created: 1, settings: { examDate: '2026-12-28', dailyGoal: 25, mocksGoal: 10, theme: 'dark' },
  answers: [{ q: 'a', c: '1.1', ok: 1, ch: 0, ms: 9, t: 10, m: 'practice' }, { q: 'b', c: '1.1', ok: 0, ch: 2, ms: 9, t: 20, m: 'practice', e: 'lectura' }],
  srs: { a: { step: 1, due: 9, lapses: 0, last: 10 } }, mocks: [{ id: 'm1', status: 'done', score: 0.5, started: 5 }],
  read: { 1.1: 30 }, xp: 13, days: { '2026-12-10': { q: 2, ok: 1, xp: 13, ms: 18, cards: 0, reels: 0, sec: 600 } },
  notes: { x: 'hola' }, guide: { days: { '2026-12-10': { steps: [] } }, start: 5, target: 9 }, log: [{ t: 1, k: 'read', code: '1.1' }],
});

test('migrating the first format keeps everything and moves the exam date', async () => {
  const { migrate, sumTime, dayTime, VERSION } = await lib;
  const old = v1(), before = JSON.stringify(old), s = migrate(old);
  assert.equal(JSON.stringify(old), before, 'the original is not touched');
  assert.equal(s.v, VERSION);
  assert.equal(s.answers[1].e, 'leimal', 'the old kinds of error become the three of the plan');
  assert.deepEqual(s.answers.map(({ e, ...a }) => a), old.answers.map(({ e, ...a }) => a));
  for (const k of ['srs', 'mocks', 'read', 'xp', 'days', 'notes', 'log']) assert.deepEqual(s[k], old[k], k);
  assert.equal(s.settings.examDate, '2027-02-06');
  assert.equal(s.settings.dailyGoal, 25);
  assert.equal(s.settings.theme, 'dark');
  assert.equal(sumTime(dayTime(s, '2026-12-10')), 600);
  assert.equal(s.guide.start, undefined);
  assert.deepEqual(migrate(s), s, 'twice is the same as once');
});

test('a date changed after the migration survives an old copy', async () => {
  const { migrate, merge } = await lib;
  const a = migrate(v1()); a.settings.examDate = '2027-04-01'; a.settingsAt = 50; a.updatedAt = 2000;
  const late = { ...v1(), updatedAt: 9999 };
  assert.equal(merge(a, late).settings.examDate, '2027-04-01');
  assert.equal(merge(late, a).settings.examDate, '2027-04-01');
});

test('two devices add up, in either order, and merging again changes nothing', async () => {
  const { migrate, merge, same, sumTime, dayTime } = await lib;
  const a = migrate(v1()), b = migrate(v1()), D = '2026-12-29';
  a.updatedAt = 2000; a.answers.push({ q: 'c', c: '1.2', ok: 1, t: 100 }); a.time[D] = { phone: { practica: 300 } };
  b.updatedAt = 3000; b.answers.push({ q: 'd', c: '1.3', ok: 0, t: 90 }); b.time[D] = { laptop: { lectura: 600 } }; b.srs.a = { step: 2, due: 20, last: 95 };
  b.hours.push({ id: 'h1', day: D, min: 30, kind: 'libro', t: 1 });
  const m = merge(a, b), n = merge(b, a);
  assert.ok(same(m, n));
  assert.deepEqual(m.answers.map((x) => x.q), ['a', 'b', 'd', 'c']);
  assert.equal(sumTime(dayTime(m, D)), 300 + 600 + 1800);
  assert.equal(m.srs.a.step, 2);
  assert.ok(same(merge(m, a), m)); assert.ok(same(merge(b, m), m));
});

test('what you take back stays taken back', async () => {
  const { migrate, merge } = await lib;
  const a = migrate(v1()); a.saved.z = 40; a.hours.push({ id: 'h', day: '2026-12-29', min: 5, t: 1 });
  const b = structuredClone(a); delete b.saved.z; b.gone['saved:z'] = 60; b.hours[0].gone = 1; b.updatedAt = 1500; b.notes.x = ''; b.noteAt.x = 70;
  for (const m of [merge(a, b), merge(b, a)]) { assert.equal(m.saved.z, undefined); assert.equal(m.hours[0].gone, 1); assert.equal(m.notes.x, ''); }
});

test('a finished mock is not reopened by an older copy', async () => {
  const { migrate, merge } = await lib;
  const a = migrate(v1()); a.mocks.push({ id: 'm2', status: 'done', score: 0.7, started: 9, resp: { a: 1 } }); a.updatedAt = 1;
  const b = migrate(v1()); b.mocks.push({ id: 'm2', status: 'active', started: 9, resp: {} }); b.updatedAt = 9999;
  assert.equal(merge(a, b).mocks.find((m) => m.id === 'm2').status, 'done');
});

test('the clock stops after five idle minutes and ignores gaps', async () => {
  const { activeClock } = await lib;
  let t = 0; const c = activeClock(t); let sum = 0;
  for (t = 5000; t <= 600000; t += 5000) sum += c.tick(t, true);
  assert.equal(sum, 300000);
  assert.ok(c.idle(600000));
  sum += c.touch(601000);
  sum += c.tick(606000, true);
  assert.equal(sum, 305000, 'starts again from the touch');
  assert.equal(c.tick(611000, false), 0, 'hidden tab');
  assert.equal(c.tick(9e6, true), 0, 'the laptop slept');
});

test('hours goal: what is left, spread over the days left', async () => {
  const { pace } = await lib;
  assert.equal(pace(0, 100, 74).perDayMin, 82);
  assert.equal(pace(100 * 3600, 100, 10).perDayMin, 0);
  assert.equal(pace(0, 100, 0).perDayMin, null);
});

test('server: backs up before migrating, merges, and erases only on purpose', async () => {
  state._reset();
  const file = path.join(DIR, 'state-ana.json');
  fs.writeFileSync(file, JSON.stringify(v1()));
  await state.boot();
  const [b] = state.backups('ana');
  assert.equal(b.reason, 'migracion');
  assert.deepEqual(state.readBackup('ana', b.name), v1(), 'the backup is the old file, untouched');
  assert.equal(state.readBackup('ana', '../state-ana.json'), null);

  const { blankState } = await lib;
  const phone = { ...blankState(5), updatedAt: 5000, answers: [{ q: 'z', c: '4.1', ok: 1, t: 500 }] };
  const r = await state.save('ana', phone);
  assert.ok(r.ok);
  assert.deepEqual(r.state.answers.map((x) => x.q), ['a', 'b', 'z']);
  assert.equal((await state.save('ana', r.state)).state, undefined, 'nothing new, nothing sent back');

  // an old tab with an empty state, even a newer one, takes nothing away
  assert.equal((await state.save('ana', { v: 1, updatedAt: 99999, answers: [] })).state.answers.length, 3);

  const wiped = await state.save('ana', { ...blankState(6), epoch: 1, updatedAt: 100000 });
  assert.ok(wiped.ok);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).answers.length, 0);
  const erased = state.backups('ana').find((x) => x.reason === 'borrado');
  assert.equal(state.readBackup('ana', erased.name).answers.length, 3);
  assert.equal((await state.save('ana', phone)).state.answers.length, 0, 'another device does not bring it back');
});

test('server: a damaged file is set aside and the last backup is used', async () => {
  state._reset();
  fs.writeFileSync(path.join(DIR, 'state-ana.json'), '{"answers":[');
  const s = await state.load('ana');
  assert.ok(Array.isArray(s.answers));
  assert.ok(fs.readdirSync(DIR).some((n) => n.endsWith('.corrupt')));
});

test('baseline: shape and starting point of a code', async () => {
  const { validBaseline, baselineOf, focusIds } = await import('../app/js/baseline.mjs');
  const b = { id: 'x', exams: [{ n: 1, right: 30, total: 60 }], topics: [{ id: 'a', label: 'A', right: 2, total: 10, codes: ['1.1', '1.2'] }, { id: 'b', label: 'B', right: 9, total: 10, codes: ['1.2'] }], focus: [['F', ['nav']]] };
  assert.ok(validBaseline(b));
  assert.ok(!validBaseline({ ...b, topics: [{ right: 11, total: 10, codes: ['1.1'] }] }));
  assert.ok(!validBaseline(null));
  assert.equal(baselineOf('1.1', b), 0.2);
  assert.ok(Math.abs(baselineOf('1.2', b) - 10 / 15) < 1e-9);
  assert.equal(baselineOf('4.1', b), null);
  assert.ok(focusIds(b).has('nav'));
});

test('content on hold is nowhere in the app', () => {
  const d = require('../lib/content').load();
  const hold = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', 'hold.json'), 'utf8')).flatMap((h) => h.ids);
  for (const k of ['questions', 'concepts', 'figures', 'rules', 'laws', 'traps', 'formulas', 'reels']) for (const x of d[k]) assert.ok(!hold.includes(x.id), x.id);
  for (const r of d.relations) assert.ok(!hold.includes(r.from) && !hold.includes(r.to));
});

test('counters add up across devices and keep what v1 had', async () => {
  const { migrate, merge, same, bump } = await lib;
  const D = '2026-12-10', a = migrate(v1()), b = migrate(v1());
  bump(a, D, 'phone', { q: 3, ok: 2, xp: 23 }); a.updatedAt = 1100;
  bump(b, D, 'laptop', { q: 5, cards: 4, xp: 50 }); b.updatedAt = 1200;
  const m = merge(a, b);
  assert.equal(m.days[D].q, 2 + 3 + 5); assert.equal(m.days[D].cards, 4); assert.equal(m.xp, 13 + 73);
  assert.ok(same(m, merge(b, a))); assert.ok(same(merge(m, a), m));
});

test('a mock submitted on two devices counts once', async () => {
  const { migrate, merge } = await lib;
  const a = migrate(v1()), b = migrate(v1());
  a.answers.push({ q: 'z', k: 'm9', c: '1.1', ok: 1, t: 700 }); b.answers.push({ q: 'z', k: 'm9', c: '1.1', ok: 1, t: 900 });
  assert.equal(merge(a, b).answers.filter((x) => x.q === 'z').length, 1);
});

test('a new browser with untouched defaults does not overwrite the settings in use', async () => {
  const { blankState, merge } = await lib;
  for (const m of [merge(v1(), { ...blankState(), updatedAt: 9e9 }), merge({ ...blankState(), updatedAt: 9e9 }, v1())]) assert.equal(m.settings.theme, 'dark');
});

test('a damaged copy cannot break the screens', async () => {
  const { migrate } = await lib;
  const s = migrate({ v: 2, answers: [{ q: 'a', t: 1 }], baseline: { topics: [{}] }, settings: { dayMin: '<b>', examDate: 'x' }, hours: [{ id: 'h', day: '2026-12-29', min: '<img>' }, null, { id: 'ok', day: '2026-12-29', min: '20' }] });
  assert.equal(s.baseline, null); assert.equal(s.settings.dayMin, 120); assert.equal(s.settings.examDate, '2027-02-06');
  assert.deepEqual(s.hours, [{ id: 'ok', day: '2026-12-29', min: 20 }]); assert.equal(s.answers.length, 1);
});

test('a stale device cannot overwrite a submitted mock, nor undo an answer changed elsewhere', async () => {
  const { migrate, merge, bump } = await lib;
  const a = migrate(v1()), b = migrate(v1());
  a.mocks.push({ id: 'm', status: 'done', started: 1, finished: 100, right: 20 }); a.answers.push({ q: 'z', k: 'm', ok: 1, t: 100 }); a.updatedAt = 2000; bump(a, '2026-12-29', 'mock-m', { q: 20, xp: 80 });
  b.mocks.push({ id: 'm', status: 'done', started: 1, finished: 900, right: 0 }); b.answers.push({ q: 'z', k: 'm', ok: 0, t: 900 }); b.updatedAt = 3000; bump(b, '2026-12-29', 'mock-m', { q: 20, xp: 60 });
  for (const m of [merge(a, b), merge(b, a)]) { assert.equal(m.mocks.find((x) => x.id === 'm').right, 20); assert.equal(m.answers.find((x) => x.q === 'z').ok, 1); assert.equal(m.days['2026-12-29'].q, 20); }
  const c = migrate(v1()), d = migrate(v1());
  c.mocks.push({ id: 'n', status: 'active', started: 1, remaining: 5, resp: { q1: 2 }, flags: { q1: false }, at: { q1: 50, 'f:q1': 50 } }); c.updatedAt = 10;
  d.mocks.push({ id: 'n', status: 'active', started: 1, remaining: 4, resp: { q1: 0 }, flags: { q1: true }, at: { q1: 20, 'f:q1': 20 } }); d.updatedAt = 99;
  for (const m of [merge(c, d), merge(d, c)]) { const n = m.mocks.find((x) => x.id === 'n'); assert.equal(n.resp.q1, 2); assert.equal(n.flags.q1, false); }
});

test('the rounds of the day from two devices join, and what was read yesterday makes yesterday a day of study', async () => {
  const { migrate, merge, dayTime, sumTime } = await lib;
  const day = '2027-01-02', id = `${day}-tanda`, one = (n, qs) => ({ id, b: 'tanda', day, start: n, end: n, sec: {}, c: '', done: {}, qs, fin: 0 });
  const a = migrate(v1()), b = migrate(v1()); a.sessions = [one(5, { 1: ['a', 'b'] })]; b.sessions = [one(9, { 1: ['a', 'b'], 2: ['c'] })];
  b.hours = [{ id: 'h1', day: '2027-01-01', min: 90, kind: 'libro', book: 'dummies', note: 'Dummies', t: 7 }];
  const m = merge(a, b); assert.deepEqual(m.sessions.find((s) => s.id === id).qs, { 1: ['a', 'b'], 2: ['c'] });
  assert.ok(sumTime(dayTime(m, '2027-01-01')) >= 600);
});
