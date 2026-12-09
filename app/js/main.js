/* Shell: boot, side menu, routes (#/view/arg), the search palette (Ctrl+K), the detail drawer and the top stats. */
import { $, $$, esc, api, C, S, indexContent, loadLocal, pullState, subscribe, streak, today, daysTo, level, dueIds, save, toast, bookProgress } from './core.js';
import { BADGES } from './motivation.js';
import { openSearch } from './search.js';
import { showUnit } from './drawer.js';

const VIEWS = {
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
const NAV = [
  ['Estudiar', [
    ['hoy', '◉', 'Hoy'],
    ['parati', '✦', 'Para ti'],
    ['reels', '▶', 'Explícamelo fácil'],
    ['series', '▦', 'Series'],
    ['temario', '❖', 'El SIE completo'],
  ]],
  ['Practicar', [
    ['practicar', '◎', 'Práctica'],
    ['simulacro', '⏱', 'Simulacros'],
    ['tarjetas', '↻', 'Repaso espaciado', 'due'],
    ['juegos', '⚡', 'Juegos'],
  ]],
  ['Entender', [
    ['mapa', '✺', 'Mapa 3D'],
    ['esquemas', '◫', 'Esquemas y ciclos'],
    ['biblioteca', '§', 'Leyes, reglas y cifras'],
    ['glosario', 'Aa', 'Glosario'],
    ['noticias', '◧', 'Noticias y fuentes'],
  ]],
  ['Tú', [
    ['progreso', '▲', 'Progreso'],
    ['plan', '▤', 'Plan al 28 de dic.'],
    ['ajustes', '⚙', 'Ajustes'],
  ]],
];

let current = null, cleanup = null;

function renderNav() {
  const route = (location.hash.slice(2).split('/')[0]) || 'hoy';
  const due = dueIds().length;
  $('#nav').innerHTML = NAV.map(([g, items]) => `<div class="ngroup">${g}</div>` + items.map(([id, ic, label, badge]) => {
    const on = id === route || (id === 'temario' && route === 'tema');
    const b = badge === 'due' && due ? `<span class="badge">${due}</span>` : '';
    return `<a class="nlink" href="#/${id}"${on ? ' aria-current="page"' : ''}><span class="ni">${ic}</span>${label}${b}</a>`;
  }).join('')).join('');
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
  const [name = 'hoy', ...args] = location.hash.slice(2).split('/').map(decodeURIComponent);
  const load = VIEWS[name] || VIEWS.hoy;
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
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="view"><div class="wrap"><div class="empty">No se pudo abrir esta vista. ${esc(e.message)}</div></div></div>`;
  }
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
  let navT = null;
  subscribe(() => { renderTop(); clearTimeout(navT); navT = setTimeout(() => { if (current) renderNav(); }, 400); applyTheme(); checkBadges(); });
  renderTop();
  await route();
  // the server's copy may be newer (another device): take it and redraw
  if (await pullState()) { applyTheme(); renderTop(); route(); }
  // a study day starts at midnight: keep the top bar honest when the tab stays open
  setInterval(renderTop, 60 * 1000);
  window.__sie = { C, S, showUnit, save, toast }; // handy in the console
}
boot();
