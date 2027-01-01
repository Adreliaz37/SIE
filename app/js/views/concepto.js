/* One concept: the ladder of five levels, one on screen at a time, and the test of ten new questions.
   #/concepto/<id>/<1-5>[/<block>] and #/concepto/<id>/prueba[/<block>]. #/conceptos is the whole calendar of them. */
import { esc, C, S, hoursStatus, save, reported, dayKey, parseDay, fmtDate, srcChip, api } from '../core.js';
import { mountPlayer } from '../player.js';
import { reviewCard, wireReview, closeReview, byKey, toReview } from '../repaso.js';
import { concept, startRound, activeRound, topUp, pool, STATE, P, WEEKS, mark, open, backTo, wk } from '../today.js';
import { CONCEPTS } from '../plan-data.mjs';
import { bird, fire, fireSays, web } from '../fenix.js';
import { STAGES } from '../fuego.mjs';
import { canSpeak, voice, stopVoice, refresh, info } from '../coach.js';

const STEPS = ['Qué es', 'Cómo funciona', 'Por qué existe', 'Qué lo cambia', 'Con qué se confunde'];
const KIND = { dinero: 'Dinero', derecho: 'Derecho o promesa', riesgo: 'Riesgo' };
export const flow = (c) => `<figure class="fl"><ol>${c.flow.map((f) => `<li class="${f.kind}"><b>${esc(f.from)}</b><span class="fl-a"><em>${esc(f.what)}</em><svg viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6H120"/></svg><i aria-hidden="true"></i></span><b>${esc(f.to)}</b></li>`).join('')}</ol>
  <figcaption>${Object.entries(KIND).filter(([k]) => c.flow.some((f) => f.kind === k)).map(([k, l]) => `<span class="${k}">${l}</span>`).join('')}</figcaption></figure>`;
const pill = (st) => `<span class="pill ${STATE[st.state][1]}">${STATE[st.state][0]}</span>`;
const levels = (c) => [
  `<p>${esc(c.what_es)}</p><p class="cp-an">${esc(c.analogy_es)}</p>`,
  `<p>${esc(c.how_es)}</p>${flow(c)}`,
  `<p>${esc(c.why_es)}</p><p><b>A quién le conviene.</b> ${esc(c.who_es)}</p>`,
  `<div class="cp-ch">${c.change.map((x) => `<details><summary>${esc(x.if_es)}</summary><p><b>${esc(x.then_es)}</b></p><p>${esc(x.why_es)}</p></details>`).join('')}</div><p class="muted">Piensa la respuesta antes de abrir cada una.</p>`,
  `<p>${esc(c.confused.es)}</p><div class="tscroll"><table class="cp-t"><tr><th></th><th>${esc(c.title)}</th><th>${esc(c.confused.with)}</th></tr>${c.confused.rows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table></div>`,
];

export function render(main, name, args) {
  if (name === 'conceptos') return all(main);
  const [id, step, b] = args, c = P.CONCEPT.has(id) ? concept(id) : null;
  if (!c) { location.replace('#/conceptos'); return; }
  if (!c.flow) { main.innerHTML = `<div class="view"><div class="wrap narrow"><h1>${esc(c.title)}</h1><p class="lede">Este concepto todavía no tiene su material. Mientras, léelo en tu libro.</p><a class="btn" href="#/conceptos">Todos los conceptos</a></div></div>`; return; }
  if (step === 'prueba') return test(main, c, b);
  if (step === 'resultado') return outcome(main, c, b);
  if (step === 'explica') return say(main, c, b);
  const n = Math.min(5, Math.max(1, Number(step) || 1)), tail = b ? `/${b}` : '', st = P.standing(S, id);
  const back = b ? `#/bloque/${b}` : '#/conceptos';
  main.innerHTML = `<div class="view"><div class="wrap narrow cp"><div class="spread"><a class="btn sm ghost vback" href="${back}">← ${b ? 'Tu bloque' : 'Conceptos'}</a>${pill(st)}</div>
    <ol class="cp-steps">${STEPS.map((t, i) => `<li class="${i + 1 === n ? 'now' : i + 1 < n ? 'was' : ''}"><a href="#/concepto/${id}/${i + 1}${tail}" aria-label="Nivel ${i + 1}: ${t}"${i + 1 === n ? ' aria-current="step"' : ''}></a></li>`).join('')}</ol>
    <section class="card pad-l cp-main"><div class="eyebrow">${esc(c.title)} · nivel ${n} de 5</div><h1>${STEPS[n - 1]}</h1>${levels(c)[n - 1]}</section>
    <a class="btn brand lg bk-go" href="#/concepto/${id}/${n < 5 ? n + 1 : 'explica'}${tail}">${n < 5 ? `Seguir: ${STEPS[n].toLowerCase()}` : 'Dilo con tus palabras'}</a>
    <div>${srcChip(c.source)}</div></div></div>`;
}

/* Said without looking, before the test: getting it out of memory is what fixes it. It is not graded nor sent anywhere. */
function say(main, c, b) {
  const tail = b ? `/${b}` : '';
  main.innerHTML = `<div class="view"><div class="wrap narrow cp"><div><a class="btn sm ghost vback" href="#/concepto/${c.id}/5${tail}">← Escalera</a></div>
    <section class="card pad-l cp-main cx-say cp-say"><div class="eyebrow">${esc(c.title)}</div><h1>${esc(c.say_es)}</h1>
      <textarea class="field" rows="5" aria-label="Tu explicación" placeholder="Como se lo dirías a un amigo"></textarea>
      ${canSpeak ? '<button class="btn cx-mic" id="mic"><i aria-hidden="true"></i><span>Dictar</span></button>' : ''}<small class="cx-hint muted"></small>
      <button class="btn" id="see">Comparar</button><div id="cmp" hidden><p><b>La idea.</b> ${esc(c.what_es)}</p><p>${esc(c.how_es)}</p></div></section>
    <button class="btn brand lg bk-go" id="go">${b ? 'Ir a la prueba' : 'Hacer la prueba'}</button></div></div>`;
  const area = main.querySelector('textarea');
  main.querySelector('#mic')?.addEventListener('click', (e) => voice(area, e.currentTarget, () => {}));
  main.querySelector('#see').onclick = (e) => { main.querySelector('#cmp').hidden = false; e.currentTarget.hidden = true; };
  main.querySelector('#go').onclick = () => { stopVoice(); if (b && P.BLOCKS[b]) mark(b, 'escalera'); location.hash = `#/concepto/${c.id}/prueba${tail}`; };
  return stopVoice;
}

function test(main, c, b, again) {
  const here = location.hash;
  if (b && !P.BLOCKS[b]) b = '';
  const sid = b ? open(b).id : '';
  const st = P.standing(S, c.id), tail = b ? `/${b}` : '', back = b ? `#/bloque/${b}` : `#/concepto/${c.id}/1`;
  const stop = (h, p) => { main.innerHTML = `<div class="view"><div class="wrap narrow cp"><h1>${h}</h1><p class="lede">${p}</p><a class="btn brand lg bk-go" href="${back}">Volver</a></div></div>`; };
  if (!activeRound(c.id)) {
    if (b && (st.state === 'dominado' || st.state === 'primera' && st.due > dayKey())) mark(b, 'prueba', sid);
    if (st.state === 'dominado') return void stop(`${esc(c.title)} ya está dominado.`, 'Sigue apareciendo en tus exámenes para que no se vaya.');
    if (st.state === 'primera' && st.due > dayKey()) return void stop('Todavía no toca.', `La segunda vuelta es el ${fmtDate(parseDay(st.due), { weekday: 'long', day: 'numeric', month: 'long' })}. Los días de espera son parte de la prueba.`);
  }
  const r = startRound(c.id);
  if (!r) {
    const have = P.fresh(S, c.id, pool()).length;
    stop('Faltan preguntas nuevas.', `De ${esc(c.title)} quedan ${have} que no has visto y la prueba pide ${P.ROUND}. ${info.on ? 'Tu coach las está escribiendo y verificando. Mientras, el plan sigue con otro concepto.' : 'Repetir las mismas mediría tu memoria, no tu dominio.'}`);
    api('/api/state', { state: S }, 'PUT').then(() => refresh(true)).catch(() => {}); // the server writes from the saved state
    if (b) mark(b, 'prueba', sid);
    return;
  }
  // the coach's questions come from the server: without them the round waits, it is not lost
  if (r.qs.some((id) => !(id in r.res) && !C.q.has(id) && !reported(id))) {
    if (!again) { refresh(true).then(() => { if (main.isConnected && location.hash === here) test(main, c, b, true); }); return void (main.innerHTML = '<div class="view"><div class="wrap narrow"><p class="muted">Cargando tus preguntas…</p></div></div>'); }
    return void stop('No pude cargar tus preguntas.', 'Tu avance en esta prueba está guardado. Revisa tu conexión y vuelve a entrar.');
  }
  topUp(r);
  const live = () => S.rounds.find((x) => x.id === r.id) || r, left = r.qs.filter((id) => !(id in r.res) && !reported(id));
  const end = () => { const x = live(); x.done ||= Date.now(); save(); if (b) mark(b, x.second ? `segunda-${c.id}` : 'prueba', sid); location.hash = `#/concepto/${c.id}/resultado${b && backTo(b, sid) !== '#/guia' ? tail : ''}`; };
  if (!left.length) return void end();
  main.innerHTML = '<div class="view"><div id="pl"></div></div>';
  return mountPlayer(main.querySelector('#pl'), {
    title: `${c.title}: ${r.second ? 'segunda vuelta' : 'prueba'}`, mode: 'plan', quiet: true, goal: r.qs.filter((id) => !reported(id)).length, start: r.qs.filter((id) => id in r.res && !reported(id)).length, exit: back, extra: { k: r.id, day: dayKey(new Date(r.t)) },
    next: () => { if (!left.length) left.push(...topUp(live())); return C.q.get(left.shift()) || null; }, onAnswer: (q, a) => { live().res[q.id] = a.ok && !a.g ? 1 : 0; save(); }, onEnd: end,
  });
}

function outcome(main, c, b) {
  const r = S.rounds.filter((x) => x.c === c.id && x.done).sort((x, y) => y.done - x.done)[0];
  if (!r) { location.replace(`#/concepto/${c.id}/1`); return; }
  const res = P.result(r, S.reports), st = P.standing(S, c.id), bad = toReview(byKey(r.id)), back = b ? `#/bloque/${b}` : '#/conceptos';
  const have = P.fresh(S, c.id, pool()).length, short = have < P.ROUND ? ` Faltan ${P.ROUND - have} preguntas nuevas para esa vuelta${info.on ? ': tu coach las escribe' : ''}.` : '';
  const say = st.state === 'dominado' ? [`Dominaste ${esc(c.title)}.`, 'Dos veces, con preguntas distintas y días de por medio.']
    : res.pass ? ['Pasaste la primera vuelta.', `Vuelve el ${fmtDate(parseDay(st.due), { weekday: 'long', day: 'numeric' })} con otras diez. Si las sacas, queda dominado.${short}`]
      : st.state === 'fila' ? ['Se fue algo en estos días.', 'El concepto regresa a la fila. Es justo lo que la segunda vuelta busca.'] : ['Todavía no.', `Pide ${P.PASS} de ${P.ROUND}. ${short ? 'Mientras, el plan sigue con otro.' : 'Mañana sigues con este mismo concepto, con preguntas nuevas.'}${short}`];
  main.innerHTML = `<div class="view"><div class="wrap narrow cp">${res.pass ? `<section class="fx fx-win"><div class="fx-net" id="fx" aria-hidden="true"></div><div class="fx-h"><p>${st.state === 'dominado' ? `Tu fuego creció: ${fireSays().toLowerCase()}.` : 'Primera vez. Repítela en tres días y tu fuego crece.'}</p></div></section>` : ''}<div class="cp-res ${res.pass ? 'ok' : ''}"><b class="num">${res.right}<small>/${res.n}</small></b><div><h1>${say[0]}</h1><p class="lede">${say[1]}</p></div></div>
    ${bad.length ? `<h2>Revisa ${bad.length === 1 ? 'esta' : `estas ${bad.length}`}</h2>` : ''}${bad.map(reviewCard).join('')}<a class="btn brand lg bk-go" href="${back}">Listo</a></div></div>`;
  wireReview(main, bad); closeReview(main, bad, main.querySelector('.cp > .bk-go'), () => { location.hash = back; });
  if (res.pass) return bird(main.querySelector('#fx'), { ready: (fx) => fx.flare() });
}

function all(main) {
  const now = wk();
  const f = fire(), h = hoursStatus(), n1 = (n) => String(Math.round(n * 10) / 10), pts = (n) => `${n1(n)} ${n1(n) === '1' ? 'punto' : 'puntos'}`, name = (i) => esc(CONCEPTS[i].title), links = web();
  main.innerHTML = `<div class="view"><div class="wrap"><section class="fx mapfx"><div class="fx-net" id="fx" aria-hidden="true"></div><div class="fx-h"><div class="eyebrow">Tu fénix</div><h1>${f.stage.name}</h1><p>${f.stage.say}</p></div><b class="fg-n num">${f.pct}<small>%</small></b></section>
    <section class="card fg"><ol style="--p:${f.road}%">${STAGES.map((s, k) => `<li class="${k < f.i ? 'ok' : k === f.i ? 'now' : ''}" style="--x:${k * 20}%"${k === f.i ? ' aria-current="step"' : ''}><button data-age="${k}" aria-label="${s.name}: ver cómo se ve"><i></i>${s.name}</button></li>`).join('')}</ol>
      <p>${f.next ? `Te faltan <b>${pts(f.left)}</b> para ${f.next.name}. ` : ''}Cada hora de práctica suma ${pts(f.perHour)}; cada concepto que dominas, ${pts(f.perConcept)}. Lo que enciendes no se apaga. Toca una etapa para ver cómo se verá.</p>
      <div class="fg-two"><a href="#/horas"><b class="num">${n1(h.total / 3600)}<small> de ${h.goal}</small></b><span>horas de práctica</span></a><a href="#/progreso"><b class="num">${P.mastered(S).length}<small> de ${CONCEPTS.length}</small></b><span>conceptos dominados</span></a></div></section>
    <p class="lede">Dominado es 9 de 10 en preguntas nuevas, y otra vez 9 de 10 tres días después.</p>
    ${WEEKS.slice(0, 5).map((w) => `<section class="card cp-week${now?.n === w.n ? ' now' : ''}"><div class="spread"><h2>${esc(w.title)}</h2><span class="muted">${fmtDate(parseDay(w.from))} a ${fmtDate(parseDay(w.to))}</span></div>
      ${CONCEPTS.filter((c) => c.week === w.n).map((c) => { const st = P.standing(S, c.id); return `<a href="#/concepto/${c.id}/1"><b>${esc(c.title)}</b><small class="muted">${st.last ? `Última: ${st.last.right}/${st.last.n}` : ''}</small>${pill(st)}</a>`; }).join('')}</section>`).join('')}
    <details class="card fg-web"><summary><h2>Con qué se conecta cada concepto</h2></summary>${CONCEPTS.map((c, i) => { const to = links.filter((l) => l[0] === i || l[1] === i).map((l) => (l[0] === i ? l[1] : l[0])); return to.length ? `<div><b>${name(i)}</b><span>${to.map((j) => `<a class="chip" href="#/concepto/${CONCEPTS[j].id}/1">${name(j)}</a>`).join('')}</span></div>` : ''; }).join('')}</details></div></div>`;
  const stop = bird(main.querySelector('#fx'), { shift: () => (innerWidth > 760 ? 0.2 : 0), zoom: () => (innerWidth > 760 ? 0.94 : 0.82), rise: () => (innerWidth > 760 ? 0 : 0.35) });
  // a look ahead: the bird as it will be in the stage you touch; your own brings it back
  const head = main.querySelector('.mapfx .fx-h'), big = main.querySelector('.fg-n'), LOOK = [0, .1, .32, .58, 1];
  main.querySelectorAll('[data-age]').forEach((b) => (b.onclick = () => {
    const k = Number(b.dataset.age), s = STAGES[k], mine = k === f.i;
    main.querySelectorAll('.fg li').forEach((li, i) => li.classList.toggle('see', i === k && !mine));
    head.querySelector('.eyebrow').textContent = mine ? 'Tu fénix' : k < f.i ? 'Así empezaste' : 'Así se verá';
    head.querySelector('h1').textContent = s.name; head.querySelector('p').textContent = mine ? s.say : k < f.i ? 'Por aquí ya pasaste.' : `Te faltan ${pts(s.at - f.pct)}. Hoy vas en ${fireSays(f)}.`;
    big.innerHTML = mine ? `${f.pct}<small>%</small>` : `${s.at}<small>%</small>`;
    main.scrollTo({ top: 0, behavior: 'smooth' });
    const fx = stop.fx; if (!fx) return;
    fx.pose({ burn: mine ? f.v : LOOK[k], turn: mine ? 0 : (k - f.i) * .07 }); if (k === 4) fx.flare();
  }));
  return stop;
}
