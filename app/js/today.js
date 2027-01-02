/* What today asks for: the plan (plan.mjs) read over this browser's state and content. */
import { C, S, save, dayKey, errors, seenIds, shuffle, reported, secOf, setBlock, daysTo, toast } from './core.js';
import * as P from './plan.mjs';
import { WEEKS } from './plan-data.mjs';
import { LISTS, buildRound } from './select.js';

/* The new questions of a concept: its own first; when they run out, the ones of the bank about it that were never shown,
   hardest first. Repeated ones are never used: they would measure memory. */
export function pool() {
  const seen = seenIds();
  return [...C.plan, ...C.bank.filter((q) => !q.pc && !seen.has(q.id) && !LISTS.has(q.format)).sort((a, b) => b.difficulty - a.difficulty || (a.id < b.id ? -1 : 1)).flatMap((q) => (C.index.get(q.id) || []).map((pc) => ({ id: q.id, pc })))];
}
export const opts = () => ({ index: C.index, questions: pool() });
export const concept = (id) => ({ ...P.CONCEPT.get(id), ...(C.ofConcept.get(id) || {}) });
export const wk = (k = dayKey()) => P.weekFor(k, S.settings.examDate);
export const adapt = (k = dayKey()) => P.adapt(S, P.mondayOf(k), { index: C.index });
// as things are now: one passed at noon, or after midnight, does not come back tonight. The session keeps the one it opened with
export const tonight = () => P.tonight(S, dayKey(), { ...opts(), before: P.addDays(dayKey(), 1) });
export const behind = () => P.behind(S, dayKey(), opts());
export const confirmable = () => P.toConfirm(S, dayKey()).filter((c) => activeRound(c.id) || P.fresh(S, c.id, pool()).length >= P.ROUND);
export const lastScore = () => { const m = S.mocks.filter((x) => x.status === 'done').sort((a, b) => b.finished - a.finished), full = m.find((x) => x.kind === 'full'); return full || null; };
export const blockNow = () => { for (const s of S.sessions) if (s.day === dayKey() && !s.fin && P.BLOCKS[s.b] && closed(steps(s.b))) s.fin = Date.now(); 
  const b = P.blockNow(S, dayKey(), new Date().getHours()), then = P.blocksOf(S, dayKey())[1];
  if (b === 'comida' && merged() && !session('casa')?.fin) return 'casa';
  return b === 'comida' && then && lunchDone() ? (session(then)?.fin ? null : then) : b; };
/* The lunch hour is done when its block is closed, or when an hour was studied some other way before the evening. */
export function lunchDone(k = dayKey()) {
  const s = P.sessionOf(S, k, 'comida'); if (s?.fin) return true;
  if (s && Object.keys(s.qs).length) return false; // half way through its questions
  const rest = S.sessions.filter((x) => x.day === k && x.b !== 'comida').reduce((n, x) => n + Object.values(x.sec).reduce((a, v) => a + v, 0), 0);
  return P.hours(S, k, k).practice - rest >= 55 * 60;
}

/* From five on, a lunch that was not done becomes part of the evening: its steps join the ones of home, and the cards of the
   way home carry some of it. They keep their own session, so its time and its answers are still those of the lunch. */
export function merged(k = dayKey()) {
  if (new Date().getHours() < 17 || !P.blocksOf(S, k).includes('casa')) return false;
  const s = P.sessionOf(S, k, 'comida'); return s?.fin ? new Date(s.fin).getHours() >= 17 : !lunchDone(k);
}
export const HAND = 20; // a hand of cards
const lunchSize = () => session('comida')?.qs?.tema?.length || (merged() && (S.days[dayKey()]?.cards || 0) >= HAND ? 15 : roundsDone() >= 2 ? 15 : 25); // two rounds on the way already did part of it

/* ---------- the questions of the day ----------
   Forty a day, or whatever the goal is, from anywhere: lunch, the evening, an exam, or rounds of ten on the train or at
   breakfast. A round is chosen once and kept, so leaving it halfway loses nothing; the same ones on every device. */
export const TANDA = 10;
export const askedToday = () => { const k = dayKey(); return S.answers.filter((a) => P.localDay(a.t) === k).length; };
export const goalOf = () => { const goal = S.settings.dailyGoal || 40; return { goal, floor: Math.round(goal * 0.75) }; };
const roundBook = (make) => { const id = P.sessionId(dayKey(), 'tanda'); let s = S.sessions.find((x) => x.id === id); if (!s && make) { s = { id, b: 'tanda', day: dayKey(), start: Date.now(), end: Date.now(), sec: {}, c: '', done: {}, qs: {}, fin: 0 }; S.sessions.push(s); } return s; };
export const tandaKey = (n, k = dayKey()) => `${P.sessionId(k, 'tanda')}-${n}`;
const leftIn = (s, n) => { const met = new Set(S.answers.filter((a) => a.k === tandaKey(n, s.day)).map((a) => a.q)); return s.qs[n].filter((id) => C.q.has(id) && !reported(id) && !met.has(id)); };
export const roundsDone = () => { const s = roundBook(); return s ? Object.keys(s.qs).filter((n) => !leftIn(s, n).length).length : 0; };
/* The one left open, or null. */
export function openTanda() { const s = roundBook(); for (const n of s ? Object.keys(s.qs) : []) { const left = leftIn(s, n); if (left.length) return { n, qs: s.qs[n], left, day: s.day }; } return null; }
export function startTanda(codes = null) {
  const now = !codes && openTanda(); if (now) return now;
  const qs = buildRound(TANDA, codes); if (!qs.length) return null;
  const s = roundBook(true), n = String(Object.keys(s.qs).length + 1); s.qs[n] = qs; s.end = Date.now(); save();
  return { n, qs, left: [...qs], day: s.day };
}
/* Minutes read on paper in a day. */
export const readOn = (k = dayKey()) => S.hours.filter((h) => h.day === k && h.kind === 'libro' && !h.gone).reduce((n, h) => n + h.min, 0);

/* ---------- a session ---------- */
export const closed = (xs) => xs.every((x) => x.done || x.locked); // a step that cannot be done yet does not hold the block open
// on a Saturday without an exam: a concept left behind
const weekend = () => { const c = tonight(); return c && (behind() || P.nightOf(c.id) === dayKey()) ? c : null; };
export const session = (b) => P.sessionOf(S, dayKey(), b);
export function open(b) {
  let s = session(b);
  if (!s) { s = { id: P.sessionId(dayKey(), b), b, day: dayKey(), start: Date.now(), end: Date.now(), sec: {}, c: (b === 'casa' ? tonight() : b === 'finde' ? weekend() : null)?.id || '', done: {}, qs: {}, fin: 0 }; S.sessions.push(s); save(); }
  setBlock(s.id);
  return s;
}
/* `id`: the session the step belongs to. Finished after midnight, it still counts for the night it began. */
export function mark(b, step, id) {
  const s = (id && S.sessions.find((x) => x.id === id)) || open(b); if (!s.done[step]) s.done[step] = Date.now();
  if (s.day !== dayKey() ? step === 'dia' : closed(steps(b))) s.fin ||= Date.now();
  save();
}
export const backTo = (b, id) => (id === P.sessionId(dayKey(), b) ? `#/bloque/${b}` : '#/guia');
export function finish(b) { const s = open(b); s.fin = Date.now(); s.end = Date.now(); save(); setBlock(null); }

const since = (t0) => S.mocks.filter((m) => m.status === 'done' && m.finished >= t0);
const N = { comida: 5, finde: 10, cierre: 25, ligero: 10 };
export function steps(b) {
  const k = dayKey(), s = session(b), done = s?.done || {}, t0 = new Date(new Date().setHours(0, 0, 0, 0)).getTime(), out = [];
  const add = (id, title, min, why, href) => out.push({ id, title, min, why, href: href || `#/bloque/${b}/${id}`, done: !!done[id] });
  const learn = (c) => {
    if (b === 'casa') {
      const bk = P.evening(S, k), ch = !done.leer && P.chapters(S, bk);
      add('leer', ch ? `Termina ${bk.short}: ${P.chapterText(ch)}` : done.leer && bk.chapters ? `Lee ${bk.short}` : `Lee en ${bk.short}: ${c.title}`, 30, ch ? 'Los que alcances en 30 minutos, a paso rápido.' : concept(c.id).book_es || 'Solo el concepto de hoy, nada más.');
      if (readOn(k) >= 20) out.at(-1).done = true; // written down from the home or from Libros
    }
    add('escalera', `Sube la escalera: ${c.title}`, 40, 'Qué es, cómo funciona, por qué existe, qué lo cambia y con qué se confunde.');
    add('prueba', `Prueba: ${P.ROUND} preguntas nuevas`, 20, `Con ${P.PASS} de ${P.ROUND} pasas al siguiente.`);
    if (S.rounds.some((r) => r.c === c.id && r.done && P.localDay(r.done) === k)) out.at(-1).done = true;
  };
  // a second try counts as done from its round, so it stays on the list the day it is passed
  const second = [...confirmable().map((c) => [c, false]), ...S.rounds.filter((r) => r.second && r.done && P.localDay(r.done) === k).map((r) => [P.CONCEPT.get(r.c), true])];
  const confirm = () => { for (const [c, ok] of second) { add(`segunda-${c.id}`, `Segunda vuelta: ${c.title}`, 12, 'Pasaron tres días. Otro 9 de 10 y queda dominado.', `#/concepto/${c.id}/prueba/${b}`); if (ok) out.at(-1).done = true; }
    for (const c of P.toConfirm(S, k)) if (!second.some(([x]) => x.id === c.id)) { add(`segunda-${c.id}`, `Segunda vuelta: ${c.title}. Faltan preguntas nuevas`, 12, 'En cuanto estén, te toca.', `#/concepto/${c.id}/1`); out.at(-1).locked = true; } };
  const w = wk(k), c = s ? P.CONCEPT.get(s.c) : tonight();
  if (b === 'comida') {
    if (done.errores || s?.qs?.errores?.length || pickErrors(1).length) add('errores', `Repasa ${N.comida} errores anteriores`, 5, 'Lo que ya fallaste, antes de lo nuevo.');
    add('tema', `${lunchSize()} preguntas: ${adapt().focus ? 'tus dos secciones más débiles' : w.n === 6 ? 'mezcla de todo' : `${w.title} y mezcla`}`, lunchSize() < 25 ? 25 : 40, 'Sin ayuda. Las respuestas salen al final.');
    add('revisar', 'Revisa cada falla', 15, 'Di qué pasó: así vuelve cuando toca.');
  } else if (b === 'casa') {
    confirm();
    if (c) learn(c); else add('tema', '25 preguntas mezcladas', 40, 'Tus conceptos están al día. Hoy toca mezclar.');
    if (merged()) for (const x of steps('comida')) out.push({ ...x, id: `c-${x.id}`, title: `De tu comida: ${x.title.replace(/^R/, 'r')}` });
    add('dia', 'Contesta otra vez los errores de hoy', 30, 'Para irte a dormir con la versión correcta.');
  } else if (b === 'examen') {
    const full = since(t0).find((m) => m.kind === 'full'), act = S.mocks.some((m) => m.status === 'active' && m.kind === 'full');
    if (!full && !act && P.outside(S, k)) add('examen', 'Examen de fuera: FINRA o Kaplan', 105, 'Para decidir tu fecha, uno de los dos exámenes no puede ser de la app. Hazlo con reloj y registra el resultado.', '#/simulacro/externo');
    else add('examen', 'Examen: 80 preguntas, 105 minutos', 105, 'De corrido, sin pausas ni pistas. Cuentan 75, como en el real.', act ? '#/simulacro/run' : '#/simulacro/full'); out[0].done = !!full;
    add('revisar-examen', 'Revisa tus fallas', 15, 'Primero las que fallaste estando seguro. Las demás te vuelven solas en la semana.', full ? `#/simulacro/res/${full.id}` : '#/simulacro/full'); out[1].locked = !full;
  } else if (b === 'finde') {
    confirm();
    const extra = s ? c : weekend(); if (extra) learn(extra);
    const minis = since(t0).filter((m) => m.kind === 'mini').length;
    add('mini1', 'Mini examen: 11 preguntas nuevas', 15, 'Con reloj y sin pistas.', '#/simulacro/mini'); out.at(-1).done = minis >= 1;
    add('errores', `Repasa ${N.finde} errores`, 20, 'Los que más te urgen.');
    if (!extra) { add('tema', '25 preguntas: lo más débil y tu tema', 40, 'Sin ayuda. Las respuestas salen al final.'); add('revisar', 'Revisa cada falla', 15, 'Di qué pasó: así vuelve cuando toca.'); }
    add('dia', 'Contesta otra vez los errores de hoy', 30, 'Una última vuelta.');
  } else {
    add('errores', b === 'ligero' ? 'Repasa 10 errores y ya' : 'Tus errores pendientes', b === 'ligero' ? 20 : 60, b === 'ligero' ? 'Mañana es el examen. Después de esto, descansa.' : 'Nada nuevo a estas alturas.');
    if (b === 'cierre') add('dia', 'Contesta otra vez los errores de hoy', 30, 'Una última vuelta.');
  }
  return out;
}

/* ---------- which questions ---------- */
const ids = (xs) => xs.map((q) => q.id);
export function pickErrors(n) {
  const t0 = new Date().setHours(0, 0, 0, 0), today = new Set(S.answers.filter((a) => a.t >= t0).map((a) => a.q));
  return errors().filter((e) => !today.has(e.id)).slice(0, n).map((e) => e.id);
}
export const pickDay = () => { const t0 = new Date().setHours(0, 0, 0, 0), last = new Map(); for (const a of S.answers) if (a.t >= t0) last.set(a.q, a); return [...last.values()].filter((a) => (!a.ok || a.g) && C.q.has(a.q) && !reported(a.q)).map((a) => a.q); };
/* The lunch questions. Sections under 70% get a fifth of the time first; then the weak concepts and the week's topic, never
   seen, spread over the lunches left so the topic lasts until Friday; topic ones already seen fill up to fifteen. The
   rest comes from the outline by the study time of each section, without the ones that only need maintenance. */
export function pickTopic(n) {
  const a = adapt(), w = wk(), k = dayKey(), seen = seenIds(), weak = new Set(a.weak.map((x) => x.id)), out = [], took = new Set();
  let calc = 0;
  const take = (list, max) => { for (const q of list) { if (out.length >= n || max <= 0) break; if (took.has(q.id) || LISTS.has(q.format) && calc >= 2) continue; if (LISTS.has(q.format)) calc++; took.add(q.id); out.push(q); max--; } };
  const inTopic = (q) => (a.focus ? a.focus.includes(secOf(q.code)) : w.codes.includes(q.code)), inSec = (s) => (q) => secOf(q.code) === s;
  const bank = shuffle(C.bank.filter((q) => !q.pc)), isWeak = (q) => (C.index.get(q.id) || []).some((c) => weak.has(c));
  const last = new Map(), t0 = new Date().setHours(0, 0, 0, 0); for (const x of S.answers) last.set(x.q, x.t);
  const fresh = bank.filter((q) => !seen.has(q.id)), old = bank.filter((q) => seen.has(q.id) && !(last.get(q.id) >= t0)).sort((x, y) => (last.get(x.id) || 0) - (last.get(y.id) || 0));
  if (!a.focus) for (const s of a.low) { const max = Math.ceil((n * 0.2) / a.low.length), had = out.length; take(fresh.filter(inSec(s)), max); take(old.filter(inSec(s)), max - (out.length - had)); }
  take(fresh.filter(isWeak), Math.ceil(n / 3));
  const topic = fresh.filter(inTopic), lunches = a.focus || w.n >= 5 ? 1 : Math.max(1, P.between(k, P.addDays(P.mondayOf(k), 4)) + 1);
  take(topic, Math.ceil(topic.length / lunches));
  take(old.filter(inTopic), 15 - out.length);
  const left = n - out.length;
  if (left > 0) for (const s of [2, 3, 1, 4]) take(fresh.filter(inSec(s)), Math.round((left * a.share[s]) / 100));
  take(fresh.filter((q) => !a.kept.includes(secOf(q.code))), n); take(old.filter(inTopic), n); take(old, n); take(fresh, n);
  return ids(shuffle(out));
}
/* The questions of a step are chosen once: leaving and coming back goes on where it was. */
export function questionsOf(b, step) {
  const s = open(b);
  if (!s.qs[step]) { s.qs[step] = step === 'tema' ? pickTopic(b === 'comida' ? lunchSize() : 25) : step === 'dia' ? pickDay() : pickErrors(N[b] || 5); save(); }
  return s.qs[step].filter((id) => C.q.has(id) && !reported(id));
}

/* ---------- rounds ---------- */
export const activeRound = (id) => S.rounds.find((r) => r.c === id && !r.done);
export function startRound(id) {
  const act = activeRound(id); if (act) return act;
  const st = P.standing(S, id), qs = P.fresh(S, id, pool()).slice(0, P.ROUND);
  if (qs.length < P.ROUND) return null;
  const r = { id: `r-${id}-${S.rounds.filter((r) => r.c === id && r.done).length}` /* the same on every device: two copies join instead of asking twice */, c: id, t: Date.now(), qs: qs.map((q) => q.id), res: {}, done: 0, ...(st.state === 'primera' && st.due <= dayKey() ? { second: 1 } : {}) };
  S.rounds.push(r); save();
  return r;
}

/* A question reported during the round is replaced by another new one, while there are. */
export function topUp(r) {
  const live = r.qs.filter((q) => !reported(q)).length, add = P.fresh(S, r.c, pool()).slice(0, Math.max(0, P.ROUND - live)).map((q) => q.id);
  if (add.length) { r.qs.push(...add); save(); }
  return add;
}

export const STATE = { nuevo: ['Pendiente', 'soft'], estudiando: ['Estudiando', 'warn'], primera: ['Falta la segunda vuelta', 'warn'], fila: ['Regresó a la fila', 'risk'], dominado: ['Dominado', 'ok'] };
export { P, WEEKS, daysTo, toast };
