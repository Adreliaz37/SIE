/* Simulacros: the exam as it will be. 75 scored + 5 unscored questions mixed in, 105 minutes, no feedback until the end,
   flag for review, a review screen before submitting. A mock counts toward readiness only when finished complete and
   with questions you had not seen (the project's rule). One full mock each weekend and a last one three days before the exam at the latest. */
import { $, esc, C, S, save, record, LETTERS, stemHTML, codeChip, colorOf, codeTitle, fmtMin, fmtDate, verdictFor, confetti, toast, daysTo, secOf, pct, seenIds, buildBank, dayKey, pullState } from '../core.js';
import { buildMock } from '../select.js';
import { reviewCard, wireReview, closeReview } from '../repaso.js';
import { FINRA_TEST } from '../plan-data.mjs';
import { focusStem } from '../player.js';
import { P, wk, session, mark } from '../today.js';

const KINDS = {
  full: { n: 75, pre: true, min: 105, label: 'Simulacro completo', d: '80 preguntas (75 cuentan), 105 minutos. Como el día del examen.' },
  half: { n: 38, pre: false, min: 53, label: 'Medio simulacro', d: '38 preguntas, 53 minutos. Misma mezcla por sección.' },
  mini: { n: 11, pre: false, min: 15, label: 'Mini examen', d: '11 preguntas, 15 minutos, sin pistas. Para el fin de semana.' },
};

let tick = null;
const active = () => S.mocks.filter((m) => m.status === 'active').sort((a, b) => b.started - a.started)[0]; // two devices may each have one

function start(kind) {
  const k = KINDS[kind], seen = seenIds();
  const qs = buildMock(k.n, k.pre);
  const m = { id: 'm' + Date.now(), kind, label: k.label, started: Date.now(), qs, resp: {}, flags: {}, cur: 0, ...(kind === 'full' ? { endsAt: Date.now() + k.min * 60000 } : {}), remaining: (k.min + (k.pre ? 0 : 0)) * 60000, limit: k.min * 60000, status: 'active', paused: 0, fresh: qs.filter((x) => !seen.has(x.id)).length };
  S.mocks.push(m); save();
  location.replace('#/simulacro/run'); // going back must not start another one
}

// submitted or left on another device while this screen was open: go where that leads, never submit twice
function closed(m) { if (m.status === 'active') return false; clearInterval(tick); location.hash = m.status === 'done' ? '#/simulacro/res/' + m.id : '#/simulacro'; return true; }

const answer = (m, id, i) => { m.resp[id] = i; (m.at ||= {})[id] = Date.now(); save(); };
const marked = (m) => Object.keys(m.flags).filter((k) => m.flags[k] && !k.startsWith('g:')).length;
const flag = (m, id) => { m.flags[id] = !m.flags[id]; (m.at ||= {})['f:' + id] = Date.now(); save(); };

/* The full exam runs like the real one: its clock does not stop when you leave the screen. */
export const leftOf = (m) => (m.endsAt ? Math.max(0, m.endsAt - Date.now()) : m.remaining);

function finish(m) {
  if (closed(m)) return;
  m.status = 'done'; m.finished = Math.min(Date.now(), m.endsAt || Infinity); m.remaining = leftOf(m);
  let right = 0, total = 0; const bySec = {}, byCode = {};
  for (const x of m.qs) {
    const q = C.q.get(x.id); if (!q) continue;
    const ch = m.resp[x.id];
    const ok = ch === q.answer, g = ok && m.flags['g:' + x.id] ? 1 : 0;
    record(q, ch ?? -1, (m.times?.[x.id] || 0), 'mock', { k: m.id, day: dayKey(new Date(m.started)), ...(ch === undefined ? {} : m.flags['g:' + x.id] ? { cf: 'adivine' } : {}), ...(g ? { g } : {}) });
    if (!x.scored) continue;
    total++; if (ok) right++;
    const s = secOf(q.code);
    bySec[s] = bySec[s] || { r: 0, n: 0 }; bySec[s].n++; if (ok) bySec[s].r++;
    byCode[q.code] = byCode[q.code] || { r: 0, n: 0 }; byCode[q.code].n++; if (ok) byCode[q.code].r++;
  }
  m.used = Math.max(0, m.limit - m.remaining); m.score = total ? right / total : 0; m.right = right; m.total = total; m.bySec = bySec; m.byCode = byCode;
  m.complete = m.kind === 'full' && Object.keys(m.resp).length >= m.qs.length - 5;
  m.counts = m.complete && m.fresh >= m.qs.length * 0.8;
  buildBank(); // its questions can be practised from now on
  save();
  if (m.score >= 0.9) confetti();
  location.hash = '#/simulacro/res/' + m.id;
}

function runView(main) {
  const m = active();
  if (!m) { location.hash = '#/simulacro'; return; }
  m.times = m.times || {}; m.remaining = leftOf(m);
  if (m.remaining <= 0) { toast('Se acabó el tiempo.'); finish(m); return; }
  // a question taken out of the bank since the mock started leaves the mock too
  if (m.qs.some((x) => !C.q.has(x.id))) { m.qs = m.qs.filter((x) => C.q.has(x.id)); m.cur = Math.min(m.cur, Math.max(0, m.qs.length - 1)); }
  if (!m.qs.length) { m.status = 'abandoned'; save(); location.hash = '#/simulacro'; return; }
  let qStart = performance.now(), review = false;
  const draw = (focus) => {
    const x = m.qs[m.cur], q = C.q.get(x.id);
    const answered = Object.keys(m.resp).length;
    if (review) {
      main.innerHTML = `<div class="view"><div class="wrap narrow">
        <div class="exambar"><span>${esc(m.label)}</span><span style="margin-left:auto">Tiempo</span><b id="clock">${fmtMin(m.remaining)}</b></div>
        <div class="card pad-l"><h2>Revisión antes de entregar</h2><p class="muted" style="margin:6px 0 14px">${answered} de ${m.qs.length} respondidas · ${marked(m)} marcadas. Toca un número para volver a esa pregunta.</p>
        <div class="qgrid" style="grid-template-columns:repeat(10,1fr)">${m.qs.map((y, i) => `<button class="${m.resp[y.id] !== undefined ? 'ans' : ''} ${m.flags[y.id] ? 'flag' : ''}" data-go="${i}">${i + 1}</button>`).join('')}</div>
        <div class="row" style="margin-top:18px"><button class="btn" id="back">← Volver a las preguntas</button><button class="btn brand" id="submit">Entregar el examen</button></div></div></div></div>`;
      main.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { m.cur = Number(b.dataset.go); review = false; draw(); }));
      $('#back').onclick = () => { review = false; draw(); };
      $('#submit').onclick = () => { const left = m.qs.length - answered; if (!left || confirm(`Te faltan ${left} sin responder (cuentan como incorrectas). ¿Entregar?`)) { clearInterval(tick); finish(m); } };
      return;
    }
    main.innerHTML = `<div class="view"><div class="examlay">
      <div style="display:grid;gap:14px">
        <div class="exambar"><span>Pregunta <b style="font-size:14px">${m.cur + 1}</b> de ${m.qs.length}</span><span style="margin-left:auto">Tiempo restante</span><b id="clock">${fmtMin(m.remaining)}</b>${m.kind === 'full' ? '' : '<button class="btn sm" id="pause">Pausar</button>'}</div>
        <div class="qcard">
          <div class="spread"><span class="eyebrow">Selecciona la mejor respuesta</span><span class="row"><button class="chip mk-guess${m.flags['g:' + x.id] ? ' on' : ''}" id="guess" aria-pressed="${!!m.flags['g:' + x.id]}" ${m.resp[x.id] === undefined ? 'disabled' : ''}>${m.flags['g:' + x.id] ? '✓ La adiviné' : 'La adiviné'}</button><button class="chip${m.flags[x.id] ? ' on' : ''}" id="flag">⚑ ${m.flags[x.id] ? 'Marcada' : 'Marcar para revisar'}</button></span></div>
          <div class="stem">${stemHTML(q.stem)}</div>
          <div class="choices">${q.choices.map((c, i) => `<button class="choice${m.resp[x.id] === i ? ' sel' : ''}" data-i="${i}"><span class="L">${LETTERS[i]}</span><span>${esc(c)}</span></button>`).join('')}</div>
          <div class="qfoot"><button class="btn" id="prev" ${m.cur ? '' : 'disabled'}>← Anterior</button><span class="kbdhint">1–4 responder · ←/→ moverse · F marcar</span>${m.cur < m.qs.length - 1 ? '<button class="btn primary" id="next">Siguiente →</button>' : '<button class="btn brand" id="rev">Revisar y entregar</button>'}</div>
        </div>
      </div>
      <aside class="card" style="align-self:start;display:grid;gap:12px"><div class="spread"><h3>Navegación</h3><span class="muted num" style="font-size:12px">${answered}/${m.qs.length}</span></div>
        <div class="qgrid">${m.qs.map((y, i) => `<button class="${m.resp[y.id] !== undefined ? 'ans' : ''} ${m.flags[y.id] ? 'flag' : ''} ${i === m.cur ? 'cur' : ''}" data-go="${i}">${i + 1}</button>`).join('')}</div>
        <button class="btn" id="rev2">Pantalla de revisión</button>
        <p class="muted" style="font-size:12px">Ritmo meta: 1.3 min por pregunta. Vas ${m.cur + 1 > 1 ? `a ${((m.limit - m.remaining) / 60000 / Math.max(1, answered)).toFixed(1)} min/pregunta` : 'empezando'}.</p>
        <button class="btn sm ghost" id="quit" style="color:var(--risk)">Abandonar</button></aside>
    </div></div>`;
    const leave = () => { m.times[x.id] = (m.times[x.id] || 0) + (performance.now() - qStart); qStart = performance.now(); };
    main.querySelectorAll('.choice').forEach((b) => (b.onclick = () => { answer(m, x.id, Number(b.dataset.i)); draw('.choice.sel'); }));
    main.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { leave(); m.cur = Number(b.dataset.go); draw(); }));
    $('#guess').onclick = () => { flag(m, 'g:' + x.id); draw(); };
    $('#flag').onclick = () => { flag(m, x.id); draw(); };
    $('#prev').onclick = () => { leave(); m.cur--; draw('.stem'); };
    $('#next')?.addEventListener('click', () => { leave(); m.cur++; draw('.stem'); });
    $('#rev')?.addEventListener('click', () => { leave(); review = true; draw(); });
    $('#rev2').onclick = () => { leave(); review = true; draw(); };
    if ($('#pause')) $('#pause').onclick = () => { leave(); m.paused++; save(); clearInterval(tick); location.hash = '#/simulacro'; toast('Simulacro en pausa. Retómalo cuando quieras.'); };
    $('#quit').onclick = () => { if (closed(m)) return; if (confirm('¿Abandonar este simulacro? No contará.')) { leave(); m.status = 'abandoned'; save(); clearInterval(tick); location.hash = '#/simulacro'; } };
    if (focus === '.stem') focusStem(main); else if (focus) main.querySelector(focus)?.focus({ preventScroll: true });
  };
  const key = (e) => {
    if (!main.isConnected || review || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const x = m.qs[m.cur];
    if (['1', '2', '3', '4'].includes(e.key)) { answer(m, x.id, Number(e.key) - 1); draw('.choice.sel'); }
    else if (e.key === 'ArrowRight' && m.cur < m.qs.length - 1) { m.cur++; draw('.stem'); }
    else if (e.key === 'ArrowLeft' && m.cur > 0) { m.cur--; draw('.stem'); }
    else if (e.key.toLowerCase() === 'f') { flag(m, x.id); draw(); }
  };
  document.addEventListener('keydown', key);
  clearInterval(tick);
  let last = Date.now();
  tick = setInterval(() => {
    if (closed(m)) return;
    const now = Date.now(), gap = now - last; last = now;
    if (gap > 90000) { pullState().then(() => { if (!closed(m) && m.endsAt && leftOf(m) <= 0) { clearInterval(tick); finish(m); } }); return; } // the device slept: that time was not the exam's, and it may have been submitted elsewhere
    m.remaining = m.endsAt ? leftOf(m) : m.remaining - gap;
    const c = $('#clock'); if (c) { c.textContent = fmtMin(m.remaining); if (m.remaining < 5 * 60000) c.style.color = '#ffb4b4'; }
    if (m.remaining <= 0) { clearInterval(tick); toast('Se acabó el tiempo.'); finish(m); }
    if (now % 15000 < 1000) save();
  }, 1000);
  draw();
  return () => { clearInterval(tick); document.removeEventListener('keydown', key); save(); };
}

function resultView(main, id) {
  const m = S.mocks.find((x) => x.id === id);
  if (!m || m.status !== 'done') { location.hash = '#/simulacro'; return; }
  const v = verdictFor(m.score), aim = m.kind === 'full' ? wk(dayKey(new Date(m.finished)))?.aim : null, b = ['examen', 'finde'].find((x) => session(x) && !session(x).fin), used = m.used ?? m.limit - m.remaining;
  const items = m.qs.map((x) => ({ x, q: C.q.get(x.id) })).filter((o) => o.q).map((o) => ({ ...o, a: S.answers.find((a) => a.k === m.id && a.q === o.x.id) || { ok: m.resp[o.x.id] === o.q.answer ? 1 : 0, ch: m.resp[o.x.id] ?? -1 } }));
  const bad = items.filter(({ a }) => !a.ok || a.g), guessed = items.filter(({ a }) => a.ok && a.g).length;
  main.innerHTML = `<div class="view"><div class="wrap narrow">
    <div><div class="eyebrow">${esc(m.label)} · ${fmtDate(m.finished, { day: 'numeric', month: 'long' })}</div>
      <div class="verdict ${m.score >= 0.7 ? 'pass' : 'fail'}">${Math.round(m.score * 100)}%</div>
      <p class="lede">${m.right} de ${m.total} correctas${used ? ` en ${Math.round(used / 60000)} minutos` : ''}${guessed ? `, ${guessed} adivinando` : ''}. ${m.kind === 'full' ? `${esc(v.text)} ${esc(v.more)}` : ''}</p>
      ${aim ? `<p class="${m.score >= aim ? 'muted' : 'ms-warn'}">La meta de esta semana era ${Math.round(aim * 100)}. ${m.score >= aim ? 'La alcanzaste.' : `Faltaron ${Math.ceil((aim - m.score) * m.total)} preguntas.`}</p>` : ''}
      ${m.kind === 'full' && !m.counts ? '<p class="muted">Quedó incompleto o con muchas preguntas ya vistas: tómalo como práctica.</p>' : ''}</div>
    ${m.ext && !Object.keys(m.bySec).length ? '' : `<div class="grid4 mk-sec">${C.data.sections.filter((s) => !m.ext || m.bySec[s.n]).map((s) => { const x = m.bySec[s.n] || { r: 0, n: 0 }; return `<div class="kpi" style="border-top:3px solid ${colorOf(s.code)}"><b>${x.n ? Math.round((x.r / x.n) * 100) : '—'}%</b><span>${s.n}. ${esc(s.title_es)}</span><small>${x.r}/${x.n} · peso ${s.weight}%</small></div>`; }).join('')}</div>`}
    <h2>${m.ext ? 'Revisa tus fallas en su fuente: lee el porqué de cada una' : bad.length ? `Revisa estas ${bad.length}: falladas y adivinadas` : 'Sin fallas que revisar'}</h2>${bad.length ? '<p class="muted">Lee el porqué y di qué pasó. Ya están en tu lista de errores.</p>' : ''}
    ${bad.map(reviewCard).join('')}
    ${b ? `<button class="btn brand lg bk-go" id="done">${m.kind === 'full' ? 'Terminé de revisar' : 'Volver al bloque'}</button>` : '<a class="btn brand lg bk-go" href="#/guia">Volver al inicio</a>'}
    ${m.ext ? '<button class="btn ghost bk-end" id="void">Lo escribí mal: borrarlo</button>' : `<details class="card gmore"><summary>Por tema</summary><table class="tbl" style="margin-top:8px"><tr><th>Tema</th><th>Acierto</th></tr>${Object.entries(m.byCode).sort((x, y) => x[1].r / x[1].n - y[1].r / y[1].n).map(([c, x]) => `<tr><td>${codeChip(c)} ${esc(codeTitle(c)[1])}</td><td class="num">${x.r}/${x.n}</td></tr>`).join('')}</table></details>`}</div></div>`;
  wireReview(main, bad);
  main.querySelector('#void')?.addEventListener('click', () => { if (confirm('¿Borrar este resultado?')) { m.status = 'void'; save(); location.hash = '#/simulacro/externo'; } });
  const done = main.querySelector('#done'); if (done) closeReview(main, bad, done, () => { if (m.kind === 'full') mark('examen', 'revisar-examen'); location.hash = `#/bloque/${b}`; });
}

/* An exam taken outside the app: only its numbers. */
function outsideView(main) {
  main.innerHTML = `<div class="view"><div class="wrap narrow bk"><div><a class="btn sm ghost" href="#/simulacro">← Exámenes</a></div><div><h1>Examen de fuera</h1><p class="lede">Hazlo con reloj: 105 minutos, sin pausas ni ayuda. Luego escribe aquí el resultado.</p></div>
    <a class="btn" href="${FINRA_TEST}" target="_blank" rel="noopener noreferrer">Abrir la práctica gratis de FINRA</a>
    <form class="card bk-paper"><div class="hform"><label>De dónde es<select class="field" name="ext"><option>FINRA</option><option>Kaplan</option><option>Otra fuente</option></select></label><label>Fecha<input class="field" type="date" name="day" value="${dayKey()}" max="${dayKey()}" required></label>
      <label>Correctas<input class="field" type="number" inputmode="numeric" name="right" min="0" max="200" required></label><label>De cuántas<input class="field" type="number" inputmode="numeric" name="total" min="30" max="200" value="75" required></label><label>Minutos que usaste<input class="field" type="number" inputmode="numeric" name="used" min="1" max="300"></label></div>
      <details><summary>Porcentaje por sección, si te lo da</summary><div class="hform">${C.data.sections.map((s) => `<label>${s.n}. ${esc(s.title_es)}<input class="field" type="number" inputmode="numeric" name="s${s.n}" min="0" max="100"></label>`).join('')}</div></details>
      <button class="btn brand lg bk-go">Guardar el resultado</button></form></div></div>`;
  main.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), right = Math.round(Number(v.right)), total = Math.round(Number(v.total)), used = Math.round(Number(v.used) || 0) * 60000;
    if (!(right <= total)) return toast('Las correctas no pueden pasar del total.');
    if (!v.day || v.day > dayKey()) return toast('Revisa la fecha.');
    const at = v.day === dayKey() ? Date.now() : parseDay(v.day).getTime() + 12 * 36e5, bySec = {};
    for (const s of C.data.sections) if (v[`s${s.n}`] !== '') { const n = Math.round((75 * s.weight) / 100); bySec[s.n] = { n, r: Math.round((Number(v[`s${s.n}`]) / 100) * n) }; }
    const m = { id: 'x' + Date.now(), kind: 'full', ext: v.ext, label: `Examen de ${v.ext === 'Otra fuente' ? 'otra fuente' : v.ext}`, started: at, finished: at, status: 'done', qs: [], resp: {}, flags: {}, bySec, byCode: {}, right, total, score: right / total, used, limit: 105 * 60000, remaining: 0, fresh: total, complete: true, counts: true };
    S.mocks.push(m); save(); location.hash = `#/simulacro/res/${m.id}`;
  };
}

export function render(main, name, args) {
  if (args[0] === 'externo') return outsideView(main);
  if (args[0] === 'run') return runView(main);
  if (args[0] === 'res') return resultView(main, args[1]);
  if (args[0] && active()?.kind === args[0]) { location.replace('#/simulacro/run'); return; }
  if (args[0] && KINDS[args[0]]) { if (!active() || confirm('Tienes un simulacro en curso. ¿Abandonarlo y empezar otro?')) { for (const m of S.mocks) if (m.status === 'active') m.status = 'abandoned'; start(args[0]); } else location.hash = '#/simulacro'; return; }
  const done = S.mocks.filter((m) => m.status === 'done').sort((a, b) => b.finished - a.finished);
  const full = done.filter((m) => m.kind === 'full');
  const goal = S.settings.mocksGoal, d = daysTo(S.settings.examDate), act = active();
  const best = full.length ? Math.max(...full.map((m) => m.score)) : 0, lastFull = full[0];
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">Simulacros</div><h1>${full.length} de ${goal} simulacros completos</h1><p class="lede">Sentarse 105 minutos sin ayuda es una habilidad aparte de saber: se entrena. ${d > 0 ? `Te quedan ${d} días. Uno completo cada fin de semana, con preguntas apartadas que no salen en la práctica.` : ''}</p></div></div>
    <div class="bar" style="--c:var(--brand);height:12px"><span style="width:${Math.min(100, (full.length / goal) * 100)}%"></span></div>
    ${act ? `<div class="card" style="border-left:4px solid var(--brand)"><div class="spread"><div><h2>Tienes un ${esc(act.label.toLowerCase())} en curso</h2><p class="muted">${Object.keys(act.resp).length}/${act.qs.length} respondidas · ${fmtMin(leftOf(act))} restantes</p></div><a class="btn brand" href="#/simulacro/run">Retomar →</a></div></div>` : ''}
    <div class="modes">${Object.entries(KINDS).map(([k, x]) => `<a class="mode" href="#/simulacro/${k}" style="--c:${k === 'full' ? 'var(--brand)' : k === 'half' ? 'var(--s2)' : 'var(--s1)'};text-decoration:none;color:inherit"><span class="ic">⏱</span><h3>${x.label}</h3><p>${x.d}</p></a>`).join('')}</div>
    <div class="grid3"><div class="kpi"><b>${lastFull ? Math.round(lastFull.score * 100) : '—'}</b><span>Último completo</span></div><div class="kpi"><b>${full.length ? Math.round(best * 100) : '—'}</b><span>Mejor completo</span></div><div class="kpi"><b>${lastFull ? esc(verdictFor(lastFull.score).text) : '—'}</b><span>Recomendación</span><small>El piso es 70. La meta es 90.</small></div></div>
    <div class="card"><h2>Historial</h2>${done.length ? `<table class="tbl" style="margin-top:8px"><tr><th>Fecha</th><th>Tipo</th><th>Resultado</th><th>Por sección</th><th></th></tr>${done.map((m) => `<tr class="click" data-res="${m.id}"><td>${fmtDate(m.finished, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(m.label)}${m.counts ? ' ✓' : ''}</td><td><b class="num" style="color:${m.score >= .7 ? 'var(--ok)' : 'var(--risk)'}">${Math.round(m.score * 100)}</b> <span class="muted">${m.right}/${m.total}</span></td><td class="num" style="font-size:12px">${[1, 2, 3, 4].map((s) => (m.bySec[s] ? `${s}:${Math.round((m.bySec[s].r / m.bySec[s].n) * 100)}` : '')).filter(Boolean).join(' · ')}</td><td>→</td></tr>`).join('')}</table>` : '<div class="empty" style="margin-top:10px">Todavía no hay simulacros. Empieza con un mini para calentar.</div>'}</div>
    ${S.baseline ? `<div class="card"><h2>Antes de la app</h2><p class="muted" style="font-size:13px">Tus simulacros en papel. Son historial: no cuentan como simulacros de aquí.</p><div class="row" style="margin-top:10px;gap:18px">${S.baseline.exams.map((x) => `<div class="kpi"><b>${Math.round((x.right / x.total) * 100)}%</b><span>Examen ${x.n}</span><small>${x.right} de ${x.total}</small></div>`).join('')}</div></div>` : ''}
    <div class="card spread"><div><h2>Exámenes de fuera</h2><p class="muted">FINRA tiene una práctica gratis: es la mejor muestra del estilo. Para decidir tu fecha el 24 de enero, uno de tus dos últimos exámenes tiene que ser de FINRA, Kaplan u otra fuente.</p></div><a class="btn" href="#/simulacro/externo">Registrar uno</a></div>
    <div class="card"><h2>Técnica de examen</h2><div class="grid2" style="margin-top:10px;font-size:14px">
      <div><b>Lee la última línea primero.</b> Saber qué te preguntan antes del escenario evita releer.</div>
      <div><b>Subraya EXCEPT / NOT.</b> En esas, busca la única opción FALSA. La app las resalta en amarillo.</div>
      <div><b>No te quedes atorado.</b> Marca, sigue, vuelve. 1.3 minutos por pregunta te dejan ~10 de sobra.</div>
      <div><b>La cifra vieja es trampa.</b> T+2, $100 en regalos: el examen pone el valor anterior como distractor.</div>
      <div><b>"Best" y "most":</b> varias pueden ser ciertas; elige la que responde a la pregunta exacta.</div></div></div>
  </div></div>`;
  main.querySelectorAll('[data-res]').forEach((r) => (r.onclick = () => (location.hash = '#/simulacro/res/' + r.dataset.res)));
}
