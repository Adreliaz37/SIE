/* Ajustes: exam date, daily goal, mocks goal, theme (light, discreet, dark), a neutral tab title, and your data
   (export, import, where it is kept). */
import { esc, api, S, save, replaceState, toast, pushState } from '../core.js';

export function render(main) {
  const s = S.settings;
  main.innerHTML = `<div class="view"><div class="wrap narrow">
    <div><div class="eyebrow">Ajustes</div><h1>Tu forma de estudiar</h1></div>
    <div class="card" style="display:grid;gap:14px">
      <label>Fecha del examen<input class="field" type="date" id="exam" value="${esc(s.examDate)}"></label>
      <label>Meta de preguntas por día<input class="field" type="number" min="5" max="300" id="goal" value="${s.dailyGoal}"></label>
      <label>Meta de simulacros completos<input class="field" type="number" min="1" max="30" id="mocks" value="${s.mocksGoal}"></label>
    </div>
    <div class="card" style="display:grid;gap:12px"><h2>Apariencia</h2>
      <div class="seg">${[['light', 'Claro'], ['discreet', 'Discreto (grises)'], ['dark', 'Oscuro']].map(([k, l]) => `<button data-theme="${k}" aria-pressed="${s.theme === k}">${l}</button>`).join('')}</div>
      <label class="row"><input type="checkbox" id="title" ${s.discreetTitle ? 'checked' : ''}> La pestaña del navegador dice solo “Notas”</label>
      <p class="muted" style="font-size:13px">“Discreto” quita los colores: la pantalla parece un documento cualquiera.</p></div>
    <div class="card" style="display:grid;gap:12px"><h2>Tus datos</h2><p class="muted" style="font-size:13.5px">${S.answers.length} respuestas, ${S.mocks.length} simulacros, ${Object.keys(S.srs).length} tarjetas. Se guardan en este navegador y se copian al servidor (<span id="store">…</span>).</p>
      <div class="row"><button class="btn" id="exp">Descargar copia (JSON)</button><label class="btn">Importar copia<input type="file" id="imp" accept="application/json" hidden></label><button class="btn" id="sync">Sincronizar ahora</button></div>
      <button class="btn ghost" id="reset" style="justify-self:start;color:var(--risk)">Borrar todo mi progreso</button></div>
    <div class="card"><h2>Avisos</h2><p class="muted" style="font-size:13.5px;margin-top:6px">Material de estudio independiente, sin afiliación con FINRA. Las preguntas y explicaciones fueron redactadas a partir de fuentes oficiales y están marcadas como borrador hasta verificarlas; cada una enlaza a su fuente. No es asesoría legal ni de inversión.</p></div>
  </div></div>`;
  const set = (k, v) => { S.settings[k] = v; save(); };
  main.querySelector('#exam').onchange = (e) => set('examDate', e.target.value);
  main.querySelector('#goal').onchange = (e) => set('dailyGoal', Math.max(5, Math.min(300, Number(e.target.value) || 40)));
  main.querySelector('#mocks').onchange = (e) => set('mocksGoal', Math.max(1, Math.min(30, Number(e.target.value) || 10)));
  main.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => { set('theme', b.dataset.theme); render(main); }));
  main.querySelector('#title').onchange = (e) => set('discreetTitle', e.target.checked);
  main.querySelector('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `ruta70-progreso-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  main.querySelector('#imp').onchange = async (e) => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j || !Array.isArray(j.answers)) throw new Error(); replaceState(j); toast('Copia importada.'); render(main); } catch { toast('Ese archivo no es una copia válida.'); } };
  main.querySelector('#sync').onclick = async () => { await pushState(); toast('Sincronizado.'); };
  main.querySelector('#reset').onclick = () => { if (confirm('¿Borrar TODO tu progreso? No se puede deshacer.')) { replaceState({ settings: S.settings }); toast('Progreso borrado.'); render(main); } };
  api('/api/me').then((m) => { const el = main.querySelector('#store'); if (el) el.textContent = m.store === 'github' ? 'repositorio privado de GitHub' : 'archivo del servidor'; }).catch(() => {});
}
