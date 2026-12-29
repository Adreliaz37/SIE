'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sie-mail-'));
const { due, letter, check, weekly } = require('../lib/remind');
const at = (d, h) => Date.parse(`${d}T${String(h).padStart(2, '0')}:05:00-06:00`); // Chicago in winter
const S = (time, mail = {}) => ({ settings: { dayMin: 60, examDate: '2027-02-05', mail: { on: true, to: 'a@b.co', hour: 19, ...mail } }, time: Object.fromEntries(Object.keys(time).map((k) => [k, {}])), m: time });
const go = (s, now, sent = {}) => due(s, sent, now, (k) => s.m[k] || 0);

test('the daily email goes at its hour, once, and only if the day is short', () => {
  const s = S({ '2027-01-05': 20, '2027-01-04': 60 }); // a Tuesday
  assert.equal(go(s, at('2027-01-05', 18)), null);
  assert.equal(go(s, at('2027-01-05', 19)).kind, 'hoy');
  assert.equal(go(s, at('2027-01-05', 23)).kind, 'hoy', 'after a restart it still goes');
  assert.equal(go(s, at('2027-01-05', 20), { last: '2027-01-05' }), null);
  assert.equal(go(S({ '2027-01-05': 60 }), at('2027-01-05', 19)), null);
  for (const m of [{ on: false }, { to: 'x' }, { to: 'a@b.co, c@d.co' }]) assert.equal(go(S({ '2027-01-05': 20 }, m), at('2027-01-05', 19)), null);
});

test('away: one email at each step, none in between', () => {
  const s = S({ '2027-01-05': 60 }); s.settings.examDate = '2027-12-01';
  assert.equal(go(s, at('2027-01-07', 19)).step, 2);
  assert.equal(go(s, at('2027-01-08', 19), { away: { '2027-01-05': 2 } }), null);
  assert.equal(go(s, at('2027-01-12', 19), { away: { '2027-01-05': 2 } }).step, 7);
  assert.equal(go(s, at('2027-03-20', 19), { away: { '2027-01-05': 30 } }).step, 60);
  assert.equal(go(s, at('2027-06-21', 19), { away: { '2027-01-05': 60 } }), null);
});

test('Sunday brings the week, and what is written is escaped', async () => {
  const s = S({ '2027-01-09': 90 }), d = go(s, at('2027-01-10', 19));
  assert.equal(d.kind, 'semana');
  const full = { ...s, answers: [{ q: 'zz', c: '2.1', ok: 1, g: 1, t: at('2027-01-06', 12), ms: 1 }], time: { '2027-01-09': { d: { practica: 5400, libro: 1800 } } }, sessions: [], rounds: [], mocks: [], reports: {}, reflections: { '2027-01-10': { a: ['SECRETO'] } } };
  full.settings.dayIdeal = 180; d.plan = await weekly(full, at('2027-01-10', 19));
  assert.equal(d.plan.hours, '1.5'); assert.equal(d.plan.goal, '14.5'); assert.equal(d.plan.book, 30);
  assert.equal(d.plan.secs[1].p, 0, 'a guess is a miss'); assert.equal(d.plan.next.n, 3);
  const { html } = letter(d, { coach: { lectura: '<b>x</b>' } });
  assert.doesNotMatch(html, /SECRETO|<b>x/); assert.match(html, /1\.5 de 14\.5 horas/);
  assert.match(letter({ ...d, plan: { ...d.plan, got: ['<i>'] } }, {}).html, /&lt;i&gt;/);
});

test('what was sent survives a restart', async () => {
  const s = S({}); s.v = 2; s.time = { '2027-01-05': { d: { practica: 1200 } } }; s.updatedAt = 1;
  fs.writeFileSync(path.join(process.env.DATA_DIR, 'state-ana.json'), JSON.stringify(s));
  const out = [], post = async (to, m) => out.push([to, m.subject]);
  assert.equal(await check('ana', () => ({ text: 'q', href: 'coach' }), at('2027-01-05', 19), post), 'hoy');
  assert.equal(await check('ana', null, at('2027-01-05', 20), post), null);
  assert.deepEqual(out, [['a@b.co', 'Te faltan 40 minutos hoy']]);
  await assert.rejects(check('ana', null, at('2027-01-06', 19), async () => { throw new Error('mail 500'); }));
  assert.equal(await check('ana', null, at('2027-01-06', 20), post), 'hoy', 'a failed one is tried again');
});

test('the plan started and nothing was done; the eve and the day of the exam', () => {
  assert.equal(go(S({}), at('2026-12-29', 19)).kind, 'hoy'); assert.equal(go(S({}), at('2026-12-30', 19)).kind, 'fuera');
  const s = S({ '2027-02-03': 60, '2027-02-04': 20 }); s.settings.dayMin = 120;
  assert.equal(go(s, at('2027-02-04', 19)), null, 'twenty minutes are enough the night before'); assert.equal(go(s, at('2027-02-05', 19)), null);
  const away = go(S({ '2027-01-07': 60 }), at('2027-01-10', 19)); assert.equal(away.kind, 'semana'); assert.equal(away.away, 3);
  assert.equal(go(S({ '2027-01-09': 90 }), at('2027-01-11', 19)).kind, 'hoy', 'a free Sunday is not an absence');
});
