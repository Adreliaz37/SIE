/* Para ti: the feed that replaces social scrolling. It mixes small pieces (an easy explanation, a question to answer in
   one tap, a figure, a trap, a formula, a diagram, "what comes next", a news story) and learns what keeps you in.
   How it picks the next card (the recommender, like a video platform's, but its reward is learning):
   1. Learning value of each candidate: exam weight of its code × how weak you are there × (3 if its review is due) ×
      (1.5 if you never saw it).
   2. Engagement by kind, learned with Thompson sampling: each kind keeps a Beta(a, b) of "you engaged" (answered,
      opened, liked, or stayed 4+ seconds) vs. "you scrolled past in under 1.5 s"; a draw from it multiplies the value.
      Kinds you like come more, but every kind keeps a chance (exploration).
   3. Diversity: never the same kind twice in a row, and at most two cards of one code in the last five (MMR-style).
   4. Variable rewards: now and then a surprise card (a milestone, a badge, a streak), on an irregular schedule.
   5. Open loops: questions hide their answer until you tap, and a teaser of the next card keeps the thread going. */
import { esc, C, S, save, record, mastery, codeChip, colorOf, codeTitle, nameOf, figureOn, dueIds, LETTERS, stemHTML, shuffle, pick, api, streak, today, srcChip, confetti } from '../core.js';
import { codeWeight } from '../select.js';
import { DIAGRAMS, FLOWS, figure } from '../diagrams.js';
import { showUnit } from '../drawer.js';
import { QUOTES, BADGES } from '../motivation.js';

const KINDS = ['reel', 'question', 'concept', 'figure', 'trap', 'formula', 'diagram', 'flow', 'news', 'connect'];
let NEWS = null;

function beta(a, b) { // draw from Beta(a, b) via two gammas (Marsaglia-Tsang); a, b ≥ 1 here
  const g = (k) => { const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { let x, v; do { const u1 = Math.random(), u2 = Math.random(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = Math.random(); if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
  const x = g(a), y = g(b); return x / (x + y);
}
const bandit = (k) => (S.bandit[k] ||= { a: 2, b: 2 });
function reward(kind, engaged) { const b = bandit(kind); if (engaged) b.a = Math.min(200, b.a + 1); else b.b = Math.min(200, b.b + 1); }

function candidates() {
  const due = new Set(dueIds());
  const out = [];
  const val = (code, id) => (code ? codeWeight(code) * (1.25 - mastery(code, 20).est) : 1) * (due.has(id) ? 3 : 1) * (S.seen[id] ? 0.55 : 1.5);
  for (const r of C.data.reels || []) out.push({ kind: 'reel', id: r.id, code: r.code, u: r, v: val(r.code, r.id) });
  for (const q of shuffle(C.data.questions).slice(0, 220)) out.push({ kind: 'question', id: q.id, code: q.code, u: q, v: val(q.code, q.id) * 1.15 });
  for (const c of shuffle(C.data.concepts).slice(0, 160)) out.push({ kind: 'concept', id: c.id, code: c.code, u: c, v: val(c.code, c.id) * 0.8 });
  for (const f of C.data.figures.filter((f) => f.value)) out.push({ kind: 'figure', id: f.id, code: f.code, u: f, v: val(f.code, f.id) * (f.future || f.previous ? 1.3 : 1) });
  for (const t of C.data.traps) out.push({ kind: 'trap', id: t.id, code: t.code, u: t, v: val(t.code, t.id) * 1.1 });
  for (const f of C.data.formulas) out.push({ kind: 'formula', id: f.id, code: f.code, u: f, v: val(f.code, f.id) });
  for (const [k, d] of Object.entries(DIAGRAMS)) out.push({ kind: 'diagram', id: 'dg-' + k, code: d.code, u: { key: k, ...d }, v: val(d.code, 'dg-' + k) * 0.9 });
  for (const f of FLOWS) out.push({ kind: 'flow', id: f.id, code: f.code, u: f, v: val(f.code, f.id) * 0.9 });
  for (const r of shuffle(C.data.relations.filter((r) => C.concept.has(r.from) && C.concept.has(r.to))).slice(0, 60)) out.push({ kind: 'connect', id: `cx-${r.from}-${r.to}`, code: C.concept.get(r.from).code, u: r, v: val(C.concept.get(r.from).code) * 0.7 });
  for (const n of (NEWS || []).slice(0, 30)) out.push({ kind: 'news', id: 'n-' + n.id, code: n.codes?.[0], u: n, v: (n.codes?.length ? 1.2 : 0.4) * (n.score / 7) * (S.seen['n-' + n.id] ? 0.1 : 1) });
  return out;
}

function makeFeed() {
  const pool = candidates(), used = new Set(), recent = [];
  let sinceSurprise = 0, nextSurprise = 7 + Math.floor(Math.random() * 6);
  return function next() {
    if (++sinceSurprise >= nextSurprise) { sinceSurprise = 0; nextSurprise = 6 + Math.floor(Math.random() * 9); const s = surprise(); if (s) return s; }
    const draws = Object.fromEntries(KINDS.map((k) => [k, beta(bandit(k).a, bandit(k).b)]));
    let best = null, bv = -1;
    const last = recent[recent.length - 1], codes5 = recent.slice(-5).map((x) => x.code);
    for (const c of pool) {
      if (used.has(c.id)) continue;
      let v = c.v * (0.4 + draws[c.kind]) * (0.7 + Math.random() * 0.6);
      if (last && c.kind === last.kind) v *= 0.05;
      if (c.code && codes5.filter((x) => x === c.code).length >= 2) v *= 0.1;
      if (v > bv) { bv = v; best = c; }
    }
    if (!best) { used.clear(); return next(); }
    used.add(best.id); recent.push(best);
    return best;
  };
}

function surprise() {
  const st = streak(), t = today();
  const opts = [];
  const earned = BADGES.filter(([id]) => S.badges[id]);
  if (t.q >= 5) opts.push({ kind: 'reward', id: 'rw-' + Date.now(), u: { emoji: '🔥', title: `${t.q} preguntas hoy`, text: t.q >= S.settings.dailyGoal ? 'Meta del día cumplida. Lo que sigue es ventaja.' : `Te faltan ${S.settings.dailyGoal - t.q} para la meta. Vas bien.` } });
  if (st >= 2) opts.push({ kind: 'reward', id: 'rw-s' + Date.now(), u: { emoji: '⚡', title: `${st} días seguidos`, text: pick(QUOTES.streak) } });
  if (earned.length) { const b = pick(earned); opts.push({ kind: 'reward', id: 'rw-b' + Date.now(), u: { emoji: b[1], title: `Logro: ${b[2]}`, text: b[3] } }); }
  opts.push({ kind: 'reward', id: 'rw-q' + Date.now(), u: { emoji: '✦', title: 'Para el camino', text: pick(QUOTES.start) } });
  return pick(opts);
}

function cardHTML(c) {
  const u = c.u, col = colorOf(c.code);
  const head = (label) => `<div class="kind"><span class="eyebrow" style="color:${col}">${label}</span>${c.code ? codeChip(c.code) : ''}</div>`;
  const acts = (id) => `<div class="row" style="justify-content:flex-end"><button class="chip" data-like="${esc(id)}">${S.likes[id] ? '♥' : '♡'} Me sirvió</button><button class="chip" data-save="${esc(id)}">${S.saved[id] ? '★' : '☆'} Guardar</button></div>`;
  switch (c.kind) {
    case 'reel': return `${head('Explícamelo fácil')}<div style="font-size:42px;line-height:1">${esc(u.emoji || '▶')}</div><h3 style="font-size:19px">${esc(u.hook)}</h3><p style="font-family:var(--read);font-size:17px">${esc(u.story)}</p><div class="analogy"><b>La idea</b>${esc(u.punch)}</div><p class="muted" style="font-size:13.5px"><b>En el examen:</b> ${esc(u.exam)}</p>${u.trap ? `<p style="font-size:13px;color:var(--warn)">⚠ ${esc(u.trap)}</p>` : ''}${u.check ? `<div class="mini" data-check="${esc(u.id)}"><b style="font-size:13.5px">${esc(u.check.q)}</b>${u.check.choices.map((ch, i) => `<button class="chip" style="justify-content:flex-start;white-space:normal;text-align:left;padding:8px 12px" data-ci="${i}">${LETTERS[i]}. ${esc(ch)}</button>`).join('')}<p class="cwhy" hidden></p></div>` : ''}${acts(u.id)}`;
    case 'question': return `${head('Pregunta rápida · ' + esc(codeTitle(u.code)[1]))}<div class="stem" style="font-size:16px">${stemHTML(u.stem)}</div><div class="choices" data-q="${esc(u.id)}">${u.choices.map((ch, i) => `<button class="choice" data-i="${i}"><span class="L">${LETTERS[i]}</span><span>${esc(ch)}</span></button>`).join('')}</div><div class="qwhy" hidden></div>${acts(u.id)}`;
    case 'concept': return `${head('Concepto')}<h3 style="font-size:21px">${esc(u.term)}</h3><p>${esc(u.def_en)}</p>${u.analogy_es ? `<div class="analogy"><b>Así de fácil</b>${esc(u.analogy_es)}</div>` : `<p class="muted">${esc(u.explain_es)}</p>`}<div class="row"><button class="btn sm" data-open="${esc(u.id)}">Ver conexiones</button><a class="btn sm ghost" href="#/mapa/${esc(u.id)}">En el mapa 3D</a></div>${acts(u.id)}`;
    case 'figure': { const on = figureOn(u); return `${head('La cifra')}<div class="big">${esc(on.value)}</div><p style="font-weight:600">${esc(u.label_es)}</p>${u.previous ? `<p class="muted" style="font-size:13px">Antes era ${esc(u.previous)}. El examen usa el valor viejo como distractor.</p>` : ''}${on.note ? `<p class="muted" style="font-size:13px">${esc(on.note)}</p>` : ''}<div class="row">${u.rule ? `<span class="chip">${esc(u.rule)}</span>` : ''}${srcChip(u.source)}</div>${acts(u.id)}`; }
    case 'trap': return `${head('⚠ Trampa del examen')}<h3>${esc(u.title_es)}</h3>${u.signal_es ? `<p><b>Señal:</b> ${esc(u.signal_es)}</p>` : ''}<div class="why"><b>No caigas</b>${esc(u.rule_es || '')}</div>${acts(u.id)}`;
    case 'formula': return `${head('Fórmula')}<h3>${esc(u.name)}</h3><div class="card" style="font:600 16px var(--mono);text-align:center;background:var(--sunk)">${esc(u.expression)}</div>${u.example_es ? `<p style="font-size:14px">${esc(u.example_es)}</p>` : ''}${u.commonError_es ? `<p style="font-size:13px;color:var(--warn)">⚠ ${esc(u.commonError_es)}</p>` : ''}${acts(u.id)}`;
    case 'diagram': return `${head('Esquema')}${figure(u.key)}${acts(c.id)}`;
    case 'flow': { const steps = u.steps; const shuffled = shuffle(steps.map((s, i) => ({ s, i }))); return `${head('¿Qué va primero?')}<h3>${esc(u.title)}</h3><p class="muted" style="font-size:13px">Toca los pasos en orden.</p><div class="row" data-flow="${esc(u.id)}" data-n="${steps.length}">${shuffled.map(({ s, i }) => `<button class="chip" style="padding:8px 12px;font-size:13px" data-step="${i}">${esc(s[0])}</button>`).join('')}</div><ol class="flowres" style="margin:0;padding-left:20px;font-size:13.5px"></ol>${acts(u.id)}`; }
    case 'connect': { const a = C.concept.get(u.from), b = C.concept.get(u.to); const opts = shuffle(['regulates', 'part-of', 'type-of', 'opposes', 'replaces', 'requires', 'protects', 'related'].filter((x) => x !== u.type)).slice(0, 2).concat(u.type); const ES = { regulates: 'regula a', 'part-of': 'es parte de', 'type-of': 'es un tipo de', opposes: 'se opone a', replaces: 'reemplaza a', requires: 'requiere', calculates: 'se calcula con', protects: 'protege a', related: 'se relaciona con', 'example-of': 'es ejemplo de', governs: 'rige' }; return `${head('¿Cómo se conectan?')}<h3>${esc(a.term)} <span class="muted">…</span> ${esc(b.term)}</h3><div class="row" data-rel="${esc(u.type)}">${shuffle(opts).map((o) => `<button class="chip" style="padding:8px 12px" data-r="${o}">${esc(a.term)} ${ES[o] || o} ${esc(b.term)}</button>`).join('')}</div><p class="rwhy muted" hidden style="font-size:13.5px">${esc(u.label_es || ES[u.type] || '')}: ${esc(a.term)} → ${esc(b.term)}. ${esc(b.def_en || '')}</p><div class="row"><a class="btn sm ghost" href="#/mapa/${esc(a.id)}">Verlo en el mapa 3D</a></div>`; }
    case 'news': return `${head('Noticia · ' + esc(u.tag))}<h3>${esc(u.head)}</h3>${u.what ? `<p class="nwhat">${esc(u.what)}</p>` : ''}${u.forSie ? `<div class="nsie"><b>Para tu SIE</b><span>${esc(u.forSie)}</span></div>` : ''}<div class="spread" style="font-size:12px;color:var(--muted)"><span>${esc(u.outlet || '')}</span><a href="${esc(u.url)}" target="_blank" rel="noopener">Leer ↗</a></div>`;
    case 'reward': return `<div style="text-align:center;display:grid;gap:8px;padding:10px"><div style="font-size:54px">${u.emoji}</div><h3 style="font-size:20px">${esc(u.title)}</h3><p class="muted">${esc(u.text)}</p></div>`;
  }
  return '';
}

export function render(main) {
  main.innerHTML = `<div class="view"><div class="feed" id="feed"><div class="spread"><div><div class="eyebrow">Para ti</div><h1>Scroll que enseña</h1></div><a class="btn sm" href="#/reels">Modo reels ▶</a></div><p class="muted" style="font-size:13.5px">Se ajusta a lo que te falta y a lo que te engancha. Responde, toca, guarda: cada gesto le enseña al feed.</p></div><div class="loadmore" id="more">Cargando…</div></div>`;
  const feed = main.querySelector('#feed'), more = main.querySelector('#more');
  let next = makeFeed();
  if (NEWS === null) api('/api/news').then((r) => { NEWS = r.items || []; next = makeFeed(); }).catch(() => { NEWS = []; });

  const vis = new Map(); // card element -> ms visible start
  const io = new IntersectionObserver((ents) => {
    for (const e of ents) {
      const el = e.target, kind = el.dataset.kind, id = el.dataset.id;
      if (e.isIntersecting) { vis.set(el, performance.now()); continue; }
      const t0 = vis.get(el); if (t0 == null) continue; vis.delete(el);
      const dt = performance.now() - t0;
      if (el.dataset.done) continue;
      if (dt >= 4000) { reward(kind, true); el.dataset.done = 1; S.seen[id] = Date.now(); if (kind === 'reel') today().reels++; save(); }
      else if (dt < 1500) { reward(kind, false); el.dataset.done = 1; }
    }
  }, { threshold: 0.6 });
  const engage = (el) => { if (!el.dataset.done) { reward(el.dataset.kind, true); el.dataset.done = 1; } S.seen[el.dataset.id] = Date.now(); save(); };

  function add(n = 6) {
    for (let i = 0; i < n; i++) {
      const c = next(); if (!c) break;
      const el = document.createElement('article');
      el.className = 'fcard'; el.style.setProperty('--c', c.kind === 'reward' ? 'var(--gold)' : colorOf(c.code));
      el.dataset.kind = c.kind; el.dataset.id = c.id;
      el.innerHTML = cardHTML(c);
      feed.appendChild(el); io.observe(el); wire(el, c);
    }
  }
  function wire(el, c) {
    el.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { engage(el); showUnit(b.dataset.open); }));
    el.querySelectorAll('[data-like]').forEach((b) => (b.onclick = () => { const id = b.dataset.like; if (S.likes[id]) delete S.likes[id]; else S.likes[id] = Date.now(); engage(el); b.textContent = (S.likes[id] ? '♥' : '♡') + ' Me sirvió'; }));
    el.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => { const id = b.dataset.save; if (S.saved[id]) delete S.saved[id]; else S.saved[id] = Date.now(); engage(el); b.textContent = (S.saved[id] ? '★' : '☆') + ' Guardar'; }));
    const qbox = el.querySelector('[data-q]');
    if (qbox) { const q = C.q.get(qbox.dataset.q); const t0 = performance.now(); qbox.querySelectorAll('.choice').forEach((b) => (b.onclick = () => {
      const i = Number(b.dataset.i); qbox.querySelectorAll('.choice').forEach((x) => { x.disabled = true; const k = Number(x.dataset.i); if (k === q.answer) x.classList.add('right'); else if (k === i) x.classList.add('wrong'); });
      record(q, i, performance.now() - t0, 'feed'); engage(el);
      const w = el.querySelector('.qwhy'); w.hidden = false; w.className = `feedback ${i === q.answer ? 'ok' : 'no'}`;
      w.innerHTML = `<h3>${i === q.answer ? '✓ Correcto' : `✗ Era la ${LETTERS[q.answer]}`}</h3><p>${esc(q.why_es)}</p>${i !== q.answer && q.distractors_es?.[i] ? `<p class="muted" style="font-size:13px">${esc(q.distractors_es[i])}</p>` : ''}`;
      if (i === q.answer && Math.random() < 0.08) confetti();
    })); }
    const ck = el.querySelector('[data-check]');
    if (ck) { const r = c.u; ck.querySelectorAll('[data-ci]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.ci); ck.querySelectorAll('[data-ci]').forEach((x) => { x.disabled = true; if (Number(x.dataset.ci) === r.check.answer) x.style.cssText += ';background:var(--okbg);border-color:var(--ok)'; else if (Number(x.dataset.ci) === i) x.style.cssText += ';background:var(--riskbg);border-color:var(--risk)'; }); const w = ck.querySelector('.cwhy'); w.hidden = false; w.textContent = (i === r.check.answer ? '✓ ' : '✗ ') + (r.check.why_es || ''); engage(el); })); }
    const fl = el.querySelector('[data-flow]');
    if (fl) { const n = Number(fl.dataset.n), flow = c.u; let at = 0; const res = el.querySelector('.flowres'); fl.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.step); if (i === at) { b.disabled = true; b.style.opacity = .35; res.insertAdjacentHTML('beforeend', `<li><b>${esc(flow.steps[i][0])}</b> — ${esc(flow.steps[i][1])}</li>`); at++; if (at === n) { engage(el); res.insertAdjacentHTML('beforeend', '<p style="color:var(--ok);font-weight:600;margin-top:6px">✓ ¡En orden!</p>'); } } else { b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 250); } })); }
    const rel = el.querySelector('[data-rel]');
    if (rel) rel.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { const ok = b.dataset.r === rel.dataset.rel; rel.querySelectorAll('[data-r]').forEach((x) => { x.disabled = true; if (x.dataset.r === rel.dataset.rel) x.classList.add('on'); }); if (!ok) b.style.borderColor = 'var(--risk)'; el.querySelector('.rwhy').hidden = false; engage(el); }));
  }
  const io2 = new IntersectionObserver((e) => { if (e[0].isIntersecting) add(6); }, { rootMargin: '900px' });
  add(8); io2.observe(more); more.textContent = '···';
  return () => { io.disconnect(); io2.disconnect(); };
}
