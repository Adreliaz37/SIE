/* Core: helpers, the learner's state (what the app knows about you), spaced repetition, mastery, readiness.
   State lives in localStorage and is copied to the server (/api/state) a few seconds after each change. */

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
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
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
export const C = { data: null, q: new Map(), concept: new Map(), topic: new Map(), any: new Map(), byCode: new Map(), adj: new Map() };
export const SEC_COLOR = { 1: 'var(--s1)', 2: 'var(--s2)', 3: 'var(--s3)', 4: 'var(--s4)' };
export const secOf = (code) => Number(String(code || '').split('.')[0]) || 0;
export const colorOf = (code) => SEC_COLOR[secOf(code)] || 'var(--ink2)';
export const codeTitle = (code) => (C.data?.codeTitles?.[code] || [code, code]);
export const codeChip = (code) => code ? `<span class="code" style="--c:${colorOf(code)}">${esc(code)}</span>` : '';

export function indexContent(data) {
  C.data = data;
  for (const k of ['questions', 'concepts', 'rules', 'laws', 'figures', 'formulas', 'traps', 'reels']) for (const x of data[k] || []) { x.kind = k; C.any.set(x.id, x); }
  for (const q of data.questions) C.q.set(q.id, q);
  for (const c of data.concepts) C.concept.set(c.id, c);
  for (const t of data.topics) C.topic.set(t.code, t);
  for (const q of data.questions) { if (!C.byCode.has(q.code)) C.byCode.set(q.code, []); C.byCode.get(q.code).push(q); }
  for (const r of data.relations) {
    for (const [a, b, dir] of [[r.from, r.to, 'out'], [r.to, r.from, 'in']]) {
      if (!C.adj.has(a)) C.adj.set(a, []);
      C.adj.get(a).push({ id: b, type: r.type, label: r.label_es, dir });
    }
  }
  // questions that test each concept
  C.qByConcept = new Map();
  for (const q of data.questions) for (const c of q.concepts || []) { if (!C.qByConcept.has(c)) C.qByConcept.set(c, []); C.qByConcept.get(c).push(q); }
}
export const nameOf = (x) => x ? (x.term || x.number || x.name || x.label_es || x.title_es || x.title || x.hook || x.id) : '';

/* ---------- the learner's state ---------- */
const KEY = 'ruta70-state-v1';
const blank = () => ({
  v: 1, updatedAt: 0, created: Date.now(),
  settings: { examDate: '2026-12-28', dailyGoal: 40, mocksGoal: 10, theme: 'light', discreetTitle: false, sound: false },
  answers: [], // {q, c, ok, ch, ms, t, m, e?, g?}  e: error type, g: guessed
  srs: {},     // id -> {step, due, lapses, last}
  mocks: [],
  read: {},    // code -> ts
  xp: 0, days: {}, // 'YYYY-MM-DD' -> {q, ok, xp, ms, cards, reels}
  seen: {},    // feed/reel ids -> ts
  likes: {}, saved: {}, notes: {},
  bandit: {},  // feed card kind -> {a, b}  (Beta posterior of "engaged")
  games: {}, badges: {},
  log: [],     // {t, k, ...}: what you did, kept for the diary (last 4000)
  guide: { days: {} }, // the guide's plan of each day, frozen when the day starts, so it does not move under you
  readPos: {}, // code -> {f: fraction scrolled, t}
});
export let S = blank();
let saveTimer = null, syncTimer = null, onChange = [];
export const subscribe = (fn) => onChange.push(fn);

export function loadLocal() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch { /* fresh */ }
  S.settings = Object.assign(blank().settings, S.settings || {});
  S.guide = Object.assign({ days: {} }, S.guide || {});
  return S;
}
export function save() {
  S.updatedAt = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full */ } }, 150);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushState, 4000);
  onChange.forEach((f) => { try { f(); } catch { /* view gone */ } });
}
export async function pushState() {
  if (!pulled) return void pullState(); // never send before the server's copy has been read: a new device would erase your progress
  try { const r = await api('/api/state', { state: S }, 'PUT'); if (r.stale && r.state) { S = Object.assign(blank(), r.state); localStorage.setItem(KEY, JSON.stringify(S)); } } catch { /* offline: next change retries */ }
}
let pulled = false;
export async function pullState() {
  try {
    const r = await api('/api/state');
    pulled = true;
    if (r.state && Number(r.state.updatedAt || 0) > Number(S.updatedAt || 0)) { S = Object.assign(blank(), r.state); S.settings = Object.assign(blank().settings, S.settings); localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    if (!r.state || Number(r.state.updatedAt || 0) < Number(S.updatedAt || 0)) pushState();
  } catch { /* offline */ }
  return false;
}
export function replaceState(next) { S = Object.assign(blank(), next); S.settings = Object.assign(blank().settings, S.settings); save(); }
// leaving the tab (or the phone locking) sends your progress right away instead of waiting for the next change
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pulled) { clearTimeout(syncTimer); pushState(); } });
window.addEventListener('beforeunload', () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } });

/* ---------- activity, XP, streak ---------- */
export function today() { const k = dayKey(); return (S.days[k] ||= { q: 0, ok: 0, xp: 0, ms: 0, cards: 0, reels: 0, sec: 0 }); }
export function logEv(k, data = {}) { S.log.push({ t: Date.now(), k, ...data }); if (S.log.length > 4000) S.log.splice(0, S.log.length - 4000); }
export function addXP(n) { S.xp += n; today().xp += n; }
export const level = (xp = S.xp) => { let lv = 1, need = 100, left = xp; while (left >= need) { left -= need; lv++; need = Math.round(need * 1.18); } return { lv, into: left, need }; };
export function streak() {
  let n = 0; const d = new Date();
  if (!(S.days[dayKey(d)]?.q || S.days[dayKey(d)]?.cards)) d.setDate(d.getDate() - 1); // today still open
  for (;;) { const x = S.days[dayKey(d)]; if (x && (x.q >= 5 || x.cards >= 10)) { n++; d.setDate(d.getDate() - 1); } else break; }
  return n;
}

/* ---------- answers ---------- */
export function record(q, chosen, ms, mode, extra = {}) {
  const ok = chosen === q.answer ? 1 : 0;
  const a = { q: q.id, c: q.code, ok, ch: chosen, ms: Math.round(ms), t: Date.now(), m: mode, ...extra };
  S.answers.push(a);
  const d = today(); d.q++; d.ok += ok; d.ms += a.ms;
  // a question you missed (or guessed) becomes a card of its own in the review calendar
  if (mode !== 'mock') review(q.id, ok ? (extra.g ? 1 : 2) : 0);
  addXP(ok ? (mode === 'mock' ? 4 : 10) : 3);
  save();
  return a;
}
export const answersOf = (id) => S.answers.filter((a) => a.q === id);
export function qStats() {
  const m = new Map();
  for (const a of S.answers) { const s = m.get(a.q) || { n: 0, ok: 0, last: 0, lastOk: 0 }; s.n++; s.ok += a.ok; s.last = a.t; s.lastOk = a.ok; m.set(a.q, s); }
  return m;
}

/* ---------- spaced repetition (the project's rule: a miss comes back tomorrow; hits space it to 3, 7, 15 days) ---------- */
export const STEPS = [1, 3, 7, 15, 30, 60];
export function review(id, grade) { // grade 0 again, 1 hard, 2 good, 3 easy
  const c = S.srs[id] || { step: -1, lapses: 0 };
  if (grade === 0) { c.step = 0; c.lapses++; }
  else if (grade === 1) c.step = Math.max(0, c.step);
  else c.step = Math.min(STEPS.length - 1, c.step + (grade === 3 ? 2 : 1));
  const unit = C.any.get(id);
  let ivl = STEPS[Math.max(0, c.step)];
  if (unit && unit.future) ivl = Math.min(ivl, 7); // figures with a change coming are reviewed more often
  c.due = dayNum() + ivl; c.last = Date.now();
  S.srs[id] = c;
  return c;
}
export const dueIds = () => Object.entries(S.srs).filter(([, c]) => c.due <= dayNum()).map(([id]) => id).filter((id) => C.any.has(id));

/* ---------- mastery and readiness ---------- */
// accuracy with a prior of 2 right in 4 (shrinks small samples toward 50%), on the last `n` answers of each code
export function mastery(code, n = 30, sinceDays = 0) {
  const since = sinceDays ? Date.now() - sinceDays * 864e5 : 0;
  const xs = S.answers.filter((a) => a.c === code && a.t >= since).slice(-n);
  const ok = xs.reduce((s, a) => s + a.ok, 0);
  return { n: xs.length, acc: xs.length ? ok / xs.length : 0, est: (ok + 2) / (xs.length + 4) };
}
export function sectionAcc(sec, sinceDays = 14) {
  const since = Date.now() - sinceDays * 864e5;
  const xs = S.answers.filter((a) => secOf(a.c) === sec && a.t >= since);
  const ok = xs.reduce((s, a) => s + a.ok, 0);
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
  if (p >= 0.8) return { tone: 'ok', text: 'Mantén la fecha.', more: 'Vas arriba del 80%: sostén el ritmo y repasa cifras y trampas.' };
  if (p >= 0.7) return { tone: 'warn', text: 'Mantén la fecha, ajusta el foco.', more: 'Entre 70 y 79%: los últimos días, solo áreas débiles y un segundo simulacro.' };
  return { tone: 'risk', text: 'Todavía no.', more: 'Menos de 70%: rehaz el plan; considera mover la fecha si un simulacro completo sigue abajo.' };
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
  const cols = ['#802729', '#1F4A59', '#E7C774', '#157a45', '#6c4bcf', '#1b6d84'];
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
// highlight EXCEPT / NOT / LEAST / MOST in stems: the "Lectura" errors come from missing these
export const stemHTML = (s) => esc(s).replace(/\b(EXCEPT|NOT|LEAST|MOST|BEST|FIRST|NEVER|ALWAYS|TRUE|FALSE|CORRECT|INCORRECT)\b/g, '<span class="kw">$1</span>');

/* ---------- the SIE as a book: 23 chapters (outline codes), each measured in four parts ----------
   lesson read 20% · questions of the bank seen 30% · mastery (accuracy of the last 20 toward 80%) 30% ·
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
    mastery: m.n >= 5 ? Math.min(1, m.acc / 0.8) : m.n ? Math.min(1, m.acc / 0.8) * (m.n / 5) : 0,
    review: cs.length ? inSrs / cs.length : 0,
  };
  const p = parts.read * 0.2 + parts.seen * 0.3 + parts.mastery * 0.3 + parts.review * 0.2;
  const state = p >= 0.85 && m.acc >= 0.8 ? 'Dominado' : parts.seen > 0.15 || m.n >= 10 ? 'Practicando' : parts.read || m.n ? 'Empezado' : 'Sin empezar';
  return { code, p, parts, state, seen, total: qs.length, m, concepts: cs.length, inSrs };
}
export function bookProgress() {
  const st = qStats();
  const secs = C.data.sections.map((s) => { const ch = s.codes.map((c) => chapterProgress(c, st)); const p = ch.reduce((a, c) => a + c.p, 0) / ch.length; return { ...s, chapters: ch, p }; });
  const p = secs.reduce((a, s) => a + s.p * s.weight, 0) / 100;
  const chapters = secs.flatMap((s) => s.chapters);
  return { p, secs, chapters, done: chapters.filter((c) => c.state === 'Dominado').length, page: Math.round(p * 1000), pages: 1000 };
}
