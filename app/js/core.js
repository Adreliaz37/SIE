/* Core: helpers, the learner's state (what the app knows about you), spaced repetition, mastery, readiness.
   State lives in localStorage and is copied to the server (/api/state) a few seconds after each change; both copies are
   merged (merge.mjs), never replaced. */
import { VERSION, blankState, migrate, merge, same, bump, answerKey, dayTime, totalTime, sumTime, pace } from './merge.mjs';
import { baselineOf } from './baseline.mjs';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const pct = (x) => `${Math.round(x * 100)}%`;
export const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const LETTERS = ['A', 'B', 'C', 'D'];

export async function api(url, body, method) {
  const opt = { method: method || (body ? 'POST' : 'GET'), headers: { 'x-sie': '1' } };
  if (body) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(url, opt);
  if (r.status === 401) { location.href = '/login'; throw new Error('unauthenticated'); }
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return r.json();
}

/* ---------- dates (local days) ---------- */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayNum = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
export const parseDay = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export const daysTo = (s) => dayNum(parseDay(s)) - dayNum();
export const fmtDate = (s, opt = { day: 'numeric', month: 'short' }) => { try { return new Date(s).toLocaleDateString('es-MX', opt); } catch { return ''; } };
export const fmtMin = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- markdown (small, safe: escapes first) ---------- */
export function md(src) {
  const lines = esc(src || '').split(/\r?\n/);
  let html = '', list = null, para = [], table = null;
  const inline = (s) => s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const flush = () => {
    if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; }
    if (list) { html += `<${list.t}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.t}>`; list = null; }
    if (table) { html += `<table>${table.map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</table>`; table = null; }
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    let m;
    if (!l.trim()) { flush(); continue; }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { flush(); const n = Math.min(4, Math.max(3, m[1].length)); html += `<h${n} id="h-${fold(m[2]).replace(/[^a-z0-9]+/g, '-')}">${inline(m[2])}</h${n}>`; continue; }
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; } if (!list || list.t !== 'ul') { flush(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; } if (!list || list.t !== 'ol') { flush(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = /^&gt;\s?(.*)$/.exec(l))) { flush(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
    if (/^\|.*\|$/.test(l.trim())) { if (/^\|[\s:-]+\|/.test(l.trim()) && /^[|\s:-]+$/.test(l.trim())) continue; const cells = l.trim().slice(1, -1).split('|').map((c) => c.trim()); if (!table) { flush(); table = []; } table.push(cells); continue; }
    if (list) flush();
    para.push(l.trim());
  }
  flush();
  return html;
}

/* ---------- content ---------- */
export const C = { data: null, q: new Map(), concept: new Map(), topic: new Map(), any: new Map(), byCode: new Map(), adj: new Map(), qByConcept: new Map(), bank: [], reserved: new Set() };
export const SEC_COLOR = { 1: 'var(--s1)', 2: 'var(--s2)', 3: 'var(--s3)', 4: 'var(--s4)' };
export const secOf = (code) => Number(String(code || '').split('.')[0]) || 0;
export const colorOf = (code) => SEC_COLOR[secOf(code)] || 'var(--ink2)';
export const codeTitle = (code) => (C.data?.codeTitles?.[code] || [code, code]);
export const codeChip = (code) => code ? `<span class="code" style="--c:${colorOf(code)}">${esc(code)}</span>` : '';

export function indexContent(data) {
  C.data = data;
  for (const k of ['questions', 'concepts', 'rules', 'laws', 'figures', 'formulas', 'traps', 'reels']) for (const x of data[k] || []) { x.kind = k; C.any.set(x.id, x); }
  for (const q of data.questions) C.q.set(q.id, q);
  C.plan = []; C.ofConcept = new Map((data.plan || []).map((p) => [p.id, p])); addPlan((data.plan || []).flatMap((p) => p.questions.map((q) => ({ ...q, pc: p.id, code: p.code, concepts: p.concepts, source: p.source }))));
  for (const c of data.concepts) C.concept.set(c.id, c);
  for (const c of data.cases || []) C.any.set(c.id, { ...c, kind: 'cases' });
  for (const t of data.topics) C.topic.set(t.code, t);
  for (const r of data.relations) {
    for (const [a, b, dir] of [[r.from, r.to, 'out'], [r.to, r.from, 'in']]) {
      if (!C.adj.has(a)) C.adj.set(a, []);
      C.adj.get(a).push({ id: b, type: r.type, label: r.label_es, dir });
    }
  }
  // question -> concepts of the calendar it belongs to
  C.index = new Map();
  for (const q of data.questions) { const ps = (data.plan || []).filter((p) => (q.concepts || []).some((c) => p.concepts.includes(c))).map((p) => p.id); if (ps.length) C.index.set(q.id, ps); }
  for (const q of C.plan) C.index.set(q.id, [q.pc]);
  buildBank();
}
/* The questions that measure a concept: the ones of the calendar and the ones the coach writes later. They stay out of
   practice until they have been answered, or they would not be new when they have to be. */
export function addPlan(list) {
  for (const x of list) {
    if (C.q.has(x.id)) continue;
    const q = { difficulty: 2, format: 'direct', ...x, distractors_es: x.distractors_es || x.errors_es, kind: 'questions' };
    C.plan.push(q); C.q.set(q.id, q); C.any.set(q.id, q); C.index?.set(q.id, [q.pc]);
  }
}
export const nameOf = (x) => x ? (x.term || x.number || x.name || x.label_es || x.title_es || x.title || x.hook || x.id) : '';

/* ---------- the learner's state ---------- */
const KEY = 'ruta70-state-v1', BACKUP_KEY = 'ruta70-backup-v1';
export let S = blankState();
let saveTimer = null, syncTimer = null, onChange = [], pulled = false;
export const hasPulled = () => pulled;
export const sync = { state: 'pending', at: 0 }; // 'ok' | 'pending' | 'offline' | 'error' (the server could not write)
export const subscribe = (fn) => onChange.push(fn);
const notify = () => onChange.forEach((f) => { try { f(); } catch { /* view gone */ } });
const setSync = (state) => { if (sync.state !== state) { sync.state = state; notify(); } if (state === 'ok') sync.at = Date.now(); };

// this browser's name in the study-time counters: two devices on the same day add up instead of overwriting each other
const BROWSER = (() => { try { let d = localStorage.getItem('ruta70-device'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 9); localStorage.setItem('ruta70-device', d); } return d; } catch { return 'd0'; } })();
// and this tab's: two windows of one browser count apart too
export const DEVICE = (() => { try { let t = sessionStorage.getItem('ruta70-tab'); if (!t) { t = Math.random().toString(36).slice(2, 5); sessionStorage.setItem('ruta70-tab', t); } return `${BROWSER}-${t}`; } catch { return BROWSER; } })();
// a time later than the one it replaces, even if that came from a device whose clock runs ahead
const after = (prev) => Math.max(Date.now(), Number(prev || 0) + 1);

export function loadLocal() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  lastRaw = raw;
  if (raw) {
    try {
      const old = JSON.parse(raw);
      if (Number(old.v || 1) < VERSION) { try { if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, raw); } catch { /* full: the server keeps its own copy */ } }
      S = migrate(old);
    } catch { try { localStorage.setItem(KEY + '-corrupt', raw); } catch { /* full */ } }
  }
  return S;
}
// another tab of this browser may have written meanwhile: what it left is taken in before writing over it
let lastRaw = null;
function readLocal() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return; }
  if (!raw || raw === lastRaw) return;
  lastRaw = raw;
  try { absorb(JSON.parse(raw)); } catch { /* damaged: ours replaces it */ }
}
function writeLocal() { readLocal(); try { const raw = JSON.stringify(S); localStorage.setItem(KEY, raw); lastRaw = raw; } catch { /* full: the server has it */ } }
// always forward, even if another device's clock runs ahead of this one
export const stamp = () => (S.updatedAt = Math.max(Date.now(), Number(S.updatedAt || 0) + 1));
export function save() {
  stamp();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeLocal, 150);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushState, 4000);
  notify();
}
export function setSetting(k, v) { S.settings[k] = v; S.settingsAt = after(S.settingsAt); save(); }
// marks you can take back leave a date, so another device's older copy does not bring them back
export function toggleMark(name, id) {
  const g = `${name}:${id}`;
  if (S[name][id]) { S.gone[g] = after(S[name][id]); delete S[name][id]; } else S[name][id] = after(S.gone[g]);
  save();
  return !!S[name][id];
}
export function setNote(id, text) { S.notes[id] = text.trim() ? text.slice(0, 4000) : ''; S.noteAt[id] = after(S.noteAt[id]); save(); }

/* Takes in another copy without losing this one. The objects a screen may be holding (the mock exam under way, the last
   answer) stay the same objects. */
function absorb(remote) {
  const before = S, next = merge(S, remote);
  if (Number(next.epoch) === Number(before.epoch)) {
    const keep = (list, key, old) => { const m = new Map(old.map((x) => [key(x), x])); return list.map((x) => { const o = m.get(key(x)); if (!o || o === x) return x; const { cur } = o; Object.assign(o, x); if (o.status === 'active') o.cur = cur; return o; }); }; // the question on screen is this device's own
    next.mocks = keep(next.mocks, (x) => x.id, before.mocks);
    next.answers = keep(next.answers, answerKey, before.answers);
    for (const k of ['rounds', 'sessions', 'hours']) next[k] = keep(next[k], (x) => x.id, before[k]); // a test under way keeps writing on its own round
    next.deep = keep(next.deep, (x) => `${x.t}|${x.id}`, before.deep);
  }
  S = next;
  buildBank();
}
function adopt(remote) { absorb(remote); writeLocal(); }
export async function pushState() {
  if (!pulled) return void pullState(); // never send before the server's copy has been read
  const sent = S.updatedAt;
  try {
    const r = await api('/api/state', { state: S }, 'PUT');
    if (r.state) { adopt(r.state); notify(); }
    setSync(S.updatedAt === sent || r.state ? 'ok' : 'pending');
  } catch (e) { setSync(e.status === 507 ? 'error' : 'offline'); }
}
export async function pullState() {
  try {
    const r = await api('/api/state');
    pulled = true;
    if (r.state) adopt(r.state);
    if (!r.state || !same(S, r.state)) { if (S.updatedAt) await pushState(); } else setSync('ok');
    return true;
  } catch { setSync('offline'); return false; }
}
// a copy from a file joins what is here; erasing starts a new epoch, so no other device brings the old progress back
export function importState(copy) { adopt({ ...migrate(copy), epoch: S.epoch }); ensureReserve(); save(); }
export function eraseState() { const { epoch, settings, baseline } = S; S = { ...blankState(), epoch: Number(epoch || 0) + 1, settings: { ...settings }, settingsAt: Date.now(), baseline }; ensureReserve(); save(); }
// leaving the tab (or the phone locking) saves right away instead of waiting for the next change
export function flush() { clearTimeout(saveTimer); writeLocal(); if (pulled) { clearTimeout(syncTimer); pushState(); } }
window.addEventListener('pagehide', writeLocal);
window.addEventListener('beforeunload', writeLocal);

/* ---------- questions set apart for the mock exams ----------
   A score only says something with questions never seen, so those of six full mocks are kept out of practice, games and
   search from the start, in the exam's proportions. Chosen once, among those not seen yet; the order comes from the id,
   so any device would choose the same. */
const RESERVE = { 1: 77, 2: 211, 3: 147, 4: 45 };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function ensureReserve() {
  if (S.reserve?.v >= 2 || !C.data) return;
  const seen = seenIds(), old = S.reserve?.ids || [], ids = []; // an earlier, smaller one is completed, never swapped
  for (const s of C.data.sections) {
    const pools = s.codes.map((c) => C.data.questions.filter((q) => q.code === c && !seen.has(q.id)).sort((a, b) => old.includes(b.id) - old.includes(a.id) || hash(a.id) - hash(b.id)));
    // never more than six in ten of a code: practice needs questions too
    const all = pools.reduce((a, p) => a + p.length, 0) || 1, share = Math.min(0.6, RESERVE[s.n] / all);
    for (const p of pools) ids.push(...p.slice(0, Math.round(p.length * share)).map((q) => q.id));
  }
  S.reserve = { v: 2, at: Date.now(), ids: [...new Set([...old.filter((id) => C.q.has(id)), ...ids])] };
  buildBank();
}
/* Questions already met: answered, shown in a mock (even one left halfway), saved, liked, or seen in the feed. */
export function seenIds() {
  const s = new Set(S.answers.map((a) => a.q));
  for (const m of S.mocks) for (const x of m.qs || []) if (m.resp?.[x.id] !== undefined || m.times?.[x.id]) s.add(x.id);
  for (const k of ['saved', 'likes', 'seen', 'srs']) for (const id of Object.keys(S[k])) s.add(id);
  return s;
}
/* What practice may use: everything but the reserve. A reserved question you already met in a mock comes back here. */
export function buildBank() {
  if (!C.data) return;
  const kept = new Set(S.reserve?.ids || []), met = seenIds();
  C.reserved = new Set([...kept].filter((id) => !met.has(id)));
  C.bank = [...C.data.questions.filter((q) => !C.reserved.has(q.id)), ...C.plan.filter((q) => met.has(q.id))].filter((q) => !reported(q.id));
  C.byCode = new Map(); C.qByConcept = new Map();
  for (const q of C.bank) {
    if (!C.byCode.has(q.code)) C.byCode.set(q.code, []); C.byCode.get(q.code).push(q);
    for (const c of q.concepts || []) { if (!C.qByConcept.has(c)) C.qByConcept.set(c, []); C.qByConcept.get(c).push(q); }
  }
}

/* A question that looks wrong leaves everything at once: practice, mocks, reviews and the measure of its concept. */
export const reported = (id) => !!S.reports[id] && !S.reports[id].gone;
export function report(id, why) { S.reports[id] = { t: after(S.reports[id]?.t), why: String(why || '').trim().slice(0, 400) }; buildBank(); save(); }
export function unreport(id) { S.reports[id] = { ...S.reports[id], t: after(S.reports[id]?.t), gone: 1 }; buildBank(); save(); }

/* ---------- study time ---------- */
export function addTime(kind, ms) {
  if (!kind || ms <= 0) return;
  const block = S.sessions.find((x) => x.id === openBlock && x.day === dayKey());
  if (block) { block.sec[DEVICE] = Math.round(((block.sec[DEVICE] || 0) + ms / 1000) * 10) / 10; block.end = Date.now(); }
  const d = ((S.time[dayKey()] ||= {})[DEVICE] ||= {});
  d[kind] = Math.round(((d[kind] || 0) + ms / 1000) * 10) / 10;
}
// the block under way: the active time also counts for it
let openBlock = null;
export const setBlock = (id) => { openBlock = id; };
// practice only: what you read on paper is counted apart
const practiceSec = (t) => sumTime(t) - (t.libro || 0);
export const minutesOn = (k = dayKey()) => Math.floor(practiceSec(dayTime(S, k)) / 60);
export function hoursStatus() {
  const total = practiceSec(totalTime(S)), left = daysTo(S.settings.examDate);
  const d = new Date(), monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return { today: practiceSec(dayTime(S, dayKey())), week: practiceSec(totalTime(S, dayKey(monday))), book: totalTime(S).libro || 0, weekFrom: dayKey(monday), total, goal: S.settings.hoursGoal, left, ...pace(total, S.settings.hoursGoal, left) };
}
/* Whole days without study before today: 0 when you studied yesterday or today, or have not started. */
export function absence() {
  if (activeOn(dayKey())) return 0;
  const past = [...new Set([...Object.keys(S.days), ...Object.keys(S.time), ...S.hours.map((h) => h.day)])].filter((k) => k < dayKey() && activeOn(k)).sort();
  return past.length ? daysOff(past[past.length - 1]) : 0;
}
// Sundays are free: they are not days away and they do not break the streak
const daysOff = (k) => { let n = 0; const d = parseDay(k), now = dayKey(); for (d.setDate(d.getDate() + 1); dayKey(d) < now; d.setDate(d.getDate() + 1)) if (d.getDay()) n++; return n; };
const activeOn = (k) => { const x = S.days[k]; return !!(x && (x.q >= 4 || x.cards >= 10)) || sumTime(dayTime(S, k)) >= 600; };

/* ---------- activity, XP, streak ---------- */
// read only: what changes these numbers is count()
export function today() { const k = dayKey(); return (S.days[k] ||= { q: 0, ok: 0, xp: 0, ms: 0, cards: 0, reels: 0, sec: 0 }); }
export function logEv(k, data = {}) { S.log.push({ t: Date.now(), k, ...data }); if (S.log.length > 4000) S.log.splice(0, S.log.length - 4000); }
export const count = (add) => bump(S, dayKey(), DEVICE, add); // {q, ok, ms, cards, reels, xp}
export const addXP = (n) => count({ xp: n });
export const level = (xp = S.xp) => { let lv = 1, need = 100, left = xp; while (left >= need) { left -= need; lv++; need = Math.round(need * 1.18); } return { lv, into: left, need }; };
export function streak() {
  let n = 0; const d = new Date();
  if (!activeOn(dayKey(d))) d.setDate(d.getDate() - 1); // today still open
  for (;; d.setDate(d.getDate() - 1)) { if (activeOn(dayKey(d))) n++; else if (d.getDay()) break; }
  return n;
}

/* ---------- answers ---------- */
export function record(q, chosen, ms, mode, extra = {}) {
  const ok = chosen === q.answer ? 1 : 0;
  const a = { q: q.id, c: q.code, ok, ch: chosen, ms: Math.round(ms), t: Date.now(), m: mode, ...extra };
  delete a.day;
  S.answers.push(a);
  // a mock counts under its own name, on the day it started: submitted from two devices, it still counts once
  const add = { q: 1, ok, ms: a.ms, xp: ok ? (mode === 'mock' ? 4 : 10) : 3 };
  if (extra.k) bump(S, extra.day, `mock-${extra.k}`, add); else count(add);
  // a question you missed (or guessed) becomes a card of its own in the review calendar
  if (mode === 'coach') { for (const c of q.concepts || []) if (C.any.has(c)) review(c, ok ? (extra.g ? 0 : 2) : 0); } // a case brings its concepts back, not itself
  else if (!ok || extra.g) review(q.id, 0); // the list of errors: misses and guesses, from mocks too
  else if (!['feed', 'game'].includes(mode) && S.srs[q.id]?.due <= dayNum()) review(q.id, 2); // not from the feed or a game; // right again the same evening does not skip tomorrow's
  save();
  return a;
}
export const answersOf = (id) => S.answers.filter((a) => a.q === id);
const hit = (a) => (a.ok && !a.g ? 1 : 0); // a guess counts as a miss everywhere but in an exam's score
export function qStats() {
  const m = new Map();
  for (const a of S.answers) { const s = m.get(a.q) || { n: 0, ok: 0, last: 0, lastOk: 0 }; s.n++; s.ok += hit(a); s.last = a.t; s.lastOk = hit(a); m.set(a.q, s); }
  return m;
}

/* ---------- spaced repetition (the project's rule: a miss comes back tomorrow; hits space it to 3, 7 and 14 days) ---------- */
export const STEPS = [1, 3, 7, 14, 30, 60];
export function review(id, grade) { // grade 0 again, 1 hard, 2 good, 3 easy
  const c = S.srs[id] || { step: -1, lapses: 0 };
  if (grade === 0) { c.step = 0; c.lapses++; }
  else if (grade === 1) c.step = Math.max(0, c.step);
  else c.step = Math.min(STEPS.length - 1, c.step + (grade === 3 ? 2 : 1));
  const unit = C.any.get(id);
  let ivl = STEPS[Math.max(0, c.step)];
  if (unit && unit.future) ivl = Math.min(ivl, 7); // figures with a change coming are reviewed more often
  c.due = dayNum() + ivl; c.last = after(c.last);
  S.srs[id] = c;
  return c;
}
export const dueIds = () => Object.entries(S.srs).filter(([, c]) => c.due <= dayNum()).map(([id]) => id).filter((id) => C.any.has(id) && !reported(id));
/* The list of errors: every question missed or guessed, until it has been right at 1, 3, 7 and 14 days. */
export const errors = () => Object.entries(S.srs).filter(([id, c]) => c.lapses > 0 && c.step < 4 && C.q.has(id) && !reported(id) && !C.reserved.has(id)).map(([id, c]) => ({ id, q: C.q.get(id), ...c })).sort((a, b) => a.due - b.due || b.last - a.last);

/* ---------- mastery and readiness ---------- */
// accuracy on the last `n` answers of each code, with a prior worth 4 answers: what the baseline says of that code, or
// 50% without one. It shrinks small samples, and makes the weak topics of the baseline come first from day one
export function mastery(code, n = 30, sinceDays = 0) {
  const since = sinceDays ? Date.now() - sinceDays * 864e5 : 0;
  const xs = S.answers.filter((a) => a.c === code && a.t >= since).slice(-n);
  const ok = xs.reduce((s, a) => s + hit(a), 0);
  return { n: xs.length, acc: xs.length ? ok / xs.length : 0, est: (ok + 4 * (baselineOf(code, S.baseline) ?? 0.5)) / (xs.length + 4) };
}
export function sectionAcc(sec, sinceDays = 14) {
  const since = Date.now() - sinceDays * 864e5;
  const xs = S.answers.filter((a) => secOf(a.c) === sec && a.t >= since);
  const ok = xs.reduce((s, a) => s + hit(a), 0);
  return { n: xs.length, acc: xs.length ? ok / xs.length : 0, est: (ok + 2) / (xs.length + 4) };
}
export function readiness() {
  const secs = C.data.sections;
  let score = 0, n = 0;
  const per = secs.map((s) => { const a = sectionAcc(s.n); score += a.est * s.weight; n += a.n; return { ...s, ...a }; });
  const recent = S.answers.filter((a) => a.t >= Date.now() - 14 * 864e5);
  const pace = recent.length ? recent.reduce((s, a) => s + Math.min(a.ms, 300000), 0) / recent.length / 1000 : 0;
  const coverage = new Set(S.answers.map((a) => a.q)).size / Math.max(1, C.data.questions.length);
  return { score: score / 100, per, n, pace, coverage };
}
export function verdictFor(p) {
  if (p >= 0.9) return { tone: 'ok', text: 'Llegaste a tu meta de 90.', more: 'Ahora se trata de sostenerlo con preguntas nuevas.' };
  if (p >= 0.8) return { tone: 'ok', text: 'Vas bien.', more: 'La meta es 90: lo que falta está en tus errores.' };
  if (p >= 0.7) return { tone: 'warn', text: 'Pasas, pero sin margen.', more: 'El 70 es el piso, no la meta. Ve primero a tu sección más baja.' };
  return { tone: 'risk', text: 'Todavía no alcanza.', more: 'Estás debajo de 70. Un concepto a la vez, empezando por el más débil.' };
}

/* ---------- figures on the exam date: the value in force that day, not the newest approved ---------- */
export function figureOn(f, date = S.settings.examDate) {
  if (f.future && f.future.effective && f.future.effective <= date) return { value: f.future.value, note: `Desde ${f.future.effective}`, changed: true };
  return { value: f.value, note: f.future?.effective ? `Cambia a ${f.future.value} el ${f.future.effective} (después de tu examen)` : '', changed: false };
}

/* ---------- UI helpers ---------- */
export function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms); }
export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'); cv.className = 'confetti'; document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ffc65c', '#ff8a3d', '#e2371f', '#b3122a', '#fff1cf', '#ff6a1f'];
  const P = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - .5) * 14, vy: Math.random() * -12 - 2, r: Math.random() * 6 + 3, c: pick(cols), a: Math.random() * 6 }));
  let f = 0;
  (function loop() { ctx.clearRect(0, 0, cv.width, cv.height); for (const p of P) { p.x += p.vx; p.y += p.vy; p.vy += .35; p.a += .2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * .6); ctx.restore(); } if (++f < 120) requestAnimationFrame(loop); else cv.remove(); })();
}
export function srcChip(src) {
  if (!src || !src.url) return '';
  let host = ''; try { host = new URL(src.url).hostname.replace(/^www\./, ''); } catch { return ''; }
  return `<a class="src-chip" href="${esc(src.url)}" target="_blank" rel="noopener" title="${esc(src.label || src.url)}">↗ ${esc(src.label || host)}</a>`;
}
export const statusChip = (s) => s === 'verified' ? '<span class="status verified">Verificado</span>' : s === 'approved-not-effective' ? '<span class="status future">Aprobada · no vigente</span>' : s === 'in-force' ? '<span class="status inforce">Vigente</span>' : s === 'repealed' ? '<span class="status draft">Derogada</span>' : '<span class="status draft" title="Redactado con IA a partir de la fuente oficial: confirma la cifra en la fuente.">Borrador</span>';
/* The two faces of a question: the direct one, as the exam asks it, and for some a deep one, the same idea inside a
   situation. Mocks show the direct one; practice, the deep one. The choices mean the same and keep their order. */
export const face = (q, direct = false) => (q?.deep && !direct ? { ...q, stem: q.deep.stem, choices: q.deep.choices } : q);
// highlight EXCEPT / NOT / LEAST / MOST in stems: the "Lectura" errors come from missing these
export const stemHTML = (s) => esc(s).replace(/\b(EXCEPT|NOT|LEAST|MOST|BEST|FIRST|NEVER|ALWAYS|TRUE|FALSE|CORRECT|INCORRECT)\b/g, '<span class="kw">$1</span>');

/* ---------- the SIE as a book: 23 chapters (outline codes), each measured in four parts ----------
   lesson read 20% · questions of the bank seen 30% · mastery (accuracy of the last 20 toward 90%) 30% ·
   concepts in spaced review 20%. The whole book is weighted by the exam: a chapter weighs what its section weighs. */
export function chapterProgress(code, st = qStats()) {
  const qs = C.byCode.get(code) || [];
  const seen = qs.filter((q) => st.has(q.id)).length;
  const m = mastery(code, 20);
  const cs = C.data.concepts.filter((c) => c.code === code);
  const inSrs = cs.filter((c) => S.srs[c.id]).length;
  const parts = {
    read: S.read[code] ? 1 : 0,
    seen: qs.length ? seen / qs.length : 0,
    mastery: m.n >= 5 ? Math.min(1, m.acc / 0.9) : m.n ? Math.min(1, m.acc / 0.9) * (m.n / 5) : 0,
    review: cs.length ? inSrs / cs.length : 0,
  };
  const p = parts.read * 0.2 + parts.seen * 0.3 + parts.mastery * 0.3 + parts.review * 0.2;
  const state = p >= 0.85 && m.acc >= 0.9 ? 'Dominado' : parts.seen > 0.15 || m.n >= 10 ? 'Practicando' : parts.read || m.n ? 'Empezado' : 'Sin empezar';
  return { code, p, parts, state, seen, total: qs.length, m, concepts: cs.length, inSrs };
}
export function bookProgress() {
  const st = qStats();
  const secs = C.data.sections.map((s) => { const ch = s.codes.map((c) => chapterProgress(c, st)); const p = ch.reduce((a, c) => a + c.p, 0) / ch.length; return { ...s, chapters: ch, p }; });
  const p = secs.reduce((a, s) => a + s.p * s.weight, 0) / 100;
  const chapters = secs.flatMap((s) => s.chapters);
  return { p, secs, chapters, done: chapters.filter((c) => c.state === 'Dominado').length, page: Math.round(p * 1000), pages: 1000 };
}
