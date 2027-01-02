/* The nine books: today's pages and whether you are ahead or behind. Reading counts apart and never stands in for practice. */
import { esc, S, save, dayKey, toast, parseDay, fmtDate } from '../core.js';
import { BOOKS } from '../plan-data.mjs';
import { P } from '../today.js';

const ST = [['pendiente', 'Pendiente'], ['leyendo', 'Leyendo'], ['terminado', 'Terminado']];
/* The page you are on now, keeping where the day began, so today's pages do not grow as you read. */
export function setPage(id, x) {
  const b = BOOKS.find((y) => y.id === id), old = S.books[id] || {}, k = dayKey(), pg = Math.max(0, Math.round(Number(x.pg ?? old.pg) || 0)), pgs = Math.max(0, Math.round(Number(x.pgs ?? old.pgs) || 0));
  const changed = pgs !== old.pgs || (x.goal && x.goal !== old.goal); // a new total or goal starts the count again
  S.books[id] = { ...old, ...x, pg, pgs, goal: x.goal || old.goal || b.goal, from: old.from?.day === k ? old.from : { day: k, pg: old.pg || 0 }, d0: !old.d0 || changed ? { day: k, pg: old.pgs ? old.pg || 0 : pg } : old.d0, st: x.st || (pgs && pg >= pgs ? 'terminado' : old.st === 'terminado' ? 'terminado' : pg ? 'leyendo' : old.st || 'pendiente'), t: Math.max(Date.now(), (old.t || 0) + 1) };
  if (!old.pgs) S.books[id].from = { day: k, pg };
  save();
}
export function render(main) {
  const of = (b) => ({ ch: 0, tot: 0, st: 'pendiente', end: '', idea: '', ...(S.books[b.id] || {}) }), done = BOOKS.filter((b) => of(b).st === 'terminado').length;
  const day = (k) => fmtDate(parseDay(k), { day: 'numeric', month: 'long' });
  const min = (b) => S.hours.filter((h) => !h.gone && h.book === b.id).reduce((n, h) => n + h.min, 0);
  main.innerHTML = `<div class="view"><div class="wrap narrow bo"><div><a class="btn sm ghost vback" href="#/mas">← Lo demás</a></div><div><h1>${done} de ${BOOKS.length} libros</h1><p class="lede">La lectura se cuenta aparte. No sustituye tus horas de práctica.</p></div><a class="btn primary lg" href="#/lectura">Anotar lo que leí</a>
    ${BOOKS.map((b, i) => { const x = of(b), p = x.st === 'terminado' ? 1 : x.pgs ? Math.min(1, (x.pg || 0) / x.pgs) : 0, r = P.reading(b, x, dayKey()); return `<details class="card" data-b="${b.id}"><summary><span class="num">${i + 1}</span><span><b>${esc(b.title)}</b>${r ? `<strong class="${r.late ? 'ms-warn' : ''}">${r.text}.</strong>` : `<small>${esc(b.by)}. ${esc(b.why)}.</small><small class="muted">${b.from.slice(0, 7) === '2026-12' ? '' : `Desde el ${day(b.from)}. `}Meta: ${day(x.goal || b.goal)}</small>`}</span><span class="pill ${x.st === 'terminado' ? 'ok' : x.st === 'leyendo' ? 'warn' : 'soft'}">${ST.find((s) => s[0] === x.st)[1]}</span></summary>
      ${p ? `<div class="bar" style="--c:var(--brand)"><span style="width:${p * 100}%"></span></div>` : ''}${b.note ? `<p class="muted">${esc(b.note)}</p>` : ''}
      <form><div class="hform"><label>Página en la que vas<input class="field" name="pg" type="number" inputmode="numeric" min="0" max="3000" value="${x.pg || ''}"></label><label>Páginas en total<input class="field" name="pgs" type="number" inputmode="numeric" min="0" max="3000" value="${x.pgs || ''}"></label>
        <label>Fecha meta<input class="field" name="goal" type="date" value="${esc(x.goal || b.goal)}"></label><label>Estado<select class="field" name="st">${ST.map(([k, l]) => `<option value="${k}"${k === x.st ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label>Minutos que leíste hoy (opcional)<input class="field" name="min" type="number" inputmode="numeric" min="1" max="600"></label>${min(b) ? `<p class="muted">Llevas ${(min(b) / 60).toFixed(1)} horas en este libro.</p>` : ''}
        <details><summary>Capítulos, fecha de término e idea</summary><div class="hform"><label>Capítulo en el que vas<input class="field" name="ch" type="number" inputmode="numeric" min="0" max="200" value="${x.ch || ''}"></label><label>Capítulos en total<input class="field" name="tot" type="number" inputmode="numeric" min="0" max="200" value="${x.tot || ''}"></label><label>Fecha de término<input class="field" name="end" type="date" value="${esc(x.end)}"></label></div>
        <label>Una idea que se queda<textarea class="field" name="idea" rows="2" maxlength="600">${esc(x.idea)}</textarea></label></details>
        <button class="btn primary">Guardar</button></form></details>`; }).join('')}</div></div>`;
  main.querySelectorAll('[data-b] form').forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault();
    const id = f.closest('[data-b]').dataset.b, b = BOOKS.find((x) => x.id === id), v = f.elements, n = (x) => Math.max(0, Math.min(200, Math.round(Number(x.value) || 0)));
    const pg = Math.round(Number(v.pg.value) || 0), pgs = Math.round(Number(v.pgs.value) || 0), ch = n(v.ch), tot = n(v.tot); let st = v.st.value;
    if (pgs && pg > pgs) return toast('Tu página no puede pasar del total.');
    if (st === of(b).st && pgs && pg >= pgs) st = 'terminado'; else if (st === 'pendiente' && (pg || ch)) st = 'leyendo';
    if (tot && ch > tot) return toast('El capítulo actual no puede pasar del total.');
    setPage(id, { pg, pgs, goal: v.goal.value, ch, tot, st, end: st === 'terminado' ? v.end.value || dayKey() : v.end.value, idea: v.idea.value.trim() });
    const m = Math.round(Number(v.min.value)); if (m >= 1 && m <= 600) S.hours.push({ id: 'h' + Date.now().toString(36) + id, day: dayKey(), min: m, kind: 'libro', book: id, note: b.title, t: Date.now() });
    save(); toast('Guardado.'); render(main); main.querySelector(`[data-b="${id}"]`).open = true;
  }));
}
