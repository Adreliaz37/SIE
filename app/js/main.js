/* Shell: boot, side menu, routes (#/view/arg), the search palette (Ctrl+K), the detail drawer and the top stats. */
import { $, $$, esc, api, C, S, indexContent, loadLocal, pullState, subscribe, streak, daysTo, dayNum, errors, save, flush, sync, hasPulled, toast, logEv, addTime, ensureReserve, setBlock, absence, dayKey, stamp, setSetting } from './core.js';
import { activeClock, dayTime, sumTime } from './merge.mjs';
import { validBaseline } from './baseline.mjs';
import { mission } from './guide.js';
import * as P from './plan.mjs';
import { refresh } from './coach.js';
import { BADGES } from './motivation.js';
import { openSearch } from './search.js';
import { showUnit, closeDrawer } from './drawer.js';
import { icon } from './icons.js';
import { openAnimo } from './animo.js';
import { fire, fireSays } from './fenix.js';
import * as avisos from './avisos.js';
import { TABS, tabOf, isRoot, focused, walk, way, backTo, clean } from './tabs.mjs';

const VIEWS = {
  bloque: () => import('./views/bloque.js'),
  concepto: () => import('./views/concepto.js'),
  conceptos: () => import('./views/concepto.js'),
  mas: () => import('./views/mas.js'),
  libros: () => import('./views/libros.js'),
  semana: () => import('./views/semana.js'),
  eventos: () => import('./views/eventos.js'),
  errores: () => import('./views/errores.js'),
  mundo: () => import('./views/mundo.js'),
  coach: () => import('./views/coach.js'),
  guia: () => import('./views/guia.js'),
  hoy: () => import('./views/hoy.js'),
  parati: () => import('./views/parati.js'),
  reels: () => import('./views/reels.js'),
  series: () => import('./views/series.js'),
  temario: () => import('./views/temario.js'),
  tema: () => import('./views/temario.js'),
  practicar: () => import('./views/practicar.js'),
  jugar: () => import('./views/practicar.js'),
  simulacro: () => import('./views/simulacro.js'),
  tarjetas: () => import('./views/tarjetas.js'),
  ideas: () => import('./views/ideas.js'),
  lectura: () => import('./views/lectura.js'),
  camino: () => import('./views/camino.js'),
  juegos: () => import('./views/juegos.js'),
  mapa: () => import('./views/mapa.js'),
  esquemas: () => import('./views/esquemas.js'),
  biblioteca: () => import('./views/biblioteca.js'),
  glosario: () => import('./views/glosario.js'),
  noticias: () => import('./views/noticias.js'),
  horas: () => import('./views/horas.js'),
  progreso: () => import('./views/progreso.js'),
  plan: () => import('./views/plan.js'),
  ajustes: () => import('./views/ajustes.js'),
  avisos: () => import('./views/avisos.js'),
};
// two screens: today, and everything else. The rest stays folded.
const NAV = [
  ['', [['guia', '➜', 'Hoy', 'mission'], ['camino', '⇄', 'En el camino'], ['ideas', '✦', 'Ideas'], ['mas', '☰', 'Lo demás']]],
  ['Estudiar', [['conceptos', '◆', 'Tu fénix'], ['mapa', '✺', 'Mapa 3D'], ['errores', '✗', 'Errores', 'due'], ['simulacro', '⏱', 'Exámenes'], ['plan', '▤', 'Calendario']]],
  ['Tú', [['semana', '◐', 'Tu semana'], ['libros', '❖', 'Libros'], ['eventos', '◫', 'Cursos y eventos']]],
];
const MORE = [
  ['coach', '✎', 'Casos con tu coach'], ['practicar', '◎', 'Práctica libre'], ['mundo', '◉', 'El mundo real'], ['temario', '§', 'El SIE completo'], ['tarjetas', '↻', 'Tarjetas'], ['horas', '◷', 'Horas'], ['progreso', '▲', 'Progreso'],
  ['hoy', '▦', 'Tablero'], ['parati', '✦', 'Para ti'], ['reels', '▶', 'Explícamelo fácil'], ['series', '▦', 'Series'], ['juegos', '⚡', 'Juegos'],
  ['esquemas', '◫', 'Esquemas y ciclos'], ['biblioteca', '§', 'Leyes, reglas y cifras'], ['glosario', 'Aa', 'Glosario'],
  ['noticias', '◧', 'Noticias y fuentes'], ['ajustes', '⚙', 'Ajustes'],
];

let current = null, cleanup = null;

let trail = [];
function renderTabs(due) {
  const h = location.hash, mine = tabOf(h);
  $('#app').classList.toggle('focus', focused(h)); $('#app').classList.toggle('at-root', isRoot(h));
  $('#tabbar').innerHTML = TABS.map(([id, label]) => `<a href="#/${id}"${id === mine ? ` class="on" aria-current="${isRoot(h) ? 'page' : 'true'}"` : ''}><span class="ti">${icon(id)}${id === 'practicar' && due ? `<i aria-label="${due} por repasar">${due > 99 ? '99+' : due}</i>` : ''}</span>${label}</a>`).join('');
}

function renderNav() {
  const route = (location.hash.slice(2).split('/')[0]) || 'guia';
  const away = absence() >= 2; // coming back: no counts of what is pending
  const due = away ? 0 : errors().filter((e) => e.due <= dayNum()).length;
  renderTabs(due);
  let m = null; if (!away) try { m = mission(); } catch { /* content not ready */ }
  const link = ([id, ic, label, badge]) => {
    const on = id === route || (id === 'temario' && route === 'tema');
    const b = badge === 'due' && due ? `<span class="badge">${due}</span>` : badge === 'mission' && m?.total ? `<span class="badge${m.done === m.total ? ' soft' : ''}">${m.done}/${m.total}</span>` : '';
    return `<a class="nlink${id === 'guia' ? ' guia' : ''}" href="#/${id}"${on ? ' aria-current="page"' : ''}><span class="ni">${icon(id) || ic}</span>${label}${b}</a>`;
  };
  const moreOpen = localStorage.getItem('ruta70-more') === '1' || MORE.some(([id]) => id === route);
  $('#nav').innerHTML = NAV.map(([g, items]) => (g ? `<div class="ngroup">${g}</div>` : '') + items.map(link).join('')).join('')
    + `<details class="nmore"${moreOpen ? ' open' : ''}><summary class="nlink"><span class="ni">›</span>Más material</summary>${MORE.map(link).join('')}</details>`;
  $('#nav .nmore').ontoggle = (e) => localStorage.setItem('ruta70-more', e.target.open ? '1' : '0');
  const f = fire();
  $('#sideFoot').innerHTML = `${route === 'guia' ? '' : `<a href="#/conceptos" style="text-decoration:none;color:inherit;display:grid;gap:5px"><span>Tu fuego: <b>${fireSays(f)}</b></span><div class="bar" style="--c:var(--brand)"><span style="width:${f.pct}%"></span></div></a>`}<div class="spread"><a href="/privacy" style="color:var(--muted)">Privacidad</a><button class="btn sm ghost" id="logout">Salir</button></div>`;
  $('#logout').onclick = logout;
}
const logout = async () => { await avisos.off(true).catch(() => {}); await api('/api/logout', {}); localStorage.removeItem('ruta70-name'); location.href = '/'; };
function renderTop() {
  const k = dayKey(), d = daysTo(S.settings.examDate), min = Math.floor(sumTime(dayTime(S, k)) / 60), goal = P.dayGoal(S, k), st = streak();
  const warn = sync.state === 'offline' ? 'Sin conexión: guardado solo aquí' : sync.state === 'error' ? 'El servidor no pudo guardar' : '';
  if (current === 'guia') { $('#topStats').innerHTML = warn ? `<a class="tstat exam" href="#/ajustes" style="text-decoration:none;color:var(--warn)" title="${warn}">⚠<span class="tlong"> ${warn}</span></a>` : ''; return; } // home: one thing to do and three figures
  $('#topStats').innerHTML = `
    ${warn ? `<a class="tstat exam" href="#/ajustes" style="text-decoration:none;color:var(--warn)" title="${warn}">⚠<span class="tlong"> ${warn}</span></a>` : ''}
    <span class="tstat" title="Racha: días con al menos 4 preguntas o 10 minutos">🔥 <b>${st}</b></span>
    <a class="tstat" href="#/horas" style="text-decoration:none" title="${paused ? 'Reloj en pausa: 5 minutos sin actividad' : 'Minutos de hoy, con tu lectura'}">${paused ? '⏸' : '◷'} <b>${min}</b>${goal ? `/${goal}` : ''} min</a>
    <a class="tstat exam" href="#/plan" style="text-decoration:none" title="Días al examen">⏳ <b>${d > 0 ? d : d === 0 ? 'HOY' : '—'}</b>${d > 0 ? ' días' : ''}</a>`;
}

/* ---------- the study clock ----------
   What each screen counts as; the ones not here (menu, settings, news, progress) are not study. */
const TIME_KIND = { bloque: 'practica', concepto: 'practica', errores: 'practica', coach: 'practica', mundo: 'lectura', practicar: 'practica', jugar: 'practica', juegos: 'practica', tarjetas: 'tarjetas', camino: 'tarjetas', tema: 'lectura', reels: 'lectura', parati: 'lectura', esquemas: 'lectura', biblioteca: 'lectura', glosario: 'lectura', mapa: 'lectura' };
function kindNow() {
  const [name, a] = location.hash.slice(2).split('/');
  if (name === 'simulacro') return a === 'run' ? 'examen' : a === 'res' ? 'practica' : null;
  if (name === 'practicar' && !a) return null;
  if (name === 'bloque' && location.hash.endsWith('/leer')) return null; // paper is written down by hand
  return TIME_KIND[name] || null;
}
let kind = null, paused = false;
function startClock() {
  const clock = activeClock(Date.now());
  let lastSave = Date.now();
  const add = (ms) => { if (kind && ms > 0) addTime(kind, ms); };
  const tick = (visible = document.visibilityState === 'visible') => {
    const now = Date.now();
    add(clock.tick(now, visible));
    const was = paused; paused = !!kind && clock.idle(now);
    if (was !== paused) renderTop();
    if (kind && !paused && now - lastSave >= 60000) { lastSave = now; save(); }
  };
  const touch = () => { add(clock.touch(Date.now())); if (paused) { paused = false; renderTop(); } };
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'wheel', 'touchstart']) document.addEventListener(ev, touch, { passive: true, capture: true });
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { tick(true); endVisit(); if (kind) stamp(); flush(); }
    else { tick(false); touch(); visit = { v: current, a: location.hash.slice(2).split('/')[1] || '', t0: Date.now() }; pullState().then(freshDay); }
  });
  window.addEventListener('hashchange', () => { tick(); kind = kindNow(); touch(); });
  kind = kindNow();
}

// a screen left open since another day is drawn again: its plan, its minutes and its greeting are of that day
let drawn = '';
function freshDay() { if (drawn && drawn !== dayKey() && ['guia', 'mas', 'hoy', 'plan', 'horas', 'semana'].includes(current)) route(); }

// a block goes on through these screens; opening any other one stops its clock
const STUDY = new Set(['bloque', 'concepto', 'simulacro']);
/* Screens come from the right, leave to the right and change softly between tabs (app.css, `data-go`). The browser does it
   with a picture of each one; where it cannot, with reduced motion or after the phone's own swipe back, they just change. */
let swiped = false;
window.addEventListener('popstate', (e) => { swiped = !!e.hasUAVisualTransition; });
async function pass(go, draw) {
  const own = swiped; swiped = false;
  if (!go || own || !document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) return draw();
  document.documentElement.dataset.go = go;
  let work, bad = null;
  const t = document.startViewTransition(() => {
    work = draw().catch((e) => { bad = e; });
    const v = $('#main>.view'); if (v) v.style.animation = 'none'; // one movement, not two
    return Promise.race([work, new Promise((r) => setTimeout(r, 160))]); // a screen that waits for the server does not freeze the page
  });
  t.ready.catch(() => {}); t.finished.catch(() => {});
  await t.updateCallbackDone.catch(() => {}); await work; if (bad) throw bad;
}
const WAIT = '<div class="view"><div class="wrap"><p class="muted">Cargando…</p></div></div>';
let routes = 0; // a screen that is slow to open must not draw over the one opened after it
async function route() {
  const mine = ++routes;
  drawn = dayKey();
  const [first, ...args] = location.hash.slice(2).split('/').map(decodeURIComponent), name = first || 'guia';
  const load = VIEWS[name] || VIEWS.guia;
  endVisit();
  visit = { v: name, a: args[0] || '', t0: Date.now() };
  if (first && !STUDY.has(first)) setBlock(null);
  current = name; $('#app').classList.toggle('at-home', name === 'guia');
  $('#animoBtn').hidden = name === 'guia' || location.hash.startsWith('#/simulacro/run'); // the home has its own; a timed exam, none
  closeMenu(); const from = trail; trail = walk(trail, location.hash);
  renderNav(); renderTop();
  const main = $('#main');
  const close = () => { if (cleanup) { try { cleanup(); } catch { /* */ } cleanup = null; } };
  // the screen that leaves stays in sight until the next one is ready to be drawn; if that takes long, it says so
  const slow = setTimeout(() => { if (mine !== routes) return; close(); main.innerHTML = WAIT; }, 140);
  main.inert = true;
  try {
    const mod = await load(); clearTimeout(slow);
    if (mine !== routes) return;
    await pass(way(from, trail), async () => {
      if (mine !== routes) return;
      close(); main.inert = false; main.scrollTop = 0;
      main.innerHTML = WAIT; // a screen that asks the server first never leaves the old one alive behind it
      const leave = (await mod.render(main, name, args, () => mine === routes)) || null;
      if (mine !== routes) { leave?.(); return; }
      cleanup = leave;
      renderCoach();
    });
  } catch (e) {
    console.error(e);
    clearTimeout(slow); if (mine !== routes) return;
    close(); main.inert = false;
    main.innerHTML = `<div class="view"><div class="wrap"><div class="empty">No se pudo abrir esta vista. ${esc(e.message)}</div></div></div>`;
  }
}

/* every screen you stay on 20 s or more goes into the diary */
let visit = null;
function endVisit() {
  if (!visit) return;
  const sec = Math.round((Date.now() - visit.t0) / 1000);
  if (sec >= 20) { logEv('view', { v: visit.v, a: visit.a, s: sec }); save(); }
  visit = null;
}

/* the strip: while a block is under way, the way back to it from any other screen */
let ready = false;
function renderCoach() {
  const el = $('#coach');
  let m; try { m = ready ? mission() : null; } catch { m = null; }
  const on = m?.now && m.done && !['guia', 'bloque', 'concepto', 'practicar', 'coach', 'simulacro', 'camino'].includes(current);
  el.hidden = !on;
  if (on) el.innerHTML = `<span class="ctext">En tu bloque sigue: <b>${esc(m.now.title)}</b></span><a class="btn sm" href="#/bloque/${m.b}">Volver al bloque</a>`;
}

function checkBadges() {
  if (location.hash.startsWith('#/simulacro')) return; // not over an exam or its review
  for (const [id, ic, name, desc, test] of BADGES) if (!S.badges[id] && test(S)) { S.badges[id] = Date.now(); toast(`${ic} Logro: ${name} — ${desc}`, 4200); }
}

function closeMenu() { $('#app').classList.remove('menu-open'); $('#scrim').hidden = true; }

function applyTheme() {
  const t = window.ruta70Theme(S.settings.theme || 'auto'), b = $('#themeBtn'), to = t === 'dark' ? 'claro' : 'oscuro';
  if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); b.title = `Modo ${to}`; b.setAttribute('aria-label', `Cambiar a modo ${to}`); if (current === 'mapa') route(); }
  document.title = S.settings.discreetTitle ? 'Notas' : `${brand()} · SIE`;
}

/* The app carries the learner's name. It comes from their account, never from this public repository. */
const fillExamInfo = (e) => { if (!P.fillExam(S, e)) return false; setSetting('examFill', e.day); return true; };
const brand = () => { const n = localStorage.getItem('ruta70-name'); return n ? `Fénix de ${n}` : 'Fénix'; };
function applyName(n) {
  if (n) localStorage.setItem('ruta70-name', n);
  $('#brandName').textContent = brand();
  document.title = S.settings.discreetTitle ? 'Notas' : `${brand()} · SIE`;
}

/* Once per learner: the scores from before the app (kept by the server, not by this repository) and the questions set apart
   for the mock exams. Only after the server's copy is here, so a second device finds them done. */
let firstDone = false, firstBusy = false;
async function firstTime() {
  if (firstDone || firstBusy || !hasPulled()) return;
  firstBusy = true;
  let changed = false;
  if (!(S.reserve?.v >= 2)) { ensureReserve(); changed = true; }
  try {
    const { baseline, name, exam } = await api('/api/me'); if (fillExamInfo(exam) && ['plan', 'guia'].includes(current)) route();
    applyName(name);
    if (validBaseline(baseline) && JSON.stringify(S.baseline) !== JSON.stringify(baseline)) { S.baseline = baseline; changed = true; }
    firstDone = true;
  } catch { /* tried again when the server answers */ }
  firstBusy = false;
  if (changed) save();
}

/* An app on the home screen can stay open for days. When a new version is out it loads itself again, but only on arriving
   at a tab or coming back to one: never over a question, a card or something being written. Once per version. */
let build = '', newer = '';
const renew = () => {
  if (!newer || sessionStorage.getItem('ruta70-build') === newer || !$('#palette').hidden || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return false;
  sessionStorage.setItem('ruta70-build', newer); save(); flush(); location.reload(); return true;
};
async function checkBuild() {
  try { const { v } = await api('/api/version'); if (!build) build = v; else newer = v !== build ? v : ''; } catch { return; } // offline: next time
  if (newer && ['guia', 'practicar', 'mas'].includes(clean(location.hash))) renew();
}

async function boot() {
  avisos.listen(); // a notice that was touched says which screen to open
  loadLocal();
  applyName();
  applyTheme();
  $('#menuBtn').onclick = () => { $('#app').classList.add('menu-open'); $('#scrim').hidden = false; };
  $('#scrim').onclick = closeMenu;
  $('#backBtn').onclick = () => { location.hash = `#/${backTo(trail, $('#main .vback')?.getAttribute('href'))}`; };
  // the tab you are already on takes you to its top
  $('#tabbar').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && clean(a.getAttribute('href')) === clean(location.hash)) { e.preventDefault(); ($('#idbox') || $('#main')).scrollTo({ top: 0, behavior: 'smooth' }); } });
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-app]'); if (!b) return; ({ buscar: () => openSearch(), letra: () => $('#letraBtn').click(), tema: () => $('#themeBtn').click(), salir: logout })[b.dataset.app]?.(); });
  const LETRA = ['normal', 'grande', 'muy grande'], letra = (n) => { const b = $('#letraBtn'); b.innerHTML = '<span>A<small>a</small></span>'; b.title = `Letra ${LETRA[n]}. Cambiar tamaño`; b.setAttribute('aria-label', b.title); };
  letra(window.ruta70Letra());
  $('#animoBtn').onclick = () => openAnimo();
  document.addEventListener('click', (e) => { if (e.target.closest?.('.an-open')) openAnimo(); });
  $('#letraBtn').onclick = () => { const n = window.ruta70Letra((window.ruta70Letra() + 1) % 3); letra(n); toast(`Letra ${LETRA[n]}`); if (current === 'mapa' || current === 'guia' || current === 'conceptos') route(); };
  $('#themeBtn').onclick = () => { setSetting('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); applyTheme(); };
  $('#searchBtn').onclick = () => openSearch();
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
  });
  let data;
  try { data = await api('/api/content'); } catch (e) { $('#main').innerHTML = `<div class="view"><div class="empty">No se pudo cargar el contenido (${esc(e.message)}).</div></div>`; return; }
  indexContent(data);
  startClock(); // before the router, so a screen's last seconds count as that screen
  window.addEventListener('hashchange', () => { if (!$('#drawer').hidden) closeDrawer(); if (newer && isRoot(location.hash) && renew()) return; route(); }); // the detail does not stay over the next screen
  let navT = null, coachT = null;
  subscribe(() => { renderTop(); clearTimeout(coachT); coachT = setTimeout(renderCoach, 300); clearTimeout(navT); navT = setTimeout(() => { if (current) renderNav(); }, 400); applyTheme(); checkBadges(); if (ready && sync.state === 'ok') { if (!firstDone) firstTime(); else if (!(S.reserve?.v >= 2)) { ensureReserve(); save(); } } });
  // the server's copy first (another device may be ahead), then draw: nothing is saved before it is read
  await pullState();
  await firstTime();
  await Promise.race([refresh(), new Promise((r) => setTimeout(r, 4000))]); // the questions the coach wrote are part of the plan
  ready = true; checkBuild(); avisos.keep();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkBuild(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) checkBuild(); });
  applyTheme();
  renderTop();
  await route();
  // a study day starts at midnight: keep the top bar honest when the tab stays open
  setInterval(() => { renderTop(); renderCoach(); freshDay(); }, 60 * 1000);
  window.__sie = { C, S, showUnit, save, toast }; // handy in the console
}
boot();
