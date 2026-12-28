/* Repaso espaciado: today's due cards first (missed questions, concepts, figures, formulas, traps), then up to 20 new
   ones from your weakest codes. Grade yourself: Again (tomorrow), Hard, Good, Easy (3, 7, 15… days). Questions in the
   deck are answered, not graded by hand: right = Good, wrong = Again. */
import { esc, C, S, save, review, dueIds, today, mastery, codeChip, colorOf, codeTitle, figureOn, LETTERS, stemHTML, record, count, STEPS, shuffle, confetti } from '../core.js';
import { codeWeight } from '../select.js';
import { showUnit } from '../drawer.js';

let extra = 0; // "más tarjetas": lets twenty more new ones in
function deck() {
  const due = shuffle(dueIds());
  const fresh = [...C.data.concepts, ...C.data.figures.filter((f) => f.value), ...C.data.formulas, ...C.data.traps]
    .filter((u) => !S.srs[u.id])
    .map((u) => ({ u, w: codeWeight(u.code) * (1.25 - mastery(u.code, 20).est) * (0.5 + Math.random()) }))
    .sort((a, b) => b.w - a.w).slice(0, Math.max(0, 20 + extra - (today().cards || 0))).map((x) => x.u.id);
  return [...due, ...fresh];
}

function front(u) {
  switch (u.kind) {
    case 'concepts': return `<div class="eyebrow">¿Qué es?</div><div class="fc-term">${esc(u.term)}</div>`;
    case 'figures': return `<div class="eyebrow">¿Cuál es la cifra?</div><div class="fc-term" style="font-size:24px">${esc(u.label_es)}</div>${u.rule ? `<span class="chip" style="justify-self:center">${esc(u.rule)}</span>` : ''}`;
    case 'formulas': return `<div class="eyebrow">¿Cómo se calcula?</div><div class="fc-term">${esc(u.name)}</div>`;
    case 'traps': return `<div class="eyebrow">¿Cuál es la trampa?</div><div class="fc-term" style="font-size:24px">${esc(u.title_es)}</div>`;
  }
  return `<div class="fc-term">${esc(u.id)}</div>`;
}
function back(u) {
  switch (u.kind) {
    case 'concepts': return `<h2>${esc(u.term)}</h2><p style="font-size:16px">${esc(u.def_en)}</p><p class="muted">${esc(u.explain_es || '')}</p>${u.analogy_es ? `<div class="analogy"><b>Así de fácil</b>${esc(u.analogy_es)}</div>` : ''}`;
    case 'figures': { const on = figureOn(u); return `<div style="font:700 44px var(--display);color:${colorOf(u.code)}">${esc(on.value)}</div><p>${esc(u.label_es)}</p>${u.previous ? `<p class="muted">Antes: ${esc(u.previous)}</p>` : ''}${on.note ? `<p class="muted">${esc(on.note)}</p>` : ''}`; }
    case 'formulas': return `<h2>${esc(u.name)}</h2><div class="card" style="font:600 17px var(--mono);text-align:center;background:var(--sunk)">${esc(u.expression)}</div><p>${esc(u.example_es || '')}</p>${u.commonError_es ? `<p style="color:var(--warn)">⚠ ${esc(u.commonError_es)}</p>` : ''}`;
    case 'traps': return `<h2>⚠ ${esc(u.title_es)}</h2>${u.signal_es ? `<p><b>Señal:</b> ${esc(u.signal_es)}</p>` : ''}<div class="why"><b>Regla</b>${esc(u.rule_es || '')}</div>`;
  }
  return '';
}

export function render(main) {
  let ids = deck(), i = 0, flipped = false, done = 0;
  const draw = () => {
    const due = dueIds().length;
    if (i >= ids.length) {
      main.innerHTML = `<div class="view"><div class="wrap narrow"><div class="card pad-l" style="text-align:center;display:grid;gap:10px"><div style="font-size:50px">🧠</div><h2>${done ? `¡${done} repasos hechos!` : 'Nada pendiente por ahora'}</h2><p class="muted">Lo que repasaste vuelve en ${STEPS.slice(0, 4).join(', ')} días según qué tan bien lo sabías. ${due ? `Aún hay ${due} vencidas.` : 'Vuelve mañana.'}</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/practicar/inteligente">Practicar preguntas</a><button class="btn" id="more">20 tarjetas más</button></div></div></div></div>`;
      if (done >= 10) confetti();
      main.querySelector('#more').onclick = () => { extra = today().cards || 0; ids = deck(); i = 0; draw(); };
      return;
    }
    const u = C.any.get(ids[i]);
    if (!u) { i++; return draw(); }
    const top = `<div class="spread"><div><div class="eyebrow">Repaso espaciado</div><h1 style="font-size:24px">${i + 1} de ${ids.length}</h1></div><div class="row">${codeChip(u.code)}<span class="chip">${S.srs[u.id] ? `${S.srs[u.id].lapses || 0} olvidos` : 'nueva'}</span></div></div><div class="bar" style="--c:var(--s3)"><span style="width:${(i / ids.length) * 100}%"></span></div>`;
    if (u.kind === 'questions') {
      main.innerHTML = `<div class="view"><div class="wrap narrow">${top}<div class="qcard"><div class="row">${codeChip(u.code)}<span class="eyebrow">Pregunta que fallaste · ${esc(codeTitle(u.code)[1])}</span></div><div class="stem">${stemHTML(u.stem)}</div><div class="choices">${u.choices.map((c, k) => `<button class="choice" data-k="${k}"><span class="L">${LETTERS[k]}</span><span>${esc(c)}</span></button>`).join('')}</div><div id="fb"></div></div></div></div>`;
      const t0 = performance.now();
      main.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
        const k = Number(b.dataset.k), ok = k === u.answer;
        main.querySelectorAll('[data-k]').forEach((x) => { x.disabled = true; const j = Number(x.dataset.k); if (j === u.answer) x.classList.add('right'); else if (j === k) x.classList.add('wrong'); });
        record(u, k, performance.now() - t0, 'review'); count({ cards: 1 }); done++;
        main.querySelector('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}"><h3>${ok ? '✓ Ahora sí' : '✗ Todavía no: vuelve mañana'}</h3><p>${esc(u.why_es)}</p><div class="row"><button class="btn primary" id="nx">Siguiente →</button></div></div>`;
        main.querySelector('#nx').onclick = () => { i++; draw(); };
      }));
      return;
    }
    main.innerHTML = `<div class="view"><div class="wrap narrow">${top}
      <div class="fc${flipped ? ' flip' : ''}" id="fc"><div class="fc-in"><div class="fc-face">${front(u)}<p class="muted" style="font-size:13px">Piénsalo antes de voltear. Toca o Espacio.</p></div><div class="fc-face fc-back">${back(u)}<button class="btn sm" data-open="${esc(u.id)}" style="justify-self:start">Ver conexiones</button></div></div></div>
      ${flipped ? `<div class="grade">${[['Otra vez', 'mañana', 0], ['Difícil', `${STEPS[Math.max(0, S.srs[u.id]?.step ?? 0)]} d`, 1], ['Bien', `${STEPS[Math.min(STEPS.length - 1, (S.srs[u.id]?.step ?? -1) + 1)]} d`, 2], ['Fácil', `${STEPS[Math.min(STEPS.length - 1, (S.srs[u.id]?.step ?? -1) + 2)]} d`, 3]].map(([l, d, g]) => `<button data-g="${g}">${l}<small>${d} · tecla ${g + 1}</small></button>`).join('')}</div>` : '<div style="text-align:center"><button class="btn primary lg" id="flip">Voltear</button></div>'}
    </div></div>`;
    const flip = () => { flipped = true; draw(); };
    main.querySelector('#fc').onclick = (e) => { if (!e.target.closest('[data-open]') && !flipped) flip(); };
    main.querySelector('#flip')?.addEventListener('click', flip);
    main.querySelector('[data-open]')?.addEventListener('click', (e) => { e.stopPropagation(); showUnit(u.id); });
    main.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => grade(Number(b.dataset.g))));
  };
  const grade = (g) => { const u = C.any.get(ids[i]); review(u.id, g); count({ cards: 1 }); done++; save(); if (g === 0) ids.push(u.id); flipped = false; i++; draw(); };
  const key = (e) => {
    if (!main.isConnected || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const u = C.any.get(ids[i]); if (!u || u.kind === 'questions') return;
    if (e.key === ' ' && !flipped) { e.preventDefault(); flipped = true; draw(); }
    else if (flipped && ['1', '2', '3', '4'].includes(e.key)) grade(Number(e.key) - 1);
  };
  document.addEventListener('keydown', key);
  draw();
  return () => document.removeEventListener('keydown', key);
}
