/* Shell: boot, side menu, routes (#/view/arg), the search palette (Ctrl+K), the detail drawer and the top stats. */
import { $, $$, esc, api, C, S, indexContent, loadLocal, pullState, subscribe, streak, daysTo, level, dueIds, save, flush, sync, hasPulled, toast, bookProgress, logEv, addTime, minutesOn, ensureReserve, absence, dayKey, stamp } from './core.js';
import { activeClock } from './merge.mjs';
import { validBaseline } from './baseline.mjs';
import { mission } from './guide.js';
import { BADGES } from './motivation.js';
import { openSearch } from './search.js';
import { showUnit } from './drawer.js';

const VIEWS = {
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
};
// focused menu: the guide first, the four things you do every day, then everything else folded under "Más material"
const NAV = [
  ['', [['guia', '➜', 'Tu guía', 'mission'], ['coach', '✎', 'Tu coach'], ['mundo', '◐', 'El mundo real']]],
  ['Estudiar', [
    ['temario', '❖', 'Leer el SIE'],
    ['practicar', '◎', 'Práctica'],
    ['simulacro', '⏱', 'Simulacros'],
    ['tarjetas', '↻', 'Repaso espaciado', 'due'],
  ]],
  ['Tú', [
    ['horas', '◷', 'Horas de estudio'],
    ['progreso', '▲', 'Progreso'],
    ['plan', '▤', 'Plan'],
  ]],
];
const MORE = [
  ['hoy', '◉', 'Tablero'], ['parati', '✦', 'Para ti'], ['reels', '▶', 'Explícamelo fácil'], ['series', '▦', 'Series'], ['juegos', '⚡', 'Juegos'],
  ['mapa', '✺', 'Mapa 3D'], ['esquemas', '◫', 'Esquemas y ciclos'], ['biblioteca', '§', 'Leyes, reglas y cifras'], ['glosario', 'Aa', 'Glosario'],
  ['noticias', '◧', 'Noticias y fuentes'], ['ajustes', '⚙', 'Ajustes'],
];

let current = null, cleanup = null;

function renderNav() {
  const route = (location.hash.slice(2).split('/')[0]) || 'guia';
  const away = absence() >= 2; // coming back: no counts of what is pending
  const due = away ? 0 : dueIds().length;
  let m = null; if (!away) try { m = mission(); } catch { /* content not ready */ }
  const link = ([id, ic, label, badge]) => {
    const on = id === route || (id === 'temario' && route === 'tema');
    const b = badge === 'due' && due ? `<span class="badge">${due}</span>` : badge === 'mission' && m ? `<span class="badge${m.done === m.total ? ' soft' : ''}">${m.done}/${m.total}</span>` : '';
    return `<a class="nlink${id === 'guia' ? ' guia' : ''}" href="#/${id}"${on ? ' aria-current="page"' : ''}><span class="ni">${ic}</span>${label}${b}</a>`;
  };
  const moreOpen = localStorage.getItem('ruta70-more') === '1' || MORE.some(([id]) => id === route);
  $('#nav').innerHTML = NAV.map(([g, items]) => (g ? `<div class="ngroup">${g}</div>` : '') + items.map(link).join('')).join('')
    + `<details class="nmore"${moreOpen ? ' open' : ''}><summary class="nlink"><span class="ni">›</span>Más material</summary>${MORE.map(link).join('')}</details>`;
  $('#nav .nmore').ontoggle = (e) => localStorage.setItem('ruta70-more', e.target.open ? '1' : '0');
  const lv = level(), bk = bookProgress();
  $('#sideFoot').innerHTML = `<a href="#/progreso" style="text-decoration:none;color:inherit;display:grid;gap:5px"><div class="spread"><span>Libro del SIE</span><b class="mono">${(bk.p * 100).toFixed(1)}%</b></div><div class="bar" style="--c:var(--brand)"><span style="width:${bk.p * 100}%"></span></div><span style="font-size:11.5px">Página ${bk.page} de ${bk.pages} · ${bk.done}/23 capítulos dominados</span></a>`;
  $('#sideFoot').innerHTML += `<div class="spread"><span>Nivel <b>${lv.lv}</b></span><span class="mono">${lv.into}/${lv.need} XP</span></div><div class="bar" style="--c:var(--gold)"><span style="width:${(lv.into / lv.need) * 100}%"></span></div><div class="spread"><a href="/privacy" style="color:var(--muted)">Avisos</a><button class="btn sm ghost" id="logout">Salir</button></div>`;
  $('#logout').onclick = async () => { await api('/api/logout', {}); location.href = '/'; };
}
function renderTop() {
  const d = daysTo(S.settings.examDate), min = minutesOn(), st = streak();
  const warn = sync.state === 'offline' ? 'Sin conexión: guardado solo aquí' : sync.state === 'error' ? 'El servidor no pudo guardar' : '';
  $('#topStats').innerHTML = `
    ${warn ? `<a class="tstat exam" href="#/ajustes" style="text-decoration:none;color:var(--warn)" title="${warn}">⚠<span class="tlong"> ${warn}</span></a>` : ''}
    <span class="tstat" title="Racha: días con al menos 4 preguntas o 10 minutos">🔥 <b>${st}</b></span>
    <a class="tstat" href="#/horas" style="text-decoration:none" title="${paused ? 'Reloj en pausa: 2 minutos sin actividad' : 'Minutos activos de hoy'}">${paused ? '⏸' : '◷'} <b>${min}</b>/${S.settings.dayMin} min</a>
    <a class="tstat exam" href="#/plan" style="text-decoration:none" title="Días al examen">⏳ <b>${d > 0 ? d : d === 0 ? 'HOY' : '—'}</b>${d > 0 ? ' días' : ''}</a>`;
}

/* ---------- the study clock ----------
   What each screen counts as; the ones not here (menu, settings, news, progress) are not study. */
const TIME_KIND = { coach: 'practica', mundo: 'lectura', practicar: 'practica', jugar: 'practica', juegos: 'practica', tarjetas: 'tarjetas', tema: 'lectura', reels: 'lectura', parati: 'lectura', esquemas: 'lectura', biblioteca: 'lectura', glosario: 'lectura', mapa: 'lectura' };
function kindNow() {
  const [name, a] = location.hash.slice(2).split('/');
  if (name === 'simulacro') return a === 'run' ? 'examen' : a === 'res' ? 'practica' : null;
  if (name === 'practicar' && !a) return null;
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
function freshDay() { if (drawn && drawn !== dayKey() && ['guia', 'hoy', 'plan', 'horas'].includes(current)) route(); }

let routes = 0; // a screen that is slow to open must not draw over the one opened after it
async function route() {
  const mine = ++routes;
  drawn = dayKey();
  const [first, ...args] = location.hash.slice(2).split('/').map(decodeURIComponent), name = first || 'guia';
  const load = VIEWS[name] || VIEWS.guia;
  endVisit();
  visit = { v: name, a: args[0] || '', t0: Date.now() };
  if (cleanup) { try { cleanup(); } catch { /* */ } cleanup = null; }
  current = name;
  closeMenu();
  renderNav();
  const main = $('#main');
  main.innerHTML = '<div class="view"><div class="wrap"><p class="muted">Cargando…</p></div></div>';
  try {
    const mod = await load();
    if (mine !== routes) return;
    main.scrollTop = 0;
    const leave = (await mod.render(main, name, args, () => mine === routes)) || null;
    if (mine !== routes) { leave?.(); return; }
    cleanup = leave;
    renderCoach();
  } catch (e) {
    console.error(e);
    if (mine !== routes) return;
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

/* the coach strip: on every screen but the guide, the step that comes next; a toast when a step gets done */
let lastDone = null, ready = false;
function renderCoach() {
  const el = $('#coach');
  if (!ready || absence() >= 2) { el.hidden = true; return; }
  let m; try { m = mission(); } catch { el.hidden = true; return; }
  const doneIds = m.steps.filter((s) => s.done).map((s) => s.i);
  if (lastDone && doneIds.length > lastDone.length) {
    const fresh = m.steps.find((s) => s.done && !lastDone.includes(s.i));
    if (fresh) toast(m.now ? `✓ ${fresh.title}. Siguiente: ${m.now.title}` : '✓ Lo de hoy está hecho.', 5200);
    if (!m.now) import('./core.js').then((c) => c.confetti());
  }
  lastDone = doneIds;
  if (['guia', 'coach', 'practicar', 'tema', 'horas'].includes(current) || current === 'simulacro' && location.hash.includes('/run')) { el.hidden = true; return; }
  el.hidden = false;
  const here = m.now && location.hash === m.now.href;
  el.className = 'coach' + (m.now ? '' : ' ok');
  el.innerHTML = m.now
    ? `<span class="cstep">PASO ${m.now.i + 1}/${m.total}</span><span class="ctext">${here ? 'Estás en el paso de ahora: ' : 'Ahora toca: '}<b>${esc(m.now.title)}</b>${m.now.prog ? ` · ${esc(m.now.prog)}` : ''}</span><span class="cbar"><span style="width:${(m.done / m.total) * 100}%"></span></span>${here ? '<a class="btn sm" href="#/guia">Ver guía</a>' : `<a class="btn sm brand" href="${m.now.href}">Ir →</a>`}`
    : `<span class="cstep">✓ ${m.total}/${m.total}</span><span class="ctext">Misión de hoy cumplida. Todo lo demás es extra.</span><a class="btn sm" href="#/guia">Ver guía</a>`;
}

function checkBadges() {
  const x = { streak: streak() };
  for (const [id, ic, name, desc, test] of BADGES) if (!S.badges[id] && test(S, x)) { S.badges[id] = Date.now(); toast(`${ic} Logro: ${name} — ${desc}`, 4200); }
}

function closeMenu() { $('#app').classList.remove('menu-open'); $('#scrim').hidden = true; }

function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme || 'light';
  document.title = S.settings.discreetTitle ? 'Notas' : 'Ruta 70 · SIE';
}

/* Once per learner: the scores from before the app (kept by the server, not by this repository) and the questions set apart
   for the mock exams. Only after the server's copy is here, so a second device finds them done. */
let firstDone = false, firstBusy = false;
async function firstTime() {
  if (firstDone || firstBusy || !hasPulled()) return;
  firstBusy = true;
  let changed = false;
  if (!S.reserve) { ensureReserve(); changed = true; }
  try {
    const { baseline } = await api('/api/me');
    if (validBaseline(baseline) && JSON.stringify(S.baseline) !== JSON.stringify(baseline)) { S.baseline = baseline; changed = true; }
    firstDone = true;
  } catch { /* tried again when the server answers */ }
  firstBusy = false;
  if (changed) save();
}

async function boot() {
  loadLocal();
  applyTheme();
  $('#menuBtn').onclick = () => { $('#app').classList.add('menu-open'); $('#scrim').hidden = false; };
  $('#scrim').onclick = closeMenu;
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
  window.addEventListener('hashchange', route);
  let navT = null, coachT = null;
  subscribe(() => { renderTop(); clearTimeout(coachT); coachT = setTimeout(renderCoach, 300); clearTimeout(navT); navT = setTimeout(() => { if (current) renderNav(); }, 400); applyTheme(); checkBadges(); if (ready && sync.state === 'ok') { if (!firstDone) firstTime(); else if (!S.reserve) { ensureReserve(); save(); } } });
  // the server's copy first (another device may be ahead), then draw: nothing is saved before it is read
  await pullState();
  await firstTime();
  ready = true;
  applyTheme();
  renderTop();
  await route();
  // a study day starts at midnight: keep the top bar honest when the tab stays open
  setInterval(() => { renderTop(); renderCoach(); freshDay(); }, 60 * 1000);
  window.__sie = { C, S, showUnit, save, toast }; // handy in the console
}
boot();
