/* A block of study (#/bloque/<block>[/<step>]): what to do now, one button, and the rest of the steps in order. Opening it
   starts the session; it ends when every step is done or when you say so. */
import { esc, C, S, save, dayKey } from '../core.js';
import { CONCEPTS } from '../plan-data.mjs';
import { setPage } from './libros.js';
import { mountPlayer } from '../player.js';
import { reviewCard, wireReview, closeReview, byKey, toReview } from '../repaso.js';
import { overcame } from '../animo.js';
import { open, closed, steps, mark, finish, questionsOf, session, tonight, concept, P, backTo, wk, blockNow, merged } from '../today.js';
import { closing } from '../cierre.mjs';

const wrap = (html) => `<div class="view"><div class="wrap narrow bk">${html}</div></div>`;
const keyOf = (b, step) => `${P.sessionId(dayKey(), b)}-${step}`;
const minutes = (s) => Math.floor(Object.values(s?.sec || {}).reduce((a, x) => a + x, 0) / 60);

export function render(main, name, args) {
  const [b, step] = args;
  if (!P.BLOCKS[b] || !P.blocksOf(S, dayKey()).includes(b)) { location.replace('#/guia'); return; }
  open(b);
  const st = step && steps(b).find((x) => x.id === step);
  if (st) {
    if (step === 'leer') return paper(main, b);
    if (step === 'escalera') { location.replace(`#/concepto/${session(b).c || tonight()?.id}/1/${b}`); return; }
    if (step === 'prueba') { location.replace(`#/concepto/${session(b).c || tonight()?.id}/prueba/${b}`); return; }
    if (step === 'revisar') return reviewStep(main, b, step, 'tema');
    if (['errores', 'tema', 'dia'].includes(step)) return quiz(main, b, step);
  }
  if (b === 'comida' && merged()) { location.replace('#/bloque/casa'); return; } // from five on it lives in the evening
  home(main, b);
}

function home(main, b) {
  const all = steps(b), now = all.find((x) => !x.done && !x.locked), s = session(b);
  if (!s.fin && closed(all)) { s.fin = Date.now(); save(); } // the exams close their own steps
  const both = b === 'casa' && merged(), B = both ? { title: 'En casa, con tu comida', min: P.BLOCKS.casa.min + P.BLOCKS.comida.min } : P.BLOCKS[b], min = minutes(s) + (both ? minutes(session('comida')) : 0), wkd = P.week(S, dayKey()), going = now && s.qs?.[now.id] && S.answers.some((a) => a.k === keyOf(b, now.id)), more = b === (P.isWeekend(dayKey()) ? P.blocksOf(S, dayKey())[0] : 'casa') && wkd.extra;
  const end = !now && !blockNow() ? closing(S, dayKey()) : null;
  const passed = S.rounds.filter((r) => r.done && P.localDay(r.done) === dayKey()).map((r) => [r, P.standing(S, r.c)]).filter(([, st]) => st.state === 'dominado');
  main.innerHTML = wrap(`<div><a class="btn sm ghost vback" href="#/guia">← Inicio</a></div>
    <div class="bk-head"><div class="eyebrow">${B.title} · ${min} de ${B.min} min</div><h1>${now ? esc(now.title) : end ? esc(end.title) : 'Terminaste este bloque.'}</h1>${end ? `<p class="bk-fact">${esc(end.fact)}</p>` : ''}
      <p class="lede">${now ? esc(now.why) : end ? esc(end.why) : passed.length ? `Dominaste ${passed.map(([r]) => esc(P.CONCEPT.get(r.c).title)).join(' y ')}. Eso es lo que cuenta.` : 'Lo de hoy quedó registrado.'}</p>${!now && overcame() ? `<p class="an-line">${overcame()}</p>` : ''}</div>
    ${now ? `<a class="btn brand lg bk-go" href="${now.href}">${going ? 'Seguir' : `Empezar · ${now.min} min`}</a>` : `<a class="btn brand lg bk-go" href="#/guia">Volver al inicio</a>`}
    <ol class="steps">${all.map((x, i) => `<li class="${x.done ? 'done' : x === now ? 'now' : ''}${x.locked ? ' locked' : ''}"><${x.locked ? 'div class="stp" aria-disabled="true"' : `a class="stp" href="${x.href}"`}><span class="sck">${x.done ? '✓' : i + 1}</span><div><b>${esc(x.title)}</b></div><span class="sprog">${x.min} min</span></${x.locked ? 'div' : 'a'}></li>`).join('')}</ol>
    ${more ? `<p class="muted">Esta semana te faltan ${wkd.short} minutos. Tu horario no cambia: recupéralos de a poco en el camino. <a href="#/camino">Tus cartas</a></p>` : ''}
    ${now ? '<button class="btn ghost bk-end" id="end">Terminar aquí por hoy</button>' : ''}`);
  main.querySelector('#end')?.addEventListener('click', () => { finish(b); location.hash = '#/guia'; });
}

/* Reading on paper: written down by hand, apart from the practice hours. */
function paper(main, b) {
  const c = concept(session(b).c || tonight()?.id), sid = session(b).id, key = keyOf(b, 'leer'), had = S.hours.find((h) => h.id.startsWith(key) && !h.gone), day = dayKey();
  const id = had?.id || (S.hours.some((h) => h.id === key) ? `${key}-${Date.now()}` : key); // one deleted by hand stays deleted
  // Capital Markets is read a week ahead, beside the topic of the night
  const bk = P.evening(S, day), kap = bk.id === 'manual', kp = S.books[bk.id], pace = P.reading(bk, kp, day), ahead = CONCEPTS.filter((x) => x.week === 5), early = wk()?.n === 4 && (ahead[P.between(P.mondayOf(day), day)] || null);
  const ch = P.chapters(S, bk);
  main.innerHTML = wrap(`<div><a class="btn sm ghost vback" href="#/bloque/${b}">← Tu bloque</a></div>
    <div><div class="eyebrow">En ${bk.short}, 30 min</div><h1>${ch ? P.chapterText(ch).replace('c', 'C') : esc(c.title)}</h1></div>
    ${ch ? `<div class="card pad-l"><p>Los que alcances hoy. Lee títulos, negritas, tablas y el resumen.</p><p class="muted">Detente solo en lo que no te suene. Lo que quede pendiente lo ves en Kaplan, cada tema en su tarde.</p></div>` : `<div class="card pad-l"><p>${esc((c.book_es || c.title).replace(/^Busca en el índice:\s*/i, '').replace(/^./, (x) => x.toUpperCase()))}</p><p class="muted">Búscalo en el índice y lee solo eso. Lo demás tiene su noche.${kap ? (kp?.pg ? '' : ' Si Kaplan todavía no llega, usa Dummies: el tema es el mismo.') : ' Cuando llegue Kaplan, sigues ahí.'}</p>${pace ? `<p><b>${pace.text} de Kaplan.</b></p>` : ''}${early ? `<p>Si te queda tiempo, adelanta en Kaplan el tema de la próxima semana: ${esc(early.title)}.</p>` : ''}</div>`}
    <form class="card bk-paper"><label>¿Cuántos minutos leíste?<input class="field" name="min" type="number" inputmode="numeric" min="1" max="240" value="${had?.min || 30}" required></label>
      ${ch ? `<label>¿Qué capítulo terminaste? (opcional)<input class="field" name="ch" type="number" inputmode="numeric" min="1" max="${ch[1]}" value="${kp?.ch || ''}"></label>` : `<label>Página de ${bk.short} en la que vas (opcional${kap && !kp?.pgs ? '; el total se pone en Libros' : ''})<input class="field" name="pg" type="number" inputmode="numeric" min="0" max="${kp?.pgs || 3000}" value="${kp?.pg || ''}"></label>`}
      <p class="muted">Se guarda como lectura en papel, aparte de tus horas de práctica.</p><button class="btn brand lg bk-go">Ya leí</button></form>
    <button class="btn ghost bk-end" id="skip">Hoy no traigo el libro</button>`);
  main.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const h = { id, day, min: Math.round(Number(e.target.elements.min.value)), kind: 'libro', book: bk.id, note: ch ? bk.short : c.title, t: Date.now() };
    if (!(h.min >= 1 && h.min <= 240)) return;
    const v = e.target.elements, pg = Math.round(Number(v.pg?.value) || 0); if (pg && pg !== kp?.pg) setPage(bk.id, { pg });
    const got = Math.round(Number(v.ch?.value) || 0); if (got && got !== kp?.ch) setPage(bk.id, { ch: got, tot: ch[1], st: got >= ch[1] ? 'terminado' : 'leyendo' });
    if (had) Object.assign(had, h); else S.hours.push(h);
    mark(b, 'leer', sid); location.hash = backTo(b, sid);
  };
  main.querySelector('#skip').onclick = () => { mark(b, 'leer', sid); location.hash = backTo(b, sid); };
}

function quiz(main, b, step) {
  const list = questionsOf(b, step), key = keyOf(b, step), sid = session(b).id, day = dayKey(), quiet = step === 'tema', met = new Set(S.answers.filter((a) => a.k === key).map((a) => a.q));
  const left = list.filter((id) => !met.has(id));
  if (!left.length) {
    if (quiet && list.length) { mark(b, step); location.replace(`#/bloque/${b}/revisar`); return; }
    main.innerHTML = wrap(`<h1>${list.length ? 'Listo.' : 'No hay errores que repasar.'}</h1><p class="lede">${list.length ? '' : step === 'dia' ? 'Hoy no fallaste nada pendiente.' : 'Aparecen aquí en cuanto falles o adivines una.'}</p><button class="btn brand lg bk-go">Seguir</button>`);
    main.querySelector('.bk-go').onclick = () => { mark(b, step); location.hash = `#/bloque/${b}`; };
    return;
  }
  main.innerHTML = '<div class="view"><div id="pl"></div></div>';
  return mountPlayer(main.querySelector('#pl'), {
    title: { tema: 'Sin ayuda', errores: 'Tus errores', dia: 'Los errores de hoy' }[step], mode: quiet ? 'practice' : 'errores', quiet, goal: list.length, start: list.length - left.length,
    exit: `#/bloque/${b}`, extra: { k: key, day }, next: () => C.q.get(left.shift()) || null,
    onEnd: () => { mark(b, step, sid); const back = backTo(b, sid); location.hash = quiet && back !== '#/guia' && steps(b).some((x) => x.id === 'revisar') ? `${back}/revisar` : back; },
  });
}

function reviewStep(main, b, step, from) {
  const all = byKey(keyOf(b, from)), bad = toReview(all), right = all.length - bad.length;
  main.innerHTML = wrap(`<div><a class="btn sm ghost vback" href="#/bloque/${b}">← Tu bloque</a></div>
    <div><div class="eyebrow">${right} de ${all.length} sin adivinar</div><h1>${!all.length ? 'Todavía no hay nada que revisar.' : bad.length ? `Revisa estas ${bad.length}.` : 'Sin fallas.'}</h1>${bad.length ? '<p class="lede">Lee el porqué y di qué pasó. Ya están en tu lista: vuelven a los 1, 3, 7 y 14 días.</p>' : ''}</div>
    ${bad.map(reviewCard).join('')}<button class="btn brand lg bk-go" ${all.length ? '' : 'disabled'}>Listo</button>`);
  wireReview(main, bad);
  closeReview(main, bad, main.querySelector('.bk-go'), () => { mark(b, step); location.hash = `#/bloque/${b}`; });
}
