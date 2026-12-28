/* The ten books. Reading counts apart and never stands in for practice. */
import { esc, S, save, dayKey, toast } from '../core.js';
import { BOOKS } from '../plan-data.mjs';

const ST = [['pendiente', 'Pendiente'], ['leyendo', 'Leyendo'], ['terminado', 'Terminado']];
export function render(main) {
  const of = (b) => ({ ch: 0, tot: 0, st: 'pendiente', end: '', idea: '', ...(S.books[b.id] || {}) }), done = BOOKS.filter((b) => of(b).st === 'terminado').length;
  const min = (b) => S.hours.filter((h) => !h.gone && h.book === b.id).reduce((n, h) => n + h.min, 0);
  main.innerHTML = `<div class="view"><div class="wrap narrow bo"><div><a class="btn sm ghost" href="#/mas">← Lo demás</a></div><div><h1>${done} de ${BOOKS.length} libros</h1><p class="lede">La lectura se cuenta aparte. No sustituye tus horas de práctica.</p></div>
    ${BOOKS.map((b, i) => { const x = of(b), p = x.st === 'terminado' ? 1 : x.tot ? Math.min(1, x.ch / x.tot) : 0; return `<details class="card" data-b="${b.id}"><summary><span class="num">${i + 1}</span><span><b>${esc(b.title)}</b><small>${esc(b.by)}. ${esc(b.why)}</small><small class="muted">${esc(b.when)}</small></span><span class="pill ${x.st === 'terminado' ? 'ok' : x.st === 'leyendo' ? 'warn' : 'soft'}">${x.st === 'leyendo' && x.tot ? `${x.ch} de ${x.tot}` : ST.find((s) => s[0] === x.st)[1]}</span></summary>
      ${p ? `<div class="bar" style="--c:var(--brand)"><span style="width:${p * 100}%"></span></div>` : ''}
      <form><div class="hform"><label>Capítulo en el que vas<input class="field" name="ch" type="number" inputmode="numeric" min="0" max="200" value="${x.ch || ''}"></label><label>Capítulos en total<input class="field" name="tot" type="number" inputmode="numeric" min="0" max="200" value="${x.tot || ''}"></label>
        <label>Estado<select class="field" name="st">${ST.map(([k, l]) => `<option value="${k}"${k === x.st ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Fecha de término<input class="field" name="end" type="date" value="${esc(x.end)}"></label></div>
        <label>Una idea que se queda<textarea class="field" name="idea" rows="2" maxlength="600">${esc(x.idea)}</textarea></label>
        <label>Minutos que leíste hoy (opcional)<input class="field" name="min" type="number" inputmode="numeric" min="1" max="600"></label>${min(b) ? `<p class="muted">Llevas ${(min(b) / 60).toFixed(1)} horas en este libro.</p>` : ''}
        <button class="btn primary">Guardar</button></form></details>`; }).join('')}</div></div>`;
  main.querySelectorAll('[data-b] form').forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault();
    const id = f.closest('[data-b]').dataset.b, b = BOOKS.find((x) => x.id === id), v = f.elements, n = (x) => Math.max(0, Math.min(200, Math.round(Number(x.value) || 0)));
    let st = v.st.value; const ch = n(v.ch), tot = n(v.tot);
    if (st === 'pendiente' && ch) st = 'leyendo';
    if (tot && ch > tot) return toast('El capítulo actual no puede pasar del total.');
    S.books[id] = { ch, tot, st, end: st === 'terminado' ? v.end.value || dayKey() : v.end.value, idea: v.idea.value.trim(), t: Math.max(Date.now(), (S.books[id]?.t || 0) + 1) };
    const m = Math.round(Number(v.min.value)); if (m >= 1 && m <= 600) S.hours.push({ id: 'h' + Date.now().toString(36) + id, day: dayKey(), min: m, kind: 'libro', book: id, note: b.title, t: Date.now() });
    save(); toast('Guardado.'); render(main); main.querySelector(`[data-b="${id}"]`).open = true;
  }));
}
