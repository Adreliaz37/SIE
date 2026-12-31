/* The ideas of the day: a few, from great books, and then it ends. Plain functions, no DOM.
   Each one: {id, theme, title, idea, more, limit, act, book, by, year, where}, in content/ideas.json, always in our own words. */
import { localDay } from './plan.mjs';

export const THEMES = { enfoque: 'Enfoque', disciplina: 'Disciplina', aprender: 'Aprender', decidir: 'Decidir', dinero: 'Dinero y riesgo', caracter: 'Carácter', trabajo: 'Trabajo', gente: 'Gente' };
export const DAILY = 7, EXTRA = 5; // seven a day, and five more only once: it is meant to end
const NEAR = new Set(['enfoque', 'disciplina', 'aprender', 'decidir', 'dinero']); // what helps most before an exam
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/* The ones of the day: what was already read today, in its order, and then new ones. The same all day long on every device.
   When all have been read, the ones read longest ago come back. Never two of the same book in a row. */
export function handOf({ ideas, seen = {}, day, n = DAILY, exam = false }) {
  const when = (x) => seen[x.id] || 0, today = ideas.filter((x) => when(x) && localDay(when(x)) === day).sort((a, b) => when(a) - when(b)), got = new Set(today.map((x) => x.id));
  const rest = ideas.filter((x) => !got.has(x.id)).map((x) => [when(x) ? 2 + when(x) / 1e13 : hash(day + x.id) * (exam && NEAR.has(x.theme) ? 0.6 : 1), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const out = [...today];
  while (out.length < n && rest.length) {
    const last = out.at(-1), i = rest.findIndex((x) => !out.some((y) => y.book === x.book) && x.theme !== last?.theme), j = i >= 0 ? i : rest.findIndex((x) => x.book !== last?.book);
    out.push(rest.splice(Math.max(0, j), 1)[0]);
  }
  return out;
}
export const readToday = (ideas, seen, day) => ideas.filter((x) => seen[x.id] && localDay(seen[x.id]) === day).length;
export const spoken = (x) => `${x.title}. ${x.idea} ${x.more} Ojo: ${x.limit} Hoy: ${x.act} De ${x.book}, de ${x.by}.`;
