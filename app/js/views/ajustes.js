/* Ajustes: exam date, daily goal, mocks goal, theme (light, discreet, dark), a neutral tab title, and your data
   (export, import, where it is kept). */
import { esc, api, S, sync, setSetting, importState, eraseState, toast, pushState, fmtDate } from '../core.js';

function download(state, name) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function render(main) {
  const s = S.settings;
  main.innerHTML = `<div class="view"><div class="wrap narrow aj">
    <div><div class="eyebrow">Ajustes</div><h1>Tu forma de estudiar</h1></div>
    <div class="card" style="display:grid;gap:14px">
      <label>Fecha del examen<input class="field" type="date" id="exam" value="${esc(s.examDate)}"></label>
      <label>Hora<input class="field" type="time" id="examat" value="${esc(s.examAt || '')}"></label>
      <label>Lugar<input class="field" id="explace" maxlength="200" value="${esc(s.examPlace || '')}"></label>
      <label class="row"><input type="checkbox" id="examset" ${s.examSet ? 'checked' : ''}> Ya aparté esta fecha con Prometric</label>
      <label>Meta de horas de práctica hasta el examen<input class="field" type="number" min="1" max="1000" id="hours" value="${s.hoursGoal}"></label>
      <label>Mínimo de minutos entre semana<input class="field" type="number" min="5" max="600" id="daymin" value="${s.dayMin}"></label>
      <label>Minutos al día de lunes a viernes, con lectura<input class="field" type="number" min="5" max="900" id="dayideal" value="${s.dayIdeal}"></label>
      <label>Meta de preguntas por día<input class="field" type="number" min="5" max="300" id="goal" value="${s.dailyGoal}"></label>
      <label>Meta de simulacros completos<input class="field" type="number" min="1" max="30" id="mocks" value="${s.mocksGoal}"></label>
    </div>
    <a class="card av-link" href="#/avisos"><span><b>Avisos en tu celular</b><small class="muted">Conceptos para recordar y empujones a tu hora</small></span><span aria-hidden="true">→</span></a>
    <div class="card" style="display:grid;gap:12px"><h2>Recordatorios por correo</h2>
      <p class="muted">A tu hora, solo si te falta tiempo ese día, con una pregunta rápida. También si pasas dos días sin entrar, y un resumen los domingos.</p>
      <label class="row"><input type="checkbox" id="mailon" ${s.mail?.on ? 'checked' : ''}> Mandarme correos</label>
      <label>Tu correo<input class="field" type="email" id="mailto" autocomplete="email" value="${esc(s.mail?.to || '')}"></label>
      <label>A qué hora (Chicago)<select class="field" id="mailhour">${Array.from({ length: 16 }, (_, i) => i + 6).map((h) => `<option value="${h}"${h === (s.mail?.hour ?? 21) ? ' selected' : ''}>${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}</option>`).join('')}</select></label>
      <div class="row"><button class="btn" id="mailtest">Mandar uno de prueba</button><small class="muted" id="mailst"></small></div></div>
    <div class="card" style="display:grid;gap:12px"><h2>Apariencia</h2>
      <div class="seg">${[['auto', 'Como mi equipo'], ['light', 'Claro'], ['dark', 'Oscuro'], ['discreet', 'Discreto (grises)']].map(([k, l]) => `<button data-theme="${k}" aria-pressed="${s.theme === k}">${l}</button>`).join('')}</div>
      <label class="row"><input type="checkbox" id="title" ${s.discreetTitle ? 'checked' : ''}> La pestaña del navegador dice solo “Notas”</label>
      <p class="muted" style="font-size:13px">“Discreto” quita los colores: la pantalla parece un documento cualquiera.</p></div>
    <div class="card" style="display:grid;gap:12px"><h2>Tus datos</h2><p class="muted" style="font-size:13.5px">${S.answers.length} respuestas, ${S.mocks.length} simulacros, ${Object.keys(S.srs).length} tarjetas. Se guardan en este navegador y se copian al servidor (<span id="store">…</span>).</p>
      <div class="row"><button class="btn" id="exp">Descargar copia (JSON)</button><label class="btn">Importar copia<input type="file" id="imp" accept="application/json" hidden></label><button class="btn" id="sync">Sincronizar ahora</button></div>
      <div><h3>Copias en el servidor</h3><p class="muted" style="font-size:13px;margin:4px 0 8px">Se guarda una al día y otra antes de cada cambio grande.</p><div id="baks" style="display:grid;gap:6px"></div></div>
      <button class="btn ghost" id="reset" style="justify-self:start;color:var(--risk)">Borrar todo mi progreso</button></div>
    <div class="card"><h2>Avisos</h2><p class="muted" style="font-size:13.5px;margin-top:6px">Material de estudio independiente, sin afiliación con FINRA. Las preguntas y explicaciones fueron redactadas a partir de fuentes oficiales y están marcadas como borrador hasta verificarlas; cada una enlaza a su fuente. No es asesoría legal ni de inversión.</p></div>
  </div></div>`;
  const set = setSetting;
  const n = (id, k, lo, hi) => (main.querySelector(id).onchange = (e) => { const v = Math.round(Number(e.target.value)); if (v >= lo && v <= hi) set(k, v); e.target.value = S.settings[k]; });
  n('#hours', 'hoursGoal', 1, 1000); n('#daymin', 'dayMin', 5, 600); n('#dayideal', 'dayIdeal', 5, 900);
  main.querySelector('#exam').onchange = (e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { if (e.target.value !== S.settings.examDate) { set('examAt', ''); set('examPlace', ''); } set('examDate', e.target.value); render(main); } else e.target.value = S.settings.examDate; };
  main.querySelector('#examat').onchange = (e) => set('examAt', e.target.value);
  main.querySelector('#explace').onchange = (e) => set('examPlace', e.target.value.trim());
  main.querySelector('#examset').onchange = (e) => set('examSet', e.target.checked);
  main.querySelector('#goal').onchange = (e) => set('dailyGoal', Math.max(5, Math.min(300, Number(e.target.value) || 40)));
  main.querySelector('#mocks').onchange = (e) => set('mocksGoal', Math.max(1, Math.min(30, Number(e.target.value) || 6)));
  main.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => { set('theme', b.dataset.theme); render(main); }));
  const mail = () => { const to = main.querySelector('#mailto').value.trim(), box = main.querySelector('#mailon'); if (box.checked && !main.querySelector('#mailto').checkValidity() || box.checked && !to) { box.checked = false; toast('Escribe primero tu correo.'); } set('mail', { on: box.checked, to, hour: Number(main.querySelector('#mailhour').value) }); };
  for (const id of ['#mailon', '#mailto', '#mailhour']) main.querySelector(id).onchange = mail;
  api('/api/correo').then((r) => { const el = main.querySelector('#mailst'); if (el && !r.on) el.textContent = 'Falta conectar el servicio de correo (RESEND_API_KEY) en el servidor.'; }).catch(() => {});
  main.querySelector('#mailtest').onclick = async () => { mail(); await pushState(); const r = await api('/api/correo/prueba', {}).catch(() => ({ error: 'envio' })); toast(r.ok ? 'Enviado. Revisa tu correo.' : { 'sin-llave': 'Falta la llave del servicio de correo.', correo: 'Escribe tu correo primero.', espera: 'Espera un minuto antes de mandar otro.' }[r.error] || 'No se pudo enviar.'); };
  main.querySelector('#title').onchange = (e) => set('discreetTitle', e.target.checked);
  main.querySelector('#exp').onclick = () => download(S, `fenix-progreso-${new Date().toISOString().slice(0, 10)}.json`);
  main.querySelector('#imp').onchange = async (e) => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j || !Array.isArray(j.answers)) throw new Error(); importState(j); toast('Copia importada: se sumó a lo que ya tenías.'); render(main); } catch { toast('Ese archivo no es una copia válida.'); } };
  main.querySelector('#sync').onclick = async () => { await pushState(); toast(sync.state === 'ok' ? 'Guardado en el servidor.' : 'No se pudo guardar en el servidor. Sigue guardado en este navegador.'); };
  main.querySelector('#reset').onclick = () => { if (confirm('¿Borrar TODO tu progreso, aquí y en tus otros dispositivos? El servidor guarda una copia antes.')) { eraseState(); toast('Progreso borrado.'); render(main); } };
  api('/api/backups').then(({ backups }) => {
    const box = main.querySelector('#baks'); if (!box) return;
    const why = { diaria: 'diaria', migracion: 'antes de actualizar el formato', borrado: 'antes de borrar' };
    box.innerHTML = backups.length ? backups.slice(0, 8).map((b) => `<div class="spread" style="font-size:13.5px"><span>${fmtDate(b.at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · ${why[b.reason]}</span><button class="btn sm" data-bak="${esc(b.name)}">Descargar</button></div>`).join('') : '<p class="muted" style="font-size:13px">Todavía no hay copias.</p>';
    box.querySelectorAll('[data-bak]').forEach((b) => (b.onclick = async () => { try { const { state } = await api('/api/backups/' + encodeURIComponent(b.dataset.bak)); download(state, b.dataset.bak); } catch { toast('No se pudo descargar esa copia.'); } }));
  }).catch(() => {});
  api('/api/me').then((m) => { const el = main.querySelector('#store'); if (el) el.textContent = m.store === 'github' ? 'repositorio privado de GitHub' : 'archivo del servidor'; }).catch(() => {});
}
