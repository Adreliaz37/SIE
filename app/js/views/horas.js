/* Horas: active study time (the clock stops after five minutes without touching anything), by kind; the hours you add by
   hand (your book, a class); and the minutes a day needed to reach the goal before the exam. */
import { esc, S, save, dayKey, parseDay, fmtDate, hoursStatus, toast } from '../core.js';
import { KINDS, dayTime, totalTime, sumTime } from '../merge.mjs';
import { BLOCKS, CONCEPT } from '../plan.mjs';

export const hm = (sec) => { const m = Math.floor(sec / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const practice = (t) => sumTime(t) - (t.libro || 0);
const OUTSIDE = ['libro', 'video', 'clase', 'otro'];

function bars() {
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return { d, k: dayKey(d), s: practice(dayTime(S, dayKey(d))) }; });
  const goal = S.settings.dayMin * 60, top = Math.max(goal * 1.25, ...days.map((x) => x.s));
  return `<div class="tbars" role="img" aria-label="Minutos por día, últimos 14 días: ${days.map((x) => `${fmtDate(x.d)} ${Math.floor(x.s / 60)}`).join(', ')}"><i class="tgoal" style="bottom:${(goal / top) * 100}%"><em>mínimo ${S.settings.dayMin}</em></i>${days.map((x) => `<div title="${fmtDate(x.d)}: ${hm(x.s)}"><span class="${x.s >= goal ? 'met' : ''}" style="height:${(x.s / top) * 100}%"></span></div>`).join('')}</div>
    <div class="tdays">${days.map((x, i) => `<small>${i % 2 ? '' : x.d.getDate()}</small>`).join('')}</div>`;
}

export function render(main) {
  const st = hoursStatus(), today = dayTime(S, dayKey()), week = totalTime(S, st.weekFrom), total = totalTime(S);
  const rows = KINDS.filter(([k]) => total[k] || k !== 'previo');
  const list = S.hours.filter((h) => !h.gone).sort((a, b) => b.day.localeCompare(a.day) || b.t - a.t);
  const paceText = st.leftSec === 0 ? 'Llegaste a tu meta de horas.' : st.perDayMin === null ? 'La fecha del examen ya pasó: cámbiala en Ajustes.' : `Te faltan ${hm(st.leftSec)}. En ${st.left} días son ${hm(st.perDayMin * 60)} al día.`;
  main.innerHTML = `<div class="view"><div class="wrap narrow">
    <div><div class="eyebrow">Horas de estudio</div><h1>${(st.total / 3600).toFixed(1)} de ${st.goal} horas de práctica</h1><p class="lede">${paceText} Aparte, ${hm(st.book)} de lectura en papel.</p></div>
    <div class="bar" style="--c:var(--brand);height:12px"><span style="width:${Math.min(100, (st.total / 3600 / st.goal) * 100)}%"></span></div>
    <div class="trio"><div><b>${hm(st.today)}</b><span>hoy</span></div><div><b>${hm(st.week)}</b><span>esta semana</span></div><div><b>${hm(st.total)}</b><span>en total</span></div></div>
    <div class="card"><h2>Últimos 14 días</h2>${bars()}</div>
    <form class="card" id="add" style="display:grid;gap:12px"><h2>Agregar lectura en papel</h2>
      <div class="hform"><label>Minutos<input class="field" name="min" type="number" inputmode="numeric" min="1" max="720" required></label>
      <label>Día<input class="field" name="day" type="date" value="${dayKey()}" max="${dayKey()}" required></label>
      <label>Qué fue<select class="field" name="kind">${OUTSIDE.map((k) => `<option>${k}</option>`).join('')}</select></label>
      <label>Nota (opcional)<input class="field" name="note" maxlength="80" placeholder="Capítulo 3"></label></div>
      <button class="btn primary" style="justify-self:start">Agregar</button></form>
    <div class="card"><h2>En qué se fue el tiempo</h2><div class="tscroll"><table class="ttab"><tr><th></th><th>Hoy</th><th>Semana</th><th>Total</th></tr>${rows.map(([k, l]) => `<tr><td>${l}</td><td>${hm(today[k] || 0)}</td><td>${hm(week[k] || 0)}</td><td>${hm(total[k] || 0)}</td></tr>`).join('')}</table></div>
      <p class="muted" style="font-size:13px;margin-top:10px">La lectura en papel no entra en la meta. Solo cuenta el tiempo activo: tras 5 minutos sin tocar nada, el reloj se pausa. El menú, los ajustes y las noticias no suman.</p></div>
    ${S.sessions.some((x) => BLOCKS[x.b]) ? `<div class="card"><h2>Tus sesiones</h2><div class="tscroll"><table class="ttab"><tr><th>Bloque</th><th>De</th><th>A</th><th>Activos</th></tr>${S.sessions.filter((x) => BLOCKS[x.b]).sort((a, b) => b.start - a.start).slice(0, 14).map((x) => { const at = (t) => new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); return `<tr><td>${fmtDate(parseDay(x.day))} · ${esc(BLOCKS[x.b]?.title || x.b)}${x.c && CONCEPT.has(x.c) ? `<br><small class="muted">${esc(CONCEPT.get(x.c).title)}</small>` : ''}</td><td>${at(x.start)}</td><td>${at(x.end)}</td><td>${hm(Object.values(x.sec).reduce((n, v) => n + v, 0))}</td></tr>`; }).join('')}</table></div></div>` : ''}
    ${list.length ? `<div class="card"><h2>Lo que agregaste</h2><div style="display:grid;gap:8px;margin-top:10px">${list.slice(0, 30).map((h) => `<div class="spread"><span>${fmtDate(parseDay(h.day), { day: 'numeric', month: 'short' })} · ${h.min} min de ${esc(h.kind)}${h.note ? ` · ${esc(h.note)}` : ''}</span><button class="btn sm ghost" data-del="${esc(h.id)}">Quitar</button></div>`).join('')}</div></div>` : ''}
  </div></div>`;
  main.querySelector('#add').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target.elements, min = Math.round(Number(f.min.value)), day = f.day.value;
    if (!(min >= 1 && min <= 720) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > dayKey()) return toast('Revisa los minutos y el día.');
    S.hours.push({ id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), day, min, kind: OUTSIDE.includes(f.kind.value) ? f.kind.value : 'otro', note: f.note.value.trim().slice(0, 80), t: Date.now() });
    save(); toast(`${min} minutos agregados.`); render(main);
  };
  main.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { const h = S.hours.find((x) => x.id === b.dataset.del); if (h) { h.gone = 1; h.t = Date.now(); save(); render(main); } }));
}
