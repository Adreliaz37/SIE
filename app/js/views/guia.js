/* The home: one button, "Empezar lo de hoy", and under it three facts: hours of the week, last percentage and days to the
   exam. Everything else is on the second screen (#/mas). #/guia/diario is the diary. */
import { bird, fireSays } from '../fenix.js';
import { esc, S, dayKey, fmtDate, parseDay, daysTo, absence, errors } from '../core.js';
import { P, session, tonight, wk, lastScore, lunchDone, merged, HAND, askedToday, goalOf, openTanda, readOn } from '../today.js';
import { closing, full } from '../cierre.mjs';
import { offer } from '../avisos.js';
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
  const k = dayKey(), left = daysTo(S.settings.examDate), m = mission(), mock = S.mocks.filter((x) => x.status === 'active' && x.kind === 'full').sort((a, b) => b.started - a.started)[0], hour = new Date().getHours(), x = P.examPlace(S);
  if (left < 0) return { href: '#/ajustes', title: 'Tu fecha de examen ya pasó.', why: 'Pon la nueva y el plan se acomoda.', btn: 'Cambiar la fecha' };
  if (left === 0) return { title: x.at ? `Hoy, ${x.at}` : 'Hoy es el examen.', ...(x.map ? { href: x.map, btn: 'Cómo llegar', alt: ['#/plan', 'Ver mi cita'], out: true } : {}), why: (x.arrive ? `Llega ${x.arrive}` : 'Llega 30 minutos antes') + ', con tu identificación oficial vigente. Deja reloj, joyas y celular. Lee cada pregunta completa. Ya hiciste el trabajo.' };
  if (mock) { const t = mock.endsAt ? mock.endsAt - Date.now() : mock.remaining; return { href: '#/simulacro/run', title: t > 0 ? 'Tienes un examen a medias.' : 'Se acabó el tiempo de tu examen.', why: `Llevas ${Object.keys(mock.resp).length} de ${mock.qs.length}. ${t > 0 ? `Quedan ${Math.max(1, Math.round(t / 60000))} minutos y el reloj sigue.` : 'Ábrelo para ver tu resultado.'}`, btn: t > 0 ? 'Seguir el examen' : 'Ver el resultado' }; }
  if (k < P.START) return { href: '#/plan', title: 'Tu plan empieza mañana.', why: 'Primer bloque: tu comida. Primer concepto: common stock.', btn: 'Ver el calendario' };
  if (P.isRest(k)) return { title: 'Hoy es de tu familia.', why: `No hay nada pendiente.${left > 1 ? ' Mañana seguimos en tu comida.' : ''}`, alt: S.reflections[k] ? null : ['#/semana', 'Cerrar mi semana, si quieres'] };
  if (absence() >= 2 && !P.fullMocks(S).some((x) => P.localDay(x.finished) === k)) return { href: '#/practicar/cinco', title: 'Cuatro preguntas y ya volviste.', why: 'Cinco minutos. Luego decides si sigues.' };
  const w = wk();
  if (!m.b) {
return { ...closing(S, dayKey()), won: true, href: '#/guia/diario', btn: 'Ver lo que hice hoy', alt: ['#/camino', 'Unas cartas, si quieres'] };
  }
  const B = P.BLOCKS[m.b], s = session(m.b), c = P.CONCEPT.get(s?.c) || tonight(), href = `#/bloque/${m.b}`;
  const other = P.blocksOf(S, k).find((b) => b !== 'comida'), late = m.b === 'comida' && other && hour >= 14;
  // the evening is done and lunch is not: the good word first, and lunch for whoever still wants it
  if (m.b === 'comida' && other && session(other)?.fin) return { ...closing(S, k), won: true, href, btn: m.done ? 'Terminar la comida' : 'Recuperar la comida', alt: ['#/guia/diario', 'Ver lo que hice hoy'] };
  if (full(S, dayKey()) && m.b !== 'examen' && (m.b !== 'comida' || P.blocksOf(S, k).length === 1)) return { ...closing(S, dayKey()), won: true, href: '#/guia/diario', btn: 'Ver lo que hice hoy', alt: [href, `Queda abierto: ${m.now ? m.now.title : B.title}`] };
  // between lunch and six: nothing to sit down for; the cards are for the way home
  if (m.b === 'casa' && !m.done && hour < 17 && lunchDone()) return { href: '#/camino', title: 'Comida, lista.', why: `Sigue a las 6${c ? `: ${c.title}` : ''}. En el camino, juega con tus cartas.`, btn: 'Cartas para el camino', alt: [href, 'Prefiero empezar ya lo de la tarde'] };
  if (m.b === 'casa' && merged()) {
    const cards = S.days[k]?.cards || 0, t = Math.ceil((Math.max(18 * 60, hour * 60 + new Date().getMinutes()) + m.steps.filter((x) => !x.done && !x.locked).reduce((a, x) => a + x.min, 0)) / 15) * 15, end = `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`;
    if (!m.done && hour < 18 && cards < HAND) return { href: '#/camino', title: 'Tu comida se va contigo.', why: `Una parte en cartas, en el camino. Lo demás ya está en tu casa: acabas como a las ${end}.`, btn: 'Cartas para el camino', alt: [href, 'Ya llegué, empezar'] };
    return { href, title: m.now ? `${m.now.title}.` : 'En casa.', why: `Tu comida ya va incluida: te quedan ${m.steps.filter((x) => !x.done && !x.locked).length} pasos y acabas como a las ${end}. Si te cansas, para: lo hecho queda guardado.`, btn: m.done ? 'Seguir' : 'Empezar lo de hoy' };
  }
  if (m.now?.id === 'revisar-examen') return { href, title: 'Revisa tu examen.', why: 'Primero lo que fallaste estando seguro. 15 min.' };
  if (m.now?.id.startsWith('segunda-')) return { href, title: `${m.now.title}.`, why: `Pasaron tres días: otro 9 de 10 y queda dominado.${c ? ` Después, ${c.title}.` : ''}` };
  if (m.now?.href === '#/simulacro/externo') return { href, title: `${m.now.title}.`, why: m.now.why };
  const n = m.now?.id === 'tema' && s?.qs?.tema ? S.answers.filter((a) => a.k === `${s.id}-tema`).length : 0;
  if (n) return { href, title: 'Sigue tus preguntas.', why: `Vas en la ${Math.min(n + 1, s.qs.tema.length)} de ${s.qs.tema.length}.`, btn: 'Seguir' };
  const title = m.b === 'comida' ? (m.done ? 'Sigue tu bloque de comida.' : late ? 'Tu comida todavía cabe.' : hour >= 10 ? '¿Ya estás en tu comida?' : 'Tu bloque de comida.') : m.b === 'casa' ? (c ? c.title : 'Preguntas mezcladas') : m.b === 'examen' ? 'Examen de 80 preguntas.' : m.b === 'finde' ? 'Un mini nuevo y tus errores.' : B.title + '.';
  const why = m.b === 'comida' ? `${m.steps.some((x) => x.id === 'errores' && !x.done) ? '5 errores y ' : ''}25 preguntas de ${w.n === 6 ? 'todo' : w.title}. ${B.min}\u00a0min.` : m.b === 'casa' ? `El concepto de hoy: leerlo, subir la escalera y sacar 9 de 10. ${B.min}\u00a0min.` : m.b === 'examen' ? `105 minutos sin pausas y 15 para revisar.${w.aim ? ` Meta: ${w.aimText}.` : ' Es tu punto de partida.'}` : m.b === 'ligero' ? `20 minutos y descansa. Deja lista tu identificación oficial y tu ruta.${x.arrive ? ` Mañana llegas ${x.arrive}` : ''}` : `${B.kind}. ${B.min} min.`;
  if (late && !session(other)?.fin) return { href, title, why: `${why} Hazlo ahora, o desde las 5 se suma al camino y a tu casa.`, btn: m.done ? 'Seguir con la comida' : 'Ponerme al día' };
  return { href, title, why };
}

/* The day at a glance: lunch, the way home, the evening. */
function dayStrip() {
  const k = dayKey(), bs = P.blocksOf(S, k); if (!bs.length || daysTo(S.settings.examDate) < 0 || k < P.START) return '';
  const now = mission().b, cards = S.days[k]?.cards || 0, NAME = { comida: 'Comida', casa: 'Casa', examen: 'Examen', finde: 'Repaso', cierre: 'Errores', ligero: 'Repaso ligero' };
  const cell = (b) => { const done = b === 'comida' ? lunchDone() : !!session(b)?.fin; return `<a class="${done ? 'ok' : b === now ? 'now' : ''}" href="#/bloque/${b}"><b>${done ? '✓ ' : ''}${NAME[b]}</b><span>${b === 'comida' && !done && bs.length > 1 && new Date().getHours() >= 14 ? (merged() ? 'en tu casa' : 'pendiente') : b === 'casa' && merged() && !done ? 'con tu comida' : P.whenOf(k, b)}</span></a>`; };
  const road = `<a class="${cards >= 20 ? 'ok' : ''}" href="#/camino"><b>${cards >= 20 ? '✓ ' : ''}Camino</b><span>${cards ? `${cards} cartas` : 'cartas'}</span></a>`;
  return `<nav class="day" aria-label="Tu día">${[cell(bs[0]), road, ...bs.slice(1).map(cell)].join('')}</nav>`;
}

/* The questions of the day, added up from anywhere, and the door to write down what was read on paper. */
function dayCount() {
  const k = dayKey(), left = daysTo(S.settings.examDate); if (left < 1 || k < P.START || P.isRest(k)) return '';
  const n = askedToday(), { goal, floor } = goalOf(), open = openTanda(), read = readOn(k);
  return `<div class="hm-q"><a href="#/practicar/tanda"><b>${n} de ${goal} preguntas</b><span>${open ? `Sigue tu tanda: faltan ${open.left.length}` : n >= goal ? '✓ Meta de hoy' : n >= floor ? '✓ Mínimo de hoy. Otra de 10' : 'Una tanda de 10, donde estés'}</span><i style="width:${Math.min(100, (n / goal) * 100)}%"></i></a><a href="#/lectura"><b>${read ? `${read} min` : 'Leí'}</b><span>${read ? 'de libro hoy' : 'anotar libro'}</span></a></div>`;
}

export function render(main, name, args) {
  const tab = args[0] === 'diario' ? 'diario' : 'hoy', head = `<div class="eyebrow">${fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>`;
  if (tab === 'diario') {
    const al = alerts().slice(0, 4);
    main.innerHTML = `<div class="view"><div class="wrap narrow guide"><div><a class="btn sm ghost vback" href="#/guia">← Inicio</a></div>${week()}
      ${al.length ? `<div class="card"><h2>Qué reforzar</h2><div class="alerts">${al.map((a) => `<a class="alert ${a.tone}" href="${a.href}"><span class="aic">${a.ic}</span><div><b>${esc(a.title)}</b><small>${esc(a.body)}</small></div><span class="acta">${esc(a.cta)} →</span></a>`).join('')}</div></div>` : ''}
      <div class="card"><h2>Tu diario</h2>${diary()}</div></div></div>`; return;
  }
  const c = card(), w = P.week(S, dayKey()), last = lastScore(), left = daysTo(S.settings.examDate), d = P.decision(S, dayKey()), free = P.freeNote(S, dayKey()), x = P.examPlace(S);
  main.innerHTML = `<div class="view"><div class="wrap guide home"><div class="hm-day">${head}${dayStrip()}${dayCount()}</div>${offer() ? '<a class="av-offer only-m" href="#/avisos"><span><b>Activa tus avisos.</b> Te recuerdo conceptos y tu hora.</span><span aria-hidden="true">→</span></a>' : ''}
    <section class="hm fx${c.won ? ' won' : ''}"><div class="fx-net" id="fx" aria-hidden="true"></div><div class="hm-t"><a class="hm-f" href="#/conceptos"><i></i>Tu fuego: ${fireSays()}</a><h1>${esc(c.title)}</h1>${c.fact ? `<p class="hm-fact">${esc(c.fact)}</p>` : ''}<p>${esc(c.why)}</p>${c.href ? `<a class="btn hm-go" href="${esc(c.href)}"${c.out ? ' target="_blank" rel="noopener noreferrer"' : ''}>${c.btn || 'Empezar lo de hoy'}</a>${c.alt ? '' : '<button class="an-open hm-an">Me cuesta empezar</button>'}` : ''}${c.alt ? `<a class="hm-an" href="${c.alt[0]}">${esc(c.alt[1])}</a>` : ''}</div></section>
    ${d && d.do !== 'sigue' && left > 0 ? `<a class="hm-note" href="#/semana">${esc(d.text)}</a>` : ''}
    ${free ? `<a class="hm-note" href="#/plan">${esc(free)}</a>` : ''}
    <div class="trio">
      <a href="#/horas"><b>${(w.min / 60).toFixed(1).replace(/\.0$/, '')}<small> de ${(w.goal / 60).toFixed(1).replace(/\.0$/, '')} h</small></b><span>esta semana</span></a>
      <a href="${last ? `#/simulacro/res/${last.id}` : '#/simulacro'}"><b>${last ? pct(last.score) : '0'}</b><span>${last ? 'última práctica' : 'exámenes de práctica'}</span></a>
      <a href="#/plan"><b>${Math.max(0, left)}<small> ${left === 1 ? 'día' : 'días'}</small></b><span>${S.settings.examSet ? 'examen' : 'fecha meta'}: ${fmtDate(parseDay(S.settings.examDate), { day: 'numeric', month: 'short' })}${x.at ? `, ${x.at.replace(/ /g, '\u00a0')}` : ''}</span></a>
    </div>
    <p class="hm-links"><a class="hm-more" href="#/ideas">Ideas de hoy</a><a class="hm-more" href="#/mas">Libros, reflexiones y lo demás</a></p><p class="lema"><b lang="la">Ubi calco, ignis renascitur.</b>Donde piso, renace el fuego.</p></div></div>`;
  return bird(main.querySelector('#fx'), { ready: (fx) => c.won && fx.flare(), shift: () => (innerWidth > 760 ? 0.22 : 0), zoom: () => (innerWidth > 760 ? 0.9 : 0.76), rise: () => (innerWidth > 900 && innerWidth > innerHeight ? 0.22 : innerWidth > 760 ? 0 : -1.1) });
}
