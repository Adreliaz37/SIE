/* The question player for practice: one question, your answer, then why the right one is right and why each other one
   fails (feedback right away is what turns a miss into learning). After a miss, one tap says what kind of error it was;
   after a hit, "Lo adiviné" sends it back for review anyway. Keyboard: 1-4 or A-D to answer, Enter for the next. */
import { esc, C, S, record, LETTERS, stemHTML, codeChip, codeTitle, srcChip, nameOf, colorOf, confetti, save, shuffle } from './core.js';
import { showUnit } from './drawer.js';

export const ETYPES = [['concepto', 'Concepto', 'No sabía la idea'], ['cifra', 'Cifra', 'Confundí un número o plazo'], ['lectura', 'Lectura', 'Se me pasó EXCEPT/NOT o un dato'], ['calculo', 'Cálculo', 'Entendí pero operé mal'], ['trampa', 'Trampa', 'Caí en el distractor']];
const PRAISE = ['¡Eso!', 'Correcto.', 'Bien leído.', 'Así se hace.', 'Exacto.', 'Una más para la cuenta.', 'Perfecto.'];

/* el: container; opts: { next(): question|null, mode, title, onAnswer(q, ok), onExit(), shuffleChoices } */
export function mountPlayer(el, opts) {
  let q = null, order = [0, 1, 2, 3], chosen = null, t0 = 0, combo = 0, n = 0, right = 0, lastRec = null;
  const mode = opts.mode || 'practice';
  const sessionGoal = opts.goal || 0;

  function nextQ() {
    q = opts.next();
    if (!q) { el.innerHTML = `<div class="player"><div class="card pad-l" style="text-align:center"><h2>¡Terminaste esta tanda!</h2><p class="muted" style="margin:8px 0 16px">${right} de ${n} correctas (${n ? Math.round((right / n) * 100) : 0}%).</p><div class="row" style="justify-content:center"><a class="btn brand" href="#/guia">Volver a tu guía →</a><a class="btn" href="#/practicar">Otra práctica</a></div></div></div>`; opts.onExit?.(); return; }
    order = opts.shuffleChoices === false || q.format === 'roman' || q.choices.some((c) => /\b(all of the above|none of the above|both|I and|II and|only)\b/i.test(c)) ? [0, 1, 2, 3] : shuffle([0, 1, 2, 3]);
    chosen = null; t0 = performance.now();
    draw();
  }

  function draw() {
    const answered = chosen !== null, ok = answered && chosen === q.answer;
    const concepts = (q.concepts || []).map((c) => C.any.get(c)).filter(Boolean);
    el.innerHTML = `<div class="player">
      <div class="phead">
        ${opts.back !== false ? '<a class="btn sm ghost" href="#/practicar">← Salir</a>' : ''}
        <div class="progress"><div class="spread" style="font-size:12px;color:var(--muted);margin-bottom:4px"><span>${esc(opts.title || 'Práctica')}</span><span class="num">${right}/${n}${sessionGoal ? ` · meta ${sessionGoal}` : ''}</span></div><div class="bar" style="--c:var(--ok)"><span style="width:${sessionGoal ? Math.min(100, (n / sessionGoal) * 100) : n ? (right / n) * 100 : 0}%"></span></div></div>
        ${combo >= 3 ? `<span class="streakpop">🔥 ${combo} seguidas</span>` : ''}
      </div>
      <div class="qcard">
        <div class="spread"><div class="row">${codeChip(q.code)}<span class="eyebrow">${esc(codeTitle(q.code)[1])}</span></div><div class="row"><span class="chip">${{ direct: 'Directa', except: 'EXCEPT / NOT', roman: 'Romanos', scenario: 'Escenario', calc: 'Cálculo' }[q.format] || q.format}</span><span class="chip">${'●'.repeat(q.difficulty || 2)}${'○'.repeat(3 - (q.difficulty || 2))}</span></div></div>
        <div class="stem">${stemHTML(q.stem)}</div>
        <div class="choices">${order.map((i, k) => {
          const cls = !answered ? '' : i === q.answer ? 'right' : i === chosen ? 'wrong' : '';
          const dx = answered && i !== q.answer && q.distractors_es?.[i] && (i === chosen || opts.showAll !== false) ? `<div class="dx">${esc(q.distractors_es[i])}</div>` : '';
          return `<button class="choice ${cls}" data-i="${i}" ${answered ? 'disabled' : ''}><span class="L">${LETTERS[k]}</span><span>${esc(q.choices[i])}${dx}</span></button>`;
        }).join('')}</div>
        ${answered ? `<div class="feedback ${ok ? 'ok' : 'no'}">
            <h3>${ok ? '✓ ' + PRAISE[Math.floor(Math.random() * PRAISE.length)] : `✗ Era la ${LETTERS[order.indexOf(q.answer)]}.`}</h3>
            <p>${esc(q.why_es)}</p>
            ${concepts.length ? `<div class="row">${concepts.map((c) => `<button class="chip" data-open="${esc(c.id)}"><span class="dot" style="--c:${colorOf(c.code)}"></span>${esc(nameOf(c))}</button>`).join('')}</div>` : ''}
            ${ok ? `<div class="row"><button class="chip" id="guess">${lastRec?.g ? '✓ Marcada para repaso' : '🤔 Lo adiviné'}</button></div>`
              : `<div class="etypes"><span class="muted" style="font-size:12.5px">¿Qué pasó?</span>${ETYPES.map(([k, l, d]) => `<button class="chip${lastRec?.e === k ? ' on' : ''}" data-e="${k}" title="${d}">${l}</button>`).join('')}</div>`}
            <div class="row">${srcChip(q.source)}</div>
          </div>` : ''}
        <div class="qfoot"><span class="kbdhint">${answered ? 'Enter → siguiente' : '1–4 o A–D para responder'}</span>${answered ? '<button class="btn primary" id="nextq">Siguiente →</button>' : '<button class="btn sm ghost" id="skip">Saltar</button>'}</div>
      </div></div>`;
    el.querySelectorAll('.choice:not([disabled])').forEach((b) => (b.onclick = () => answer(Number(b.dataset.i))));
    el.querySelector('#nextq')?.addEventListener('click', nextQ);
    el.querySelector('#skip')?.addEventListener('click', nextQ);
    el.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
    el.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => { lastRec.e = b.dataset.e; save(); draw(); }));
    el.querySelector('#guess')?.addEventListener('click', () => { lastRec.g = 1; S.srs[q.id] = { ...(S.srs[q.id] || {}), step: 0, due: Math.floor(Date.now() / 864e5) + 1, lapses: (S.srs[q.id]?.lapses || 0) }; save(); draw(); });
  }

  function answer(i) {
    if (chosen !== null) return;
    chosen = i;
    const ok = i === q.answer;
    n++; if (ok) { right++; combo++; } else combo = 0;
    lastRec = record(q, i, performance.now() - t0, mode);
    opts.onAnswer?.(q, ok);
    if (ok && (combo === 10 || combo === 25)) confetti();
    if (sessionGoal && n === sessionGoal) confetti();
    draw();
    el.querySelector('#nextq')?.focus({ preventScroll: true });
  }

  const key = (e) => {
    if (!el.isConnected) { document.removeEventListener('keydown', key); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || !document.getElementById('palette').hidden) return;
    const k = e.key.toUpperCase();
    if (chosen === null) {
      const idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : LETTERS.indexOf(k);
      if (idx >= 0 && idx < 4) { e.preventDefault(); answer(order[idx]); }
    } else if (e.key === 'Enter' || k === 'N') { e.preventDefault(); nextQ(); }
  };
  document.addEventListener('keydown', key);
  nextQ();
  return () => document.removeEventListener('keydown', key);
}
