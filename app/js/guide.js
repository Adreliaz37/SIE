/* The guide: which block and which step come now, where you fell behind, and a diary of every day. The plan itself is in
   plan.mjs and today.js. */
import { dayTime, sumTime } from './merge.mjs';
import { C, S, dayKey, dayNum, daysTo, parseDay, mastery, errors, codeTitle, readiness } from './core.js';
import { measures } from './ladder.mjs';
import { codeWeight } from './select.js';
import { blockNow, steps, P, behind } from './today.js';

const H = 864e5;
export const order = () => C.data.sections.flatMap((s) => s.codes);
const startOf = (k) => parseDay(k).getTime();
const title = (c) => `${c} ${codeTitle(c)[1]}`;
const fullMocks = () => S.mocks.filter((m) => m.status === 'done' && m.kind === 'full');
const answersOn = (k) => { const a = startOf(k), b = a + H; return S.answers.filter((x) => x.t >= a && x.t < b); };

/* ---------- the coach's cases ---------- */
export const casesOn = (k, recall = false) => { const a = startOf(k), b = a + H; return S.deep.filter((x) => x.t >= a && x.t < b && (x.l === 'que') === recall); };
// what to recall today: ideas worked on an earlier day, the ones left alone the longest since they were last said, newest study first
export function recallPairs() {
  const t0 = startOf(dayKey()), said = new Map(), m = new Map();
  for (const a of S.deep) if (a.t < t0) { m.set(a.p, Math.max(m.get(a.p) || 0, a.l === 'que' ? 0 : a.t)); if (a.l === 'que') said.set(a.p, Math.max(said.get(a.p) || 0, a.t)); }
  const last = (p) => said.get(p) || 0;
  const saidToday = new Set(casesOn(dayKey(), true).map((a) => a.p));
  return [...m].filter(([p]) => !saidToday.has(p)).sort((a, b) => last(a[0]) - last(b[0]) || b[1] - a[1]).map(([p]) => p);
}

/* ---------- the block of now ---------- */
export function mission() {
  const b = blockNow();
  if (!b) return { b: null, steps: [], now: null, done: 0, total: 0 };
  const list = steps(b).map((s, i) => ({ ...s, i }));
  return { b, steps: list, now: list.find((s) => !s.done && !s.locked) || null, done: list.filter((s) => s.done).length, total: list.length };
}

/* ---------- where you fell behind ---------- */
export function alerts() {
  const out = [], left = daysTo(S.settings.examDate);
  const me = measures(S.deep, S.answers);
  if (me.memorizing) out.push({ p: 10, tone: 'risk', ic: '⟳', title: 'Estás memorizando preguntas', body: `${Math.round(me.repAcc * 100)}% en las repetidas y ${Math.round(me.newAcc * 100)}% en las nuevas. Las nuevas son las que cuentan: haz casos nuevos.`, href: '#/coach', cta: 'Caso nuevo' });
  if (me.sureN >= 6 && me.sureWrong / me.sureN >= 0.3) out.push({ p: 8, tone: 'warn', ic: '!', title: 'Estabas seguro y fallaste', body: `${me.sureWrong} de ${me.sureN} veces. Ahí hay una idea equivocada, no un olvido: es lo primero que hay que arreglar.`, href: '#/progreso', cta: 'Ver cuáles' });
  const late = behind();
  if (late) out.push({ p: 8, tone: 'risk', ic: '◆', title: `Vas ${late} concepto${late > 1 ? 's' : ''} atrás del calendario`, body: 'No lo juntes en una noche. Cada tarde toma el siguiente; si se juntan varios, conviene mover la fecha.', href: '#/conceptos', cta: 'Ver conceptos' });
  // weak chapters
  const weak = order().map((c) => ({ c, m: mastery(c, 20) })).filter((x) => x.m.n >= 8 && x.m.acc < 0.7).sort((a, b) => codeWeight(b.c) * (1 - b.m.acc) - codeWeight(a.c) * (1 - a.m.acc));
  for (const w of weak.slice(0, 2)) out.push({ p: 7, tone: 'warn', ic: '▲', title: `${title(w.c)}: ${Math.round(w.m.acc * 100)}%`, body: `En tus últimas ${w.m.n} preguntas de este capítulo. Meta: 90%. Relee el resumen y practica 15.`, href: `#/practicar/tema/${w.c}/15`, cta: 'Practicar 15' });
  // forgotten: touched once, not in 7+ days
  const lastTouch = {};
  for (const a of S.answers) lastTouch[a.c] = Math.max(lastTouch[a.c] || 0, a.t);
  for (const [c, t] of Object.entries(S.read)) lastTouch[c] = Math.max(lastTouch[c] || 0, t);
  const cold = Object.entries(lastTouch).filter(([, t]) => Date.now() - t > 7 * H).sort((a, b) => a[1] - b[1]);
  if (cold.length) { const [c, t] = cold[0]; const d = Math.floor((Date.now() - t) / H); out.push({ p: 6, tone: 'warn', ic: '⌛', title: `Hace ${d} días que no tocas ${title(c)}`, body: cold.length > 1 ? `Y ${cold.length - 1} capítulo(s) más llevan una semana sin repaso. Lo que no se repasa se olvida.` : 'Lo que no se repasa se olvida: 10 preguntas bastan para refrescarlo.', href: `#/practicar/tema/${c}/10`, cta: 'Refrescar 10' }); }
  const due = errors().filter((e) => e.due <= dayNum()).length;
  if (due > 40) out.push({ p: 6, tone: 'warn', ic: '↻', title: `Tienes ${due} errores por repasar`, body: 'Empieza por 20. Son los que más puntos te devuelven.', href: '#/errores', cta: 'Repasar' });
  // error habits in the last 7 days
  const errs = S.answers.filter((a) => !a.ok && a.e && a.t > Date.now() - 7 * H);
  if (errs.length >= 6) {
    const cnt = {}; for (const a of errs) cnt[a.e] = (cnt[a.e] || 0) + 1;
    const [e, n] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const tip = { leimal: ['Estás leyendo rápido', '#/errores', 'Ver cuáles'], confundi: ['Confundes conceptos parecidos', '#/coach', 'Casos de contraste'], nosabia: ['Te faltan ideas de base', '#/conceptos', 'Ver conceptos'] }[e];
    if (tip && n / errs.length >= 0.35) out.push({ p: 5, tone: 'info', ic: '✎', title: tip[0], body: `${n} de tus ${errs.length} errores marcados esta semana son del mismo tipo.`, href: tip[1], cta: tip[2] });
  }
  const rd = readiness();
  if (rd.n >= 30 && rd.pace > 78) out.push({ p: 4, tone: 'info', ic: '⏲', title: `Vas a ${(rd.pace / 60).toFixed(1)} min por pregunta`, body: 'En el examen necesitas 1.3 o menos. Una ronda de Contrarreloj al día ayuda.', href: '#/juegos/contrarreloj', cta: 'Contrarreloj' });
  return out.sort((a, b) => b.p - a.p);
}

/* ---------- a day, told in words ---------- */
export function daySummary(k) {
  const t0 = startOf(k), t1 = t0 + H, T = S.days[k] || {};
  const ans = answersOn(k), hit = (a) => (a.ok && !a.g ? 1 : 0), ok = ans.reduce((s, a) => s + hit(a), 0);
  const byCode = {};
  for (const a of ans) { const x = (byCode[a.c] ||= { n: 0, ok: 0 }); x.n++; x.ok += hit(a); }
  const codes = Object.entries(byCode).filter(([, x]) => x.n >= 4).map(([c, x]) => ({ c, ...x, acc: x.ok / x.n })).sort((a, b) => b.acc - a.acc);
  const read = Object.entries(S.read).filter(([, t]) => t >= t0 && t < t1).map(([c]) => c);
  const mocks = S.mocks.filter((m) => m.status === 'done' && m.finished >= t0 && m.finished < t1);
  const blocks = S.sessions.filter((x) => x.day === k && P.BLOCKS[x.b]), planned = blocks.length, stepsDone = blocks.filter((x) => x.fin).length;
  const items = [];
  for (const x of blocks) items.push({ ic: '◷', text: `${P.BLOCKS[x.b]?.title || x.b}: ${Math.round(Object.values(x.sec).reduce((n, v) => n + v, 0) / 60)} min${x.c ? ` · ${P.CONCEPT.get(x.c)?.title || ''}` : ''}` });
  for (const r of S.rounds) if (r.done >= t0 && r.done < t1) { const z = P.result(r, S.reports); items.push({ ic: '◆', text: `Prueba de ${P.CONCEPT.get(r.c)?.title}: ${z.right} de ${z.n}` }); }
  for (const c of read) items.push({ ic: '📖', text: `Leíste ${title(c)}` });
  if (ans.length) items.push({ ic: '◎', text: `${ans.length} preguntas · ${Math.round((ok / ans.length) * 100)}% de acierto${codes.length ? ` · temas: ${codes.map((x) => x.c).slice(0, 5).join(', ')}` : ''}` });
  const cs = casesOn(k), said = casesOn(k, true);
  if (cs.length) items.push({ ic: '✎', text: `${cs.length} caso${cs.length > 1 ? 's' : ''} con tu coach` });
  if (said.length) items.push({ ic: '◍', text: `${said.length} idea${said.length > 1 ? 's' : ''} de memoria` });
  for (const m of mocks) items.push({ ic: '⏱', text: `${m.label}: ${Math.round(m.score * 100)} (${m.right}/${m.total})` });
  if (T.cards) items.push({ ic: '↻', text: `${T.cards} tarjetas de repaso` });
  if (T.reels) items.push({ ic: '▶', text: `${T.reels} explicaciones fáciles` });
  const book = S.hours.filter((h) => h.day === k && !h.gone);
  for (const h of book) items.push({ ic: '📚', text: `${h.min} min de ${h.kind}${h.note ? `: ${h.note}` : ''}` });
  const views = S.log.filter((e) => e.k === 'view' && e.t >= t0 && e.t < t1 && e.s >= 60);
  const places = [...new Set(views.map((e) => ({ mapa: 'Mapa 3D', esquemas: 'Esquemas', biblioteca: 'Biblioteca', glosario: 'Glosario', noticias: 'Noticias', juegos: 'Juegos', series: 'Series', parati: 'Para ti' }[e.v])).filter(Boolean))];
  if (places.length) items.push({ ic: '◫', text: `También: ${places.join(', ')}` });
  const sec = sumTime(dayTime(S, k));
  return { k, items, n: ans.length, acc: ans.length ? ok / ans.length : 0, best: codes[0], worst: codes.length > 1 ? codes[codes.length - 1] : null, read, mocks, min: Math.round(sec / 60), stepsDone, steps: planned, empty: !items.length && sec < 60 };
}

export function yesterday() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  const s = daySummary(dayKey(d));
  if (!s.empty) return { ...s, when: 'Ayer' };
  // last active day
  for (let i = 2; i < 30; i++) { const x = new Date(); x.setDate(x.getDate() - i); const y = daySummary(dayKey(x)); if (!y.empty) return { ...y, when: `Hace ${i} días`, gap: i - 1 }; }
  return null;
}
