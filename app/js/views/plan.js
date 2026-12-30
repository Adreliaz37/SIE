/* The calendar: six weeks, the concepts of each one, the score to look for and the decision about the date. */
import { esc, S, dayKey, parseDay, daysTo, fmtDate } from '../core.js';
import { CONCEPTS, SHARE } from '../plan-data.mjs';
import { P, WEEKS, STATE, wk, adapt, behind } from '../today.js';

const far = (k) => fmtDate(parseDay(k), { day: 'numeric', month: 'long' });
export function render(main) {
  const k = dayKey(), now = wk(), exam = S.settings.examDate, share = adapt().share, late = behind(), d = P.decision(S, k), left = daysTo(exam), x = P.examPlace(S);
  const from = (w) => (w.n === 6 ? P.addDays(exam, -4) : w.from), to = (w) => (w.n === 6 ? P.addDays(exam, -1) : w.to);
  const best = (w) => P.fullMocks(S).filter((m) => { const x = P.localDay(m.finished); return x >= from(w) && x <= to(w); }).pop();
  main.innerHTML = `<div class="view"><div class="wrap narrow pn"><div><div class="eyebrow">Calendario</div><h1>${left > 1 ? `${left} días para tu examen` : left === 1 ? 'Mañana es tu examen' : left === 0 ? 'Hoy es tu examen' : 'Tu fecha de examen ya pasó'}</h1><p class="lede">${!S.settings.examSet && left > 0 ? 'Fecha provisional, todavía sin apartar: ' : left > 0 ? 'Apartado: ' : ''}${fmtDate(parseDay(exam), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. La meta es 90. ${S.settings.examSet && k <= P.lastFree(exam) ? `Puedes moverla sin cargo hasta el ${far(P.lastFree(exam))}. ` : ''}<a href="#/ajustes">Cambiar la fecha</a></p></div>
    ${left >= 0 && (x.at || x.place) ? `<section class="card ex-at"><h2>Tu cita</h2>${x.at ? `<p><b>${x.at}</b> Llega ${x.arrive}, con tu identificación oficial vigente.</p>` : ''}${x.place ? `<p>${esc(x.place)}</p><a class="btn" href="${esc(x.map)}" target="_blank" rel="noopener noreferrer">Cómo llegar</a>` : ''}</section>` : ''}
    ${d ? `<div class="card sm-date ${d.do}"><h2>Tu fecha</h2><p>${esc(d.text)}</p></div>` : ''}
    ${P.freeNote(S, k) ? `<div class="card sm-date"><h2>Tu fecha</h2><p>${esc(P.freeNote(S, k))}</p></div>` : ''}
    ${late && left > 4 ? `<p class="ms-warn">Vas ${late} concepto${late > 1 ? 's' : ''} atrás. Si sigue así no caben todos antes del examen: conviene mover la fecha.</p>` : ''}
    <section class="card"><h2>Tu semana</h2><table class="wkplan"><tr><th>Lunes a viernes</th><td><b>${P.WHEN.comida}</b> Comida: 1 hora de preguntas</td></tr><tr><th></th><td><b>En el camino</b> <a href="#/camino">Cartas</a>, lo que se pueda</td></tr><tr><th></th><td><b>${P.WHEN.tarde}</b> Casa: 2 horas, un concepto</td></tr><tr><th>Sábado</th><td><b>${P.WHEN.sabado}</b> Examen de 80 preguntas y revisión</td></tr><tr><th>Domingo</th><td>De tu familia</td></tr></table>
      ${left > 0 && P.hours(S, '2000-01-01', k).practice < S.settings.hoursGoal * 3600 ? `<p>Con este horario llegas a ${S.settings.hoursGoal} horas de práctica el <b>${far(P.reach(S, k))}</b>. Con 30 minutos de cartas al día, el <b>${far(P.reach(S, k, 30))}</b>.</p>` : ''}</section>
    ${WEEKS.map((w) => { const m = best(w); return `<section class="card cp-week${now?.n === w.n ? ' now' : ''}"><div class="spread"><h2>${esc(w.title)}</h2><span class="muted">${fmtDate(parseDay(from(w)))} a ${fmtDate(parseDay(to(w)))}</span></div>
      <p class="spread"><span class="muted">${w.aim ? `Meta: ${w.aimText}` : w.aimText}</span>${m ? `<b class="num ${w.aim && m.score < w.aim ? 'risk' : 'ok'}">Sacaste ${Math.round(m.score * 100)}</b>` : ''}</p>
      ${w.n === 6 ? `<p>${esc(w.what)}, a más tardar el ${fmtDate(parseDay(P.addDays(exam, -3)))}. El ${fmtDate(parseDay(P.addDays(exam, -1)))}, repaso ligero.</p>` : CONCEPTS.filter((c) => c.week === w.n).map((c) => { const st = P.standing(S, c.id); return `<a href="#/concepto/${c.id}/1"><b>${esc(c.title)}</b><small class="muted">${fmtDate(parseDay(P.nightOf(c.id)), { weekday: 'short', day: 'numeric' })}</small><span class="pill ${STATE[st.state][1]}">${STATE[st.state][0]}</span></a>`; }).join('')}</section>`; }).join('')}
    <section class="card"><h2>En qué se va el tiempo esta semana</h2><ul>${[2, 3, 1, 4].map((n) => `<li>Sección ${n}: ${share[n]}%${share[n] !== SHARE[n] ? ` (normal: ${SHARE[n]}%)` : ''}</li>`).join('')}</ul></section></div></div>`;
}
