/* Shell: boot, side menu, routes (#/view/arg), the search palette (Ctrl+K), the detail drawer and the top stats. */
import { $, $$, esc, api, C, S, indexContent, loadLocal, pullState, subscribe, streak, today, daysTo, level, dueIds, save, toast, bookProgress, logEv } from './core.js';
import { mission } from './guide.js';
import { BADGES } from './motivation.js';
import { openSearch } from './search.js';
import { showUnit } from './drawer.js';

const VIEWS = {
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
  progreso: () => import('./views/progreso.js'),
  plan: () => import('./views/plan.js'),
  ajustes: () => import('./views/ajustes.js'),
};
// focused menu: the guide first, the four things you do every day, then everything else folded under "Más material"
const NAV = [
  ['', [['guia', '➜', 'Tu guía', 'mission']]],
  ['Estudiar', [
    ['temario', '❖', 'Leer el SIE'],
    ['practicar', '◎', 'Práctica'],
    ['simulacro', '⏱', 'Simulacros'],
    ['tarjetas', '↻', 'Repaso espaciado', 'due'],
  ]],
  ['Tú', [
    ['progreso', '▲', 'Progreso'],
    ['plan', '▤', 'Plan al 28 de dic.'],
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
  const due = dueIds().length;
  let m = null; try { m = mission(); } catch { /* content not ready */ }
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
  const d = daysTo(S.settings.examDate), t = today(), st = streak();
  const goal = S.settings.dailyGoal;
  $('#topStats').innerHTML = `
    <span class="tstat" title="Racha de días con al menos 5 preguntas">🔥 <b>${st}</b></span>
    <span class="tstat" title="Preguntas de hoy / meta">◎ <b>${t.q}</b>/${goal}</span>
    <a class="tstat exam" href="#/plan" style="text-decoration:none" title="Días al examen">⏳ <b>${d > 0 ? d : d === 0 ? 'HOY' : '—'}</b>${d > 0 ? ' días' : ''}</a>`;
}

async function route() {
  const [name = 'guia', ...args] = location.hash.slice(2).split('/').map(decodeURIComponent);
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
    if (current !== name) return;
    main.scrollTop = 0;
    cleanup = (await mod.render(main, name, args)) || null;
    renderCoach();
  } catch (e) {
    console.error(e);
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
let lastDone = null;
function renderCoach() {
  const el = $('#coach');
  let m; try { m = mission(); } catch { el.hidden = true; return; }
  const doneIds = m.steps.filter((s) => s.done).map((s) => s.i);
  if (lastDone && doneIds.length > lastDone.length) {
    const fresh = m.steps.find((s) => s.done && !lastDone.includes(s.i));
    if (fresh) toast(m.now ? `✓ ${fresh.title}. Siguiente: ${m.now.title}` : '✓ ¡Misión del día cumplida!', 5200);
    if (!m.now) import('./core.js').then((c) => c.confetti());
  }
  lastDone = doneIds;
  if (current === 'guia' || current === 'simulacro' && location.hash.includes('/run')) { el.hidden = true; return; }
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
  window.addEventListener('hashchange', route);
  let navT = null, coachT = null;
  subscribe(() => { renderTop(); clearTimeout(coachT); coachT = setTimeout(renderCoach, 300); clearTimeout(navT); navT = setTimeout(() => { if (current) renderNav(); }, 400); applyTheme(); checkBadges(); });
  // the server's copy first (another device may be ahead), then draw: nothing is saved before it is read
  await pullState();
  applyTheme();
  renderTop();
  await route();
  // a study day starts at midnight: keep the top bar honest when the tab stays open
  setInterval(() => { renderTop(); renderCoach(); }, 60 * 1000);
  // study time: 15 s ticks while the tab is visible and you touched it in the last 90 s
  let touched = Date.now();
  for (const ev of ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart']) document.addEventListener(ev, () => (touched = Date.now()), { passive: true, capture: true });
  let ticks = 0;
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - touched < 90000) { today().sec = (today().sec || 0) + 15; if (++ticks % 4 === 0) save(); } }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { endVisit(); visit = { v: current, a: location.hash.slice(2).split('/')[1] || '', t0: Date.now() }; } else if (visit) visit.t0 = Date.now(); });
  window.__sie = { C, S, showUnit, save, toast }; // handy in the console
}
boot();
