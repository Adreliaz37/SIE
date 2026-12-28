/* The home: one button, "Empezar lo de hoy", and under it three facts: hours of the week, last percentage and days to the
   exam. Everything else is on the second screen (#/mas). #/guia/diario is the diary. */
import { esc, S, dayKey, fmtDate, daysTo, absence, errors } from '../core.js';
import { P, session, tonight, wk, lastScore } from '../today.js';
import { mission, alerts, daySummary } from '../guide.js';

const { dow } = P;

function diary() {
  const out = [];
  for (let i = 0; i < 21; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const s = daySummary(dayKey(d));
    if (s.empty && i) continue;
    out.push(`<div class="dday"><div class="ddate"><b>${i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : fmtDate(d, { weekday: 'short', day: 'numeric' })}</b>${s.steps ? `<span class="pill ${s.stepsDone === s.steps ? 'ok' : s.stepsDone ? 'warn' : 'soft'}">${s.stepsDone}/${s.steps} bloques</span>` : ''}${s.min ? `<small class="muted">${s.min} min</small>` : ''}</div>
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
    cells.push(`<div class="wk ${st}${i === 0 ? ' is-today' : ''}" title="${s.n} preguntas${s.steps ? ` · ${s.stepsDone}/${s.steps} bloques` : ''}"><span>${fmtDate(d, { weekday: 'narrow' })}</span><i>${st === 'full' ? '✓' : st === 'part' ? '•' : ''}</i></div>`);
  }
  return `<div class="week"><div class="eyebrow">Tus últimos 7 días</div><div class="wkrow">${cells.join('')}</div></div>`;
}

const pct = (x) => `${Math.round(x * 100)}%`;
function card() {
  const k = dayKey(), left = daysTo(S.settings.examDate), m = mission(), mock = S.mocks.filter((x) => x.status === 'active' && x.kind === 'full').sort((a, b) => b.started - a.started)[0], hour = new Date().getHours();
  if (left < 0) return { href: '#/ajustes', title: 'Tu fecha de examen ya pasó.', why: 'Pon la nueva y el plan se acomoda.', btn: 'Cambiar la fecha' };
  if (left === 0) return { href: '#/errores', title: 'Hoy es el examen.', why: 'Ya hiciste el trabajo. Lee cada pregunta completa.', btn: 'Ver mis errores' };
  if (mock) return { href: '#/simulacro/run', title: 'Tienes un examen a medias.', why: `Llevas ${Object.keys(mock.resp).length} de ${mock.qs.length}. Quedan ${Math.max(1, Math.round(mock.remaining / 60000))} minutos.` };
  if (k < P.START) return { href: '#/plan', title: 'Tu plan empieza mañana.', why: 'Primer bloque: tu comida. Primer concepto: common stock.', btn: 'Ver el calendario' };
  if (absence() >= 2 && !P.fullMocks(S).some((x) => P.localDay(x.finished) === k)) return { href: '#/practicar/cinco', title: 'Cuatro preguntas y ya volviste.', why: 'Cinco minutos. Luego decides si sigues.' };
  if (!m.b) { const n = dow(k) === 0 && !S.reflections[k]; return n ? { href: '#/semana', title: 'Cierra tu semana.', why: 'Tu resumen y tres preguntas para ti.', btn: 'Ver mi semana' } : { href: '#/practicar/inteligente', title: 'Lo de hoy está hecho.', why: 'Descansa. Si quieres más, hay preguntas mezcladas.', btn: 'Seguir un poco' }; }
  const B = P.BLOCKS[m.b], c = P.CONCEPT.get(session(m.b)?.c) || tonight(), going = m.done > 0, w = wk();
  const title = m.b === 'comida' ? (going ? 'Sigue tu bloque de comida.' : hour >= 10 && hour < 15 ? '¿Ya estás en tu comida?' : 'Tu bloque de comida.') : m.b === 'casa' ? (c ? c.title : 'Preguntas mezcladas') : m.b === 'examen' ? 'Examen de 80 preguntas.' : m.b === 'finde' ? 'Minis nuevos y tus errores.' : B.title + '.';
  const why = m.b === 'comida' ? `${errors().length ? '5 errores y ' : ''}25 preguntas de ${w.n === 6 ? 'todo' : w.title}. ${B.min} min.` : m.b === 'casa' ? `El concepto de hoy: leerlo, subir la escalera y sacar 9 de 10. ${B.min} min.` : m.b === 'examen' ? `105 minutos sin pausas y 45 para revisar.${w.aim ? ` Meta: ${w.aimText}.` : ' Es tu punto de partida.'}` : `${B.kind}. ${B.min} min.`;
  return { href: `#/bloque/${m.b}`, title, why, going, other: m.b === 'comida' && P.blocksOf(S, k).includes('casa') ? 'casa' : null };
}

export function render(main, name, args) {
  const tab = args[0] === 'diario' ? 'diario' : 'hoy', head = `<div class="eyebrow">${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>`;
  if (tab === 'diario') {
    const al = alerts().slice(0, 4);
    main.innerHTML = `<div class="view"><div class="wrap narrow guide"><div><a class="btn sm ghost" href="#/guia">← Inicio</a></div>${week()}
      ${al.length ? `<div class="card"><h2>Qué reforzar</h2><div class="alerts">${al.map((a) => `<a class="alert ${a.tone}" href="${a.href}"><span class="aic">${a.ic}</span><div><b>${esc(a.title)}</b><small>${esc(a.body)}</small></div><span class="acta">${esc(a.cta)} →</span></a>`).join('')}</div></div>` : ''}
      <div class="card"><h2>Tu diario</h2>${diary()}</div></div></div>`; return;
  }
  const c = card(), w = P.week(S, dayKey()), last = lastScore(), left = daysTo(S.settings.examDate), d = P.decision(S, dayKey());
  main.innerHTML = `<div class="view"><div class="wrap guide home">${head}
    <section class="hm"><h1>${esc(c.title)}</h1><p>${esc(c.why)}</p><a class="btn brand hm-go" href="${c.href}">${c.btn || 'Empezar lo de hoy'}</a>
      ${c.other ? `<a class="hm-alt" href="#/bloque/${c.other}">Ya llegué a casa</a>` : ''}</section>
    ${d && d.do !== 'sigue' ? `<a class="hm-note" href="#/semana">${esc(d.text)}</a>` : ''}
    <div class="trio">
      <a href="#/horas"><b>${(w.min / 60).toFixed(1).replace(/\.0$/, '')}<small> de ${(w.goal / 60).toFixed(1).replace(/\.0$/, '')} h</small></b><span>esta semana</span></a>
      <a href="${last ? `#/simulacro/res/${last.id}` : '#/simulacro'}"><b>${last ? pct(last.score) : '—'}</b><span>${last ? 'último examen' : 'sin examen aún'}</span></a>
      <a href="#/plan"><b>${Math.max(0, left)}</b><span>${left === 1 ? 'día' : 'días'} al examen</span></a>
    </div>
    <a class="hm-more" href="#/mas">Libros, reflexiones y lo demás</a></div></div>`;
}
