/* #/ideas: the ideas of the day, one per screen. It has an end on purpose, and the end leads to what is due today.
   It is not study: it adds no hours. #/ideas/guardadas: the ones kept. */
import { esc, C, S, save, dayKey, daysTo, toggleMark } from '../core.js';
import { mission } from '../guide.js';
import { handOf, readToday, spoken, THEMES, DAILY, EXTRA } from '../ideas.mjs';
import { say, hush } from '../animo.js';

const all = () => C.data.ideas || [];
const src = (x) => `${esc(x.book)}<small>${esc(x.by)}, ${esc(x.year)}${x.where && !/a lo largo/i.test(x.where) ? `. ${esc(x.where)}` : ''}</small>`;
const keep = (x) => `<button class="id-b${S.saved[x.id] ? ' on' : ''}" data-save="${x.id}" aria-pressed="${!!S.saved[x.id]}">${S.saved[x.id] ? '★ Guardada' : '☆ Guardar'}</button>`;
const body = (x) => `<div class="id-more"><p>${esc(x.more)}</p><p class="id-lim"><b>Ojo.</b> ${esc(x.limit)}</p></div>`;

function kept(main) {
  const list = all().filter((x) => S.saved[x.id]).sort((a, b) => S.saved[b.id] - S.saved[a.id]);
  main.innerHTML = `<div class="view"><div class="wrap narrow id-kept"><div><a class="btn sm ghost vback" href="#/ideas">← Ideas de hoy</a></div><div><h1>${list.length ? `${list.length} idea${list.length > 1 ? 's' : ''} guardada${list.length > 1 ? 's' : ''}` : 'Todavía no guardas ninguna.'}</h1>${list.length ? '' : '<p class="lede">Toca Guardar en la que quieras volver a leer.</p>'}</div>
    ${list.map((x) => `<details class="card"><summary><b>${esc(x.title)}</b><small class="muted">${esc(x.book)}, ${esc(x.by)}</small></summary><p>${esc(x.idea)}</p>${body(x)}<p><b>Pruébalo:</b> ${esc(x.act)}</p>${keep(x)}</details>`).join('')}</div></div>`;
  main.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => { toggleMark('saved', b.dataset.save); kept(main); }));
}

export function render(main, name, args) {
  if (!all().length) { main.innerHTML = '<div class="view"><div class="empty">Las ideas no cargaron. Abre la app con señal y vuelve a intentar.</div></div>'; return; }
  if (args[0] === 'guardadas') { kept(main); return; }
  const day = dayKey(), left = daysTo(S.settings.examDate);
  let n = readToday(all(), S.seen, day) > DAILY ? DAILY + EXTRA : DAILY, list, io, on = false, at = 0, timer = 0;
  main.style.overflow = 'hidden';
  const next = () => { let m = null; try { m = mission(); } catch { /* content not ready */ } return m?.b ? { href: `#/bloque/${m.b}`, text: 'Ir a lo de hoy' } : { href: '#/guia', text: 'Volver al inicio' }; };
  const card = (x, i) => `<section class="id-s" data-i="${i}" data-t="${x.theme}"><article class="id-c"><p class="eyebrow">${THEMES[x.theme]}</p><h2>${esc(x.title)}</h2><p class="id-i">${esc(x.idea)}</p>
    <details><summary>Por qué, y cuándo no</summary>${body(x)}</details>
    <p class="id-act"><b>Hoy</b>${esc(x.act)}</p><footer><p class="id-src">${src(x)}</p><div>${keep(x)}<button class="id-b" data-say>▶ Escuchar</button></div></footer></article></section>`;
  const end = () => { const go = next(); return `<section class="id-s id-end" data-i="${list.length}"><article class="id-c"><p class="eyebrow">${list.length} ideas</p><h2>Hasta aquí por hoy.</h2><p class="id-i">Quédate con una y úsala. ${n > DAILY ? 'Mañana hay otras.' : 'Este scroll sí se acaba: lo que sigue es lo tuyo.'}</p><a class="btn gold lg" href="${go.href}">${go.text}</a><div class="id-two">${n > DAILY || list.length < DAILY ? '' : `<button class="id-b" data-more>Otras ${EXTRA}, y ya</button>`}<a class="id-b" href="#/ideas/guardadas">Mis guardadas</a></div></article></section>`; };
  const go = (i, smooth = true) => main.querySelectorAll('.id-s')[i]?.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' });
  const read = (i) => { const x = list[i]; if (x && !(S.seen[x.id] && S.seen[x.id] >= new Date().setHours(0, 0, 0, 0))) { S.seen[x.id] = Date.now(); save(); } };
  const voice = (yes) => { on = yes; hush(); main.querySelectorAll('[data-say]').forEach((b) => (b.textContent = on ? '■ Parar' : '▶ Escuchar')); if (on) talk(); };
  // reading aloud goes from one to the next until the end
  const talk = () => { const i = at, x = list[i]; if (!on || !x) return voice(false); say(spoken(x), () => { if (!on || at !== i) return; read(i); if (i + 1 >= list.length) { voice(false); go(i + 1); } else go(i + 1); }); };
  const draw = (start) => {
    list = handOf({ ideas: all(), seen: S.seen, day, n, exam: left > 0 });
    main.innerHTML = `<div class="id"><div class="id-bar" aria-hidden="true">${list.map(() => '<i></i>').join('')}</div><a class="id-x vback" href="#/guia" aria-label="Salir">✕</a><div class="id-box" id="idbox" tabindex="-1">${list.map(card).join('')}${end()}</div></div>`;
    const box = main.querySelector('#idbox'), bars = main.querySelectorAll('.id-bar i');
    io?.disconnect();
    io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = Number(e.target.dataset.i), moved = i !== at; at = i; clearTimeout(timer);
      bars.forEach((b, k) => b.classList.toggle('on', k <= i));
      timer = setTimeout(() => read(i), 2500);
      if (on && moved) talk();
    }), { root: box, threshold: 0.55 });
    main.querySelectorAll('.id-s').forEach((s) => io.observe(s));
    main.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => { const yes = toggleMark('saved', b.dataset.save); b.classList.toggle('on', yes); b.setAttribute('aria-pressed', yes); b.textContent = yes ? '★ Guardada' : '☆ Guardar'; }));
    main.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => voice(!on)));
    main.querySelector('[data-more]')?.addEventListener('click', () => { const from = list.length; list.forEach((_, i) => read(i)); n = DAILY + EXTRA; draw(from); });
    at = start; if (start) go(start, false);
    box.focus({ preventScroll: true });
  };
  const done = readToday(all(), S.seen, day); draw(Math.min(done, n)); // back where you were
  const key = (e) => { if (document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; const d = { ArrowDown: 1, ArrowRight: 1, j: 1, ArrowUp: -1, ArrowLeft: -1, k: -1 }[e.key]; if (d) { e.preventDefault(); go(Math.max(0, Math.min(list.length, at + d))); } };
  document.addEventListener('keydown', key);
  return () => { on = false; hush(); clearTimeout(timer); io?.disconnect(); document.removeEventListener('keydown', key); main.style.overflow = ''; };
}
