/* Going over what was missed: the right answer and why, why each other option fails, the reason of the miss (it goes to
   the list of errors) and a way to report a question that looks wrong. Used after a block, a round and an exam. */
import { esc, C, S, save, face, srcChip, report, reported, unreport, toast } from './core.js';

export const REASONS = [['nosabia', 'No sabía'], ['confundi', 'Confundí'], ['leimal', 'Leí mal']];
export const CONF = [['seguro', 'Seguro'], ['dude', 'Dudé'], ['adivine', 'Adiviné']];
export const reasonChips = (a, id) => `<div class="rp-why" role="group" aria-label="Por qué fallaste"><span>¿Qué pasó?</span>${REASONS.map(([k, l]) => `<button class="chip${a?.e === k ? ' on' : ''}" aria-pressed="${a?.e === k}" data-why="${k}" data-q="${esc(id)}">${l}</button>`).join('')}</div>`;

export function reviewCard({ q, a }) {
  q = face(q, a.m === 'mock');
  const guess = a.ok && a.g, none = a.ch === undefined || a.ch < 0;
  return `<article class="card rp" data-card="${esc(q.id)}"><p class="rp-stem">${esc(q.stem)}</p>
    ${guess || none ? '' : `<p class="rp-mine"><span class="pill risk">Elegiste</span> ${esc(q.choices[a.ch])}</p>${q.distractors_es?.[a.ch] ? `<p class="muted">${esc(q.distractors_es[a.ch])}</p>` : ''}`}
    ${none ? '<p><span class="pill warn">Sin responder</span></p>' : ''}
    <p class="rp-right"><span class="pill ok">${guess ? 'Le atinaste' : 'Correcta'}</span> <b>${esc(q.choices[q.answer])}</b></p>
    <p>${esc(q.why_es)}</p>
    <details><summary>Por qué no las otras</summary><ul>${q.choices.map((c, i) => (i === q.answer || i === a.ch || !q.distractors_es?.[i] ? '' : `<li><b>${esc(c)}</b> ${esc(q.distractors_es[i])}</li>`)).join('')}</ul></details>
    ${nugget(q)}
    ${guess ? '<p class="muted">La adivinaste: cuenta como error y vuelve a salir.</p>' : ''}${none ? '' : reasonChips(a, q.id)}
    <div class="row">${srcChip(q.source)}${reportButton(q.id)}</div></article>`;
}
/* The one line to keep, closing every explanation. In English, like the exam. */
export const nugget = (q) => (q.nugget ? `<p class="nug"><span>Quédate con esto</span><b lang="en">${esc(q.nugget)}</b></p>` : '');
export const reportButton = (id) => `<button class="btn sm ghost" data-report="${esc(id)}">${reported(id) ? 'Reportada: deshacer' : 'Reportar pregunta'}</button>`;

/* Wires every card inside `el`. `list` is the same list the cards came from. */
export function wireReview(el, list = []) {
  const rec = new Map(list.map((x) => [x.q.id, x.a]));
  el.querySelectorAll('[data-why]').forEach((b) => (b.onclick = () => {
    const a = rec.get(b.dataset.q) || S.answers.findLast((x) => x.q === b.dataset.q && !x.ok); if (!a) return;
    a.e = b.dataset.why; save();
    for (const x of b.parentElement.querySelectorAll('[data-why]')) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }
  }));
  wireReport(el);
}
/* The button that closes a review. The first tap goes to the first one without its reason; the second closes anyway. */
export function closeReview(el, list, btn, go) {
  let told = false;
  btn.onclick = (e) => {
    e.preventDefault();
    const left = list.filter(({ q, a }) => !a.e && a.ch >= 0 && !reported(q.id));
    if (!left.length || told) return go();
    told = true; toast(`Falta${left.length > 1 ? 'n' : ''} ${left.length} por marcar: di qué pasó.`);
    el.querySelector(`[data-card="${CSS.escape(left[0].q.id)}"]`)?.scrollIntoView({ block: 'start' });
  };
}
export function wireReport(el, after) {
  el.querySelectorAll('[data-report]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.report;
    if (reported(id)) { unreport(id); b.textContent = 'Reportar pregunta'; toast('La pregunta vuelve a salir.'); after?.(); return; }
    const form = document.createElement('form'); form.className = 'rp-report';
    form.innerHTML = '<label>¿Qué está mal? Compárala con tu libro.<input class="field" name="why" maxlength="400" placeholder="Mi libro dice otra cosa: capítulo y página"></label><div class="row"><button class="btn primary sm">Reportar</button><button type="button" class="btn ghost sm">Cancelar</button></div>';
    b.hidden = true; b.after(form); form.elements.why.focus();
    form.querySelector('[type=button]').onclick = () => { form.remove(); b.hidden = false; };
    form.onsubmit = (e) => { e.preventDefault(); report(id, form.elements.why.value); form.remove(); b.hidden = false; b.textContent = 'Reportada: deshacer'; toast('Reportada. No vuelve a salir ni cuenta para tu dominio.'); after?.(); };
  }));
}
export const toReview = (pairs) => pairs.filter(({ q, a }) => q && (!a.ok || a.g));
export const byKey = (k) => S.answers.filter((a) => a.k === k).map((a) => ({ q: C.q.get(a.q), a })).filter((x) => x.q);
