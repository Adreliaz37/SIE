/* The guide: one voice that says where to put your eyes. It reads everything the app already records (answers, lessons
   read, mocks, cards, reels, time) and turns it into
     · the mission of the day: 3 to 5 steps in order, frozen when the day starts so it does not move under you;
     · "ahora toca": the first step not done yet, with one button;
     · alerts: where you fell behind (reading pace, mocks, weak chapters, forgotten chapters, review backlog, error habits);
     · yesterday in one paragraph, and a diary of every day.
   Reading pace: the 23 chapters (outline codes) must all be read 5 days before the exam, the ones that can give the most
   points first (weight on the exam × what is still missing); the guide spreads what is left over the days left.
   Mocks: one full mock a week in the last four weeks (views/plan.js). A mission fits in about an hour. */
import { dayTime, sumTime } from './merge.mjs';
import { C, S, save, dayKey, dayNum, daysTo, parseDay, today, mastery, dueIds, codeTitle, readiness, logEv } from './core.js';
import { measures } from './ladder.mjs';
import { known, playable } from './coach.js';
import { codeWeight } from './select.js';
import { todayPlan, planDays, MOCK_DAYS } from './views/plan.js';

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

/* ---------- reading pace ---------- */
export function reading() {
  const codes = order(), left = daysTo(S.settings.examDate);
  const read = codes.filter((c) => S.read[c]);
  const gain = (c) => codeWeight(c) * (1 - mastery(c, 20).est);
  const next = codes.filter((c) => !S.read[c]).sort((a, b) => gain(b) - gain(a));
  const deadline = Math.max(1, left - 5); // days left to finish the book
  const perDay = next.length ? Math.max(1, Math.ceil(next.length / deadline)) : 0;
  // behind: compared with an even pace from the day the guide started
  const g = S.guide;
  if (!g.start || g.exam !== S.settings.examDate) { g.exam = S.settings.examDate; g.start = dayNum(); g.startRead = read.length; g.target = dayNum() + deadline; }
  const span = Math.max(1, g.target - g.start), el = Math.min(span, dayNum() - g.start);
  const expected = Math.min(codes.length, Math.floor(g.startRead + ((codes.length - g.startRead) * el) / span));
  const readToday = codes.filter((c) => S.read[c] >= startOf(dayKey()));
  return { codes, read, next, perDay, deadline, behind: Math.max(0, expected - read.length), expected, readToday };
}

/* the weakest chapter worth practising: low estimated mastery, weighted by what the exam weighs */
function weakest(exclude = []) {
  const xs = order().filter((c) => !exclude.includes(c)).map((c) => { const m = mastery(c, 20); return { c, m, v: codeWeight(c) * (1.1 - m.est) * (m.n ? 1 : S.read[c] ? 0.9 : 0.6) }; });
  xs.sort((a, b) => b.v - a.v);
  return xs[0]?.c;
}

/* ---------- the mission of the day (frozen at first sight) ---------- */
function freeze() {
  const k = dayKey();
  const kept = S.guide.days[k];
  if (kept?.v === 3 && (kept.steps.length || daysTo(S.settings.examDate) <= 0)) return kept;
  const plan = todayPlan(), left = daysTo(S.settings.examDate);
  const last = fullMocks().sort((a, b) => b.finished - a.finished)[0];
  const sinceMock = last ? dayNum() - dayNum(new Date(last.finished)) : 99;
  const mockDay = left >= 3 && (plan.kind === 'mock' || (left < MOCK_DAYS[0] && sinceMock > 7));
  const steps = [];
  const due = dueIds().length;
  // the hour: recall without notes, one concept in depth, a mini exam of new questions, what was missed
  const old = recallPairs().length;
  if (old) steps.push({ id: 'recordar', n: Math.min(3, old) });
  else if (due) steps.push({ id: 'repaso', n: Math.min(due, 20) });
  if (left <= 0) steps.length = 0;
  else if (left <= 2) steps.push({ id: 'cifras' }, { id: 'trampas' }, { id: 'mini' });
  else if (mockDay) steps.push({ id: 'simulacro' }, { id: 'revisar' });
  else steps.push({ id: 'fondo', n: 3 }, { id: 'mini' }, { id: 'fallas', n: 6 });
  const day = { v: 3, steps, mockDay, created: Date.now(), dueStart: due };
  S.guide.days[k] = day;
  logEv('plan', { steps: steps.map((s) => s.id + (s.code ? ':' + s.code : '')).join(',') });
  save();
  return day;
}

const mins = (n) => `${n} min`;
function describe(s, k = dayKey()) {
  const t0 = startOf(k), T = S.days[k] || {}, ans = answersOn(k);
  const inCode = (c) => ans.filter((a) => a.c === c).length;
  switch (s.id) {
    case 'recordar': { const n = casesOn(k, true).length; return { ic: '◍', title: 'Recuerda sin ver notas', why: 'Di con tus palabras lo que estudiaste. Sacarlo de la memoria es lo que lo fija.', href: '#/coach/recordar', time: '10 min', done: n >= s.n, prog: `${Math.min(n, s.n)}/${s.n}` }; }
    case 'fondo': {
      const n = casesOn(k).length, none = k === dayKey() && known && !playable(), left = (C.data.cases || []).filter((c) => !S.deep.some((a) => a.id === c.id)).length, wait = !S.sample?.okAt && !left;
      return { ic: '✎', title: wait ? 'Dime si las preguntas tienen la profundidad correcta' : 'Un concepto a fondo con tu coach', why: wait ? 'Con tu visto bueno empiezo a escribir casos nuevos para ti.' : 'Un caso sin opciones: primero razonas tú, luego vemos qué faltó.', href: '#/coach', time: '20 min', done: n >= s.n || (none && !wait) || (n > 0 && wait), prog: `${Math.min(n, s.n)}/${s.n}` };
    }
    case 'fallas': {
      const f = S.log.findLast((e) => e.k === 'fallas' && e.t >= t0 && e.t < t0 + H), mini = S.mocks.find((x) => x.status === 'done' && x.finished >= t0 && x.finished < t0 + H);
      const n = ans.filter((a) => a.m === 'fallas').length;
      return { ic: '✗', title: 'Revisa lo que fallaste', why: 'La misma idea con una pregunta distinta, para ver si ya quedó.', href: `#/practicar/fallas/hoy/${s.n}`, time: '10 min', done: n >= s.n || !!f, prog: `${Math.min(n, s.n)}/${s.n}`, locked: !mini && !n && !s.prev };
    }
    case 'repaso': return { ic: '↻', title: `Repaso espaciado: ${s.n} tarjetas`, why: 'Primero lo que estás a punto de olvidar: es lo que más rinde por minuto.', href: '#/tarjetas', time: mins(Math.max(5, Math.round(s.n * 0.4))), done: (T.cards || 0) >= s.n || (k === dayKey() && !dueIds().length), prog: `${Math.min(T.cards || 0, s.n)}/${s.n}` };
    case 'leer': { const rp = S.readPos[s.code]?.f || 0; return { ic: '📖', title: `Lee ${title(s.code)}`, why: rp > 0.05 && !S.read[s.code] ? `Vas en el ${Math.round(rp * 100)}% de la lección: sigue donde te quedaste.` : 'El tema que más puntos te puede dar ahora. Al final, márcalo como leído.', href: `#/tema/${s.code}`, time: '15 min', done: (S.read[s.code] || 0) >= t0 || (S.read[s.code] && s.prev), prog: S.read[s.code] ? 'leída' : rp ? `${Math.round(rp * 100)}%` : '' }; }
    case 'aplicar': { const n = inCode(s.code); return { ic: '◎', title: `Practica lo que leíste: ${s.n} preguntas de ${s.code}`, why: 'Responder justo después de leer es lo que fija la lección.', href: `#/practicar/tema/${s.code}/${Math.max(1, s.n - n)}`, time: mins(Math.round(s.n * 1.3)), done: n >= s.n, prog: `${Math.min(n, s.n)}/${s.n}` }; }
    case 'refuerzo': { const n = inCode(s.code), m = mastery(s.code, 20); return { ic: '▲', title: `Refuerza ${title(s.code)}: ${s.n} preguntas`, why: m.n ? `Tu punto más flojo con más peso en el examen (${Math.round(m.acc * 100)}% en tus últimas ${m.n}).` : S.baseline ? 'De lo que más puntos te costó en tus simulacros en papel.' : 'Tema con mucho peso en el examen que aún no practicas.', href: `#/practicar/tema/${s.code}/${Math.max(1, s.n - n)}`, time: mins(Math.round(s.n * 1.3)), done: n >= s.n, prog: `${Math.min(n, s.n)}/${s.n}` }; }
    case 'meta': return { ic: '✦', title: `Completa tu meta: ${s.n} preguntas hoy`, why: 'Práctica inteligente: el algoritmo mezcla temas a tu nivel justo.', href: '#/practicar/inteligente', time: mins(Math.max(5, Math.round(Math.max(0, s.n - (T.q || 0)) * 1.3))), done: (T.q || 0) >= s.n, prog: `${Math.min(T.q || 0, s.n)}/${s.n}` };
    case 'simulacro': { const m = fullMocks().find((x) => x.finished >= t0 && x.finished < t0 + H); return { ic: '⏱', title: 'Simulacro completo: 80 preguntas, 105 minutos', why: `Uno por semana en las últimas cuatro. Llevas ${fullMocks().length} de ${S.settings.mocksGoal}.`, href: S.mocks.some((x) => x.status === 'active' && x.kind === 'full') ? '#/simulacro/run' : '#/simulacro/full', time: '105 min', done: !!m, prog: m ? `${Math.round(m.score * 100)}` : '' }; }
    case 'revisar': { const m = fullMocks().filter((x) => x.finished >= t0 && x.finished < t0 + H).sort((a, b) => b.finished - a.finished)[0]; const seen = m && S.log.some((e) => e.k === 'view' && e.v === 'simulacro' && e.a === 'res' && e.t >= m.finished); return { ic: '✗', title: 'Revisa cada falla del simulacro con su porqué', why: 'Ahí está el examen que viene: el error que entiendes ya no se repite.', href: m ? `#/simulacro/res/${m.id}` : '#/simulacro', time: '25 min', done: !!seen, locked: !m, prog: '' }; }
    case 'mini': { const m = S.mocks.find((x) => x.status === 'done' && x.finished >= t0 && x.finished < t0 + H); return { ic: '⏱', title: 'Mini examen: 11 preguntas', why: 'Preguntas que no has visto, sin pistas y con reloj, como el examen.', href: '#/simulacro/mini', time: '15 min', done: !!m, prog: '' }; }
    case 'cifras': return { ic: '#', title: 'Repasa las cifras del día del examen', why: 'Las cifras son puntos fáciles… si están frescas.', href: '#/juegos/cifras', time: '15 min', done: S.log.some((e) => e.k === 'view' && e.v === 'juegos' && e.a === 'cifras' && e.t >= t0 && e.s >= 120), prog: '' };
    case 'trampas': return { ic: '⚠', title: 'Lee las trampas clásicas', why: 'Lo que más se falla por leer rápido.', href: '#/biblioteca', time: '15 min', done: S.log.some((e) => e.k === 'view' && e.v === 'biblioteca' && e.t >= t0 && e.s >= 120), prog: '' };
    default: return { ic: '•', title: s.id, href: '#/guia', done: false };
  }
}

/* "ahora no puedo": this step goes to the end of the line for today (a mock at the office, a lesson on the phone…) */
export function postpone(i) { const d = freeze(); d.later = [...(d.later || []).filter((x) => x !== i), i]; logEv('later', { i }); save(); }

export function mission() {
  const day = freeze();
  const steps = day.steps.map((s, i) => ({ ...s, i, ...describe(s) }));
  const later = day.later || [];
  // steps never put off first, then the others in the order they were put off
  const now = steps.filter((s) => !s.done && !s.locked).sort((a, b) => later.indexOf(a.i) - later.indexOf(b.i))[0] || null;
  return { steps, now, done: steps.filter((s) => s.done).length, total: steps.length, mockDay: day.mockDay };
}

/* ---------- where you fell behind ---------- */
export function alerts() {
  const out = [], left = daysTo(S.settings.examDate);
  const me = measures(S.deep, S.answers);
  if (me.memorizing) out.push({ p: 10, tone: 'risk', ic: '⟳', title: 'Estás memorizando preguntas', body: `${Math.round(me.repAcc * 100)}% en las repetidas y ${Math.round(me.newAcc * 100)}% en las nuevas. Las nuevas son las que cuentan: haz casos nuevos.`, href: '#/coach', cta: 'Caso nuevo' });
  if (me.sureN >= 6 && me.sureWrong / me.sureN >= 0.3) out.push({ p: 8, tone: 'warn', ic: '!', title: 'Estabas seguro y fallaste', body: `${me.sureWrong} de ${me.sureN} veces. Ahí hay una idea equivocada, no un olvido: es lo primero que hay que arreglar.`, href: '#/progreso', cta: 'Ver cuáles' });
  // mocks: past days of the guide that asked for one and did not get it
  const missedMock = Object.entries(S.guide.days).filter(([k, d]) => d.v >= 2 && k < dayKey() && d.steps.some((s) => s.id === 'simulacro') && !fullMocks().some((m) => dayKey(new Date(m.finished)) === k)).length;
  const need = Math.max(0, S.settings.mocksGoal - fullMocks().length), slots = planDays().filter((d) => d.kind === 'mock').length;
  if (missedMock || need > slots) out.push({ p: 8, tone: 'risk', ic: '⏱', title: missedMock ? `Te saltaste ${missedMock} simulacro${missedMock > 1 ? 's' : ''}` : 'Los simulacros no te alcanzan', body: `Llevas ${fullMocks().length} de ${S.settings.mocksGoal}. Quedan ${slots} huecos de simulacro antes del examen.`, href: '#/simulacro/full', cta: 'Hacer uno' });
  // weak chapters
  const weak = order().map((c) => ({ c, m: mastery(c, 20) })).filter((x) => x.m.n >= 8 && x.m.acc < 0.7).sort((a, b) => codeWeight(b.c) * (1 - b.m.acc) - codeWeight(a.c) * (1 - a.m.acc));
  for (const w of weak.slice(0, 2)) out.push({ p: 7, tone: 'warn', ic: '▲', title: `${title(w.c)}: ${Math.round(w.m.acc * 100)}%`, body: `En tus últimas ${w.m.n} preguntas de este capítulo. Meta: 80%. Relee el resumen y practica 15.`, href: `#/practicar/tema/${w.c}/15`, cta: 'Practicar 15' });
  // forgotten: touched once, not in 7+ days
  const lastTouch = {};
  for (const a of S.answers) lastTouch[a.c] = Math.max(lastTouch[a.c] || 0, a.t);
  for (const [c, t] of Object.entries(S.read)) lastTouch[c] = Math.max(lastTouch[c] || 0, t);
  const cold = Object.entries(lastTouch).filter(([, t]) => Date.now() - t > 7 * H).sort((a, b) => a[1] - b[1]);
  if (cold.length) { const [c, t] = cold[0]; const d = Math.floor((Date.now() - t) / H); out.push({ p: 6, tone: 'warn', ic: '⌛', title: `Hace ${d} días que no tocas ${title(c)}`, body: cold.length > 1 ? `Y ${cold.length - 1} capítulo(s) más llevan una semana sin repaso. Lo que no se repasa se olvida.` : 'Lo que no se repasa se olvida: 10 preguntas bastan para refrescarlo.', href: `#/practicar/tema/${c}/10`, cta: 'Refrescar 10' }); }
  const due = dueIds().length;
  if (due > 40) out.push({ p: 6, tone: 'warn', ic: '↻', title: `Se te acumulan ${due} tarjetas de repaso`, body: 'Haz 30 hoy, antes que nada: es el repaso que más rinde.', href: '#/tarjetas', cta: 'Repasar' });
  // error habits in the last 7 days
  const errs = S.answers.filter((a) => !a.ok && a.e && a.t > Date.now() - 7 * H);
  if (errs.length >= 6) {
    const cnt = {}; for (const a of errs) cnt[a.e] = (cnt[a.e] || 0) + 1;
    const [e, n] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const tip = { lectura: ['Lees rápido: EXCEPT y NOT te están costando', '#/practicar/formato/except', 'Entrenar EXCEPT'], cifra: ['Confundes cifras y plazos', '#/juegos/cifras', 'Jugar a Cifras'], calculo: ['Los cálculos te están costando', '#/practicar/formato/calc', 'Entrenar cálculos'], trampa: ['Caes en los distractores', '#/biblioteca', 'Ver trampas'], concepto: ['Te faltan ideas de base', '#/reels', 'Explícamelo fácil'] }[e];
    if (tip && n / errs.length >= 0.35) out.push({ p: 5, tone: 'info', ic: '✎', title: tip[0], body: `${n} de tus ${errs.length} errores marcados esta semana son de tipo "${e}".`, href: tip[1], cta: tip[2] });
  }
  const rd = readiness();
  if (rd.n >= 30 && rd.pace > 78) out.push({ p: 4, tone: 'info', ic: '⏲', title: `Vas a ${(rd.pace / 60).toFixed(1)} min por pregunta`, body: 'En el examen necesitas 1.3 o menos. Una ronda de Contrarreloj al día ayuda.', href: '#/juegos/contrarreloj', cta: 'Contrarreloj' });
  return out.sort((a, b) => b.p - a.p);
}

/* ---------- a day, told in words ---------- */
export function daySummary(k) {
  const t0 = startOf(k), t1 = t0 + H, T = S.days[k] || {};
  const ans = answersOn(k), ok = ans.reduce((s, a) => s + a.ok, 0);
  const byCode = {};
  for (const a of ans) { const x = (byCode[a.c] ||= { n: 0, ok: 0 }); x.n++; x.ok += a.ok; }
  const codes = Object.entries(byCode).filter(([, x]) => x.n >= 4).map(([c, x]) => ({ c, ...x, acc: x.ok / x.n })).sort((a, b) => b.acc - a.acc);
  const read = Object.entries(S.read).filter(([, t]) => t >= t0 && t < t1).map(([c]) => c);
  const mocks = S.mocks.filter((m) => m.status === 'done' && m.finished >= t0 && m.finished < t1);
  const g = S.guide.days[k];
  let stepsDone = 0;
  if (g) for (const s of g.steps) if (describe({ ...s, prev: true }, k).done) stepsDone++;
  const items = [];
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
  return { k, items, n: ans.length, acc: ans.length ? ok / ans.length : 0, best: codes[0], worst: codes.length > 1 ? codes[codes.length - 1] : null, read, mocks, min: Math.round(sec / 60), stepsDone, steps: g?.steps.length || 0, empty: !items.length && sec < 60 };
}

export function yesterday() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  const s = daySummary(dayKey(d));
  if (!s.empty) return { ...s, when: 'Ayer' };
  // last active day
  for (let i = 2; i < 30; i++) { const x = new Date(); x.setDate(x.getDate() - i); const y = daySummary(dayKey(x)); if (!y.empty) return { ...y, when: `Hace ${i} días`, gap: i - 1 }; }
  return null;
}

/* the sentence the guide says first */
export function greeting(m) {
  const h = new Date().getHours(), left = daysTo(S.settings.examDate);
  const hi = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  if (left === 0) return `${hi}. Hoy es el examen. Respira y lee cada pregunta completa.`;
  if (left < 0) return `${hi}. Pon la nueva fecha del examen en Ajustes.`;
  if (m.total && m.done === m.total) return `${hi}. Lo de hoy ya está hecho.`;
  return m.done ? `${hi}. Vas bien, sigue.` : `${hi}. Un paso a la vez.`;
}
