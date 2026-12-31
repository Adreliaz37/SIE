/* The list of errors: each one with its reason and the day it comes back (1, 3, 7 and 14 days). */
import { esc, C, S, errors, dayNum, fmtDate, reported } from '../core.js';
import { reviewCard, wireReview, wireReport, reportButton } from '../repaso.js';

export function render(main) {
  const list = errors(), now = dayNum(), due = list.filter((e) => e.due <= now).length, pairs = list.slice(0, 40).map((e) => ({ q: e.q, a: S.answers.findLast((a) => a.q === e.id && (!a.ok || a.g)) || { ok: 0 }, e }));
  const rep = Object.keys(S.reports).filter(reported);
  main.innerHTML = `<div class="view"><div class="wrap narrow"><div><a class="btn sm ghost vback" href="#/mas">← Lo demás</a></div><div><h1>${list.length} errores por resolver</h1><p class="lede">${due ? `Hoy tocan ${due}. ` : ''}Cada uno vuelve a los 1, 3, 7 y 14 días. Si lo aciertas las cuatro veces, sale de la lista.</p></div>
    ${due ? '<a class="btn brand lg bk-go" href="#/practicar/repaso">Repasar los de hoy</a>' : ''}
    ${pairs.map((x) => `<details class="card er"><summary><span>${esc(x.q.stem.slice(0, 110))}${x.q.stem.length > 110 ? '…' : ''}</span><small class="muted">${x.e.due <= now ? 'Hoy' : `En ${x.e.due - now} día${x.e.due - now > 1 ? 's' : ''}`}</small></summary>${reviewCard(x)}</details>`).join('')}
    ${list.length > 40 ? `<p class="muted">Se muestran los 40 más urgentes de ${list.length}.</p>` : ''}
    ${rep.length ? `<section class="card"><h2>Preguntas que reportaste</h2><p class="muted">No salen ni cuentan. Compáralas con tu libro.</p>${rep.map((id) => `<div class="er-rep"><p>${esc(C.q.get(id)?.stem || id)}</p>${S.reports[id].why ? `<p class="muted">${esc(S.reports[id].why)}</p>` : ''}<small class="muted">${fmtDate(S.reports[id].t)}</small> ${reportButton(id)}</div>`).join('')}</section>` : ''}</div></div>`;
  wireReview(main, pairs); wireReport(main, () => render(main));
}
