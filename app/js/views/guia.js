/* Tu guía: the home. One thing to look at first ("ahora toca"), the steps of the day, where you fell behind, what you did
   yesterday, and the diary. Everything else in the app is material the guide sends you to. */
import { esc, S, dayKey, fmtDate, parseDay, daysTo, bookProgress, readiness } from '../core.js';
import { mission, alerts, yesterday, greeting, reading, daySummary, postpone } from '../guide.js';
import { pickQuote } from '../motivation.js';

function diary() {
  const out = [];
  for (let i = 0; i < 21; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const s = daySummary(dayKey(d));
    if (s.empty && i) continue;
    out.push(`<div class="dday"><div class="ddate"><b>${i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : fmtDate(d, { weekday: 'short', day: 'numeric' })}</b>${s.steps ? `<span class="pill ${s.stepsDone === s.steps ? 'ok' : s.stepsDone ? 'warn' : 'soft'}">${s.stepsDone}/${s.steps} pasos</span>` : ''}${s.min ? `<small class="muted">${s.min} min</small>` : ''}</div>
      <ul>${s.items.length ? s.items.map((x) => `<li><span>${x.ic}</span>${esc(x.text)}</li>`).join('') : '<li class="muted">Todavía nada hoy.</li>'}</ul></div>`);
  }
  return out.join('') || '<div class="empty">Tu diario empieza hoy: cada lectura, pregunta y simulacro queda aquí.</div>';
}

function week() {
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const s = daySummary(dayKey(d));
    const st = s.steps && s.stepsDone === s.steps ? 'full' : s.stepsDone || s.n ? 'part' : i === 0 ? 'today' : 'none';
    cells.push(`<div class="wk ${st}${i === 0 ? ' is-today' : ''}" title="${s.n} preguntas${s.steps ? ` · ${s.stepsDone}/${s.steps} pasos` : ''}"><span>${fmtDate(d, { weekday: 'narrow' })}</span><i>${st === 'full' ? '✓' : st === 'part' ? '•' : ''}</i></div>`);
  }
  return `<div class="week"><div class="eyebrow">Tus últimos 7 días</div><div class="wkrow">${cells.join('')}</div></div>`;
}

export function render(main, name, args) {
  const tab = args[0] === 'diario' ? 'diario' : 'hoy';
  const m = mission(), al = alerts().slice(0, 3), y = yesterday(), r = reading(), bk = bookProgress(), rd = readiness(), left = daysTo(S.settings.examDate);
  const now = m.now;
  const nextRead = r.next[0];
  const ypara = y ? `<p>${y.when}${y.gap ? ` (después de ${y.gap} día${y.gap > 1 ? 's' : ''} sin estudiar)` : ''}: ${y.items.map((x) => esc(x.text.charAt(0).toLowerCase() + x.text.slice(1))).join('; ')}.</p>
      ${y.best && y.worst && y.best.c !== y.worst.c ? `<p class="muted">Lo mejor: <b>${esc(y.best.c)}</b> (${Math.round(y.best.acc * 100)}%). Lo más flojo: <b>${esc(y.worst.c)}</b> (${Math.round(y.worst.acc * 100)}%)${m.steps.some((s) => s.code === y.worst.c) ? ', por eso hoy vuelve a salir' : ''}.</p>` : ''}`
    : '<p>Es tu primer día con la guía. Empieza por el paso 1: lo demás se acomoda solo con lo que hagas.</p>';

  main.innerHTML = `<div class="view"><div class="wrap guide">
    <div class="ghead"><div class="gtitle"><div class="dring" style="--p:${m.total ? (m.done / m.total) * 100 : 0}"><b>${m.done}/${m.total}</b></div><div><div class="eyebrow">Tu guía · ${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })} · faltan ${left} días</div><h1>${esc(greeting(m))}</h1></div></div>
      <div class="seg"><a href="#/guia" class="${tab === 'hoy' ? 'on' : ''}">Hoy</a><a href="#/guia/diario" class="${tab === 'diario' ? 'on' : ''}">Diario</a></div></div>
    ${tab === 'diario' ? `<div class="card"><h2>Tu diario</h2><p class="muted" style="font-size:13px;margin:4px 0 12px">Todo lo que haces queda registrado aquí y en el servidor.</p>${diary()}</div>` : `
    ${now ? `<a class="nowcard" href="${now.href}">
      <div class="eyebrow" style="color:inherit;opacity:.8">Ahora toca · paso ${now.i + 1} de ${m.total} · ${esc(now.time || '')}</div>
      <div class="nowt"><span class="nowic">${now.ic}</span><div><h2>${esc(now.title)}</h2><p>${esc(now.why || '')}</p></div></div>
      <span class="btn lg nowbtn">${now.prog && now.prog !== '0/' + now.n ? 'Continuar' : 'Empezar'} →</span></a>
      ${m.steps.filter((s) => !s.done && !s.locked).length > 1 ? '<div style="text-align:right;margin-top:-8px"><button class="btn sm ghost" id="later">Ahora no puedo: dame otro paso</button></div>' : ''}`
    : `<div class="nowcard done"><div class="eyebrow" style="color:inherit">Misión cumplida</div><div class="nowt"><span class="nowic">✓</span><div><h2>Hoy ya hiciste lo que tocaba.</h2><p>${esc(pickQuote('streak'))} Si quieres más: ${nextRead ? `adelanta la lectura de ${esc(nextRead)}` : 'una tanda en Para ti'}.</p></div></div><a class="btn lg nowbtn" href="${nextRead ? `#/tema/${nextRead}` : '#/parati'}">${nextRead ? 'Adelantar lectura' : 'Para ti'} →</a></div>`}
    <div class="ggrid">
      <div class="card"><div class="spread"><h2>El plan de hoy</h2><span class="pill ${m.done === m.total ? 'ok' : 'soft'}">${m.done}/${m.total}</span></div>
        <ol class="steps">${m.steps.map((s) => `<li class="${s.done ? 'done' : s === now ? 'now' : ''}${s.locked ? ' locked' : ''}"><a href="${s.href}"><span class="sck">${s.done ? '✓' : s.i + 1}</span><div><b>${esc(s.title)}</b><small>${s.done ? 'Hecho' : s.locked ? 'Después del simulacro' : esc(s.why || '')}</small></div><span class="sprog">${esc(s.prog || s.time || '')}</span></a></li>`).join('')}</ol>
        ${week()}
        <p class="muted" style="font-size:12px;margin-top:10px">El plan se arma al empezar el día con lo que llevas y no cambia en el día. Se marca solo conforme avanzas.</p></div>
      <div style="display:grid;gap:14px;align-content:start">
        <div class="card"><h2>${y ? esc(y.when) : 'Para empezar'}</h2><div class="yday">${ypara}</div><a class="muted" href="#/guia/diario" style="font-size:12.5px">Ver diario completo →</a></div>
        ${al.length ? `<div class="card"><h2>Ojo con esto</h2><div class="alerts">${al.map((a) => `<a class="alert ${a.tone}" href="${a.href}"><span class="aic">${a.ic}</span><div><b>${esc(a.title)}</b><small>${esc(a.body)}</small></div><span class="acta">${esc(a.cta)} →</span></a>`).join('')}</div></div>` : `<div class="card"><h2>Ojo con esto</h2><p class="muted" style="font-size:13.5px">Nada atrasado. Vas al día.</p></div>`}
      </div>
    </div>
    <div class="grid3">
      <a class="card mini" href="${nextRead ? `#/tema/${nextRead}` : '#/temario'}"><div class="eyebrow">Sigue leyendo</div><b>${nextRead ? esc(nextRead + ' · ' + (S.readPos[nextRead]?.f > 0.05 ? `vas en ${Math.round(S.readPos[nextRead].f * 100)}%` : 'capítulo siguiente')) : 'Libro leído completo'}</b><small class="muted">${r.read.length} de 23 capítulos leídos · ${r.perDay ? `${r.perDay} por día para acabar a tiempo` : '¡terminado!'}</small></a>
      <a class="card mini" href="#/progreso"><div class="eyebrow">Tu libro del SIE</div><b>Página ${bk.page} de 1000</b><div class="bar" style="--c:var(--brand)"><span style="width:${bk.p * 100}%"></span></div></a>
      <a class="card mini" href="#/hoy"><div class="eyebrow">Hoy sacarías</div><b>${rd.n >= 40 ? Math.round(rd.score * 100) : '—'}</b><small class="muted">${rd.n >= 40 ? 'Estimado, ponderado como el examen. Pasa con 70.' : `Responde ${40 - rd.n} preguntas más para estimarlo.`}</small></a>
    </div>`}
  </div></div>`;
  main.querySelector('#later')?.addEventListener('click', () => { postpone(now.i); render(main, name, args); });
}
