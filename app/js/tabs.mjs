/* The phone's bottom bar: five tabs, which one each screen belongs to, and where the back arrow leads.
   On a computer the side menu does this work and nothing here is seen. */
export const TABS = [['guia', 'Hoy'], ['camino', 'Cartas'], ['practicar', 'Practicar'], ['ideas', 'Ideas'], ['mas', 'Más']];
const OWNER = { guia: 'guia', lectura: 'guia', bloque: 'guia', concepto: 'guia', camino: 'camino', ideas: 'ideas', practicar: 'practicar', jugar: 'practicar', juegos: 'practicar', simulacro: 'practicar', errores: 'practicar', coach: 'practicar', tarjetas: 'practicar' };
const parts = (h) => String(h || '').replace(/^#?\/?/, '').split('?')[0].split('/').filter(Boolean);
export const clean = (h) => parts(h).join('/') || 'guia';
export const tabOf = (h) => OWNER[parts(h)[0] || 'guia'] || 'mas';
export const isRoot = (h) => TABS.some(([id]) => id === clean(h));
/* answering or reading a step: the bar steps aside, as in any app, and only the arrow stays */
export function focused(h) {
  const [name, a, b] = parts(h);
  if (name === 'concepto' || name === 'coach') return true;
  if (['practicar', 'jugar', 'juegos'].includes(name)) return !!a;
  if (name === 'simulacro') return !!a && !['externo', 'res'].includes(a);
  return name === 'bloque' && !!b;
}
/* the trail since the last tab: going back shortens it, so two screens can never send you to each other */
export function walk(trail, h) {
  const to = clean(h);
  if (isRoot(to)) return [to];
  const at = trail.lastIndexOf(to);
  return at >= 0 ? trail.slice(0, at + 1) : [...trail, to].slice(-30);
}
/* which way the new screen comes: deeper, back, across to another tab, or nowhere if it is the same one */
export function way(before, after) {
  const a = before[before.length - 1], b = after[after.length - 1];
  if (!a || a === b) return '';
  if (isRoot(b)) return before.length > 1 && before[0] === b ? 'out' : 'tab';
  return before.includes(b) ? 'out' : 'in';
}
/* `own` is the way out the screen itself offers; a general one ("home", "the rest") gives way to where you came from */
export function backTo(trail, own) {
  const here = trail[trail.length - 1] || 'guia', out = own ? clean(own) : '';
  if (out && out !== here && !isRoot(out)) return out;
  for (let i = trail.length - 2; i >= 0; i--) if (!focused(trail[i])) return trail[i];
  if (out && out !== here) return out;
  const [name, a] = parts(here);
  if (name === 'tema') return 'temario';
  return a && ['simulacro', 'juegos'].includes(name) ? name : tabOf(here);
}
