/* Simulacros: the exam as it will be. 75 scored + 5 unscored questions mixed in, 105 minutes, no feedback until the end,
   flag for review, a review screen before submitting. A mock counts toward readiness only when finished complete and
   with questions you had not seen (the project's rule). The goal: 10 complete mocks before the exam. */
import { $, esc, C, S, save, record, LETTERS, stemHTML, codeChip, colorOf, codeTitle, fmtMin, fmtDate, verdictFor, confetti, toast, daysTo, secOf, pct, seenIds, buildBank, dayKey, pullState } from '../core.js';
import { buildMock } from '../select.js';
import { showUnit } from '../drawer.js';

const KINDS = {
  full: { n: 75, pre: true, min: 105, label: 'Simulacro completo', d: '80 preguntas (75 cuentan), 105 minutos. Como el día del examen.' },
  half: { n: 38, pre: false, min: 53, label: 'Medio simulacro', d: '38 preguntas, 53 minutos. Misma mezcla por sección.' },
  mini: { n: 11, pre: false, min: 15, label: 'Mini examen', d: '11 preguntas, 15 minutos, sin pistas. El de cada día.' },
};

let tick = null;
const active = () => S.mocks.filter((m) => m.status === 'active').sort((a, b) => b.started - a.started)[0]; // two devices may each have one

function start(kind) {
  const k = KINDS[kind], seen = seenIds();
  const qs = buildMock(k.n, k.pre);
  const m = { id: 'm' + Date.now(), kind, label: k.label, started: Date.now(), qs, resp: {}, flags: {}, cur: 0, remaining: (k.min + (k.pre ? 0 : 0)) * 60000, limit: k.min * 60000, status: 'active', paused: 0, fresh: qs.filter((x) => !seen.has(x.id)).length };
  S.mocks.push(m); save();
  location.hash = '#/simulacro/run';
}

// submitted or left on another device while this screen was open: go where that leads, never submit twice
function closed(m) { if (m.status === 'active') return false; clearInterval(tick); location.hash = m.status === 'done' ? '#/simulacro/res/' + m.id : '#/simulacro'; return true; }

const answer = (m, id, i) => { m.resp[id] = i; (m.at ||= {})[id] = Date.now(); save(); };
const flag = (m, id) => { m.flags[id] = !m.flags[id]; (m.at ||= {})['f:' + id] = Date.now(); save(); };

function finish(m) {
  if (closed(m)) return;
  m.status = 'done'; m.finished = Date.now();
  let right = 0, total = 0; const bySec = {}, byCode = {};
  for (const x of m.qs) {
    const q = C.q.get(x.id); if (!q) continue;
    const ch = m.resp[x.id];
    const ok = ch === q.answer;
    record(q, ch ?? -1, (m.times?.[x.id] || 0), 'mock', { k: m.id, day: dayKey(new Date(m.started)) });
    if (!x.scored) continue;
    total++; if (ok) right++;
    const s = secOf(q.code);
    bySec[s] = bySec[s] || { r: 0, n: 0 }; bySec[s].n++; if (ok) bySec[s].r++;
    byCode[q.code] = byCode[q.code] || { r: 0, n: 0 }; byCode[q.code].n++; if (ok) byCode[q.code].r++;
  }
  m.score = total ? right / total : 0; m.right = right; m.total = total; m.bySec = bySec; m.byCode = byCode;
  m.complete = m.kind === 'full' && Object.keys(m.resp).length >= m.qs.length - 5;
  m.counts = m.complete && m.fresh >= m.qs.length * 0.8;
  buildBank(); // its questions can be practised from now on
  save();
  if (m.score >= 0.7) confetti();
  location.hash = '#/simulacro/res/' + m.id;
}

function runView(main) {
  const m = active();
  if (!m) { location.hash = '#/simulacro'; return; }
  m.times = m.times || {};
  // a question taken out of the bank since the mock started leaves the mock too
  if (m.qs.some((x) => !C.q.has(x.id))) { m.qs = m.qs.filter((x) => C.q.has(x.id)); m.cur = Math.min(m.cur, Math.max(0, m.qs.length - 1)); }
  if (!m.qs.length) { m.status = 'abandoned'; save(); location.hash = '#/simulacro'; return; }
  let qStart = performance.now(), review = false;
  const draw = () => {
    const x = m.qs[m.cur], q = C.q.get(x.id);
    const answered = Object.keys(m.resp).length;
    if (review) {
      main.innerHTML = `<div class="view"><div class="wrap narrow">
        <div class="exambar"><span>${esc(m.label)}</span><span style="margin-left:auto">Tiempo</span><b id="clock">${fmtMin(m.remaining)}</b></div>
        <div class="card pad-l"><h2>Revisión antes de entregar</h2><p class="muted" style="margin:6px 0 14px">${answered} de ${m.qs.length} respondidas · ${Object.keys(m.flags).filter((k) => m.flags[k]).length} marcadas. Toca un número para volver a esa pregunta.</p>
        <div class="qgrid" style="grid-template-columns:repeat(10,1fr)">${m.qs.map((y, i) => `<button class="${m.resp[y.id] !== undefined ? 'ans' : ''} ${m.flags[y.id] ? 'flag' : ''}" data-go="${i}">${i + 1}</button>`).join('')}</div>
        <div class="row" style="margin-top:18px"><button class="btn" id="back">← Volver a las preguntas</button><button class="btn brand" id="submit">Entregar el examen</button></div></div></div></div>`;
      main.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { m.cur = Number(b.dataset.go); review = false; draw(); }));
      $('#back').onclick = () => { review = false; draw(); };
      $('#submit').onclick = () => { const left = m.qs.length - answered; if (!left || confirm(`Te faltan ${left} sin responder (cuentan como incorrectas). ¿Entregar?`)) { clearInterval(tick); finish(m); } };
      return;
    }
    main.innerHTML = `<div class="view"><div class="examlay">
      <div style="display:grid;gap:14px">
        <div class="exambar"><span>Pregunta <b style="font-size:14px">${m.cur + 1}</b> de ${m.qs.length}</span><span style="margin-left:auto">Tiempo restante</span><b id="clock">${fmtMin(m.remaining)}</b><button class="btn sm" id="pause">Pausar</button></div>
        <div class="qcard">
          <div class="spread"><span class="eyebrow">Selecciona la mejor respuesta</span><button class="chip${m.flags[x.id] ? ' on' : ''}" id="flag">⚑ ${m.flags[x.id] ? 'Marcada' : 'Marcar para revisar'}</button></div>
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
    main.querySelectorAll('.choice').forEach((b) => (b.onclick = () => { answer(m, x.id, Number(b.dataset.i)); draw(); }));
    main.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { leave(); m.cur = Number(b.dataset.go); draw(); }));
    $('#flag').onclick = () => { flag(m, x.id); draw(); };
    $('#prev').onclick = () => { leave(); m.cur--; draw(); };
    $('#next')?.addEventListener('click', () => { leave(); m.cur++; draw(); });
    $('#rev')?.addEventListener('click', () => { leave(); review = true; draw(); });
    $('#rev2').onclick = () => { leave(); review = true; draw(); };
    $('#pause').onclick = () => { leave(); m.paused++; save(); clearInterval(tick); location.hash = '#/simulacro'; toast('Simulacro en pausa. Retómalo cuando quieras.'); };
    $('#quit').onclick = () => { if (closed(m)) return; if (confirm('¿Abandonar este simulacro? No contará.')) { leave(); m.status = 'abandoned'; save(); clearInterval(tick); location.hash = '#/simulacro'; } };
  };
  const key = (e) => {
    if (!main.isConnected || review || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const x = m.qs[m.cur];
    if (['1', '2', '3', '4'].includes(e.key)) { answer(m, x.id, Number(e.key) - 1); draw(); }
    else if (e.key === 'ArrowRight' && m.cur < m.qs.length - 1) { m.cur++; draw(); }
    else if (e.key === 'ArrowLeft' && m.cur > 0) { m.cur--; draw(); }
    else if (e.key.toLowerCase() === 'f') { flag(m, x.id); draw(); }
  };
  document.addEventListener('keydown', key);
  clearInterval(tick);
  let last = Date.now();
  tick = setInterval(() => {
    if (closed(m)) return;
    const now = Date.now(), gap = now - last; last = now;
    if (gap > 90000) { pullState().then(() => closed(m)); return; } // the device slept: that time was not the exam's, and it may have been submitted elsewhere
    m.remaining -= gap;
    const c = $('#clock'); if (c) { c.textContent = fmtMin(m.remaining); if (m.remaining < 5 * 60000) c.style.color = '#ffb4b4'; }
    if (m.remaining <= 0) { clearInterval(tick); toast('Se acabó el tiempo.'); finish(m); }
    if (now % 15000 < 1000) save();
  }, 1000);
  draw();
  return () => { clearInterval(tick); document.removeEventListener('keydown', key); save(); };
}

function resultView(main, id) {
  const m = S.mocks.find((x) => x.id === id);
  if (!m) { location.hash = '#/simulacro'; return; }
  const v = verdictFor(m.score), pass = m.score >= 0.7;
  let filter = 'wrong';
  const draw = () => {
    const items = m.qs.map((x, i) => ({ x, i, q: C.q.get(x.id) })).filter((o) => o.q).filter((o) => filter === 'all' || (filter === 'wrong' ? m.resp[o.x.id] !== o.q.answer : m.flags[o.x.id]));
    main.innerHTML = `<div class="view"><div class="wrap">
      <div class="vhead"><div><div class="eyebrow">${esc(m.label)} · ${fmtDate(m.finished, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
      <div class="verdict ${pass ? 'pass' : 'fail'}">${Math.round(m.score * 100)} ${pass ? '· Aprobado' : '· Debajo de 70'}</div>
      <p class="lede">${m.right} de ${m.total} correctas. ${esc(v.text)} ${esc(v.more)}</p>
      <p class="muted" style="font-size:13px;margin-top:4px">${m.counts ? '✓ Cuenta para tu indicador (completo y con preguntas nuevas).' : m.kind === 'full' ? 'No cuenta para el indicador: incompleto o con muchas preguntas ya vistas.' : 'Los mini y medios simulacros entrenan; los completos son los que cuentan.'}</p></div>
      <a class="btn primary" href="#/simulacro">Otro simulacro</a></div>
      <div class="grid4">${C.data.sections.map((s) => { const b = m.bySec[s.n] || { r: 0, n: 0 }; const a = b.n ? b.r / b.n : 0; return `<div class="kpi" style="border-top:3px solid ${colorOf(s.code)}"><b>${b.n ? Math.round(a * 100) : '—'}%</b><span>${s.n} · ${esc(s.title_es)}</span><small>${b.r}/${b.n} · peso ${s.weight}%</small></div>`; }).join('')}</div>
      <div class="card"><h2>Por código</h2><table class="tbl" style="margin-top:8px"><tr><th>Código</th><th>Tema</th><th>Acierto</th><th></th></tr>${Object.entries(m.byCode).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n).map(([c, b]) => `<tr><td>${codeChip(c)}</td><td>${esc(codeTitle(c)[1])}</td><td class="num">${b.r}/${b.n} · ${Math.round((b.r / b.n) * 100)}%</td><td><a class="btn sm" href="#/practicar/tema/${c}">Practicar</a></td></tr>`).join('')}</table></div>
      <div class="card"><div class="spread"><h2>Revisa cada pregunta</h2><div class="seg">${[['wrong', 'Falladas'], ['flag', 'Marcadas'], ['all', 'Todas']].map(([k, l]) => `<button aria-pressed="${filter === k}" data-f="${k}">${l}</button>`).join('')}</div></div>
      <div style="display:grid;gap:12px;margin-top:12px">${items.map(({ x, i, q }) => { const ch = m.resp[x.id]; return `<div class="card" style="background:var(--sunk)"><div class="spread"><div class="row"><b>#${i + 1}</b>${codeChip(q.code)}${!x.scored ? '<span class="chip">sin puntaje</span>' : ''}${m.flags[x.id] ? '<span class="chip">⚑</span>' : ''}</div><button class="btn sm" data-open="${q.id}">Detalle</button></div><p style="margin:8px 0;white-space:pre-line">${esc(q.stem)}</p>
        <p style="font-size:13.5px">${ch === undefined ? '<span class="pill warn">Sin responder</span>' : ch === q.answer ? '<span class="pill ok">Correcta</span>' : `<span class="pill risk">Tu respuesta: ${LETTERS[ch]}. ${esc(q.choices[ch])}</span>`} &nbsp;→ <b>${LETTERS[q.answer]}. ${esc(q.choices[q.answer])}</b></p>
        <p class="muted" style="font-size:13.5px;margin-top:6px">${esc(q.why_es)}${ch !== undefined && ch !== q.answer && q.distractors_es?.[ch] ? ' · ' + esc(q.distractors_es[ch]) : ''}</p></div>`; }).join('') || '<div class="empty">Nada en este filtro.</div>'}</div></div>
    </div></div>`;
    main.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { filter = b.dataset.f; draw(); }));
    main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  };
  draw();
}

export function render(main, name, args) {
  if (args[0] === 'run') return runView(main);
  if (args[0] === 'res') return resultView(main, args[1]);
  if (args[0] && KINDS[args[0]]) { if (!active() || confirm('Tienes un simulacro en curso. ¿Abandonarlo y empezar otro?')) { for (const m of S.mocks) if (m.status === 'active') m.status = 'abandoned'; start(args[0]); } else location.hash = '#/simulacro'; return; }
  const done = S.mocks.filter((m) => m.status === 'done').sort((a, b) => b.finished - a.finished);
  const full = done.filter((m) => m.kind === 'full');
  const goal = S.settings.mocksGoal, d = daysTo(S.settings.examDate), act = active();
  const best = full.length ? Math.max(...full.map((m) => m.score)) : 0, lastFull = full[0];
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">Simulacros</div><h1>${full.length} de ${goal} simulacros completos</h1><p class="lede">Sentarse 105 minutos sin ayuda es una habilidad aparte de saber: se entrena. ${d > 0 ? `Te quedan ${d} días. Los completos van en las últimas cuatro semanas, uno por semana, con preguntas apartadas que no salen en la práctica.` : ''}</p></div></div>
    <div class="bar" style="--c:var(--brand);height:12px"><span style="width:${Math.min(100, (full.length / goal) * 100)}%"></span></div>
    ${act ? `<div class="card" style="border-left:4px solid var(--brand)"><div class="spread"><div><h2>Tienes un ${esc(act.label.toLowerCase())} en curso</h2><p class="muted">${Object.keys(act.resp).length}/${act.qs.length} respondidas · ${fmtMin(act.remaining)} restantes</p></div><a class="btn brand" href="#/simulacro/run">Retomar →</a></div></div>` : ''}
    <div class="modes">${Object.entries(KINDS).map(([k, x]) => `<a class="mode" href="#/simulacro/${k}" style="--c:${k === 'full' ? 'var(--brand)' : k === 'half' ? 'var(--s2)' : 'var(--s1)'};text-decoration:none;color:inherit"><span class="ic">⏱</span><h3>${x.label}</h3><p>${x.d}</p></a>`).join('')}</div>
    <div class="grid3"><div class="kpi"><b>${lastFull ? Math.round(lastFull.score * 100) : '—'}</b><span>Último completo</span></div><div class="kpi"><b>${full.length ? Math.round(best * 100) : '—'}</b><span>Mejor completo</span></div><div class="kpi"><b>${lastFull ? esc(verdictFor(lastFull.score).text) : '—'}</b><span>Recomendación</span><small>≥80 mantener · 70–79 mantener y enfocar · &lt;70 rehacer plan</small></div></div>
    <div class="card"><h2>Historial</h2>${done.length ? `<table class="tbl" style="margin-top:8px"><tr><th>Fecha</th><th>Tipo</th><th>Resultado</th><th>Por sección</th><th></th></tr>${done.map((m) => `<tr class="click" data-res="${m.id}"><td>${fmtDate(m.finished, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(m.label)}${m.counts ? ' ✓' : ''}</td><td><b class="num" style="color:${m.score >= .7 ? 'var(--ok)' : 'var(--risk)'}">${Math.round(m.score * 100)}</b> <span class="muted">${m.right}/${m.total}</span></td><td class="num" style="font-size:12px">${[1, 2, 3, 4].map((s) => (m.bySec[s] ? `${s}:${Math.round((m.bySec[s].r / m.bySec[s].n) * 100)}` : '')).filter(Boolean).join(' · ')}</td><td>→</td></tr>`).join('')}</table>` : '<div class="empty" style="margin-top:10px">Todavía no hay simulacros. Empieza con un mini para calentar.</div>'}</div>
    ${S.baseline ? `<div class="card"><h2>Antes de la app</h2><p class="muted" style="font-size:13px">Tus simulacros en papel. Son historial: no cuentan como simulacros de aquí.</p><div class="row" style="margin-top:10px;gap:18px">${S.baseline.exams.map((x) => `<div class="kpi"><b>${Math.round((x.right / x.total) * 100)}%</b><span>Examen ${x.n}</span><small>${x.right} de ${x.total}</small></div>`).join('')}</div></div>` : ''}
    <div class="card spread"><div><h2>La prueba oficial de FINRA</h2><p class="muted">75 preguntas gratis, escritas por quien hace el examen. Es la mejor muestra del estilo. Úsala una vez, unos diez días antes.</p></div><a class="btn" href="https://www.finra.org/registration-exams-ce/qualification-exams/securities-industry-essentials-exam/practice-test" target="_blank" rel="noopener">Abrir en FINRA ↗</a></div>
    <div class="card"><h2>Técnica de examen</h2><div class="grid2" style="margin-top:10px;font-size:14px">
      <div><b>Lee la última línea primero.</b> Saber qué te preguntan antes del escenario evita releer.</div>
      <div><b>Subraya EXCEPT / NOT.</b> En esas, busca la única opción FALSA. La app las resalta en amarillo.</div>
      <div><b>Romanos: elimina por una.</b> Si sabes que II es falsa, tacha toda opción que la incluya.</div>
      <div><b>No te quedes atorado.</b> Marca, sigue, vuelve. 1.3 minutos por pregunta te dejan ~10 de sobra.</div>
      <div><b>La cifra vieja es trampa.</b> T+2, $100 en regalos: el examen pone el valor anterior como distractor.</div>
      <div><b>"Best" y "most":</b> varias pueden ser ciertas; elige la que responde a la pregunta exacta.</div></div></div>
  </div></div>`;
  main.querySelectorAll('[data-res]').forEach((r) => (r.onclick = () => (location.hash = '#/simulacro/res/' + r.dataset.res)));
}
