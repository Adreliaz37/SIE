/* The week, read on Sunday night: hours, percentages by section and concept, the three weakest, what comes next, and three
   questions to think about. The answers are private: not graded, and never sent to the coach. */
import { esc, C, S, save, dayKey, parseDay, fmtDate, toast } from '../core.js';
import { ASK } from '../plan-data.mjs';
import { P, wk } from '../today.js';
import { canSpeak, voice, stopVoice } from '../coach.js';

const pct = (x) => (x === null ? 'Sin datos' : `${Math.round(x * 100)}%`);
const long = (k) => fmtDate(parseDay(k), { day: 'numeric', month: 'long' });
export function render(main) {
  const k = dayKey(), mon = P.mondayOf(k), sun = P.addDays(mon, 6), w = P.week(S, k), next = P.adapt(S, P.addDays(mon, 7), { index: C.index }), after = wk(P.addDays(mon, 7));
  const got = P.mastered(S).filter((c) => S.rounds.some((r) => r.c === c.id && r.done && P.localDay(r.done) >= mon)), d = P.decision(S, k);
  // the Sunday these answers belong to: this week's, or last week's until Tuesday if it was left blank
  const prev = P.addDays(mon, -1), key = P.dow(k) >= 1 && P.dow(k) <= 2 && !S.reflections[prev] && prev >= '2027-01-03' ? prev : sun, mine = S.reflections[key]?.a || ['', '', ''];
  const miss = P.dow(k) === 0 ? w.goal - w.min : w.short, h = (miss / 60).toFixed(1).replace('.0', '');
  const old = Object.keys(S.reflections).filter((x) => x !== key).sort().reverse();
  main.innerHTML = `<div class="view"><div class="wrap narrow sm"><div><a class="btn sm ghost vback" href="#/mas">← Lo demás</a></div>
    <div><div class="eyebrow">Semana del ${long(mon)}</div><h1>${got.length ? `Dominaste ${got.map((c) => esc(c.title)).join(', ')}.` : 'Esta semana, ningún concepto dominado todavía.'}</h1></div>
    ${d ? `<div class="card sm-date ${d.do}"><h2>Tu fecha de examen</h2><p>${esc(d.text)}</p>${d.do === 'mover' ? '<a class="btn" href="#/ajustes">Cambiar la fecha</a>' : ''}</div>` : ''}
    <section class="card"><div class="spread"><h2>Horas de práctica</h2><b class="num">${(w.min / 60).toFixed(1)} de ${(w.goal / 60).toFixed(1).replace('.0', '')}</b></div><div class="bar" style="--c:var(--brand)"><span style="width:${Math.min(100, w.goal ? (w.min / w.goal) * 100 : 0)}%"></span></div>
      <p class="muted">${w.book ? `Aparte, ${w.book} min de lectura en papel. ` : ''}</p>${miss > 30 && w.min < w.goal ? `<p class="ms-warn">${P.dow(k) === 0 ? `No alcanzó: faltaron ${h} horas.` : `Vas ${h} horas abajo de lo planeado.`}</p>` : ''}</section>
    <section class="card"><h2>Por sección</h2><p class="muted">Solo preguntas que viste por primera vez. Lo adivinado cuenta como error.</p>${next.low.length ? `<p class="ms-warn">Por debajo de 70: ${next.low.map((n) => esc(C.data.sections.find((x) => x.n === n).title_es)).join(', ')}. Así todavía no pasas.</p>` : ''}
      <div class="tscroll"><table class="cp-t"><tr><th></th><th>Semana</th><th>Tiempo que sigue</th></tr>${C.data.sections.map((s) => { const x = next.secs[s.n]; return `<tr><th>${s.n}. ${esc(s.title_es)}</th><td class="num ${x.p !== null && x.n >= 10 ? (x.p >= 0.9 ? 'ok' : x.p < 0.7 ? 'risk' : '') : ''}">${pct(x.p)}${x.n ? ` <small>(${x.n})</small>` : ''}</td><td class="num">${next.share[s.n]}%${next.kept.includes(s.n) ? ' <small>mantenimiento</small>' : next.low.includes(s.n) ? ' <small>sube</small>' : ''}</td></tr>`; }).join('')}</table></div></section>
    <section class="card"><h2>Lo que entra primero la próxima semana</h2>${next.weak.length ? `<ol>${next.weak.map((x) => `<li><a href="#/concepto/${x.id}/1">${esc(P.CONCEPT.get(x.id).title)}</a> ${pct(x.p)}</li>`).join('')}</ol>` : '<p>Aún no hay respuestas suficientes por concepto (mínimo 4 nuevas de cada uno).</p>'}
      ${after ? `<p>Después, ${esc(after.title)}: ${esc(after.what)}.${after.aim ? ` Meta del examen: ${after.aimText}.` : ''}</p>` : ''}
      ${next.concepts.length ? `<details><summary>Todos los conceptos de la semana</summary><ul>${next.concepts.sort((a, b) => a.p - b.p).map((x) => `<li>${esc(P.CONCEPT.get(x.id).title)}: ${pct(x.p)} de ${x.n}</li>`).join('')}</ul></details>` : ''}</section>
    <form class="card sm-ask"><h2>Tres preguntas para ti</h2><p class="muted">${key === prev ? `De la semana que terminó el ${long(prev)}. ` : ''}Privadas: no se califican y tu coach no las lee.</p>
      ${ASK.map((q, i) => `<div class="cx-say sm-q"><label>${q}<textarea class="field" name="a${i}" rows="3" maxlength="1200">${esc(mine[i])}</textarea></label>${canSpeak ? `<button type="button" class="btn sm cx-mic" data-mic="${i}"><i aria-hidden="true"></i><span>Dictar</span></button>` : ''}<small class="cx-hint muted"></small></div>`).join('')}
      <button class="btn primary">Guardar</button></form>
    ${old.length ? `<section class="card"><h2>Reflexiones anteriores</h2>${old.map((x) => `<details><summary>${long(x)}</summary>${ASK.map((q, i) => (S.reflections[x].a[i] ? `<p><b>${q}</b><br>${esc(S.reflections[x].a[i])}</p>` : '')).join('')}</details>`).join('')}</section>` : ''}</div></div>`;
  const f = main.querySelector('form');
  f.querySelectorAll('[data-mic]').forEach((b) => (b.onclick = () => voice(f.elements[`a${b.dataset.mic}`], b, () => {})));
  f.onsubmit = (e) => { e.preventDefault(); stopVoice(); const a = ASK.map((_, i) => f.elements[`a${i}`].value.trim()); if (!a.some(Boolean)) return toast('Escribe al menos una.'); S.reflections[key] = { t: Math.max(Date.now(), (S.reflections[key]?.t || 0) + 1), a }; save(); toast('Guardado. Solo tú lo ves aquí.'); };
  return stopVoice;
}
