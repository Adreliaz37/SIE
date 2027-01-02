/* The rules of the study plan, as functions of the saved state. No DOM and no network: the screens and the emails read
   the same answers. Days are 'YYYY-MM-DD'; `dayOf` turns a time into a day (the server passes Chicago's).

   A concept is mastered with 9 of 10 on new questions (levels 3 to 5) and again 9 of 10 three days later. A guessed hit
   is a miss. If the second try fails, the concept goes back to the queue. */
import { CONCEPTS, WEEKS, SHARE, START, EVENTS, BOOKS } from './plan-data.mjs';
import { totalTime } from './merge.mjs';

export { START };

/* ---------- days ---------- */
const ms = (k) => Date.parse(`${k}T00:00:00Z`);
export const addDays = (k, n) => new Date(ms(k) + n * 864e5).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
export const dow = (k) => new Date(ms(k)).getUTCDay(); // 0 Sunday
export const isRest = (k) => dow(k) === 0; // Sunday is the family's: nothing is asked for
export const isWeekend = (k) => dow(k) === 0 || dow(k) === 6;
export const mondayOf = (k) => addDays(k, -((dow(k) + 6) % 7));
export const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const examOf = (s) => s.settings.examDate;

/* The week of the calendar a day belongs to. The last four days before the exam are always the closing; if the date
   moves later, the mixed week goes on until then. */
export function weekFor(k, exam) {
  const left = between(k, exam);
  if (left < 0) return null;
  if (left <= 4) return WEEKS[5];
  return WEEKS.slice(0, 5).find((w) => k <= w.to) || WEEKS[4];
}
export const CONCEPT = new Map(CONCEPTS.map((c) => [c.id, c]));

/* ---------- concepts ---------- */
export const PASS = 9, ROUND = 10, WAIT = 3;
/* The result of a round. A question reported afterwards stops counting; one miss is allowed. Under seven left it proves
   nothing. Reporting a miss does not rescue a round either: the hits have to be there. */
export const off = (reports, id) => !!reports?.[id] && !reports[id].gone;
export function result(r, reports = {}) {
  const xs = Object.entries(r.res || {}).filter(([id]) => !off(reports, id));
  const right = xs.reduce((n, [, v]) => n + v, 0), all = Object.values(r.res || {}), hits = all.reduce((n, v) => n + v, 0);
  return { n: xs.length, right, pass: xs.length >= ROUND - 3 && right >= xs.length - 1 && hits >= Math.min(PASS, all.length - 1) };
}
export function standing(s, id, { before = '9999', dayOf = localDay } = {}) {
  const mine = (s.rounds || []).filter((r) => r.c === id && r.done && dayOf(r.done) < before).sort((a, b) => a.done - b.done);
  let state = 'nuevo', first = null, tries = 0, fell = false, last = null;
  for (const r of mine) {
    last = { ...result(r, s.reports), at: r.done }; tries++;
    if (state === 'dominado') continue;
    if (!last.pass) { fell ||= !!first; first = null; state = fell ? 'fila' : 'estudiando'; }
    else if (first && between(dayOf(first), dayOf(r.done)) >= WAIT) state = 'dominado';
    else if (!first) { first = r.done; state = 'primera'; }
  }
  return { id, state, tries, last, due: state === 'primera' ? addDays(dayOf(first), WAIT) : null };
}
export const mastered = (s, opt) => CONCEPTS.filter((c) => standing(s, c.id, opt).state === 'dominado');
/* The questions of a concept nobody has shown yet. */
export function fresh(s, id, questions) {
  const met = new Set(s.answers.map((a) => a.q));
  for (const r of s.rounds || []) for (const q of r.qs || []) met.add(q);
  return questions.filter((q) => q.pc === id && !met.has(q.id) && !off(s.reports, q.id));
}
/* The evening each concept is planned for: one a day, Monday to Friday. Saturday is for the exam. */
export function nightOf(id) {
  const c = CONCEPT.get(id), w = WEEKS[c.week - 1], i = CONCEPTS.filter((x) => x.week === c.week).indexOf(c);
  return addDays(w.from, i);
}
/* What to study, in order. The three weakest of last week go first, then the calendar; one that fell on its second try
   waits behind this week's. Read as the day started, so it does not move under you once you pass it. */
export function queue(s, k, { dayOf = localDay, index = null, questions = null, before = k } = {}) {
  const wk = weekFor(k, examOf(s))?.n || 6, a = index ? adapt(s, mondayOf(k), { dayOf, index }) : { weak: [], focus: null };
  const weak = a.weak.map((x) => x.id);
  return CONCEPTS.map((c, i) => ({ ...c, i, st: standing(s, c.id, { before, dayOf }) }))
    .filter((c) => !['dominado', 'primera'].includes(c.st.state))
    .filter((c) => !questions || fresh(s, c.id, questions).length >= ROUND || (s.rounds || []).some((r) => r.c === c.id && (!r.done || dayOf(r.done) === k)))
    .map((c) => ({ ...c, key: (a.focus && !a.focus.includes(Number(c.code[0])) ? 100 : 0) + (weak.includes(c.id) ? weak.indexOf(c.id) - 50 : (c.st.state === 'fila' ? Math.max(c.week, wk) + 0.5 : c.week) + c.i / 1000) }))
    .sort((x, y) => x.key - y.key);
}
export const tonight = (s, k, opt) => queue(s, k, opt)[0] || null;
/* Second tries that are due. */
export const toConfirm = (s, k, opt) => CONCEPTS.filter((c) => { const st = standing(s, c.id, opt); return st.state === 'primera' && st.due <= k; });
/* How many concepts the calendar already had for earlier nights and are not passed even once. */
export const behind = (s, k, opt) => CONCEPTS.filter((c) => nightOf(c.id) < k && !['dominado', 'primera'].includes(standing(s, c.id, opt).state) && !(opt?.questions && fresh(s, c.id, opt.questions).length < ROUND)).length;

/* ---------- the Sunday review ----------
   Percentages come from the first time each question is met: a repeated one can be memory. A guess is a miss. */
export function firstTime(s, from, to, dayOf = localDay) {
  const seen = new Set(), out = [];
  for (const a of [...s.answers].sort((x, y) => x.t - y.t)) {
    const isNew = !seen.has(a.q); seen.add(a.q);
    if (!isNew || a.ch === -1 && !a.ms || off(s.reports, a.q)) continue;
    const d = dayOf(a.t); if (d >= from && d < to) out.push({ q: a.q, sec: Number(String(a.c)[0]), ok: a.ok && !a.g ? 1 : 0 });
  }
  return out;
}
const rate = (xs) => ({ n: xs.length, ok: xs.reduce((n, x) => n + x.ok, 0), p: xs.length ? xs.reduce((n, x) => n + x.ok, 0) / xs.length : null });
const ENOUGH = 10; // answers under which a section's percentage decides nothing
export const strictHit = (a) => !!a.ok && !a.g;

/* What the week that ends on `monday` says about the next one. `index`: question id -> concepts of the calendar. */
export function adapt(s, monday, { dayOf = localDay, index = new Map() } = {}) {
  const week = firstTime(s, addDays(monday, -7), monday, dayOf), before = firstTime(s, addDays(monday, -14), addDays(monday, -7), dayOf);
  const secs = {}, share = { ...SHARE };
  for (const n of [1, 2, 3, 4]) secs[n] = { ...rate(week.filter((x) => x.sec === n)), prev: rate(before.filter((x) => x.sec === n)) };
  const enough = (n) => secs[n].n >= ENOUGH;
  const kept = [1, 2, 3, 4].filter((n) => enough(n) && secs[n].p > 0.9 && secs[n].prev.n >= ENOUGH && secs[n].prev.p > 0.9);
  const low = [1, 2, 3, 4].filter((n) => enough(n) && secs[n].p < 0.7);
  // above 90% two weeks in a row: only what keeps it alive; the rest is shared out
  const open = [1, 2, 3, 4].filter((n) => !kept.includes(n)), sum = open.reduce((a, n) => a + share[n], 0);
  let free = 0; for (const n of kept) { free += Math.max(0, share[n] - 5); share[n] = Math.min(5, share[n]); }
  if (sum) for (const n of open) share[n] += (free * SHARE[n]) / sum; else for (const n of kept) share[n] = SHARE[n];
  // under 70%: a fifth more time, taken from the strongest
  for (const n of low) {
    const strong = [1, 2, 3, 4].filter((x) => x !== n && !low.includes(x) && enough(x)).sort((a, b) => secs[b].p - secs[a].p)[0];
    if (!strong) continue;
    const more = Math.min(share[n] * 0.2, Math.max(0, share[strong] - 2)); share[n] += more; share[strong] -= more;
  }
  for (const n of [1, 2, 3, 4]) share[n] = Math.round(share[n]);
  const by = new Map();
  for (const x of week) for (const c of index.get(x.q) || []) { if (!by.has(c)) by.set(c, []); by.get(c).push(x); }
  const concepts = [...by].map(([id, xs]) => ({ id, ...rate(xs) }));
  const weak = concepts.filter((c) => c.n >= 4 && c.p < 0.9).sort((a, b) => a.p - b.p || b.n - a.n).slice(0, 3);
  const d = decision(s, addDays(monday, -1), { dayOf }), focus = d?.do === 'foco' && d.day === addDays(monday, -1) ? [1, 2, 3, 4].filter((n) => secs[n].n).sort((a, b) => secs[a].p - secs[b].p).slice(0, 2) : null;
  if (focus?.length === 2) for (const n of [1, 2, 3, 4]) share[n] = focus.includes(n) ? 50 : 0;
  return { from: addDays(monday, -7), secs, share, kept, low, concepts, weak, focus: focus?.length === 2 ? focus : null };
}

/* ---------- the date ---------- */
export const fullMocks = (s) => (s.mocks || []).filter((m) => m.status === 'done' && m.kind === 'full').sort((a, b) => a.finished - b.finished);
/* Decided on one Sunday, twelve days or more before the exam (January 24 for February 6), and shown until the exam. */
export function decision(s, k, { dayOf = localDay } = {}) {
  const exam = examOf(s), base = addDays(exam, -12), day = addDays(base, -dow(base));
  if (k < day || k > exam) return null;
  // the app's own questions do not decide alone: one of the two has to come from outside (FINRA, Kaplan). One taken late still counts
  const last2 = (to) => fullMocks(s).filter((m) => m.complete !== false && dayOf(m.finished) <= to).slice(-2), ready = (xs) => xs.length === 2 && xs.some((m) => m.ext);
  const picked = ready(last2(day)) ? last2(day) : last2(k), two = picked.map((m) => Math.round(m.score * 100));
  if (!ready(picked) && between(k, exam) <= 4) return null; // too late to ask for another exam
  if (two.length < 2) return { day, two, do: 'faltan', text: `Te falta${two.length ? '' : 'n'} ${2 - two.length} ${two.length ? 'examen completo' : 'exámenes completos'} para decidir con números. Hazlo${two.length ? '' : 's'} antes de confirmar la fecha.` };
  if (!ready(picked)) return { day, two, do: 'faltan', text: `Tus últimos dos exámenes (${two.join(' y ')}) son de la app. Para decidir la fecha, haz uno de FINRA o de Kaplan y regístralo.` };
  const low = Math.min(...two), last = `Tus últimos dos exámenes: ${two.join(' y ')}.`;
  if (low >= 80) return { day, two, do: 'sigue', text: `${last} La fecha se queda.` };
  if (low >= 75) return { day, two, do: 'foco', text: `${last} La fecha se queda, y toda la semana va a tus dos secciones más débiles.` };
  return { day, two, do: 'mover', text: `${last} No alcanza todavía: te recomiendo mover la fecha.${k > lastFree(exam) ? ' A estas alturas puede tener costo: revisa primero las reglas de FINRA.' : ''}` };
}
/* The hour and the place, in words. `s.settings.examAt` is 'HH:MM'; `arrive` is thirty minutes before. */
const clock12 = (min) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')} ${min < 720 ? 'a. m.' : 'p. m.'}`;
export function examPlace(s) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s.settings.examAt || ''), at = m ? Number(m[1]) * 60 + Number(m[2]) : null, place = String(s.settings.examPlace || '').trim();
  return { at: at === null ? '' : clock12(at), arrive: at === null ? '' : ((m) => `${Math.floor(m / 60) % 12 === 1 ? 'a la' : 'a las'} ${clock12(m)}`)(Math.max(0, at - 30)), place, map: place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : '' };
}
/* What the server knows about the exam fills only what is empty, and only for that same date. */
export function fillExam(s, e) {
  if (!e || e.day !== examOf(s) || s.settings.examFill === e.day) return false;
  if (!s.settings.examAt && /^\d\d:\d\d$/.test(e.at)) s.settings.examAt = e.at;
  if (!s.settings.examPlace && typeof e.place === 'string') s.settings.examPlace = e.place.slice(0, 200);
  s.settings.examFill = e.day; return true;
}
/* The last day to move the exam without a charge: Prometric charges within ten business days, so eleven whole ones are left in between, one to spare. */
export function lastFree(exam) { let d = exam, n = 0; while (n < 12) { d = addDays(d, -1); if (!isWeekend(d)) n++; } return d; }
/* The days before that, from the Sunday: how it is going, while moving is still free. */
export function freeNote(s, k, { dayOf = localDay } = {}) {
  const day = lastFree(examOf(s)); if (!s.settings.examSet || k > day || k < addDays(day, -dow(day))) return '';
  const two = fullMocks(s).filter((m) => m.complete !== false && dayOf(m.finished) <= k).slice(-2).map((m) => Math.round(m.score * 100));
  return `El ${Number(day.slice(8))} es el último día para mover tu examen sin cargo. ${two.length < 2 ? 'Todavía no hay dos exámenes completos para decidir con números.' : `Tus últimos dos: ${two.join(' y ')}. ${Math.min(...two) >= 75 ? 'Vas bien: quédate con tu fecha.' : 'Si quieres más semanas, este es el momento.'}`}`;
}

/* ---------- hours ----------
   Practice and paper are counted apart: reading never stands in for practice. */
export function hours(s, from, to) { const t = totalTime(s, from, to), book = t.libro || 0; return { practice: Object.values(t).reduce((a, b) => a + b, 0) - book, book }; }
const READ = 30; // the minutes of the evening that go to the book
const SAT = 120; // Saturday, from two to four
const usual = (s, k) => (isRest(k) ? 0 : dow(k) === 6 ? SAT : Math.max(30, s.settings.dayIdeal - READ));
export function planned(s, k) {
  const left = between(k, examOf(s));
  if (k < START || left <= 0) return 0;
  return left === 1 ? 20 : usual(s, k);
}
/* Everything the day asks for, the book included: an hour at lunch and two in the evening. */
export const dayGoal = (s, k) => { const p = planned(s, k); return p > 20 && !isWeekend(k) ? p + READ : p; };
/* The day the goal of practice hours is reached with this schedule; `more`: minutes a day of cards on the way. */
export function reach(s, k, more = 0) {
  let left = s.settings.hoursGoal * 60 - hours(s, '2000-01-01', k).practice / 60, d = k;
  left -= Math.max(0, usual(s, k) - hours(s, k, k).practice / 60);
  for (let i = 0; left > 0 && i < 1000; i++) { d = addDays(d, 1); left -= usual(s, d) + (isWeekend(d) ? 0 : more); }
  return d;
}
/* The week: goal, done, and what today asks for. A lost block is not piled up on the next day: what is missing is spread
   over the days left, 45 minutes more a day at most. */
export function week(s, k) {
  const mon = mondayOf(k), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), goal = days.reduce((n, d) => n + planned(s, d), 0);
  const { practice, book } = hours(s, mon, days[6]);
  const missing = days.filter((d) => d < k).reduce((n, d) => n + planned(s, d) - hours(s, d, d).practice / 60, 0);
  const left = days.filter((d) => d >= k && planned(s, d) > 20).length || 1;
  const extra = Math.max(0, Math.min(45, Math.round(missing / left / 5) * 5));
  return { mon, goal, min: Math.floor(practice / 60), book: Math.floor(book / 60), extra, today: planned(s, k) + (planned(s, k) > 20 ? extra : 0), short: Math.max(0, Math.round(missing)) };
}

/* ---------- the blocks of a day ---------- */
export const BLOCKS = {
  comida: { title: 'Tu comida', min: 60, kind: 'Preguntas de práctica' },
  casa: { title: 'En casa', min: 120, kind: 'Un concepto a profundidad' },
  examen: { title: 'Examen cronometrado', min: 120, kind: 'Examen y revisión' },
  finde: { title: 'Tu sábado', min: 120, kind: 'Un mini nuevo y repaso' },
  cierre: { title: 'Solo errores', min: 90, kind: 'Tus errores pendientes' },
  ligero: { title: 'Repaso ligero', min: 20, kind: 'Lo último, sin cansarte' },
};
export function blocksOf(s, k, { dayOf = localDay } = {}) {
  const exam = examOf(s), left = between(k, exam), full = fullMocks(s).map((m) => dayOf(m.finished));
  if (left <= 0) return [];
  if (left === 1) return ['ligero'];
  if (isRest(k)) return [];
  if (left === 2) return [...(isWeekend(k) ? [] : ['comida']), 'cierre'];
  const today = full.includes(k);
  if (left <= 4) { const done = full.some((d) => d >= addDays(exam, -4) && d < k); return [...(isWeekend(k) ? [] : ['comida']), done ? 'cierre' : 'examen']; } // the last one, three days before at the latest
  if (!isWeekend(k)) return ['comida', 'casa'];
  const done = full.some((d) => d >= mondayOf(k) && d < k);
  return done && !today ? ['finde'] : ['examen'];
}
/* When each block happens. */
export const WHEN = { comida: '11 a 1', tarde: '6 a 8', sabado: '2 a 4' };
export const whenOf = (k, b) => (dow(k) === 6 ? WHEN.sabado : b === 'comida' ? WHEN.comida : WHEN.tarde);
export const sessionId = (k, b) => `${k}-${b}`;
export const sessionOf = (s, k, b) => (s.sessions || []).find((x) => x.id === sessionId(k, b)) || null;
/* The block for this hour. A lunch that was missed is not lost: it comes first until five, and from then on
   the evening carries it (today.js, `merged`) or it waits after the exam. What is half done goes first. */
export function blockNow(s, k, hour, opt) {
  const open = blocksOf(s, k, opt).filter((b) => !sessionOf(s, k, b)?.fin);
  if (open.length < 2) return open[0] || null;
  const begun = open.map((b) => sessionOf(s, k, b)).filter((x) => x && (Object.keys(x.done || {}).length || Object.keys(x.qs || {}).length)).sort((a, b) => (b.end || 0) - (a.end || 0))[0];
  if (begun) return begun.b;
  return open[0] === 'comida' && hour >= 17 ? open[1] : open[0];
}

/* The weekend of the decision asks for an exam from outside, unless the week before already had one. */
export function outside(s, k, { dayOf = localDay } = {}) {
  const base = addDays(examOf(s), -12), day = addDays(base, -dow(base)), from = addDays(day, -8);
  return k >= addDays(day, -1) && k < addDays(examOf(s), -4) && !fullMocks(s).some((m) => m.ext && dayOf(m.finished) >= from && dayOf(m.finished) <= k);
}

/* ---------- books ----------
   Today's pages = pages left over days left, counted from where the day began. `x`: {pg, pgs, goal, from: {day, pg}, d0: {day, pg}}. */
/* The manual is read in the evening block, so its pages are spread over the weekdays only. */
export function reading(b, x, k) {
  if (b.ref || !x?.pgs || x.st === 'terminado' || (b.nights && isWeekend(k))) return null;
  const days = (a, z) => { if (!b.nights) return between(a, z) + 1; let n = 0; for (let d = a; d <= z; d = addDays(d, 1)) if (!isWeekend(d)) n++; return n; };
  const goal = x.goal || b.goal, pg = x.pg || 0, began = x.from?.day === k ? x.from.pg : pg, d0 = x.d0 || { day: k, pg };
  if (k < b.from && !pg) return null;
  const quota = Math.ceil((x.pgs - began) / Math.max(1, days(k, goal))), left = Math.max(0, Math.min(x.pgs, began + quota) - pg);
  const total = Math.max(1, days(d0.day, goal)), should = (d) => d0.pg + ((x.pgs - d0.pg) * Math.max(0, Math.min(total, days(d0.day, d)))) / total;
  const late = pg < Math.floor(should(addDays(k, -1))) || k > goal, early = pg > Math.ceil(should(k));
  return { left, late, early, text: `${left ? `Hoy te tocan ${left} página${left > 1 ? 's' : ''}` : 'Ya leíste lo de hoy'}${late ? '. Vas atrasado' : early ? '. Vas adelantado' : ''}` };
}

/* The book of the evening: Dummies by its index until Kaplan is here, or as soon as Dummies is finished or a page of Kaplan is written down. */
export const evening = (s, k) => { const kap = BOOKS.find((b) => b.id === 'manual'); return k >= kap.from || s.books?.manual?.pg || s.books?.dummies?.st === 'terminado' ? kap : BOOKS.find((b) => b.id === 'dummies'); };

/* The chapters still to read in the book of the evening, [from, to]; null when it is read by concept. */
export const chapters = (s, b) => { if (!b.chapters) return null; const [a, z] = b.chapters, x = s.books?.[b.id] || {}, from = Math.max(a, (x.ch || 0) + 1); return x.st === 'terminado' || from > z ? null : [from, z]; };
export const chapterText = ([a, z]) => (a === z ? `capítulo ${z}` : `capítulos ${a} a ${z}`);

/* ---------- events ---------- */
export function eventsOf(s) {
  const mine = new Map((s.events || []).map((e) => [e.id, e]));
  const out = EVENTS.map((e) => ({ st: 'interesa', due: '', met: '', ref: '', ...e, ...(mine.get(e.id) || {}) }));
  for (const e of s.events || []) if (!EVENTS.some((x) => x.id === e.id)) out.push(e);
  return out.filter((e) => !e.gone && e.day).sort((a, b) => a.day.localeCompare(b.day) || String(a.at).localeCompare(String(b.at)));
}
const mins = (h) => { const m = /^(\d{1,2}):(\d{2})$/.exec(h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export function warnings(e, list, exam) {
  const out = [], live = (x) => ['interesa', 'inscrito'].includes(x.st);
  if (!live(e) || e.day > exam) return out;
  if (e.day === exam) out.push('Es el día de tu examen.');
  const a = mins(e.at), b = mins(e.to) ?? (a === null ? null : a + 60);
  if (isRest(e.day)) out.push('Cae en domingo, tu día de familia.');
  else if (isWeekend(e.day)) { if (a === null || (a < 16 * 60 && b > 14 * 60)) out.push('Cae en sábado: revisa que no choque con tu examen de 2 a 4.'); }
  else if (a === null) out.push('Sin hora todavía: revisa que no choque con tu comida o tu bloque de casa.');
  else { if (a < 13 * 60 && b > 11 * 60) out.push('Choca con tu bloque de comida: mueve la hora o repártela en la semana.'); if (a < 20 * 60 && b > 18 * 60) out.push('Choca con tu bloque de casa.'); }
  if (list.filter((x) => live(x) && x.day <= exam && mondayOf(x.day) === mondayOf(e.day)).length > 1) out.push('Hay más de un evento esa semana. Antes del examen, máximo uno.');
  return out;
}
export const priceOn = (course, k) => course.prices.find((p) => !p.until || k <= p.until);
