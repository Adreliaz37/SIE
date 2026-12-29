/* Which cards go in a hand for the way home. Plain functions, no DOM.
   In order: the ones that are due, what you have been missing, this week's topic, and the rest. A question the exams or
   the test of a concept still keep unseen never lends its card: it would spoil what they measure. */
export const KEY = (id) => `k:${id}`;
export function hand({ bank, srs, today, errors = [], topic = () => 0, n = 20, rnd = Math.random }) {
  const all = bank.filter((q) => q.swipe), by = new Map(all.map((q) => [q.id, q])), out = [], took = new Set(), said = new Set();
  const mix = (xs) => xs.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const take = (xs, max) => { for (const q of xs) { if (max <= 0 || out.length >= n) return; if (took.has(q.id) || said.has(q.swipe.p)) continue; took.add(q.id); said.add(q.swipe.p); out.push(q); max--; } };
  const due = all.filter((q) => srs[KEY(q.id)]?.due <= today).sort((a, b) => srs[KEY(a.id)].due - srs[KEY(b.id)].due), isNew = (q) => !srs[KEY(q.id)], fresh = mix(all.filter(isNew));
  take(due, Math.ceil(n / 2));
  take(errors.map((id) => by.get(id)).filter((q) => q && isNew(q)), Math.ceil(n * 0.35));
  take(fresh.filter((q) => topic(q) > 0).sort((a, b) => topic(b) - topic(a)), n);
  take(fresh, n); take(due, n);
  take(mix(all.filter((q) => !isNew(q))).sort((a, b) => srs[KEY(a.id)].due - srs[KEY(b.id)].due), n); // all of them met: the soonest
  return mix(out);
}
