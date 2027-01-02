'use strict';
/* Notices on the phone (Web Push), sent by the server so they arrive with the app closed. They follow the learner's own day
   and are read from the saved progress, so nothing already done is asked for:
     Monday to Friday  8:40 a card · 11:20 lunch · 15:40 a card · 17:50 the evening · 21:00 only if the day is short
     Saturday          10:30 a card · 13:45 the block of two · Sunday nothing
     away 2 days       lunch becomes "four questions and you are back"; a week away, that one is the only one left
     the eve and the day of the exam, one each; after it, none
   A card is a question (two answers), and touching the notice opens that same card: remembering is what makes it stay.
   The keys that sign the notices are made by the server the first time and live in DATA_DIR, with the devices and what was
   sent. What you wrote or felt never goes in one. */
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const state = require('./state');
const { clock } = require('./remind');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const SITE = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '';
const HOSTS = /^(web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
const WINDOW = 40; // minutes a notice may be late (a restart); after that its moment has passed
const MAX_DEVICES = 6;

const write = (f, x) => { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(x), { mode: 0o600 }); fs.renameSync(`${f}.tmp`, f); };
const file = (u) => path.join(DATA_DIR, `push-${String(u).toLowerCase().replace(/[^a-z0-9_-]/g, '')}.json`);
const read = (u) => { let x = {}; try { x = JSON.parse(fs.readFileSync(file(u), 'utf8')); } catch { /* none yet */ } return { conceptos: true, estudio: true, ...x, subs: Array.isArray(x.subs) ? x.subs : [], sent: x.sent || {}, cards: x.cards || [] }; };
const change = (u, fn) => { const x = read(u); fn(x); write(file(u), x); return x; };

let pair = null;
function keys() {
  if (pair) return pair;
  const f = path.join(DATA_DIR, 'vapid.json');
  try { pair = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; pair = webpush.generateVAPIDKeys(); write(f, pair); }
  return pair;
}

/* ---------- devices ---------- */
function validSub(s) {
  try { const x = new URL(s.endpoint); return x.protocol === 'https:' && !x.port && HOSTS.test(x.hostname) && s.endpoint.length < 1000 && /^[\w-]{80,100}={0,2}$/.test(s.keys.p256dh) && /^[\w-]{20,30}={0,2}$/.test(s.keys.auth); } catch { return false; }
}
const info = (u) => { const x = read(u); return { key: keys().publicKey, conceptos: x.conceptos, estudio: x.estudio, n: x.subs.length }; };
function set(u, { sub, conceptos, estudio } = {}) {
  if (sub !== undefined && !validSub(sub)) return null;
  change(u, (x) => {
    if (typeof conceptos === 'boolean') x.conceptos = conceptos;
    if (typeof estudio === 'boolean') x.estudio = estudio;
    if (sub) x.subs = [...x.subs.filter((s) => s.endpoint !== sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }].slice(-MAX_DEVICES);
  });
  return info(u);
}
const remove = (u, endpoint) => { change(u, (x) => { x.subs = x.subs.filter((s) => s.endpoint !== endpoint); }); return info(u); };

/* ---------- which notice goes now ---------- */
const at = (h, m) => h * 60 + m;
const pick = (xs, n) => xs[((n % xs.length) + xs.length) % xs.length];
const SAY = {
  comida: [['Es tu hora.', '25 preguntas y sigues con tu día. Nadie más las va a hacer por ti.'], ['Come y gana.', 'Lo que hagas aquí ya no lo cargas en la noche. Abre y contesta la primera.'], ['¿Ya estás en tu comida?', 'No esperes a tener ganas. Llegan después de la primera pregunta.'], ['Este es tu momento.', 'Querer pasar es fácil. Usar la comida para lograrlo es lo que cuenta.'], ['Una pregunta.', 'Nada más esa te pido. La que sigue viene sola.']],
  casa: ['Dos horas y la noche es tuya.', 'Siéntate, ábrelo y lee la primera línea. Lo demás se acomoda.', 'Cansado también cuenta. Empieza lento, pero empieza.', 'El celular lejos, la app abierta. Vamos.', 'Hoy no se negocia: se empieza.'],
  cierre: ['Cuatro preguntas y cierras el día con la frente en alto.', 'No lo dejes en cero. Cinco minutos y a dormir.', 'Mañana te lo vas a agradecer. Cinco minutos.'],
};
const TITLES = ['¿Te acuerdas?', 'Rápido, sin ver:', '¿Cuál es?', 'Contéstala de memoria'];

/* The slots of a day, in order. Pure: `s` the progress, `now` the clock, `P` the plan. */
function slots(s, k, P, { away = 0, practice = 0, dayOf } = {}) {
  const left = P.between(k, s.settings.examDate), blocks = P.blocksOf(s, k, { dayOf }), n = P.between('2026-01-01', k), of = (b) => P.sessionOf(s, k, b);
  const begun = (b) => { const x = of(b); return !!x && (!!x.fin || Object.keys(x.done || {}).length > 0 || Object.keys(x.qs || {}).length > 0); };
  if (left < 0 || k < P.START) return [];
  if (left === 0) return [{ id: 'dia', t: at(8, 0), kind: 'estudio', title: 'Hoy es el día.', body: 'Ya hiciste el trabajo. Lleva tu identificación oficial, llega con tiempo y lee cada pregunta completa.', url: '#/plan' }];
  if (left === 1) return begun('ligero') ? [] : [{ id: 'vispera', t: at(17, 50), kind: 'estudio', title: 'Mañana es tu examen.', body: 'Veinte minutos de repaso ligero, deja lista tu identificación y a dormir temprano.', url: '#/bloque/ligero' }];
  if (P.isRest(k)) return []; // Sunday is the family's
  const sat = P.dow(k) === 6, main = blocks.find((b) => b !== 'comida'), out = [], goal = Math.max(5, Number(s.settings.dayMin) || 120);
  if (away >= 7) return [{ id: 'volver', t: at(11, 20), kind: 'estudio', title: 'Aquí sigue todo.', body: 'No hay nada que ponerse al corriente. Cuatro preguntas y ya volviste.', url: '#/practicar/cinco' }];
  out.push({ id: 'carta-1', t: sat ? at(10, 30) : at(8, 40), kind: 'conceptos', card: true });
  if (away >= 2) out.push({ id: 'volver', t: at(11, 20), kind: 'estudio', title: 'Cinco minutos y ya volviste.', body: 'Dos días no borran nada. Cuatro preguntas para agarrar el hilo.', url: '#/practicar/cinco' });
  else if (blocks.includes('comida') && !begun('comida') && practice < 55) { const [title, body] = pick(SAY.comida, n); out.push({ id: 'comida', t: at(11, 20), kind: 'estudio', title, body, url: '#/bloque/comida' }); }
  if (!sat) out.push({ id: 'carta-2', t: at(15, 40), kind: 'conceptos', card: true });
  if (main && !begun(main)) {
    const lunch = main === 'casa' && !of('comida')?.fin && practice < 55;
    const exam = main === 'examen', title = exam ? 'Hoy toca examen: 80 preguntas.' : main === 'casa' ? null : main === 'finde' ? 'Tu sábado: un mini nuevo y repaso.' : 'Hoy, solo tus errores.';
    out.push({ id: 'bloque', t: sat ? at(13, 45) : at(17, 50), kind: 'estudio', title, concept: !title, body: exam ? '105 minutos de corrido, como el de verdad. Busca un lugar tranquilo.' : lunch ? 'Tu comida ya va incluida. Empieza por el primer paso; si te cansas, lo hecho queda guardado.' : pick(SAY.casa, n), url: `#/bloque/${main}` });
  }
  if (!sat && away < 2 && practice < goal && !(main && of(main)?.fin)) out.push({ id: 'cierre', t: at(21, 0), kind: 'estudio', title: practice >= 5 ? `Llevas ${practice} minutos hoy.` : 'Todavía alcanzas.', body: practice >= 5 ? `Te faltan ${goal - practice} para tu mínimo. Una tanda de 10 cuenta.` : pick(SAY.cierre, n), url: practice >= 5 ? '#/practicar/tanda' : '#/practicar/cinco' });
  return out;
}

/* A card for the notice: with the rules of the hand of cards, and never one the exams or the tests still keep unseen. */
async function card(s, k, used, rnd = Math.random) {
  const { hand } = await import('../app/js/deck.mjs'), P = await import('../app/js/plan.mjs'), data = require('./content').get();
  const met = new Set((s.answers || []).map((a) => a.q)), kept = new Set((s.reserve?.ids || []).filter((id) => !met.has(id))), old = new Set(used), week = P.weekFor(k, s.settings.examDate);
  if (!s.reserve) return null; // not known yet which ones are kept for the exams
  const bank = data.questions.filter((q) => q.swipe && !kept.has(q.id) && !old.has(q.id) && !P.off(s.reports, q.id)), today = Math.round(Date.parse(k) / 864e5), srs = s.srs || {};
  const errors = Object.entries(srs).filter(([, c]) => c.lapses > 0 && c.step < 4).map(([id]) => id);
  const q = hand({ bank, srs, today, errors, topic: (x) => (week?.codes?.includes(x.code) ? 1 : 0), n: 6, rnd })[0];
  if (!q) return null;
  const two = rnd() < 0.5 ? [q.swipe.a, q.swipe.b] : [q.swipe.b, q.swipe.a];
  return { id: q.id, body: `${q.swipe.p}\n→ ${two[0]}\n→ ${two[1]}`, url: `#/camino/${encodeURIComponent(q.id)}` };
}
/* The concept of the evening, chosen like the app does. */
async function concept(s, k, P, dayOf) {
  const mine = P.CONCEPT.get(P.sessionOf(s, k, 'casa')?.c); if (mine) return mine.title;
  const data = require('./content').get(), index = new Map(), questions = [];
  for (const p of data.plan) {
    for (const q of p.questions) { index.set(q.id, [p.id]); questions.push({ id: q.id, pc: p.id }); }
    for (const q of data.questions) if ((q.concepts || []).some((c) => p.concepts.includes(c))) index.set(q.id, [...(index.get(q.id) || []), p.id]);
  }
  return P.tonight(s, k, { dayOf, index, questions, before: P.addDays(k, 1) })?.title || null;
}

/* ---------- sending ---------- */
async function post(sub, note, tag) {
  const { publicKey, privateKey } = keys();
  await webpush.sendNotification(sub, JSON.stringify(note), { TTL: 2 * 3600, urgency: 'high', topic: String(tag).replace(/[^\w-]/g, '').slice(0, 32), timeout: 15000, vapidDetails: { subject: /^https:\/\//.test(SITE) ? SITE : 'https://example.com', publicKey, privateKey } });
}
/* To every device; the ones that were uninstalled or turned off are forgotten. How many it reached. */
async function deliver(u, note, tag, via, only) {
  const subs = read(u).subs.filter((s) => !only || s.endpoint === only), gone = [];
  const got = await Promise.all(subs.map((s) => via(s, note, tag).then(() => 1, (e) => { if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint); else console.error('push:', e.statusCode || e.name, String(e.body || e.message || '').slice(0, 160)); return 0; })));
  if (gone.length) change(u, (x) => { x.subs = x.subs.filter((s) => !gone.includes(s.endpoint)); });
  return got.reduce((a, b) => a + b, 0);
}

/* Looks at one learner. Gives back the id of what was sent, or null. */
async function check(u, now = Date.now(), via = post) {
  const mine = read(u);
  if (!mine.subs.length || (!mine.conceptos && !mine.estudio)) return null;
  const { day: k, hour, min } = clock(now), t = at(hour, min), done = mine.sent.day === k ? mine.sent.ids : [];
  const s = await state.load(u); if (!s?.settings?.examDate) return null;
  if (now - (s.updatedAt || 0) < 5 * 60000 && now >= (s.updatedAt || 0)) return null; // the app is in use this minute
  const P = await import('../app/js/plan.mjs'), { dayTime, sumTime, studyDays } = await import('../app/js/merge.mjs'), dayOf = (x) => clock(x).day;
  const studied = studyDays(s).filter((d) => d < k && sumTime(dayTime(s, d)) >= 300).pop(), from = studied && studied > P.addDays(P.START, -1) ? studied : P.addDays(P.START, -1), all = dayTime(s, k), today = sumTime(all) >= 300;
  const rest = Array.from({ length: Math.max(0, P.between(from, k) - 1) }, (_, i) => P.addDays(from, i + 1)).filter(P.isRest).length; // a Sunday off is not an absence
  const away = today ? 0 : P.between(from, k) - rest, practice = Math.floor((sumTime(all) - (all.libro || 0)) / 60);
  const x = slots(s, k, P, { away, practice, dayOf }).find((e) => mine[e.kind] && t >= e.t && t < e.t + WINDOW && !done.includes(e.id));
  if (!x) return null;
  let note = { title: x.title, body: x.body, url: x.url }, used = null;
  if (x.card) { const c = await card(s, k, mine.cards); if (!c) return null; used = c.id; note = { title: pick(TITLES, P.between('2026-01-01', k) + (x.id === 'carta-2' ? 2 : 0)), body: c.body, url: c.url }; }
  if (x.concept) { const c = await concept(s, k, P, dayOf); note.title = c ? `Hoy toca: ${c}` : 'Hoy toca repasar mezclado.'; }
  // written down before it goes, so a restart never repeats it; if it reached nobody it is tried again
  change(u, (y) => { y.sent = { day: k, ids: [...done, x.id] }; if (used) y.cards = [...y.cards, used].slice(-40); });
  const n = await deliver(u, note, x.id, via);
  if (!n) change(u, (y) => { y.sent = { day: k, ids: y.sent.ids.filter((id) => id !== x.id) }; if (used) y.cards = y.cards.filter((id) => id !== used); });
  return n ? x.id : null;
}

const tested = new Map();
async function test(u, endpoint, via = post) {
  if (!read(u).subs.some((s) => s.endpoint === endpoint)) return { error: 'apagado' };
  if (Date.now() - (tested.get(u) || 0) < 10000) return { error: 'espera' };
  tested.set(u, Date.now());
  const s = await state.load(u), c = s ? await card(s, clock(Date.now()).day, []).catch(() => null) : null;
  return (await deliver(u, { title: c ? '¿Te acuerdas?' : 'Listo.', body: c ? c.body : 'Así te van a llegar tus avisos.', url: c ? c.url : '#/guia' }, 'prueba', via, endpoint)) ? { ok: true } : { error: 'envio' };
}
function start(users) {
  let busy = false;
  const run = async () => { if (busy) return; busy = true; try { for (const u of users()) await check(u).then((id) => id && console.log(`push: sent (${id})`)).catch((e) => console.error('push:', e.message)); } finally { busy = false; } };
  setTimeout(run, 25000).unref(); setInterval(run, 60000).unref();
}
module.exports = { info, set, remove, test, start, check, slots, card, validSub, read, _file: file };
