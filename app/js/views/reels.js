/* Explícamelo fácil: one idea per screen, swiped vertically like short videos. Hook → story with an everyday analogy →
   the idea → how the exam says it → the trap → a one-tap check. Unseen and weak-area reels first; the list never ends. */
import { esc, C, S, save, mastery, colorOf, codeChip, codeTitle, LETTERS, shuffle, today } from '../core.js';
import { codeWeight } from '../select.js';
import { figure, DIAGRAMS } from '../diagrams.js';
import { showUnit } from '../drawer.js';

const VISUAL = { seesaw: 'seesaw', ladder: 'liquidation', timeline: 'dividend', funnel: 'aml', scale: 'regbi', shield: 'regulators', split: 'ownership', chain: 'offering' };

function order(startId) {
  const reels = C.data.reels || [];
  const w = (r) => codeWeight(r.code) * (1.25 - mastery(r.code, 20).est) * (S.seen[r.id] ? 0.3 : 1.6) * (0.6 + Math.random() * 0.8);
  const list = reels.slice().sort((a, b) => w(b) - w(a));
  // no two of the same code back to back
  for (let i = 1; i < list.length; i++) if (list[i].code === list[i - 1].code) { const j = list.findIndex((x, k) => k > i && x.code !== list[i - 1].code); if (j > 0) [list[i], list[j]] = [list[j], list[i]]; }
  if (startId) { const k = list.findIndex((r) => r.id === startId); if (k > 0) list.unshift(...list.splice(k, 1)); }
  return list;
}

function reelHTML(r, i) {
  const col = colorOf(r.code), vis = VISUAL[r.visual] || (DIAGRAMS[r.visual] ? r.visual : null);
  const concept = (r.concepts || []).map((c) => C.any.get(c)).find(Boolean);
  return `<section class="reel" data-id="${esc(r.id)}"><div class="reelcard" style="--c:${col}">
    <div class="spread"><div class="row">${codeChip(r.code)}<span class="eyebrow">${esc(codeTitle(r.code)[1])}</span></div><span class="muted mono" style="font-size:11px">${i + 1}</span></div>
    <div class="emoji">${esc(r.emoji || '▶')}</div>
    <div class="hook">${esc(r.hook)}</div>
    <div class="story">${esc(r.story)}</div>
    <div class="punch">💡 ${esc(r.punch)}</div>
    ${vis && DIAGRAMS[vis] ? `<details><summary class="muted" style="cursor:pointer;font-size:13px">Ver el esquema</summary>${figure(vis)}</details>` : ''}
    <div class="examline"><b>En el examen:</b> ${esc(r.exam)}</div>
    ${r.trap ? `<div class="trapline">⚠ ${esc(r.trap)}</div>` : ''}
    ${r.check ? `<div class="mini"><b style="font-size:14px">${esc(r.check.q)}</b>${r.check.choices.map((c, k) => `<button data-k="${k}">${LETTERS[k]}. ${esc(c)}</button>`).join('')}<p class="cwhy muted" hidden style="font-size:13px"></p></div>` : ''}
    <div class="reelside"><button data-like title="Me sirvió" class="${S.likes[r.id] ? 'on' : ''}">♥</button><button data-save title="Guardar" class="${S.saved[r.id] ? 'on' : ''}">★</button>${concept ? `<button data-open="${esc(concept.id)}" title="Ver concepto">◆</button>` : ''}<a href="#/practicar/tema/${esc(r.code)}" title="Practicar este tema"><button tabindex="-1">◎</button></a></div>
  </div></section>`;
}

export function render(main, name, args) {
  const list = order(args[0]);
  if (!list.length) { main.innerHTML = '<div class="view"><div class="empty">Todavía no hay reels.</div></div>'; return; }
  main.innerHTML = '<div class="reels" id="reels"></div>';
  const box = main.querySelector('#reels');
  box.style.height = '100%';
  main.style.overflow = 'hidden';
  let n = 0;
  const add = (k = 6) => { for (let i = 0; i < k; i++) { const r = list[n % list.length]; box.insertAdjacentHTML('beforeend', reelHTML(r, n)); wire(box.lastElementChild, r); io.observe(box.lastElementChild); n++; } };
  const timers = new Map();
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const id = e.target.dataset.id;
    if (e.isIntersecting) {
      timers.set(e.target, setTimeout(() => { if (!S.seen[id]) { S.seen[id] = Date.now(); today().reels++; save(); } }, 3000));
      if (e.target === box.lastElementChild || e.target === box.children[box.children.length - 2]) add(4);
    } else clearTimeout(timers.get(e.target));
  }), { root: box, threshold: 0.6 });
  function wire(el, r) {
    el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      const k = Number(b.dataset.k);
      el.querySelectorAll('[data-k]').forEach((x) => { x.disabled = true; const j = Number(x.dataset.k); if (j === r.check.answer) x.classList.add('right'); else if (j === k) x.classList.add('wrong'); });
      const w = el.querySelector('.cwhy'); w.hidden = false; w.textContent = (k === r.check.answer ? '✓ ' : '✗ ') + (r.check.why_es || '');
      S.seen[r.id] = Date.now(); save();
    }));
    el.querySelector('[data-like]').onclick = (e) => { if (S.likes[r.id]) delete S.likes[r.id]; else S.likes[r.id] = Date.now(); e.currentTarget.classList.toggle('on'); save(); };
    el.querySelector('[data-save]').onclick = (e) => { if (S.saved[r.id]) delete S.saved[r.id]; else S.saved[r.id] = Date.now(); e.currentTarget.classList.toggle('on'); save(); };
    el.querySelector('[data-open]')?.addEventListener('click', (e) => showUnit(e.currentTarget.dataset.open));
  }
  add(5);
  const key = (e) => { if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); box.scrollBy({ top: box.clientHeight, behavior: 'smooth' }); } if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); box.scrollBy({ top: -box.clientHeight, behavior: 'smooth' }); } };
  document.addEventListener('keydown', key);
  return () => { io.disconnect(); document.removeEventListener('keydown', key); main.style.overflow = ''; timers.forEach(clearTimeout); };
}
