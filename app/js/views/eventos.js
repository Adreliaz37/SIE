/* Courses and events, written down by hand. They are not study: nothing here adds hours, and the app never signs up nor
   pays for anything. */
import { esc, S, save, dayKey, parseDay, fmtDate, toast } from '../core.js';
import { COURSE, SOURCES, EVENT_STATES, EVENTS } from '../plan-data.mjs';
import { P } from '../today.js';

const usd = (n) => `$${n.toLocaleString('en-US')}`;
const long = (k) => fmtDate(parseDay(k), { weekday: 'long', day: 'numeric', month: 'long' });
const hour = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
const web = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const states = (st) => `<select class="field" name="st" aria-label="Estado">${EVENT_STATES.map(([k, l]) => `<option value="${k}"${k === st ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
function put(id, x) {
  const old = S.events.find((e) => e.id === id), t = Math.max(Date.now(), (old?.t || 0) + 1);
  if (old) Object.assign(old, x, { t }); else S.events.push({ ...(EVENTS.find((e) => e.id === id) || {}), id, ...x, t });
  save();
}
const fields = (e = {}) => `<div class="hform"><label class="wide">Nombre<input class="field" name="name" maxlength="140" value="${esc(e.name)}" required></label>
  <label>Fecha<input class="field" type="date" name="day" value="${esc(e.day)}" required></label><label>Empieza (Chicago)<input class="field" type="time" name="at" value="${esc(e.at)}"></label><label>Termina<input class="field" type="time" name="to" value="${esc(e.to)}"></label>
  <label>Lugar o virtual<input class="field" name="place" maxlength="120" value="${esc(e.place)}"></label><label>Costo<input class="field" name="cost" maxlength="60" value="${esc(e.cost)}"></label><label>Fecha límite<input class="field" type="date" name="due" value="${esc(e.due)}"></label><label>Estado${states(e.st || 'interesa')}</label>
  <label class="wide">Enlace<input class="field" type="url" name="url" value="${esc(e.url)}" placeholder="https://"></label></div>`;

export function render(main, name, args) {
  const k = dayKey(), exam = S.settings.examDate, list = P.eventsOf(S).filter((e) => e.id !== COURSE.id), c = { st: 'interesa', ...(S.events.find((e) => e.id === COURSE.id) || {}) }, now = P.priceOn(COURSE, k);
  const live = list.filter((e) => e.day >= k && e.st !== 'descartado'), rest = list.filter((e) => !live.includes(e)), openId = args?.[0];
  const card = (e) => { const w = P.warnings(e, list, exam); return `<article class="card ev" id="${esc(e.id)}"><div class="ev-top"><div><h3>${esc(e.name)}</h3><p>${long(e.day)}${e.at ? `, ${hour(e.at)}${e.to ? ` a ${hour(e.to)}` : ''}` : '. Hora por confirmar'}</p><p class="muted">${esc(e.place || 'Lugar por confirmar')}. ${e.cost ? esc(e.cost) : 'Costo por confirmar'}.${e.due ? ` Fecha límite: ${fmtDate(parseDay(e.due))}.` : ''}</p></div><span class="pill ${e.st === 'inscrito' || e.st === 'asisti' ? 'ok' : 'soft'}">${EVENT_STATES.find((s) => s[0] === e.st)?.[1] || ''}</span></div>
    ${w.map((x) => `<p class="ms-warn">${esc(x)}</p>`).join('')}
    <div class="row">${web(e.url) ? `<a class="btn sm" href="${esc(web(e.url))}" target="_blank" rel="noopener noreferrer">Abrir la página</a>` : ''}</div>
    <details${openId === e.id ? ' open' : ''}><summary>Editar y anotar</summary><form data-ev="${esc(e.id)}">${fields(e)}<label>A quién conocí<textarea class="field" name="met" rows="2" maxlength="600">${esc(e.met)}</textarea></label><label>Mi reflexión<textarea class="field" name="ref" rows="2" maxlength="1200">${esc(e.ref)}</textarea></label><div class="row"><button class="btn primary">Guardar</button><button type="button" class="btn ghost" data-del="${esc(e.id)}">Borrar</button></div></form></details></article>`; };
  main.innerHTML = `<div class="view"><div class="wrap narrow evs"><div><a class="btn sm ghost vback" href="#/mas">← Lo demás</a></div><div><h1>Cursos y eventos</h1><p class="lede">No suman horas de estudio. Antes del examen, máximo un evento por semana.</p></div>
    <article class="card pad-l ev"><div class="ev-top"><div><h2>${esc(COURSE.name)}</h2><p>${esc(COURSE.by)}. Del 17 al 20 de mayo de 2027. ${esc(COURSE.place)}.</p></div></div>
      <table class="cp-t"><tr><th>Si te inscribes</th><th>Sector público o nonprofit</th><th>Sector privado</th></tr>${COURSE.prices.map((p, i) => `<tr class="${p === now ? 'on' : p.until && p.until < k ? 'off' : ''}"><th>${p.until ? `Hasta el ${fmtDate(parseDay(p.until), { day: 'numeric', month: 'long' })}` : `Después del ${fmtDate(parseDay(COURSE.prices[i - 1].until), { day: 'numeric', month: 'long' })}`}</th><td class="num">${usd(p.usd)}</td><td class="num">${usd(p.usd + COURSE.private)}</td></tr>`).join('')}</table>
      ${now.until && P.between(k, now.until) <= 14 && c.st === 'interesa' ? `<p class="ms-warn">Este precio termina ${P.between(k, now.until) === 0 ? 'hoy' : `en ${P.between(k, now.until)} días`}. Después sube ${usd(COURSE.prices[COURSE.prices.indexOf(now) + 1].usd - now.usd)}.</p>` : ''}
      <form class="row" id="course"><a class="btn" href="${COURSE.url}" target="_blank" rel="noopener noreferrer">Ver la solicitud</a><label class="ev-st">${states(c.st)}</label></form></article>
    ${live.map(card).join('') || '<div class="empty">No hay eventos próximos.</div>'}
    <details class="card gmore"><summary>Agregar un evento</summary><form data-ev="">${fields()}<button class="btn primary">Agregar</button></form></details>
    ${rest.length ? `<details class="card gmore"><summary>Pasados y descartados (${rest.length})</summary>${rest.map(card).join('')}</details>` : ''}
    <details class="card gmore"><summary>Dónde buscar</summary><ul>${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${esc(n)}</a></li>`).join('')}</ul></details>
    <p class="muted">"Inscrito" es solo una marca tuya. La app nunca te inscribe ni paga nada.</p></div></div>`;
  main.querySelector('#course select').onchange = (e) => { put(COURSE.id, { st: e.target.value }); toast('Guardado.'); };
  main.querySelectorAll('[data-ev]').forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault();
    const x = Object.fromEntries([...new FormData(f)].map(([a, b]) => [a, String(b).trim()])), id = f.dataset.ev || 'e' + Date.now().toString(36);
    if (!x.name || !/^\d{4}-\d{2}-\d{2}$/.test(x.day)) return toast('Pon el nombre y la fecha.');
    if (x.url && !web(x.url)) return toast('El enlace debe empezar con https://');
    if (x.at && x.to && x.to <= x.at) return toast('La hora final va después de la inicial.');
    put(id, x);
    const now2 = P.eventsOf(S), w = P.warnings(now2.find((y) => y.id === id), now2, exam);
    toast(w[0] || 'Guardado.', 4200); render(main, name, []);
  }));
  main.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { if (confirm('¿Borrar este evento?')) { put(b.dataset.del, { gone: 1 }); render(main, name, []); } }));
}
