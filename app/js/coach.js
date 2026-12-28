/* The browser's side of the coach: asks the server for each step, falls back to what is written in the case when there is
   no answer, listens to the microphone, and prepares the numbers the daily reading is made from. */
import { api, C, S, save, addPlan, dayKey, daysTo, esc, minutesOn, readiness } from './core.js';
import { PAIRS, PAIR, LEVELS, standing, measures, nextCase } from './ladder.mjs';

export let info = { on: false, cases: [], writing: false, tope: false };
let asked = 0, going = null;
export let known = false; // the server has answered, or could not
export async function refresh(force) {
  if (going) { await going; if (!force) return info; }
  if (!force && Date.now() - asked < 20000) return info;
  asked = Date.now();
  return (going = load().finally(() => { going = null; known = true; }));
}
async function load() {
  try { info = await api('/api/coach'); for (const c of info.cases) if (!c.pc) C.any.set(c.id, { ...c, kind: 'cases' });
    addPlan(info.cases.filter((c) => c.pc && C.ofConcept.has(c.pc))); info.cases = info.cases.filter((c) => !c.pc); } catch { asked = 0; }
  return info;
}
// is there a case to play now, new or old enough to repeat?
export const playable = () => !!nextCase(allCases(), S.deep, Date.now(), extra());
export const allCases = () => [...(C.data.cases || []), ...info.cases];
/* One step. Never throws: {error} tells why, and the screen shows the written text instead. */
export async function turn(body) {
  if (!info.on) return { error: 'sin-llave' };
  try { return await api('/api/coach/turno', body); } catch (e) { if (e.status === 429) info.tope = true; return { error: e.status === 429 ? 'tope' : 'red' }; }
}

/* What leans the choice of the next case: the coach's priorities and the sections the score report marked low. */
export const officialReport = () => S.report || S.baseline?.official || null;
export function extra() {
  const r = officialReport();
  return { sample: false, focus: (S.coach?.prioridades || []).map((x) => x.par), weak: Object.entries(r?.sec || {}).filter(([, v]) => v === 'bajo').map(([k]) => Number(k)) };
}

/* ---------- the reading of the progress ---------- */
const p100 = (x) => (x === null ? null : Math.round(x * 100));
function numbers(week) {
  const m = measures(S.deep, S.answers), since = Date.now() - (week ? 7 : 3) * 864e5, r = readiness();
  return {
    dias_al_examen: daysTo(S.settings.examDate),
    nuevas: { casos: m.cases, acierto_casos: p100(m.caseAcc), acierto_sin_contar_adivinadas: p100(m.solid), con_banco: { n: m.newN, acierto: p100(m.newAcc) } },
    repetidas: { n: m.repN, acierto: p100(m.repAcc) }, memorizando: m.memorizing,
    confianza: { seguro_y_acerto: m.sureRight, seguro_y_fallo: m.sureWrong, adivino_y_acerto: m.guessed },
    temas: PAIRS.map((p) => { const s = standing(S.deep, p.id); return s.n ? { par: p.id, casos: s.n, dominado: s.mastered, escalera: Object.fromEntries(LEVELS.filter(([k]) => s.rung[k] !== undefined).map(([k]) => [k, s.rung[k] ? 'sí' : 'no'])) } : { par: p.id, casos: 0 }; }),
    ultimos: S.deep.filter((a) => a.t >= since).slice(-12).map((a) => ({ par: a.p, nivel: a.l, confianza: a.conf, bien: !!a.ok1, segundo_intento: a.ok2, cambio: a.tw, escribio: String(a.libre || '').slice(0, 220), resumen: String(a.res || '').slice(0, 160) })),
    secciones: r.per.map((s) => ({ seccion: s.n, peso: s.weight, acierto_14_dias: p100(s.acc) })),
    simulacros: S.mocks.filter((x) => x.status === 'done').slice(-6).map((x) => ({ tipo: x.kind, puntaje: p100(x.score) })),
    minutos_por_dia: Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return minutesOn(dayKey(d)); }),
    reporte_oficial: officialReport(),
  };
}
let reading = null;
/* Once a day, and on Sundays (or the first day after one) the week's. Kept in the state so every device shows the same. */
export async function dailyReading() {
  if (reading || !info.on || info.tope || S.deep.filter((a) => a.l !== 'que').length < 3) return S.coach;
  const k = dayKey(), d = new Date(); d.setDate(d.getDate() - d.getDay()); const sunday = dayKey(d);
  const week = (S.coach?.week || '') < sunday && S.deep.some((a) => a.t < d.setHours(0, 0, 0, 0));
  if (!week && S.coach?.day === k) return S.coach;
  reading = api('/api/coach/lectura', { tipo: week ? 'semana' : 'hoy', datos: numbers(week) }).then((r) => {
    const prioridades = (r.prioridades || []).filter((x) => PAIR.has(x.par)).slice(0, 3);
    S.coach = { ...(S.coach || {}), at: Date.now(), day: k, lectura: r.lectura, prioridades, meta: r.meta, ...(week ? { week: sunday, semana: { at: Date.now(), lectura: r.lectura, meta: r.meta, prioridades } } : {}) };
    save();
    return S.coach;
  }).catch(() => S.coach).finally(() => { reading = null; });
  return reading;
}
export const readingCard = () => (S.coach?.lectura ? `<details class="card gmore cx-read" open><summary><span class="eyebrow">${S.coach.semana?.at === S.coach.at ? 'Tu semana' : 'Tu coach'}</span></summary>
  <p>${esc(S.coach.lectura)}</p><ol>${S.coach.prioridades.map((x) => `<li><b>${esc(PAIR.get(x.par).label)}</b><span>${esc(x.porque)}</span></li>`).join('')}</ol>${S.coach.meta ? `<p class="cx-goal"><b>Meta</b> ${esc(S.coach.meta)}</p>` : ''}</details>` : '');

/* ---------- the ladder, drawn ---------- */
export function ladder(pair, { mini = false } = {}) {
  const s = standing(S.deep, pair);
  return `<ol class="cx-ladder${mini ? ' mini' : ''}" aria-label="${esc(PAIR.get(pair).label)}: ${s.mastered ? 'dominado' : 'en camino'}">${LEVELS.map(([k, l]) => { const v = s.rung[k]; return `<li class="${v ? 'yes' : v === false ? 'no' : ''}" title="${l}${v ? ': pasado' : v === false ? ': por repasar' : ': pendiente'}"><i>${v ? '✓' : v === false ? '↻' : ''}</i>${mini ? '' : `<span>${l}</span>`}</li>`; }).join('')}</ol>`;
}

/* ---------- voice ----------
   The browser's own dictation: words appear as you speak. Where it does not exist, the phone keyboard's microphone does
   the same in any text box. */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canSpeak = !!Rec;
let live = null;
export function stopVoice() { live?.stop(); }
export function voice(area, btn, onText) {
  if (live) { live.stop(); return; }
  const r = new Rec(), before = area.value.trim() ? area.value.trimEnd() + ' ' : '';
  let kept = '', want = true;
  r.lang = localStorage.getItem('ruta70-voz') || 'es-MX'; r.continuous = true; r.interimResults = true;
  const label = btn.querySelector('span'), was = label.textContent;
  r.onresult = (e) => { let text = ''; for (const x of e.results) text += x[0].transcript + (x.isFinal ? ' ' : ''); area.value = (before + kept + text).replace(/\s+/g, ' ').slice(0, 1200); onText(); document.dispatchEvent(new Event('keydown')); /* talking is studying: the clock keeps running */ };
  r.onerror = (e) => { if (e.error === 'no-speech') return; want = false; const m = { 'not-allowed': 'El navegador no tiene permiso para usar el micrófono. Actívalo o usa el micrófono de tu teclado.', 'audio-capture': 'No encuentro un micrófono.' }[e.error]; if (m) area.closest('.cx-say').querySelector('.cx-hint').textContent = m; };
  r.onend = () => { // phones cut the dictation at each pause: keep listening until it is stopped by hand
    if (want && live && area.isConnected) { kept = area.value.slice(before.length); if (kept) kept += ' '; try { r.start(); return; } catch { /* over */ } }
    live = null; btn.classList.remove('on'); label.textContent = was; onText();
  };
  live = { stop() { want = false; r.stop(); } };
  btn.classList.add('on'); label.textContent = 'Terminar';
  try { r.start(); } catch { live = null; btn.classList.remove('on'); label.textContent = was; }
}
