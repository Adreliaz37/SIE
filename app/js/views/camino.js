/* On the way home: cards to swipe left or right instead of scrolling. A short line and two answers; the card goes to the
   side you think is right, and then says the one thing to remember. A miss comes back in the same hand and again tomorrow.
   They are apart from the questions: they do not touch your scores nor your list of errors. */
import { esc, C, S, save, review, count, errors, dayNum, logEv } from '../core.js';
import { hand, KEY } from '../deck.mjs';
import { wk, tonight } from '../today.js';

export function render(main, name, args = []) {
  let first = args[0];
  let cards, i, right, run, best, missed, seen, side, state, leaving = false;
  const deal = () => {
    const w = wk(), c = tonight()?.id;
    cards = hand({ bank: C.bank, srs: S.srs, today: dayNum(), errors: errors().map((e) => e.id), topic: (q) => ((C.index.get(q.id) || []).includes(c) ? 2 : 0) + (w?.codes.includes(q.code) ? 1 : 0) }).map((q) => ({ q, again: false }));
    // the card a notice asked about goes first, once
    const asked = first && C.bank.find((q) => q.id === first && q.swipe); first = null;
    if (asked) cards = [{ q: asked, again: false }, ...cards.filter((x) => x.q.id !== asked.id)].slice(0, Math.max(1, cards.length));
    i = 0; right = 0; run = 0; best = 0; missed = []; seen = cards.length; flip(); draw();
  };
  const flip = () => { side = Math.random() < 0.5 ? 'a' : 'b'; state = null; }; // which answer is on the left
  const end = () => {
    main.innerHTML = `<div class="view cm"><div class="cm-end"><p class="eyebrow">${seen} cartas</p><h1>${right} a la primera.</h1>${best >= 5 ? `<p class="lede">Tu mejor racha: ${best} seguidas.</p>` : ''}
      ${missed.length ? `<h2>Quédate con ${missed.length === 1 ? 'esta' : 'estas'}</h2><ul>${missed.slice(0, 5).map((q) => `<li lang="en">${esc(q.nugget || `${q.swipe.p} ${q.swipe.a}`)}</li>`).join('')}</ul>` : ''}
      <button class="btn brand lg" data-more>Otras 20</button><a class="btn ghost" href="#/guia">Ya llegué</a></div></div>`;
    main.querySelector('[data-more]').onclick = deal; main.querySelector('[data-more]').focus();
  };
  const draw = () => {
    if (!cards.length) { main.innerHTML = '<div class="view"><div class="empty">Las cartas no cargaron. Abre la app con señal y vuelve a intentar.</div></div>'; return; }
    if (i >= cards.length) return end();
    const { q } = cards[i], L = q.swipe[side], R = q.swipe[side === 'a' ? 'b' : 'a'], done = state !== null, ok = state === side, cls = (x) => (!done ? '' : x === 'a' ? ' right' : ' off');
    main.innerHTML = `<div class="view cm"><div class="cm-top"><a class="btn sm ghost vback" href="#/guia">← Salir</a><div class="bar" style="--c:var(--brand)"><span style="width:${(i / cards.length) * 100}%"></span></div><span class="cm-run" aria-label="Racha">${run >= 3 ? `🔥 ${run}` : `${i + 1}/${cards.length}`}</span></div>
      <div class="cm-table"><article class="cm-card${done ? (ok ? ' good' : ' bad') : ''}" tabindex="-1" aria-live="polite">
        ${done ? `<p class="cm-v">${ok ? 'Eso.' : 'No. Es:'}</p><p class="cm-q sm" lang="en">${esc(q.swipe.p)}</p><p class="cm-a" lang="en">${esc(q.swipe.a)}</p>${q.nugget ? `<p class="cm-n" lang="en">${esc(q.nugget)}</p>` : ''}<p class="cm-hint">Desliza o toca para seguir</p>`
    : `<p class="cm-q" lang="en">${esc(q.swipe.p)}</p>${i === 0 ? '<p class="cm-hint">Desliza hacia la respuesta correcta.<br>Si vas manejando, déjalo para después.</p>' : ''}<i class="cm-l" aria-hidden="true">←</i><i class="cm-r" aria-hidden="true">→</i>`}</article></div>
      <div class="cm-two"><button class="cm-b${cls(side)}" data-s="l" lang="en" ${done ? 'disabled' : ''}><span aria-hidden="true">←</span>${esc(L)}</button><button class="cm-b${cls(side === 'a' ? 'b' : 'a')}" data-s="r" lang="en" ${done ? 'disabled' : ''}>${esc(R)}<span aria-hidden="true">→</span></button></div></div>`;
    leaving = false;
    main.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => pick(b.dataset.s)));
    drag(main.querySelector('.cm-card'), done);
  };
  // `side` is the letter on the left; from here on, `state` keeps the letter chosen, turned so that state === side means right
  const pick = (s) => {
    if (state !== null || leaving) return;
    const letter = s === 'l' ? side : side === 'a' ? 'b' : 'a', ok = letter === 'a', card = cards[i];
    state = ok ? side : '-';
    if (!card.again) { review(KEY(card.q.id), ok ? 2 : 0); count({ cards: 1 }); if (ok) right++; else missed.push(card.q); }
    run = ok ? run + 1 : 0; best = Math.max(best, run);
    if (!ok) cards.splice(Math.min(cards.length, i + 5), 0, { q: card.q, again: true });
    navigator.vibrate?.(ok ? 12 : [30, 40, 30]);
    save(); draw();
  };
  const next = () => { if (leaving) return; i++; flip(); draw(); };
  function drag(el, done) {
    let x0 = null, y0 = 0, dx = 0, id = null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = (to) => { if (leaving) return; if (calm) return done ? next() : pick(to); leaving = true; el.style.transition = 'transform .16s ease-in,opacity .16s'; el.style.transform = `translateX(${to === 'l' ? -110 : 110}%) rotate(${to === 'l' ? -12 : 12}deg)`; el.style.opacity = 0; setTimeout(() => { if (!el.isConnected) return; leaving = false; done ? next() : pick(to); }, 150); };
    el.onpointerdown = (e) => { if (leaving || e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; el.setPointerCapture(id); el.style.transition = 'none'; };
    el.onpointermove = (e) => { if (x0 === null || e.pointerId !== id) return; dx = e.clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; el.dataset.to = dx < -24 ? 'l' : dx > 24 ? 'r' : ''; main.querySelectorAll('.cm-b').forEach((b) => b.classList.toggle('near', !done && b.dataset.s === el.dataset.to)); };
    el.onpointerup = (e) => { if (x0 === null) return; const dy = Math.abs(e.clientY - y0), w = Math.min(90, el.offsetWidth * 0.24); x0 = null; if (Math.abs(dx) > w) return go(dx < 0 ? 'l' : 'r'); if (done && Math.abs(dx) < 8 && dy < 8) return next(); back(); };
    const back = () => { x0 = null; el.dataset.to = ''; el.style.transition = 'transform .2s'; el.style.transform = ''; main.querySelectorAll('.cm-b').forEach((b) => b.classList.remove('near')); };
    el.onpointercancel = back;
  }
  const key = (e) => {
    if (document.querySelector('dialog[open]') || !main.querySelector('.cm-card') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (state !== null ? ['ArrowRight', 'ArrowLeft', ' ', 'Enter'].includes(e.key) : ['ArrowRight', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); if (state !== null) next(); else pick(e.key === 'ArrowLeft' ? 'l' : 'r'); }
  };
  document.addEventListener('keydown', key);
  deal();
  return () => { document.removeEventListener('keydown', key); if (i) { logEv('camino', { n: i, v: right }); save(); } };
}
