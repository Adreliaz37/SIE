/* The learner's state, as data: what a version looks like, how an old one is brought up to date, and how two copies
   (phone and laptop, browser and server) become one without losing anything. Pure functions, no DOM and no Node: the
   browser and the server import this same file, so both sides always agree.

   Rules of the merge, by kind of data:
   - lists of things that happened (answers, log, hours, mocks) are joined;
   - calendars (srs, readPos) keep, item by item, the one touched last;
   - counters (study time, and `tally`: questions, cards, XP) are kept per device, so the same day on two devices adds up
     and re-sending never double counts; `days` and `xp` are their sums;
   - marks you can take back (read, saved, likes) leave a dated note in `gone` when removed;
   - settings travel together: the last change wins;
   - `epoch` goes up only when you erase your progress on purpose: a higher epoch replaces the other copy whole. */

import { validBaseline } from './baseline.mjs';

export const VERSION = 2;
export const EXAM_DATE = '2027-02-06';
export const DEFAULTS = { examDate: EXAM_DATE, dailyGoal: 40, mocksGoal: 6, theme: 'auto', discreetTitle: false, sound: false, hoursGoal: 100, dayMin: 120, dayIdeal: 180 };

export const blankState = (now = Date.now()) => ({
  v: VERSION, epoch: 0, updatedAt: 0, created: now, settingsAt: 0,
  settings: { ...DEFAULTS },
  answers: [], srs: {}, mocks: [], read: {}, xp: 0, days: {}, seen: {}, likes: {}, saved: {}, notes: {}, noteAt: {}, gone: {},
  bandit: {}, games: {}, badges: {}, log: [], guide: { days: {} }, readPos: {},
  time: {},  // 'YYYY-MM-DD' -> { device: { examen, practica, tarjetas, lectura } } in seconds
  tally: {}, // 'YYYY-MM-DD' -> { device: { q, ok, ms, cards, reels, xp } }
  xpBase: 0, // XP earned before `tally` existed
  hours: [], // study outside the app: {id, day, min, kind, note, t, gone?}
  baseline: null, reserve: null,
  deep: [],     // attempts at the coach's cases: {t, id, p(air), l(evel), conf, a1, ok1, ok2, tw, libre, res, rg, r(epeated)}
  sample: null, // the ten samples: {fb: {caseId: {v, t}}, okAt}
  coach: null,  // last reading of the progress: {at, prioridades, lectura, meta, semana: {at, ...}}
  world: {},    // answers to the news of the day and the cases from history: {key: {t, a, g, nota}}
  sessions: [], // a block of study: {id: 'day-block', b, day, start, end, sec: {device: s}, c(oncept), done: {step: t}, qs: {step: [ids]}, fin}
  rounds: [],   // ten new questions of a concept: {id, c, t, qs, res: {question: 1|0}, done}
  reports: {},  // questions reported: {id: {t, why, gone}}
  books: {},    // {id: {ch, tot, st, end, idea, t}}
  reflections: {}, // {'Sunday': {t, a: [three answers]}}: private, never sent to the coach
  events: [],   // {id, name, day, at, to, place, cost, url, due, st, met, ref, t, gone}
  report: null, // the official score report: {at, date, score, sec: {1..4: 'bajo'|'medio'|'alto'}}
});

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const arr = (x) => (Array.isArray(x) ? x : []);
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

/* An older state, brought to the current version. Nothing is dropped: v1's study seconds move to `time` under the
   device "previo", because v1 did not say what they were spent on. Safe to run twice. */
const LIMITS = { dailyGoal: [5, 300], mocksGoal: [1, 30], hoursGoal: [1, 1000], dayMin: [5, 600], dayIdeal: [5, 900] };
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
// what a damaged or foreign file could bring that would break a screen; answers and progress are never dropped here
const REASON = { concepto: 'nosabia', calculo: 'nosabia', cifra: 'confundi', trampa: 'confundi', lectura: 'leimal' }; // the five kinds of error became three
function tidy(s) {
  // the plan of December 2026 changed the goals of a day; once, and only where they were still the old defaults
  if (!s.settings.plan) { if (s.settings.dayMin === 60) s.settings.dayMin = 120; if (s.settings.dayIdeal === 120) s.settings.dayIdeal = 180; if (s.settings.mocksGoal === 4) s.settings.mocksGoal = 6; s.settings.plan = 1; }
  // the target date became the real one; once, and only where it was still the target. It stays editable in Ajustes
  if (!s.settings.booked) { if (['2027-02-05', EXAM_DATE].includes(s.settings.examDate)) { s.settings.examDate = EXAM_DATE; s.settings.examSet = true; } s.settings.booked = 1; }
  if (s.answers.some((a) => REASON[a?.e])) s.answers = s.answers.map((a) => (REASON[a?.e] ? { ...a, e: REASON[a.e] } : a));
  s.rounds = s.rounds.filter((x) => x && typeof x.id === 'string' && Array.isArray(x.qs)); s.sessions = s.sessions.filter((x) => x && typeof x.id === 'string' && isDay(x.day)); s.events = s.events.filter((x) => x && typeof x.id === 'string');
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) { const v = Number(s.settings[k]); s.settings[k] = Number.isFinite(v) && v >= lo && v <= hi ? v : DEFAULTS[k]; }
  if (!isDay(s.settings.examDate)) s.settings.examDate = EXAM_DATE;
  s.baseline = validBaseline(s.baseline) ? s.baseline : null;
  s.reserve = s.reserve && Array.isArray(s.reserve.ids) ? s.reserve : null;
  s.deep = s.deep.filter((a) => a && typeof a.id === 'string' && typeof a.p === 'string' && Number.isFinite(a.t));
  s.hours = s.hours.filter((h) => h && typeof h.id === 'string' && isDay(h.day) && Number.isFinite(Number(h.min))).map((h) => (typeof h.min === 'number' ? h : { ...h, min: Number(h.min) }));
  return s;
}
export function migrate(input) {
  const s = { ...blankState(0), ...obj(input) };
  s.settings = { ...DEFAULTS, ...obj(s.settings) };
  for (const k of ['answers', 'mocks', 'log', 'hours', 'deep', 'sessions', 'rounds', 'events']) s[k] = arr(s[k]);
  for (const k of ['srs', 'read', 'days', 'seen', 'likes', 'saved', 'notes', 'noteAt', 'gone', 'bandit', 'games', 'badges', 'readPos', 'time', 'tally', 'reports', 'books', 'reflections']) s[k] = obj(s[k]);
  s.guide = { ...obj(s.guide), days: obj(s.guide?.days) };
  if (num(obj(input).v) >= 2) return tidy(s);
  // settings that were really in use, even if we do not know since when, beat the defaults of a new browser (0)
  if (obj(input).settings) s.settingsAt = Math.max(1, num(s.settingsAt));
  s.xpBase = num(s.xp);
  s.tally = Object.fromEntries(Object.entries(s.days).map(([day, d]) => [day, { previo: Object.fromEntries(TALLY.map((k) => [k, num(d?.[k])])) }]));
  s.v = 2;
  s.time = { ...s.time };
  for (const [day, d] of Object.entries(s.days)) if (num(d?.sec) > 0) s.time[day] = { ...obj(s.time[day]), previo: { previo: num(d.sec) } };
  s.settings.examDate = EXAM_DATE; // the exam moved from 2026-12-28; still editable in Ajustes
  if (num(s.settings.mocksGoal) === 10) s.settings.mocksGoal = 4; // the old plan was ten mocks in three weeks; there are unseen questions for four
  // the reading pace is counted again from today to the new date: the old one would say "23 chapters behind"
  s.guide = { days: s.guide.days };
  return tidy(s);
}

/* ---------- counters ---------- */
const TALLY = ['q', 'ok', 'xp', 'ms', 'cards', 'reels'];
export function bump(s, day, device, add) {
  const mine = ((s.tally[day] ||= {})[device] ||= {}), sum = (s.days[day] ||= { q: 0, ok: 0, xp: 0, ms: 0, cards: 0, reels: 0 });
  for (const [k, n] of Object.entries(add)) { mine[k] = num(mine[k]) + n; sum[k] = num(sum[k]) + n; if (k === 'xp') s.xp = num(s.xp) + n; }
}
function sumTally(s) {
  let xp = num(s.xpBase);
  for (const [day, devs] of Object.entries(s.tally)) {
    const d = { ...obj(s.days[day]) };
    for (const k of TALLY) d[k] = Object.values(obj(devs)).reduce((a, x) => a + num(x?.[k]), 0);
    for (const [dev, x] of Object.entries(obj(devs))) if (dev !== 'previo') xp += num(x?.xp);
    s.days[day] = d;
  }
  s.xp = xp;
  return s;
}
// one answer, wherever it comes from: in a mock, the mock and the question say which one it is
export const answerKey = (r) => (r.k ? `${r.k}|${r.q}` : `${r.t}|${r.q}`);

/* ---------- merge ---------- */
const union = (a, b, pickOne) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? pickOne(out[k], v) : v;
  return out;
};
const maxNum = (a, b) => Math.max(num(a), num(b));
const joinList = (a, b, key, pickOne) => {
  const m = new Map();
  for (const x of a) if (x && typeof x === 'object') m.set(key(x), x);
  for (const x of b) if (x && typeof x === 'object') { const k = key(x); m.set(k, m.has(k) ? pickOne(m.get(k), x) : x); }
  return [...m.values()];
};
const newest = (p, q) => (num(p?.t) > num(q?.t) ? p : q);
const RANK = { void: 3, /* an exam from outside, written down by mistake */ active: 0, abandoned: 1, done: 2 };
function mergeMock(o, n) {
  const ro = RANK[o.status] ?? 0, rn = RANK[n.status] ?? 0;
  if (ro !== rn) return rn > ro ? n : o;
  // submitted twice: the first one is the exam; the other is a screen that did not know yet
  if (rn === 2) return num(n.finished) < num(o.finished) || (num(n.finished) === num(o.finished) && num(n.right) > num(o.right)) ? n : o;
  if (rn) return { ...o, ...n };
  // each answer and each flag by its own time: a device left open on the same mock does not undo what the other changed
  const at = union(obj(o.at), obj(n.at), maxNum), latest = (name, pre) => {
    const out = { ...obj(o[name]), ...obj(n[name]) };
    for (const k of Object.keys(obj(o[name]))) if (num(o.at?.[pre + k]) > num(n.at?.[pre + k])) out[k] = o[name][k];
    return out;
  };
  return { ...o, ...n, at, resp: latest('resp', ''), flags: latest('flags', 'f:'), times: union(obj(o.times), obj(n.times), maxNum), remaining: Math.min(num(o.remaining), num(n.remaining)) };
}
// removable marks: a removal wins over a mark made before it
const marks = (name, o, n, gone) => Object.fromEntries(Object.entries(union(obj(o[name]), obj(n[name]), maxNum)).filter(([k, t]) => !(num(gone[`${name}:${k}`]) >= num(t))));

export function merge(x, y) {
  const a = migrate(x), b = migrate(y);
  if (num(a.epoch) !== num(b.epoch)) return num(a.epoch) > num(b.epoch) ? a : b;
  const [o, n] = num(a.updatedAt) > num(b.updatedAt) ? [b, a] : [a, b]; // older, newer
  const gone = union(o.gone, n.gone, maxNum);
  const set = num(o.settingsAt) > num(n.settingsAt) ? o : n;
  const out = { ...o, ...n, gone,
    settings: { ...set.settings }, settingsAt: num(set.settingsAt),
    created: Math.min(num(o.created) || Infinity, num(n.created) || Infinity),
    xpBase: maxNum(o.xpBase, n.xpBase),
    tally: union(o.tally, n.tally, (p, q) => union(obj(p), obj(q), (d, e) => union(obj(d), obj(e), maxNum))),
    answers: joinList(o.answers, n.answers, answerKey, (p, q) => (p.k && num(p.t) !== num(q.t) ? (num(p.t) < num(q.t) ? p : q) : { ...p, ...q })).sort((p, q) => p.t - q.t),
    log: joinList(o.log, n.log, (r) => `${r.t}|${r.k}|${r.v || r.code || ''}`, (p, q) => ({ ...p, ...q })).sort((p, q) => p.t - q.t).slice(-4000),
    mocks: joinList(o.mocks, n.mocks, (r) => r.id, mergeMock).sort((p, q) => num(p.started) - num(q.started)),
    hours: joinList(o.hours, n.hours, (r) => r.id, (p, q) => (p.gone ? p : q.gone ? q : num(p.t) > num(q.t) ? p : q)).sort((p, q) => num(p.t) - num(q.t) || (p.id < q.id ? -1 : 1)),
    srs: union(o.srs, n.srs, (p, q) => (num(p?.last) > num(q?.last) ? p : q)),
    readPos: union(o.readPos, n.readPos, (p, q) => (num(p?.t) > num(q?.t) ? p : q)),
    days: union(o.days, n.days, (p, q) => union(obj(p), obj(q), maxNum)),
    time: union(o.time, n.time, (p, q) => union(obj(p), obj(q), (d, e) => union(obj(d), obj(e), maxNum))),
    read: marks('read', o, n, gone), saved: marks('saved', o, n, gone), likes: marks('likes', o, n, gone),
    deep: joinList(o.deep, n.deep, (r) => `${r.t}|${r.id}`, (p, q) => (num(p.u) > num(q.u) ? { ...q, ...p } : { ...p, ...q })).sort((p, q) => p.t - q.t || (p.id < q.id ? -1 : 1)),
    sample: o.sample || n.sample ? { fb: union(obj(o.sample?.fb), obj(n.sample?.fb), (p, q) => (num(p?.t) > num(q?.t) ? p : q)), okAt: maxNum(o.sample?.okAt, n.sample?.okAt) } : null,
    coach: num(o.coach?.at) > num(n.coach?.at) ? o.coach : n.coach || o.coach || null,
    sessions: joinList(o.sessions, n.sessions, (r) => r.id, (p, q) => ({ ...p, ...q, start: Math.min(num(p.start) || Infinity, num(q.start) || Infinity), end: maxNum(p.end, q.end), sec: union(obj(p.sec), obj(q.sec), maxNum), done: union(obj(p.done), obj(q.done), maxNum), qs: { ...obj(q.qs), ...obj(p.qs) }, fin: maxNum(p.fin, q.fin), c: p.c || q.c || '' })).sort((p, q) => num(p.start) - num(q.start)),
    rounds: joinList(o.rounds, n.rounds, (r) => r.id, (p, q) => ({ ...p, ...q, res: { ...obj(q.res), ...obj(p.res) }, done: num(p.done) && num(q.done) ? Math.min(p.done, q.done) : num(p.done) || num(q.done) })).sort((p, q) => num(p.t) - num(q.t)),
    reports: union(o.reports, n.reports, newest), books: union(o.books, n.books, newest), reflections: union(o.reflections, n.reflections, newest),
    events: joinList(o.events, n.events, (r) => r.id, newest),
    world: union(obj(o.world), obj(n.world), (p, q) => (num(p?.t) > num(q?.t) ? p : q)),
    report: num(o.report?.at) > num(n.report?.at) ? o.report : n.report || o.report || null,
    noteAt: union(o.noteAt, n.noteAt, maxNum),
    seen: union(o.seen, n.seen, maxNum),
    badges: union(o.badges, n.badges, (p, q) => Math.min(num(p) || Infinity, num(q) || Infinity)),
    games: union(o.games, n.games, (p, q) => union(obj(p), obj(q), maxNum)),
    bandit: { ...o.bandit, ...n.bandit },
    guide: { ...o.guide, ...n.guide, days: union(o.guide.days, n.guide.days, (p, q) => (num(p?.v) > num(q?.v) ? p : q)) },
    baseline: n.baseline || o.baseline || null,
    // the questions set apart for mock exams: the first choice stays, or two devices would set apart twice as many
    reserve: !o.reserve ? n.reserve || null : !n.reserve ? o.reserve : num(o.reserve.v) !== num(n.reserve.v) ? (num(o.reserve.v) > num(n.reserve.v) ? o.reserve : n.reserve) : num(o.reserve.at) <= num(n.reserve.at) ? o.reserve : n.reserve,
  };
  out.notes = union(o.notes, n.notes, (p, q) => q);
  for (const k of Object.keys(out.notes)) if (num(o.noteAt[k]) > num(n.noteAt[k])) out.notes[k] = o.notes[k];
  return sumTally(out);
}

/* Two states say the same thing, whatever the order of their keys. */
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, canon(x[k])])) : x);
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/* ---------- study time ---------- */
export const IDLE_MS = 300000; // five minutes without touching anything: the clock stops
export const KINDS = [['examen', 'Exámenes'], ['practica', 'Práctica'], ['tarjetas', 'Flashcards'], ['lectura', 'Lecturas'], ['libro', 'Libro y otros'], ['previo', 'Antes de medir por tipo']];

/* Counts the time you are really there. tick() returns the milliseconds to add since the last tick. Only the stretch up
   to five minutes after your last touch counts, and a gap (a locked phone, a sleeping laptop) never does. */
export function activeClock(now, idle = IDLE_MS, maxGap = 15000) {
  let last = now, touched = now;
  const c = {
    touch(t) { let add = 0; if (t - touched > idle) { add = c.tick(t, true); last = t; } touched = t; return add; },
    tick(t, visible) {
      const from = last; last = t;
      if (!visible || t - from > maxGap || t <= from) return 0;
      return Math.max(0, Math.min(t, touched + idle) - from);
    },
    idle: (t) => t - touched > idle,
  };
  return c;
}

/* Seconds by kind of one day: every device plus what you logged by hand. */
export function dayTime(s, day) {
  const out = {};
  for (const dev of Object.values(obj(s.time?.[day]))) for (const [k, v] of Object.entries(obj(dev))) out[k] = (out[k] || 0) + num(v);
  for (const h of arr(s.hours)) if (h.day === day && !h.gone) out.libro = (out.libro || 0) + num(h.min) * 60;
  return out;
}
export const sumTime = (t) => Object.values(t).reduce((a, b) => a + b, 0);
export function studyDays(s) { return [...new Set([...Object.keys(obj(s.time)), ...arr(s.hours).filter((h) => !h.gone).map((h) => h.day)])].sort(); }
export function totalTime(s, from = '', to = '9999') {
  const out = {};
  for (const d of studyDays(s)) if (d >= from && d <= to) for (const [k, v] of Object.entries(dayTime(s, d))) out[k] = (out[k] || 0) + v;
  return out;
}
/* Minutes a day needed to reach the goal on the eve of the exam, today included. */
export function pace(totalSec, hoursGoal, daysLeft) {
  const left = Math.max(0, hoursGoal * 3600 - totalSec);
  return { leftSec: left, perDayMin: left === 0 ? 0 : daysLeft > 0 ? Math.ceil(left / 60 / daysLeft) : null };
}
