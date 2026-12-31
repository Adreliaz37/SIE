/* The notices on the phone: turn them on, choose the kinds, and see when they come. */
import { api, toast, save, flush } from '../core.js';
import * as A from '../avisos.js';

const DAY = [['8:40', 'Un concepto para recordar', 'c'], ['11:20', 'Tu comida, si no has empezado', 'e'], ['3:40', 'Otro concepto', 'c'], ['5:50', 'Lo que toca en tu casa', 'e'], ['9:00', 'Solo si te falta tu mínimo', 'e']];
const HELP = {
  install: ['Ábrela desde su icono', 'En iPhone los avisos solo funcionan desde la app en tu pantalla de inicio. En Safari toca Compartir, luego «Agregar a inicio», y ábrela desde ahí.'],
  blocked: ['Tu celular los tiene bloqueados', 'Ve a los Ajustes del teléfono, Notificaciones, Fénix, y permite las notificaciones. Luego vuelve aquí.'],
  none: ['Este navegador no recibe avisos', 'En iPhone necesitas iOS 16.4 o más nuevo, y abrir la app desde su icono.'],
};
export async function render(main, name, args, alive) {
  A.seen(); A.warm();
  let x = { conceptos: true, estudio: true }; try { x = await api('/api/avisos'); } catch { /* offline: the switches wait */ }
  if (!alive()) return;
  const draw = () => {
    const st = A.status(), h = HELP[st];
    main.innerHTML = `<div class="view"><div class="wrap narrow av"><a class="btn sm ghost vback" href="#/ajustes">← Ajustes</a>
      <div><div class="eyebrow">Avisos</div><h1>${st === 'on' ? 'Te van a llegar aquí.' : 'Que Fénix te busque a ti.'}</h1><p class="lede">Conceptos para recordar durante el día y un empujón a tu hora. Lo que ya hiciste no te lo vuelve a pedir.</p></div>
      ${h ? `<div class="card"><h2>${h[0]}</h2><p>${h[1]}</p></div>` : st === 'on' ? '<div class="av-b"><button class="btn brand lg" id="try">Mándame uno de prueba</button><button class="btn ghost" id="off">Apagar en este equipo</button></div>' : '<div class="av-b"><button class="btn brand lg" id="on">Activar avisos aquí</button></div>'}
      <div class="card"><h2>Qué quieres recibir</h2>
        <label class="row"><input type="checkbox" id="conceptos" ${x.conceptos ? 'checked' : ''}><span><b>Conceptos</b><small>Una pregunta con dos respuestas. La tocas y contestas.</small></span></label>
        <label class="row"><input type="checkbox" id="estudio" ${x.estudio ? 'checked' : ''}><span><b>Empujones para estudiar</b><small>A la hora de tu bloque, y en la noche si te falta.</small></span></label></div>
      <div class="card"><h2>De lunes a viernes</h2><ul class="av-t">${DAY.filter(([, , t]) => (t === 'c' ? x.conceptos : x.estudio)).map(([t, w]) => `<li><b>${t}</b><span>${w}</span></li>`).join('') || '<li><span>Nada: apagaste los dos.</span></li>'}</ul><p class="muted">Sábado: ${[x.conceptos && 'un concepto a las 10:30', x.estudio && 'tu bloque a la 1:45'].filter(Boolean).join(' y ') || 'nada'}. Domingo: nada, es de tu familia.</p></div></div></div>`;
    const q = (id) => main.querySelector(id), busy = (b, fn) => b && (b.onclick = async () => { b.disabled = true; try { await fn(); } catch { toast('No se pudo. Revisa tu conexión e intenta otra vez.'); } if (alive() && b.isConnected) b.disabled = false; });
    busy(q('#on'), async () => { const ok = await A.on(); toast(ok ? 'Avisos activados.' : 'Tu celular no dio permiso.'); if (alive()) draw(); });
    busy(q('#off'), async () => { await A.off(); toast('Avisos apagados aquí.'); if (alive()) draw(); });
    busy(q('#try'), async () => { save(); flush(); const r = await A.test(); toast(r.ok ? 'Va en camino.' : { espera: 'Espera unos segundos.', apagado: 'Apágalos y vuelve a activarlos.' }[r.error] || 'No salió. Intenta en un minuto.'); });
    for (const k of ['conceptos', 'estudio']) q(`#${k}`).onchange = async (e) => { const was = x[k]; x[k] = e.target.checked; try { await api('/api/avisos', { [k]: x[k] }); } catch { x[k] = was; toast('No se guardó. Revisa tu conexión.'); } if (alive()) draw(); };
  };
  draw();
  const back = () => { if (document.visibilityState === 'visible' && alive() && !main.querySelector('button:disabled')) draw(); }; // back from the phone's settings
  document.addEventListener('visibilitychange', back);
  return () => document.removeEventListener('visibilitychange', back);
}
