/* Where the owner started: mock exams taken on paper before this app. The scores are personal, so they are not in this
   repository: the server reads them from the SIE_BASELINE variable (JSON) and the app copies them once into the
   learner's state. They are totals, not questions, so they never count as answers: they are shown as history, and they
   give every outline code its starting point instead of 50%.
   Shape: { id, exams:[{n,right,total}], topics:[{id,label,right,total,codes:[]}], formats:[{id,label,right,total}],
            focus:[[label,[conceptId]]] } */
export function validBaseline(b) {
  const score = (x) => x && Number.isFinite(x.right) && Number.isFinite(x.total) && x.total > 0 && x.right >= 0 && x.right <= x.total;
  return !!b && typeof b === 'object' && !!b.id && Array.isArray(b.exams) && b.exams.every((e) => score(e) && Number.isFinite(e.n))
    && Array.isArray(b.topics) && b.topics.every((t) => score(t) && Array.isArray(t.codes) && t.codes.length)
    && (b.formats === undefined || (Array.isArray(b.formats) && b.formats.every(score)))
    && (b.focus === undefined || (Array.isArray(b.focus) && b.focus.every((f) => Array.isArray(f) && Array.isArray(f[1]))));
}
/* The accuracy the baseline gives a code (its topics' questions shared out over their codes), or null. */
export function baselineOf(code, b) {
  let right = 0, total = 0;
  for (const t of b?.topics || []) if (t.codes.includes(code)) { right += t.right / t.codes.length; total += t.total / t.codes.length; }
  return total ? right / total : null;
}
export const focusIds = (b) => new Set((b?.focus || []).flatMap(([, ids]) => ids));
