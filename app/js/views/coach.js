/* Tu coach: one case at a time, in the order that teaches.
     1 read the case WITHOUT options and say your answer, written or by voice
     2 the four options, and how sure you are
     3 after a miss, a hint about the why and a second try, never the answer
     4 the idea, the why, and the mistake that leads to each option
     5 your own sentence, graded
     6 one fact changes: does the answer change?
   and then a different case of the same idea. #/coach/recordar is the ten minutes of recall without notes. */
import { esc, C, S, save, record, LETTERS, codeChip, srcChip, toast, count, shuffle } from '../core.js';
import { PAIR, LEVELS, CONF, nextCase, standing } from '../ladder.mjs';
import { info, refresh, allCases, turn, extra, dailyReading, ladder, canSpeak, voice, stopVoice } from '../coach.js';
import { recallPairs, casesOn } from '../guide.js';
import { dayKey } from '../core.js';

// an attempt that changes after it was first saved carries when, so another device's older copy does not undo it
const keep = (a) => { a.u = Date.now(); save(); };
const STEPS = ['Responde', 'Elige', 'Entiende', 'Resume', 'Cambia un dato'];
const GRADE = { bien: ['ok', 'Bien razonado'], parcial: ['warn', 'Vas a medias'], no: ['risk', 'Todavía no'] };
const levelName = (l) => LEVELS.find(([k]) => k === l)?.[1] || l;
const wait = '<p class="cx-wait"><i></i><i></i><i></i><span class="muted">Leyendo tu respuesta</span></p>';

/* a text box you can talk to */
const say = (id, ph, rows = 4) => `<div class="cx-say"><textarea class="field" id="${id}" rows="${rows}" maxlength="1200" placeholder="${ph}" aria-label="${ph}"></textarea>
  <div class="cx-saybar">${canSpeak ? `<button type="button" class="btn cx-mic" data-mic="${id}"><i aria-hidden="true"></i><span>Contestar hablando</span></button><button type="button" class="chip" data-lang>${(localStorage.getItem('ruta70-voz') || 'es-MX') === 'es-MX' ? 'Español' : 'English'}</button>` : ''}<small class="muted cx-hint">${canSpeak ? '' : 'También puedes dictar con el micrófono de tu teclado.'}</small></div></div>`;
function wire(el, onText = () => {}) {
  el.querySelectorAll('.cx-say textarea').forEach((t) => t.addEventListener('input', onText));
  el.querySelectorAll('[data-mic]').forEach((b) => (b.onclick = () => voice(el.querySelector('#' + b.dataset.mic), b, onText)));
  el.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { const es = (localStorage.getItem('ruta70-voz') || 'es-MX') === 'es-MX'; localStorage.setItem('ruta70-voz', es ? 'en-US' : 'es-MX'); stopVoice(); el.querySelectorAll('[data-lang]').forEach((x) => (x.textContent = es ? 'English' : 'Español')); }));
}
const graded = (r, none) => (!r ? wait : r.error ? `<p class="muted">${r.error === 'tope' ? 'Hoy ya se usó el presupuesto del coach. Mañana vuelve a calificarte. ' : ''}${none}</p>` : `<div class="cx-note ${GRADE[r.grado]?.[0] || ''}"><b>${GRADE[r.grado]?.[1] || ''}</b><p>${esc(r.nota)}</p>${r.mejor ? `<p class="cx-better"><span>Tu frase, completa</span>${esc(r.mejor)}</p>` : ''}</div>`);
export const chain = (steps) => `<ol class="cx-chain">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;

export async function render(main, name, args, here = () => true) {
  let alive = true;
  const done = () => { alive = false; stopVoice(); };
  await refresh();
  if (!alive || !here()) return done;
  if (args[0] === 'recordar') recall(main, () => alive); else play(main, () => alive);
  return done;
}

/* ---------- a case ---------- */
function play(main, alive) {
  const sample = extra().sample, total = C.data.cases.length;
  const got = nextCase(allCases(), S.deep, Date.now(), extra());
  if (!got) return empty(main, alive);
  const q = got.q, again = got.again, place = sample ? C.data.cases.findIndex((c) => c.id === q.id) + 1 : 0;
  const order = shuffle([0, 1, 2, 3]), t0 = performance.now();
  let step = 0, libre = '', rec = null, sel = null, second = null, hint = null, noteFree = null, noteSum = null, easy = null, tw = null, noteTw = null;
  const talk = []; // questions asked about this case
  const same = S.deep.filter((a) => a.l !== 'que').at(-1)?.p === q.pair;

  const optList = (mode) => `<div class="choices">${order.map((i, k) => {
    const cls = mode === 'pick' ? (sel === i ? 'sel' : '') : mode === 'retry' ? (i === rec.a1 ? 'wrong' : sel === i ? 'sel' : '') : i === q.answer ? 'right' : i === rec.a1 || i === second ? 'wrong' : '';
    const off = mode === 'done' || (mode === 'retry' && i === rec.a1);
    return `<button class="choice ${cls}" data-i="${i}" ${off ? 'disabled' : ''} ${mode === 'done' ? '' : `aria-pressed="${sel === i}"`}><span class="L">${LETTERS[k]}</span><span>${esc(q.choices[i])}${mode === 'done' && q.errors_es[i] ? `<div class="dx"><b>${i === rec.a1 || i === second ? 'Lo que te llevó ahí' : 'El error detrás'}</b> ${esc(q.errors_es[i])}</div>` : ''}</span></button>`;
  }).join('')}</div>`;

  function draw(top = true) {
    if (!alive()) return;
    const right = rec && (rec.ok1 || rec.ok2);
    main.innerHTML = `<div class="view cx"><div class="player">
      <div class="cx-top"><a class="btn sm ghost vback" href="#/guia">← Salir</a>
        <ol class="cx-steps" aria-label="Paso ${step + 1} de 5: ${STEPS[step]}">${STEPS.map((s, i) => `<li class="${i < step ? 'yes' : i === step ? 'now' : ''}"><span>${s}</span></li>`).join('')}</ol>
        <span class="muted num">${sample ? `${place} de ${total}` : `Hoy: ${casesOn(dayKey()).length}`}</span></div>
      <article class="qcard">
        <div class="row">${codeChip(q.code)}<span class="chip">${esc(levelName(q.level))}</span>${same && step === 0 ? '<span class="chip">La misma idea, otro caso</span>' : ''}${again ? '<span class="chip">Ya lo viste</span>' : ''}</div>
        <p class="cx-stem" lang="en">${esc(q.stem)}</p>
        ${step === 0 ? `<div class="cx-ask"><h2>¿Qué responderías, y por qué?</h2><p class="muted">En español o en inglés. Las opciones salen después.</p>${say('free', 'Yo diría que… porque…')}
            <button class="btn brand lg" id="go" disabled>Ver las opciones</button><button class="btn ghost" id="blank">No sé, enséñame las opciones</button></div>`
        : step === 1 && !rec ? `<div class="cx-ask"><h2>Ahora elige</h2>${optList('pick')}<div class="cx-conf" ${sel === null ? 'hidden' : ''}><p>¿Qué tan seguro estás?</p><div class="cx-three">${CONF.map(([k, l]) => `<button class="btn" data-conf="${k}">${l}</button>`).join('')}</div></div></div>`
        : step === 1 ? `<div class="cx-ask"><div class="cx-note warn cx-clue"><b>Esa no es. Una pista</b>${hint ? `<p>${esc(hint)}</p>` : wait.replace('Leyendo tu respuesta', 'Pensando en tu pista')}</div><h2>Segundo intento</h2>${optList('retry')}<button class="btn brand lg" id="retry" ${sel === null ? 'disabled' : ''}>Contestar</button></div>`
        : `<div class="cx-verdict ${rec.ok1 && rec.conf !== 'adivine' ? 'ok' : right ? 'warn' : 'risk'}"><h2>${rec.ok1 ? (rec.conf === 'adivine' ? 'Correcta, pero adivinaste. Queda por repasar.' : 'Correcta.') : rec.ok2 ? 'Correcta al segundo intento.' : 'No era esa. Mira por qué.'}</h2></div>${step === 2 ? optList('done') : ''}`}
      </article>
      ${step >= 2 ? explain() : ''}
      </div></div>`;
    if (top) main.scrollTop = 0;
    bind();
  }

  const explain = () => step === 2 ? `
      ${libre ? `<section class="card cx-sec"><h3>Lo que dijiste antes de ver las opciones</h3><blockquote>${esc(libre)}</blockquote><div id="nf">${graded(noteFree, 'Compara tu respuesta con la idea de abajo.')}</div></section>` : ''}
      <section class="card cx-sec cx-idea"><h3>La idea</h3><p class="cx-big">${esc(q.idea_es)}</p><p>${esc(q.why_es)}</p>${chain(q.chain)}<p class="cx-local"><b>Más cerca de ti</b> ${esc(q.example_es)}</p>
        <div id="easy">${easy ? easyBox() : ''}</div>
        <div class="row">${easy ? '' : '<button class="btn sm" id="askeasy">Explícamelo más fácil</button>'}<button class="btn sm" id="askq">Tengo una duda</button>${srcChip(q.source)}</div>
        <div id="talk">${talkBox()}</div></section>
      <button class="btn brand lg cx-next" id="tosum">Ya entendí: lo digo con mis palabras</button>`
    : step === 3 ? `<section class="card cx-sec cx-ask"><h2>Resume la idea en una frase</h2><p class="muted">No la regla: el porqué.</p>${noteSum ? `<blockquote>${esc(rec.res)}</blockquote><div id="ns">${graded(noteSum.r, `Compárala con esta: ${esc(q.idea_es)}`)}</div><button class="btn brand lg" id="totw">Ahora cambia un dato</button>`
      : `${say('sum', 'La idea es que… porque…', 3)}<button class="btn brand lg" id="grade" disabled>Revisar mi frase</button><button class="btn ghost" id="totw">Saltar</button>`}</section>`
    : `<section class="card cx-sec cx-ask"><div class="eyebrow">Cambia un solo dato</div><p class="cx-stem" lang="en">${esc(q.twist.en)}</p>
        ${tw === null ? `<h2>¿Cambia la respuesta?</h2>${say('why', '¿Por qué? (opcional, pero ayuda)', 2)}<div class="cx-three two"><button class="btn lg" data-tw="1">Sí cambia</button><button class="btn lg" data-tw="0">No cambia</button></div>`
        : `<div class="cx-verdict ${tw ? 'ok' : 'risk'}"><h2>${tw ? 'Bien visto.' : 'Al revés.'}</h2></div><p class="cx-big">${esc(q.twist.es)}</p>${rec.twl ? `<div id="nt">${graded(noteTw, '')}</div>` : ''}${closing()}`}</section>`;

  const easyBox = () => (easy === 'w' ? wait.replace('Leyendo tu respuesta', 'Buscando otra manera de decirlo') : `<div class="cx-note"><b>Más fácil</b><p>${esc(easy.texto)}</p>${easy.ejemplo ? `<p class="muted">${esc(easy.ejemplo)}</p>` : ''}</div>`);
  const talkBox = () => talk.map((m) => (m.de === 'yo' ? `<blockquote>${esc(m.t)}</blockquote>` : m.t ? `<div class="cx-note"><p>${esc(m.t)}</p></div>` : wait.replace('Leyendo tu respuesta', 'Pensando'))).join('') + (talk.open ? `${say('doubt', '¿Qué no te queda claro?', 2)}<button class="btn sm primary" id="sendq">Preguntar</button>` : '');

  function closing() {
    const fb = S.sample?.fb?.[q.id]?.v, left = C.data.cases.filter((c) => !S.deep.some((a) => a.id === c.id)).length;
    return `<div class="cx-close"><div class="spread"><b>${esc(PAIR.get(q.pair).label)}</b><span class="muted">${standing(S.deep, q.pair).mastered ? 'Dominado' : 'Dominar pide casos nuevos en dos días distintos'}</span></div>${ladder(q.pair)}
      ${sample ? `<div class="cx-feel"><p><b>¿Así se sintió tu examen?</b> Solo la profundidad. No escribas aquí preguntas del examen real.</p><div class="cx-three">${[['si', 'Así'], ['facil', 'Era más difícil'], ['otra', 'Era más directo']].map(([k, l]) => `<button class="btn${fb === k ? ' primary' : ''}" data-fb="${k}">${l}</button>`).join('')}</div></div>` : ''}
      <button class="btn brand lg" id="more">${sample ? (left ? 'Siguiente caso' : 'Ver el resumen de la muestra') : 'Otro caso'}</button></div>`;
  }

  /* first pick: this is what counts, so it is saved right away */
  function first(conf) {
    const ok = sel === q.answer ? 1 : 0;
    rec = { t: Date.now(), id: q.id, p: q.pair, l: q.level, conf, a1: sel, ok1: ok, libre, ms: Math.round(performance.now() - t0), ...(again ? { r: 1 } : {}) };
    S.deep.push(rec);
    record(q, sel, rec.ms, 'coach', conf === 'adivine' ? { g: 1 } : {}); // saves
    if (libre) turn({ tipo: 'libre', caso: q.id, texto: libre }).then((r) => { noteFree = r; if (r.grado) { rec.fg = r.grado; keep(rec); } put('#nf', graded(r, 'Compara tu respuesta con la idea de abajo.')); });
    if (ok) { step = 2; return draw(); }
    sel = null; draw();
    let shown = false;
    const show = (t) => { if (shown) return; shown = true; hint = t; if (step === 1) put('.cx-clue', `<b>Esa no es. Una pista</b><p>${esc(t)}</p>`); };
    setTimeout(() => show(q.hint_es), 14000); // never wait for the network to go on
    turn({ tipo: 'pista', caso: q.id, eleccion: rec.a1, texto: libre }).then((r) => show(r.pista || q.hint_es));
  }
  const put = (s, html) => { const el = alive() && main.querySelector(s); if (el) el.innerHTML = html; };

  function bind() {
    const $ = (s) => main.querySelector(s), on = (s, fn) => $(s)?.addEventListener('click', fn);
    const need = (box, btn, n) => () => { if ($(btn)) $(btn).disabled = $(box).value.trim().length < n; };
    wire(main, step === 0 ? need('#free', '#go', 8) : step === 3 && !noteSum ? need('#sum', '#grade', 8) : () => {});
    const go = (n) => { stopVoice(); step = n; draw(); };
    on('#go', () => { libre = $('#free').value.trim(); go(1); });
    on('#blank', () => { libre = ''; go(1); });
    main.querySelectorAll('.choice:not([disabled])').forEach((b) => (b.onclick = () => {
      sel = Number(b.dataset.i);
      main.querySelectorAll('.choice:not([disabled])').forEach((x) => { const y = x === b; x.classList.toggle('sel', y); x.setAttribute('aria-pressed', y); });
      const c = $('.cx-conf'); if (c?.hidden) { c.hidden = false; c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      if ($('#retry')) $('#retry').disabled = false;
    }));
    main.querySelectorAll('[data-conf]').forEach((b) => (b.onclick = () => first(b.dataset.conf)));
    on('#retry', () => { second = sel; rec.ok2 = sel === q.answer ? 1 : 0; rec.a2 = sel; rec.hint = 1; keep(rec); go(2); });
    on('#askeasy', () => { easy = 'w'; $('#askeasy').remove(); put('#easy', easyBox()); turn({ tipo: 'facil', caso: q.id }).then((r) => { easy = r.error ? { texto: C.any.get(q.concepts[0])?.explain_es || q.why_es, ejemplo: q.example_es } : r; put('#easy', easyBox()); }); });
    on('#askq', () => { talk.open = true; put('#talk', talkBox()); bindTalk(); $('#doubt')?.focus(); });
    bindTalk();
    on('#tosum', () => go(3));
    on('#grade', () => { rec.res = $('#sum').value.trim(); keep(rec); noteSum = { r: null }; stopVoice(); draw(false); turn({ tipo: 'resumen', caso: q.id, texto: rec.res }).then((r) => { noteSum.r = r; if (r.grado) { rec.rg = r.grado; keep(rec); } put('#ns', graded(r, `Compárala con esta: ${esc(q.idea_es)}`)); }); });
    on('#totw', () => go(4));
    main.querySelectorAll('[data-tw]').forEach((b) => (b.onclick = () => {
      tw = (b.dataset.tw === '1') === q.twist.changes; rec.tw = tw ? 1 : 0;
      const why = $('#why').value.trim(); if (why) rec.twl = why;
      stopVoice(); keep(rec); draw(false);
      if (why) turn({ tipo: 'cambio', caso: q.id, texto: `${b.dataset.tw === '1' ? 'Sí cambia' : 'No cambia'}: ${why}` }).then((r) => { noteTw = r; if (r.grado === 'no') { rec.tw = 0; keep(rec); } put('#nt', graded(r, '')); }); // right for the wrong reason is not right
    }));
    main.querySelectorAll('[data-fb]').forEach((b) => (b.onclick = () => { (S.sample ||= { fb: {} }).fb[q.id] = { v: b.dataset.fb, t: Date.now() }; save(); main.querySelectorAll('[data-fb]').forEach((x) => x.classList.toggle('primary', x === b)); }));
    on('#more', () => { refresh(true); dailyReading(); play(main, alive); main.scrollTop = 0; });
  }
  function bindTalk() {
    const send = main.querySelector('#sendq'); if (!send) return;
    wire(main.querySelector('#talk'));
    send.onclick = async () => {
      const t = main.querySelector('#doubt').value.trim(); if (!t) return;
      stopVoice(); const before = talk.filter((m) => m.t).slice(-6); talk.push({ de: 'yo', t }, { de: 'coach', t: '' }); const mine = talk.at(-1); talk.open = false; put('#talk', talkBox());
      const r = await turn({ tipo: 'duda', caso: q.id, texto: t, antes: before });
      mine.t = r.texto || (r.error === 'tope' ? 'Hoy ya se usó el presupuesto del coach. Mañana seguimos.' : 'Ahora no pude contestar. Inténtalo otra vez en un momento.');
      const open = alive() && main.querySelector('#doubt'), typed = open?.value || ''; if (open) stopVoice();
      put('#talk', talkBox()); if (alive()) bindTalk(); if (open) main.querySelector('#doubt').value = typed;
    };
  }
  draw();
}

/* ---------- nothing new to play ---------- */
function empty(main, alive) {
  const sample = extra().sample;
  if (sample) {
    const rows = C.data.cases.map((c) => ({ c, a: S.deep.find((x) => x.id === c.id), fb: S.sample?.fb?.[c.id]?.v }));
    const word = { si: 'Así', facil: 'Era más difícil', otra: 'Era más directo' }, off = rows.filter((r) => r.fb && r.fb !== 'si').length;
    main.innerHTML = `<div class="view cx"><div class="wrap narrow"><div class="eyebrow">Muestra de 10</div><h1>¿Es esta la profundidad de tu examen?</h1><p class="lede">Con tu visto bueno empiezo a escribir casos nuevos para lo que más te cuesta. Cada uno lo resuelve a ciegas un segundo revisor y debe tener fuente oficial; si no pasa, se tira.</p>
      <div class="card cx-list">${rows.map(({ c, a, fb }) => `<div><span class="pill ${a?.ok1 ? (a.conf === 'adivine' ? 'warn' : 'ok') : 'risk'}">${a?.ok1 ? (a.conf === 'adivine' ? 'Adivinada' : 'Bien') : 'Por repasar'}</span><b>${esc(PAIR.get(c.pair).label)}</b><span class="muted">${word[fb] || ''}</span></div>`).join('')}</div>
      <button class="btn brand lg" id="ok">Sí, esta es la profundidad: escribe más</button>
      <p class="muted">${off ? `Marcaste ${off} que no se sintieron así. ` : ''}Si todavía no, dile a Claude qué cambiar y vuelve a esta pantalla.</p></div></div>`;
    main.querySelector('#ok').onclick = async () => { (S.sample ||= { fb: {} }).okAt = Date.now(); save(); toast('Listo. Empiezo a escribir tus casos.'); const { pushState } = await import('../core.js'); await pushState(); await refresh(true); if (alive()) play(main, alive); };
    return;
  }
  main.innerHTML = `<div class="view cx"><div class="wrap narrow"><div class="card pad-l cx-ask"><h1>${info.writing ? 'Estoy escribiendo tu siguiente caso.' : 'No hay casos nuevos por ahora.'}</h1><p>${info.writing ? 'Cada caso pasa por un segundo revisor y una fuente oficial. Tarda un par de minutos.' : info.tope ? 'Hoy ya se usó el presupuesto del coach. Mañana hay más.' : info.on ? 'Vuelve a entrar en un momento.' : 'El coach no está conectado: falta su llave en el servidor.'}</p><a class="btn brand lg" href="#/simulacro/mini">Mientras tanto, mini examen</a></div></div></div>`;
  if (info.writing) setTimeout(async () => { if (!alive() || !main.querySelector('.cx')) return; await refresh(true); if (alive()) play(main, alive); }, 25000);
}

/* ---------- recall without notes ---------- */
function recall(main, alive) {
  const list = recallPairs(), pair = PAIR.get(list[0]), n = casesOn(dayKey(), true).length;
  if (!pair || n >= 3) {
    main.innerHTML = `<div class="view cx"><div class="wrap narrow"><div class="card pad-l cx-ask"><h1>${n ? 'Listo por hoy.' : 'Todavía no hay nada que recordar.'}</h1><p>${n ? `Recordaste ${n} idea${n > 1 ? 's' : ''} sin notas.` : 'Haz un caso hoy y mañana lo recuperas de memoria.'}</p><a class="btn brand lg" href="#/coach">Un caso a fondo</a></div></div></div>`;
    return;
  }
  main.innerHTML = `<div class="view cx"><div class="player"><div class="cx-top"><a class="btn sm ghost vback" href="#/guia">← Salir</a><span class="eyebrow">Sin ver notas</span><span class="muted num">${n + 1} de ${Math.min(3, n + list.length)}</span></div>
    <article class="qcard cx-ask"><span class="chip">${esc(pair.label)}</span><h1>${esc(pair.ask)}</h1>${say('mem', 'Lo que recuerdo es…', 5)}<button class="btn brand lg" id="go" disabled>Revisar</button><button class="btn ghost" id="none">No me acuerdo</button></article><div id="out"></div></div></div>`;
  const $ = (s) => main.querySelector(s);
  wire(main, () => { $('#go').disabled = $('#mem').value.trim().length < 8; });
  const close = async (texto) => {
    stopVoice();
    const a = { t: Date.now(), id: `rec:${pair.id}`, p: pair.id, l: 'que', ok1: 0, libre: texto };
    S.deep.push(a); count({ xp: 5 }); save();
    $('#go').remove(); $('#none').remove(); $('#mem').disabled = true; $('.cx-saybar').remove();
    const known = pair.concepts.map((id) => C.any.get(id)).filter(Boolean);
    const notes = `<section class="card cx-sec"><h3>La idea</h3>${known.map((c) => `<p><b>${esc(c.term)}.</b> ${esc(c.explain_es || c.def_en)}</p>`).join('')}</section>`;
    const self = `<div class="cx-three two"><button class="btn" data-g="1">Lo tenía</button><button class="btn" data-g="0">Me faltó</button></div>`;
    const next = `<button class="btn brand lg cx-next" id="nx">Seguir</button>`;
    const end = () => { $('#nx').onclick = () => { recall(main, alive); main.scrollTop = 0; }; };
    if (!texto) { $('#out').innerHTML = notes + next; return end(); }
    $('#out').innerHTML = `<section class="card">${wait}</section>`;
    const r = await Promise.race([turn({ tipo: 'recuerdo', par: pair.id, texto }), new Promise((ok) => setTimeout(() => ok({ error: 'red' }), 20000))]);
    if (r.grado) { a.ok1 = r.grado === 'bien' ? 1 : 0; a.fg = r.grado; keep(a); }
    if (!alive()) return;
    $('#out').innerHTML = `${r.grado ? `<section class="card cx-sec">${graded(r, '')}<p class="cx-big">${esc(r.clave)}</p></section>` : ''}${notes}${r.grado ? '' : self}${next}`;
    main.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { a.ok1 = Number(b.dataset.g); keep(a); main.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('primary', x === b)); }));
    end();
  };
  $('#go').onclick = () => close($('#mem').value.trim());
  $('#none').onclick = () => close('');
}
