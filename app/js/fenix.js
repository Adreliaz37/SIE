/* The phoenix inside the app: each concept of the calendar is a feather, lit by how far it is, joined by the relations of the
   syllabus (content/units, `relations`): two concepts are linked when a unit of one is related to a unit of the other. */
import { C, S } from './core.js';
import { P, tonight } from './today.js';
import { CONCEPTS } from './plan-data.mjs';

const LIT = { nuevo: 0.12, estudiando: 0.3, fila: 0.3, primera: 0.6, dominado: 1 };
export function feathers() { const n = P.mastered(S).length; return n === CONCEPTS.length ? 'Tu fénix está completo' : `${n} de ${CONCEPTS.length} plumas encendidas`; }
let memo = null;
export function web() {
  if (memo) return memo;
  const own = CONCEPTS.map((c) => new Set(C.ofConcept.get(c.id)?.concepts || [])), all = [];
  for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) {
    let n = 0; for (const u of own[i]) { if (own[j].has(u)) n++; for (const r of C.adj.get(u) || []) if (own[j].has(r.id)) n++; }
    if (n) all.push([i, j, n]);
  }
  return (memo = all);
}
/* Draws it and gives back what stops it; `.fx` holds the drawing once it is ready. */
export function bird(el, opt = {}) {
  let gone = false; const stop = () => { gone = true; stop.fx?.stop(); };
  if (!el || document.documentElement.dataset.theme === 'discreet') return stop;
  const t = tonight(), nodes = CONCEPTS.map((c) => ({ id: c.id, title: c.title, lit: LIT[P.standing(S, c.id).state] }));
  import('/phoenix.js').then((m) => (gone ? null : m.phoenix(el, { nodes, links: web(), now: t ? CONCEPTS.findIndex((c) => c.id === t.id) : -1, ...opt }))).then((fx) => { if (!fx) return; if (gone) fx.stop(); else { stop.fx = fx; opt.ready?.(fx); } }).catch((e) => console.error('fénix:', e.message));
  return stop;
}
