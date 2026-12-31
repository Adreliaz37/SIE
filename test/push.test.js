'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sie-push-'));
const push = require('../lib/push');
const at = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:20-06:00`); // Chicago in winter
const sub = (n = 1, host = 'web.push.apple.com') => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { endpoint: `https://${host}/Q${n}`, keys: { p256dh: e.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; };
const put = (u, s) => fs.writeFileSync(path.join(process.env.DATA_DIR, `state-${u}.json`), JSON.stringify({ v: 2, updatedAt: 1, epoch: 0, settings: { examDate: '2027-02-06', dayMin: 120 }, answers: [], srs: {}, reports: {}, time: {}, hours: [], sessions: [], rounds: [], mocks: [], reserve: { v: 2, at: 1, ids: [] }, ...s }));
const day = async (u, k, via, from = 7, to = 23) => { const got = []; for (let m = from * 60; m < to * 60; m += 5) { const r = await push.check(u, at(k, Math.floor(m / 60), m % 60), via); if (r) got.push([r, `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`]); } return got; };
const worked = (k, min = 130) => ({ [k]: { d: { practica: min * 60 } } });

test('only a real push address is accepted, and this device can leave', () => {
  assert.equal(push.set('a', { sub: { endpoint: 'https://169.254.169.254/x', keys: sub().keys } }), null);
  for (const e of ['http://web.push.apple.com/x', 'https://web.push.apple.com.evil.com/x', 'https://web.push.apple.com:444/x', 'x']) assert.ok(!push.validSub({ ...sub(), endpoint: e }), e);
  const s = sub(); assert.equal(push.set('a', { sub: s }).n, 1); assert.equal(push.set('a', { sub: s }).n, 1, 'once');
  assert.equal(push.set('a', { conceptos: false }).conceptos, false); assert.equal(push.info('a').key.length, 87);
  for (let i = 2; i < 12; i++) push.set('a', { sub: sub(i) }); assert.equal(push.info('a').n, 6);
  assert.equal(push.remove('a', 'https://web.push.apple.com/Q11').n, 5);
  assert.ok(!JSON.stringify(push.info('a')).includes('privateKey')); assert.equal(fs.statSync(path.join(process.env.DATA_DIR, 'vapid.json')).mode & 0o77, 0);
});

test('a weekday: five at their hours, each once; Saturday two; Sunday none', async () => {
  put('b', { time: worked('2027-01-04') }); push.set('b', { sub: sub() });
  const out = [], via = async (s, n) => out.push(n);
  assert.deepEqual(await day('b', '2027-01-05', via), [['carta-1', '8:40'], ['comida', '11:20'], ['carta-2', '15:40'], ['bloque', '17:50'], ['cierre', '21:00']]);
  assert.match(out[0].url, /^#\/camino\/./); assert.match(out[0].body, /→ .+\n→ /); assert.notEqual(out[0].url, out[2].url); assert.match(out[3].title, /^Hoy toca: /); assert.match(out[3].body, /comida ya va incluida/);
  for (const n of out) assert.ok(n.title && n.body && n.title.length < 60 && n.body.length < 260, JSON.stringify(n));
  put('c', { time: worked('2027-01-08') }); push.set('c', { sub: sub() });
  assert.deepEqual((await day('c', '2027-01-09', via)).map((x) => x[0]), ['carta-1', 'bloque']);
  put('d', { time: worked('2027-01-09') }); push.set('d', { sub: sub() });
  assert.deepEqual(await day('d', '2027-01-10', via), []);
  put('d2', { time: worked('2027-01-09') }); push.set('d2', { sub: sub() });
  assert.equal((await day('d2', '2027-01-11', via))[1][0], 'comida', 'a free Sunday is not an absence');
});

test('what is done is not asked for, and each kind can be turned off', async () => {
  const via = async () => {}, k = '2027-01-05', fin = (b) => ({ id: `${k}-${b}`, day: k, b, fin: 5, done: {}, qs: {}, sec: {} });
  put('e', { time: worked(k), sessions: [fin('comida'), fin('casa')] }); push.set('e', { sub: sub() });
  assert.deepEqual((await day('e', k, via)).map((x) => x[0]), ['carta-1', 'carta-2']);
  put('f', { time: worked('2027-01-04') }); push.set('f', { sub: sub(), conceptos: false });
  assert.deepEqual((await day('f', k, via)).map((x) => x[0]), ['comida', 'bloque', 'cierre']);
  put('g', { time: worked('2027-01-04'), updatedAt: at(k, 8, 39) }); push.set('g', { sub: sub() });
  assert.equal(await push.check('g', at(k, 8, 41), via), null, 'not while the app is in use'); assert.equal(await push.check('g', at(k, 8, 50), via), 'carta-1');
  assert.equal(await push.check('g', at(k, 12, 5), via), null, 'its moment has passed');
});

test('away, the eve, the day of the exam and after it', async () => {
  const out = [], via = async (s, n) => out.push(n);
  put('h', { time: worked('2027-01-05') }); push.set('h', { sub: sub() });
  assert.deepEqual((await day('h', '2027-01-07', via)).map((x) => x[0]), ['carta-1', 'volver', 'carta-2', 'bloque']);
  put('i', { time: worked('2027-01-05') }); push.set('i', { sub: sub() });
  assert.deepEqual((await day('i', '2027-01-14', via)).map((x) => x[0]), ['volver']);
  put('j', { time: worked('2027-02-04') }); push.set('j', { sub: sub() });
  assert.deepEqual((await day('j', '2027-02-05', via)).map((x) => x[0]), ['vispera']); assert.deepEqual((await day('j', '2027-02-06', via)).map((x) => x[0]), ['dia']); assert.deepEqual(await day('j', '2027-02-08', via), []);
});

test('a kept question is never shown; a dead device is forgotten; a failed one is tried again', async () => {
  const data = require('../lib/content').get(), ids = data.questions.map((q) => q.id), k = '2027-01-05';
  const c = await push.card({ settings: { examDate: '2027-02-06' }, answers: [], srs: {}, reports: {}, reserve: { ids: ids.slice(3) } }, k, [ids[0]]);
  assert.ok([ids[1], ids[2]].includes(c.id)); assert.equal(await push.card({ settings: { examDate: '2027-02-06' }, srs: {} }, k, []), null, 'nothing until the kept ones are known');
  put('k', { time: worked('2027-01-04') }); push.set('k', { sub: sub(1) }); push.set('k', { sub: sub(2) });
  assert.equal(await push.check('k', at(k, 8, 41), async () => { throw Object.assign(new Error('x'), { statusCode: 500 }); }), null); assert.equal(push.info('k').n, 2);
  assert.equal(await push.check('k', at(k, 8, 42), async (s) => { if (s.endpoint.endsWith('1')) throw Object.assign(new Error('x'), { statusCode: 410 }); }), 'carta-1'); assert.equal(push.info('k').n, 1);
});
