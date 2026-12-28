/* Tu guía: the home. One button ("Empezar ya") that opens what suits you best right now. Under it, today's minutes and how
   far you are. The steps of the day and everything else stay folded. After two or more days away it only offers five
   minutes: nothing about what fell behind. */
import { esc, S, dayKey, fmtDate, daysTo, hoursStatus, streak, absence, minutesOn } from '../core.js';
import { refresh, dailyReading, readingCard } from '../coach.js';
import { mission, alerts, yesterday, greeting, daySummary, postpone } from '../guide.js';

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

const h1 = (sec) => (sec / 3600).toFixed(1).replace(/\.0$/, '');

export function render(main, name, args) {
  const tab = args[0] === 'diario' ? 'diario' : 'hoy';
  const m = mission(), now = m.now, left = daysTo(S.settings.examDate), away = absence();
  const st = hoursStatus(), min = minutesOn(), goal = S.settings.dayMin, ideal = S.settings.dayIdeal;
  const mock = S.mocks.filter((x) => x.status === 'active').sort((a, b) => b.started - a.started)[0];
  const back = away >= 2 && !args.includes('completo');
  const head = `<div class="ghead"><div><div class="eyebrow">${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>${back ? 'Qué bueno verte.' : esc(greeting(m))}</h1></div>
      <div class="seg"><a href="#/guia" class="${tab === 'hoy' ? 'on' : ''}">Hoy</a><a href="#/guia/diario" class="${tab === 'diario' ? 'on' : ''}">Diario</a></div></div>`;
  if (tab === 'diario') { main.innerHTML = `<div class="view"><div class="wrap guide">${head}<div class="card"><h2>Tu diario</h2>${diary()}</div></div></div>`; return; }

  const card = back
    ? { href: '#/practicar/cinco', eyebrow: '5 minutos', title: 'Cuatro preguntas y ya.', why: 'Con eso basta para volver. Si luego quieres más, aquí sigue.', btn: 'Empezar ya' }
    : left < 0 ? { href: '#/ajustes', eyebrow: '', title: 'Tu fecha de examen ya pasó.', why: 'Pon la nueva y tu plan se rehace solo.', btn: 'Cambiar la fecha' }
    : mock ? { href: '#/simulacro/run', eyebrow: `Quedan ${Math.max(1, Math.round(mock.remaining / 60000))} min`, title: 'Retoma tu simulacro.', why: `Llevas ${Object.keys(mock.resp).length} de ${mock.qs.length} respondidas. Está donde lo dejaste.`, btn: 'Continuar' }
    : now ? { href: now.href, eyebrow: now.time || '', title: now.title, why: now.why || '', btn: m.done || (now.prog && !now.prog.startsWith('0')) ? 'Continuar' : 'Empezar ya' }
      : { href: '#/practicar/inteligente', eyebrow: 'Extra', title: 'Hoy ya hiciste lo que tocaba.', why: 'Lo que hagas ahora es ganancia: preguntas mezcladas, a tu nivel.', btn: 'Seguir un poco más' };
  const more = back ? '' : (() => {
    const al = alerts().slice(0, 3), y = yesterday();
    return `<details class="card gmore"><summary>Ver el plan de hoy <span class="pill ${m.done === m.total ? 'ok' : 'soft'}">${m.done}/${m.total}</span></summary>
        <ol class="steps">${m.steps.map((s) => `<li class="${s.done ? 'done' : s === now ? 'now' : ''}${s.locked ? ' locked' : ''}"><a href="${s.href}"><span class="sck">${s.done ? '✓' : s.i + 1}</span><div><b>${esc(s.title)}</b><small>${s.done ? 'Hecho' : s.locked ? 'Después del simulacro' : esc(s.why || '')}</small></div><span class="sprog">${esc(s.prog || s.time || '')}</span></a></li>`).join('')}</ol>
        ${week()}</details>
      <details class="card gmore"><summary>Qué reforzar y qué hiciste</summary>
        ${y ? `<p class="muted" style="margin-top:12px">${y.when}: ${y.items.map((x) => esc(x.text)).join(' · ') || `${y.min} min de estudio`}.</p>` : ''}
        ${al.length ? `<div class="alerts">${al.map((a) => `<a class="alert ${a.tone}" href="${a.href}"><span class="aic">${a.ic}</span><div><b>${esc(a.title)}</b><small>${esc(a.body)}</small></div><span class="acta">${esc(a.cta)} →</span></a>`).join('')}</div>` : '<p class="muted" style="margin-top:12px">Nada urgente.</p>'}</details>`;
  })();

  main.innerHTML = `<div class="view"><div class="wrap guide home">${head}
    <a class="nowcard go" href="${card.href}">
      ${card.eyebrow ? `<div class="eyebrow">${esc(card.eyebrow)}</div>` : ''}
      <div><h2>${esc(card.title)}</h2><p>${esc(card.why)}</p></div>
      <span class="btn lg nowbtn">${card.btn} →</span></a>
    ${back ? '<a class="btn ghost under" href="#/guia/completo">Prefiero la sesión completa</a>' : now && !mock && left >= 0 && m.steps.filter((s) => !s.done && !s.locked).length > 1 ? '<button class="btn ghost under" id="later">Ahora no puedo con esto: dame otra cosa</button>' : ''}
    <div id="reading">${back ? '' : readingCard()}</div>
    <a class="card today" href="#/horas"><div class="spread"><b>Hoy: ${min} de ${goal} min</b><span class="muted">${min >= goal ? `✓ mínimo cumplido · ideal ${ideal}` : `ideal ${ideal}`}</span></div>
      <div class="bar" style="--c:${min >= goal ? 'var(--ok)' : 'var(--brand)'}"><span style="width:${Math.min(100, (min / Math.max(1, goal)) * 100)}%"></span></div></a>
    ${back ? '' : '<a class="card wd-home" href="#/mundo"><span><b>El mundo real</b><small>Una noticia de hoy y el caso que la explica</small></span><span>→</span></a>'}
    <div class="trio">
      <a href="#/horas"><b>${h1(st.total)}</b><span>de ${st.goal} horas</span></a>
      <a href="#/progreso"><b>${streak()}</b><span>${streak() === 1 ? 'día' : 'días'} de racha</span></a>
      <a href="#/plan"><b>${Math.max(0, left)}</b><span>días al examen</span></a>
    </div>
    ${more}
  </div></div>`;
  if (!back) refresh().then(dailyReading).then(() => { const el = main.querySelector('#reading'); if (el) el.innerHTML = readingCard(); });
  main.querySelector('#later')?.addEventListener('click', () => { postpone(now.i); render(main, name, args); });
}
