/* The question player: choose, say how sure you were, and then why the right one is right and why each other one is not.
   `quiet` is without help: nothing is told until the end, where whoever opened it shows the review. A guess counts as an
   error and comes back. Keyboard: 1-4 to choose, S / D / A for how sure, Enter for the next. */
import { esc, C, S, record, face, LETTERS, stemHTML, codeChip, codeTitle, srcChip, nameOf, colorOf, shuffle, save } from './core.js';
import { showUnit } from './drawer.js';
import { CONF, reasonChips, nugget, reportButton, wireReport } from './repaso.js';

/* opts: { next(): question|null, title, goal, start, mode, quiet, extra: goes with each record, onAnswer(q, rec),
           onEnd(): instead of the closing card, exit: where "Salir" goes } */
// with the keyboard, the next question is where the focus goes
export const focusStem = (el) => { const s = el.querySelector('.stem'); if (s) { s.tabIndex = -1; s.focus({ preventScroll: true }); } };
export function mountPlayer(el, opts) {
  let q = null, order = [0, 1, 2, 3], chosen = null, rec = null, t0 = 0, spent = 0, n = opts.start || 0, right = 0, row = 0; // row: misses one after another
  const mode = opts.mode || 'practice', goal = opts.goal || 0;

  function nextQ() {
    q = face(opts.next());
    if (!q) {
      if (opts.onEnd) { stop(); opts.onEnd(); return; }
      el.innerHTML = `<div class="player"><div class="card pad-l pl-end"><h2>Terminaste esta tanda.</h2><p class="muted">${right} de ${n} correctas${n ? ` (${Math.round((right / n) * 100)}%)` : ''}. Lo adivinado no cuenta.</p><div class="row"><a class="btn brand" href="#/guia">Volver al inicio</a><a class="btn" href="#/practicar">Otra práctica</a></div></div></div>`; return;
    }
    order = q.choices.some((c) => /\b(all of the above|none of the above|both|only)\b/i.test(c)) ? [0, 1, 2, 3] : shuffle([0, 1, 2, 3]);
    chosen = null; rec = null; t0 = performance.now();
    draw();
    if (n) focusStem(el);
  }

  function draw() {
    const done = !!rec, good = done && rec.ok, concepts = done ? (q.concepts || []).map((c) => C.any.get(c)).filter(Boolean) : [];
    el.innerHTML = `<div class="q2"><div class="player">
      <div class="phead"><a class="btn sm ghost vback" href="${opts.exit || '#/practicar'}">← Salir</a>
        <div class="progress"><div class="spread"><span>${esc(opts.title || 'Práctica')}</span><span class="num">${goal ? `${Math.min(goal, n + (done ? 0 : 1))} de ${goal}` : `${right}/${n}`}</span></div><div class="bar" style="--c:var(--brand)"><span style="width:${goal ? Math.min(100, (n / goal) * 100) : 0}%"></span></div></div></div>
      <div class="qcard two">
        ${opts.quiet ? '' : `<div class="row">${codeChip(q.code)}<span class="eyebrow">${esc(codeTitle(q.code)[1])}</span></div>`}
        <div class="stem">${stemHTML(q.stem)}</div>
        <div class="q-opts"><div class="choices">${order.map((i, k) => {
          const cls = done ? (i === q.answer ? 'right' : i === chosen ? 'wrong' : '') : i === chosen ? 'sel' : '';
          const dx = done && i !== q.answer && q.distractors_es?.[i] ? `<div class="dx">${esc(q.distractors_es[i])}</div>` : '';
          return `<button class="choice ${cls}" data-i="${i}" aria-pressed="${i === chosen}" ${done ? 'disabled' : ''}><span class="L">${LETTERS[k]}</span><span>${esc(q.choices[i])}${dx}</span></button>`;
        }).join('')}</div>
        ${!done ? `<div class="pl-conf" ${chosen === null ? 'aria-hidden="true"' : ''}><span>${chosen === null ? 'Elige una opción' : '¿Qué tan seguro estás?'}</span><div>${CONF.map(([k, l]) => `<button class="btn" data-conf="${k}" ${chosen === null ? 'disabled' : ''}>${l}</button>`).join('')}</div></div>` : '<button class="btn primary pl-next side" data-next>Siguiente</button>'}</div>
        ${done ? `<div class="feedback ${good && !rec.g ? 'ok' : 'no'}" role="status">
            <h3>${good ? (rec.g ? 'Era esa, pero la adivinaste.' : 'Correcto.') : `No. Era: ${esc(q.choices[q.answer])}`}</h3>
            <p>${esc(q.why_es)}</p>
            ${rec.g && good ? '<p class="muted">Cuenta como error: vuelve mañana.</p>' : ''}
            ${nugget(q)}
            ${row >= 3 ? `<p class="an-line"><b>${row} seguidas. Se siente feo y es normal.</b><button class="btn sm an-open">Háblame tantito</button></p>` : ''}
            ${good && !rec.g ? '' : reasonChips(rec, q.id)}
            ${concepts.length ? `<div class="row">${concepts.map((c) => `<button class="chip" data-open="${esc(c.id)}"><span class="dot" style="--c:${colorOf(c.code)}"></span>${esc(nameOf(c))}</button>`).join('')}</div>` : ''}
            <div class="row">${srcChip(q.source)}${reportButton(q.id)}</div></div>
          <button class="btn primary pl-next" data-next>Siguiente</button>` : ''}
      </div></div></div>`;
    el.querySelectorAll('.choice:not([disabled])').forEach((b) => (b.onclick = () => choose(Number(b.dataset.i))));
    el.querySelectorAll('[data-conf]').forEach((b) => (b.onclick = () => submit(b.dataset.conf)));
    el.querySelectorAll('[data-next]').forEach((b) => (b.onclick = nextQ));
    el.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
    el.querySelectorAll('[data-why]').forEach((b) => (b.onclick = () => { rec.e = b.dataset.why; save(); draw(); }));
    wireReport(el);
  }

  function choose(i) { if (rec) return; chosen = i; spent = performance.now() - t0; draw(); el.querySelector('[data-conf]')?.focus({ preventScroll: true }); }
  function submit(conf) {
    if (chosen === null || rec) return;
    const g = conf === 'adivine' ? 1 : 0;
    rec = record(q, chosen, spent, mode, { cf: conf, ...(g ? { g } : {}), ...(q.level ? { lv: q.level } : {}), ...(opts.extra || {}) });
    n++; if (rec.ok && !g) { right++; row = 0; } else row++;
    opts.onAnswer?.(q, rec);
    if (opts.quiet) return nextQ();
    draw();
    [...el.querySelectorAll('[data-next]')].find((b) => b.offsetWidth)?.focus({ preventScroll: true });
  }

  const key = (e) => {
    if (!el.isConnected) return stop();
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || !document.getElementById('palette').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!rec) {
      const i = ['1', '2', '3', '4'].indexOf(e.key), c = { s: 'seguro', d: 'dude', a: 'adivine' }[e.key.toLowerCase()];
      if (i >= 0) { e.preventDefault(); choose(order[i]); } else if (c && chosen !== null) { e.preventDefault(); submit(c); }
    } else if (e.key === 'Enter' && !/^(BUTTON|A|SUMMARY)$/.test(document.activeElement?.tagName)) { e.preventDefault(); nextQ(); }
  };
  const stop = () => document.removeEventListener('keydown', key);
  document.addEventListener('keydown', key);
  nextQ();
  return stop;
}
