/* El mundo real: today's news as a question. You answer, the answer opens below, and beside it sits a case from history
   that broke for the same reason. Under them, every case. Also "El método": why the app studies the way it does. */
import { esc, C, S, save, api, fmtDate, codeChip, srcChip, nameOf, logEv, count } from '../core.js';
import { showUnit } from '../drawer.js';
import { canSpeak, voice, stopVoice, refresh, turn } from '../coach.js';

const chips = (ids) => (ids || []).map((id) => C.any.get(id)).filter(Boolean).slice(0, 3).map((c) => `<button class="chip" data-open="${esc(c.id)}">${esc(nameOf(c))}</button>`).join('');
function box(key, x, tipo) {
  const mine = S.world?.[key];
  return `<div class="wd-q" data-key="${esc(key)}" data-tipo="${tipo}"><h3>${esc(x.question_es)}</h3>
    ${mine ? answer(x, mine) : `<div class="cx-say"><textarea class="field" rows="3" maxlength="1200" placeholder="Yo creo que… porque…" aria-label="Tu respuesta"></textarea><div class="cx-saybar">${canSpeak ? '<button type="button" class="btn cx-mic"><i aria-hidden="true"></i><span>Contestar hablando</span></button>' : ''}<small class="muted cx-hint"></small></div></div><button class="btn primary" data-see>Ver la respuesta</button>`}</div>`;
}
const answer = (x, mine) => `${mine.a ? `<blockquote>${esc(mine.a)}</blockquote>` : ''}${mine.nota ? `<div class="cx-note ${{ bien: 'ok', parcial: 'warn', no: 'risk' }[mine.g] || ''}"><p>${esc(mine.nota)}</p></div>` : ''}
  <div class="wd-a"><p>${esc(x.answer_es)}</p><p class="cx-big">${esc(x.lesson_es)}</p>${x.exam_en ? `<p class="wd-en" lang="en">${esc(x.exam_en)}</p>` : ''}</div>`;
const caseCard = (c) => `<article class="card wd-case"><div class="row">${codeChip(c.code)}<span class="chip">${esc(c.year)}</span></div><h2>${esc(c.title)}</h2><p>${esc(c.story_es)}</p>${box('h:' + c.id, c, 'historia')}
  <p class="muted">Cómo reconocerlo hoy: ${esc(c.today_es)}</p><div class="row">${chips(c.concepts)}${srcChip(c.source)}</div></article>`;

export async function render(main, name, args) {
  let alive = true;
  const stories = C.data.stories || [];
  if (args[0] === 'metodo') { method(main); return undefined; }
  let day = null, picked = stories.find((c) => c.id === args[0]) || null, state = 'busy';
  const now = () => `${day ? `<div class="row">${codeChip(day.code)}<span class="chip">${esc(day.outlet)} · ${fmtDate(day.date || Date.now())}</span></div><h2>${esc(day.head)}</h2><p>${esc(day.context_es)}</p>${box('n:' + day.id, day, 'noticia')}<div class="row">${chips(day.concepts)}<a class="src-chip" href="${esc(day.url)}" target="_blank" rel="noopener">↗ Leer la noticia</a></div>`
        : state === 'busy' ? '<h2>Leyendo las noticias de hoy</h2><p class="muted">Tarda unos segundos la primera vez del día.</p>' : '<h2>Hoy no hay pregunta de noticias</h2><p>Mientras tanto, resuelve el caso de al lado o revisa las noticias.</p>'}`;
  let twin = null;
  const draw = () => {
    if (!alive) return;
    twin = picked || stories.find((c) => c.id === day?.case) || stories[new Date().getDate() % Math.max(1, stories.length)];
    const old = stories.filter((c) => c.id !== twin?.id);
    main.innerHTML = `<div class="view"><div class="wrap">
      <div class="vhead"><div><h1>El mundo real</h1><p class="lede">Una noticia de hoy, una pregunta y un caso de la historia que se rompió por lo mismo.</p></div><a class="btn sm" href="#/noticias">Todas las noticias</a></div>
      <div class="wd-pair"><article class="card wd-now">${now()}</article>
        ${twin ? caseCard(twin) : ''}</div>
      ${old.length ? `<h2>Más casos que explican los conceptos</h2><div class="wd-list">${old.map((c) => `<a href="#/mundo/${c.id}"><span class="mono">${esc(c.year)}</span><b>${esc(c.title)}</b><small>${esc(c.lesson_es)}</small>${S.world?.['h:' + c.id] ? '<span class="pill ok">Visto</span>' : ''}</a>`).join('')}</div>` : ''}
    </div></div>`;
    bind(main);
  };
  const bind = (el) => {
    el.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
    el.querySelectorAll('.wd-q').forEach((q) => {
      const area = q.querySelector('textarea'), mic = q.querySelector('.cx-mic'), see = q.querySelector('[data-see]');
      if (!see) return;
      if (mic) mic.onclick = () => voice(area, mic, () => {});
      see.onclick = async () => {
        stopVoice();
        const key = q.dataset.key, a = area.value.trim(), x = key.startsWith('h:') ? twin : day;
        (S.world ||= {})[key] = { t: Date.now(), a }; logEv('mundo', { id: key }); count({ xp: 5 }); save();
        q.innerHTML = `<h3>${esc(x.question_es)}</h3>${answer(x, S.world[key])}`;
        if (a.length < 8) return;
        const r = await turn({ tipo: q.dataset.tipo, caso: key.slice(2), texto: a });
        if (r.grado) { S.world[key] = { ...S.world[key], t: Date.now(), g: r.grado, nota: r.nota }; save(); if (q.isConnected) q.innerHTML = `<h3>${esc(x.question_es)}</h3>${answer(x, S.world[key])}`; }
      };
    });
  };
  draw();
  refresh();
  api('/api/mundo').then((r) => { day = r.day; state = 'done'; }).catch(() => { state = 'done'; }).finally(() => { 
    if (!alive) return;
    // someone already answering the case on the side keeps it as it is: only the news card changes
    const card = main.querySelector('.wd-now');
    if (card && (main.querySelector('.wd-case textarea')?.value || main.querySelector('.cx-mic.on'))) { card.innerHTML = now(); bind(card); } else draw();
  });
  return () => { alive = false; stopVoice(); };
}

function method(main) {
  main.innerHTML = `<div class="view"><div class="wrap narrow"><h1>Por qué estudias así</h1><p class="lede">Cada paso de la app viene de un hallazgo publicado. También dice cuáles tienen evidencia mixta.</p>
    <div class="wd-meth">${(C.data.methods || []).map((m) => `<section><h2>${esc(m.name_es)}</h2><p>${esc(m.finding_es)}</p><p class="wd-do">${esc(m.app_es)}</p><div class="row"><span class="muted">${esc(m.who)}</span>${m.mixed ? '<span class="pill warn">Evidencia mixta</span>' : ''}${srcChip({ url: m.url, label: 'Estudio' })}</div></section>`).join('')}</div></div></div>`;
}
