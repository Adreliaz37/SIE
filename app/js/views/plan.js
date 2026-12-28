/* The day-by-day plan to the exam: weak areas and new material, one full mock a week in the last four weeks (they use
   questions set apart, enough for four), and the last two days light. Rebuilt every day from what is already done. */
import { esc, C, S, save, dayKey, parseDay, daysTo, fmtDate, mastery, codeTitle, codeChip } from '../core.js';
import { pickQuote } from '../motivation.js';

export const MOCK_DAYS = [27, 20, 13, 6]; // days before the exam

export function planDays() {
  const exam = parseDay(S.settings.examDate), start = new Date(); start.setHours(0, 0, 0, 0);
  const days = [];
  const doneByDay = {};
  for (const m of S.mocks) if (m.status === 'done' && m.kind === 'full') { const k = dayKey(new Date(m.finished)); doneByDay[k] = (doneByDay[k] || 0) + 1; }
  const total = daysTo(S.settings.examDate);
  const weak = C.data.sections.flatMap((s) => s.codes).map((c) => ({ c, m: mastery(c, 20) })).sort((a, b) => a.m.est - b.m.est).map((x) => x.c);
  let w = 0;
  for (let i = 0; i <= total; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const k = dayKey(d), left = total - i;
    let kind, tasks;
    if (left === 0) { kind = 'exam'; tasks = ['Examen. Desayuna, llega temprano, lee cada pregunta completa.']; }
    else if (left === 1) { kind = 'light'; tasks = ['Repaso ligero: cifras y trampas (20 min)', 'Explícamelo fácil: 15 reels', 'Dormir temprano'] }
    else if (left === 2) { kind = 'light'; tasks = ['Último repaso espaciado', 'Mini examen (11)', 'Cifras y fórmulas'] }
    else if (MOCK_DAYS.includes(left)) { kind = 'mock'; tasks = ['Simulacro completo (80 preguntas, 105 min)', 'Revisar TODAS las falladas con su porqué', 'Repaso espaciado del día']; }
    else { const a = weak[w++ % weak.length]; kind = 'study'; tasks = ['Recordar sin notas (10 min)', 'Un concepto a fondo con el coach (20 min)', 'Mini examen de 11 (20 min)', `Revisar fallas (10 min). Si te sobra tiempo: ${a} ${codeTitle(a)[1]}`]; }
    days.push({ k, d, left, kind, tasks, mocksDone: doneByDay[k] || 0, q: S.days[k]?.q || 0, past: i === 0 ? false : d < start });
  }
  return days;
}
export const todayPlan = () => planDays()[0] || { kind: 'study', left: 0, tasks: [] }; // no days left: the exam date has passed

export function render(main, name, args = []) {
  const all = args[0] === 'todo';
  const days = planDays();
  const fullDone = S.mocks.filter((m) => m.status === 'done' && m.kind === 'full').length;
  const planned = days.filter((d) => d.kind === 'mock').length;
  const icon = { mock: '⏱', study: '◎', light: '☾', exam: '★' };
  const color = { mock: 'var(--brand)', study: 'var(--s1)', light: 'var(--s4)', exam: 'var(--gold)' };
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">Plan · examen el ${fmtDate(parseDay(S.settings.examDate), { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>${daysTo(S.settings.examDate)} días, ${planned} simulacros por delante</h1>
    <p class="lede">Cada día, tus temas más débiles (se recalculan con tus respuestas). En las últimas cuatro semanas, un simulacro completo por semana. Los dos últimos días, ligeros. Llevas ${fullDone} completo(s).</p></div></div>
    <div class="card"><p class="quote" style="font-size:18px">${esc(pickQuote(daysTo(S.settings.examDate) <= 3 ? 'final' : 'start'))}</p></div>
    <div style="display:grid;gap:10px">${days.slice(0, all ? undefined : 7).map((d, i) => `<div class="card" style="display:grid;grid-template-columns:86px 1fr auto;gap:14px;align-items:start;border-left:4px solid ${color[d.kind]};${i === 0 ? 'box-shadow:0 0 0 2px var(--brand)' : ''}">
      <div><div style="font:700 22px var(--display)">${d.d.getDate()}</div><div class="eyebrow">${fmtDate(d.d, { weekday: 'short', month: 'short' })}</div>${i === 0 ? '<span class="pill risk" style="margin-top:4px;display:inline-block">Hoy</span>' : ''}</div>
      <div><div style="font-weight:700;margin-bottom:4px">${icon[d.kind]} ${{ mock: 'Día de simulacro', study: 'Día de práctica', light: 'Día ligero', exam: 'EXAMEN' }[d.kind]}${d.left ? ` <span class="muted" style="font-weight:400">· faltan ${d.left}</span>` : ''}</div><ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--ink2)">${d.tasks.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
      <div style="text-align:right;font-size:12.5px">${d.mocksDone ? '<span class="pill ok">✓ simulacro</span>' : ''}${d.q ? `<div class="muted">${d.q} preguntas</div>` : ''}${i === 0 && d.kind === 'mock' ? '<a class="btn brand sm" href="#/simulacro/full" style="margin-top:6px">Empezar</a>' : i === 0 ? '<a class="btn primary sm" href="#/practicar/inteligente" style="margin-top:6px">Empezar</a>' : ''}</div>
    </div>`).join('')}</div>
    ${!all && days.length > 7 ? '<a class="btn" href="#/plan/todo" style="justify-self:start">Ver todos los días hasta el examen</a>' : ''}
  </div></div>`;
}
