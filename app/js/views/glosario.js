/* Glosario: every concept A–Z, English term first (as on the exam), the Spanish explanation one tap away. */
import { esc, fold, C, codeChip, mastery } from '../core.js';
import { showUnit } from '../drawer.js';

export function render(main) {
  let q = '', sec = 0;
  const all = C.data.concepts.slice().sort((a, b) => a.term.localeCompare(b.term, 'en'));
  const draw = () => {
    const f = fold(q);
    const list = all.filter((c) => (!sec || String(c.code).startsWith(sec + '.')) && (!f || fold(c.term + ' ' + c.def_en + ' ' + (c.explain_es || '')).includes(f)));
    const groups = {}; for (const c of list) (groups[c.term[0].toUpperCase()] ||= []).push(c);
    main.innerHTML = `<div class="view"><div class="wrap"><div class="vhead"><div><div class="eyebrow">Glosario · ${all.length} términos</div><h1>Cada término, como lo dice el examen</h1></div></div>
      <div class="spread"><input class="field" id="gq" placeholder="Buscar en inglés o español…" value="${esc(q)}" style="max-width:420px"><div class="seg">${[0, 1, 2, 3, 4].map((s) => `<button aria-pressed="${sec === s}" data-s="${s}">${s ? 'Sección ' + s : 'Todas'}</button>`).join('')}</div></div>
      <div class="row">${Object.keys(groups).map((L) => `<a class="chip" href="#" data-l="${L}">${L}</a>`).join('')}</div>
      ${Object.entries(groups).map(([L, cs]) => `<div id="g-${L}"><h2 style="margin:10px 0">${L}</h2><div class="autogrid">${cs.map((c) => `<button class="card" data-open="${esc(c.id)}" style="text-align:left;display:grid;gap:6px"><div class="spread"><b style="font-family:var(--display)">${esc(c.term)}</b>${codeChip(c.code)}</div><small>${esc(c.def_en)}</small>${c.explain_es ? `<small class="muted">${esc(c.explain_es.slice(0, 160))}${c.explain_es.length > 160 ? '…' : ''}</small>` : ''}</button>`).join('')}</div></div>`).join('') || '<div class="empty">Nada coincide.</div>'}
    </div></div>`;
    const inp = main.querySelector('#gq'); inp.oninput = () => { q = inp.value; draw(); const n = main.querySelector('#gq'); n.focus(); n.setSelectionRange(q.length, q.length); };
    main.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { sec = Number(b.dataset.s); draw(); }));
    main.querySelectorAll('[data-l]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); document.getElementById('g-' + a.dataset.l)?.scrollIntoView({ behavior: 'smooth' }); }));
    main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  };
  draw();
}
