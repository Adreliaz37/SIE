/* The phoenix inside the app: it burns from the heart outwards with all the work done (fuego.mjs). The threads over it are the
   relations of the syllabus (content/units, `relations`): two concepts are linked when a unit of one is related to a unit of the other. */
import { C, S, hoursStatus } from './core.js';
import { fuego } from './fuego.mjs';
import { P } from './today.js';
import { CONCEPTS } from './plan-data.mjs';

export function fire() { const h = hoursStatus(); return fuego({ hours: h.total / 3600, goal: h.goal, done: P.mastered(S).length, of: CONCEPTS.length }); }
export const fireSays = (f = fire()) => `${f.stage.name}, ${f.pct}%`; // "Brasa, 24%"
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
  const nodes = CONCEPTS.map((c) => ({ id: c.id, title: c.title }));
  import('/phoenix.js').then((m) => (gone ? null : m.phoenix(el, { nodes, links: web(), fire: fire().v, ...opt }))).then((fx) => { if (!fx) return; if (gone) fx.stop(); else { stop.fx = fx; opt.ready?.(fx); } }).catch((e) => console.error('fénix:', e.message));
  return stop;
}
