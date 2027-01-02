/* Which question comes next. The method:
   - Weight by the exam: a code weighs what its section weighs on the SIE (16/44/31/9), split among its codes.
   - Weak first: the less you know a code, the more it comes up (1.25 − estimated accuracy).
   - The 85% rule (Wilson et al., 2019, Nature Communications): learning is fastest when you get about 85% right.
     Each code's difficulty follows you: above 85% it serves harder questions, below 70% easier ones.
   - Spacing: a missed question comes back when its review day arrives, never in the next few minutes.
   - Interleaving: never the same code twice in a row (Rohrer & Taylor, 2007: mixing topics beats blocking them).
   - Baseline: the concepts that cost points in the paper mocks come up more.
   - Two kinds of question, both needed: the direct ones, written as FINRA writes them, and the deep ones, where a situation
     makes you reason. Practice mixes them (Agarwal, 2019: mixed quizzes help both facts and reasoning); mocks are all direct.
   - "except" and calculations stay under one in ten.
   - Novelty: unseen questions are preferred, so every mock and session meets new wording. */
import { C, S, mastery, secOf, dayNum, shuffle, seenIds } from './core.js';
import { focusIds } from './baseline.mjs';

const SECW = { 1: 16, 2: 44, 3: 31, 4: 9 };
export const LISTS = new Set(['except', 'calc']); // breadth, not depth: at most 10% of what is asked, all together
export function codeWeight(code) {
  const sec = C.data.sections.find((s) => s.n === secOf(code));
  return sec ? SECW[sec.n] / sec.codes.length : 1;
}

export function makeSelector(pool, opts = {}) {
  const recent = [];
  let lastCode = null;
  const seen = new Set(S.answers.map((a) => a.q));
  const focus = focusIds(S.baseline), served = [], onlyLists = pool.every((q) => LISTS.has(q.format));
  const mByCode = new Map();
  const m = (code) => { if (!mByCode.has(code)) mByCode.set(code, mastery(code, 20)); return mByCode.get(code); };
  return {
    next() {
      if (!pool.length) return null;
      const now = dayNum();
      const recentTimes = new Map(S.answers.slice(-60).map((a) => [a.q, a.t]));
      let best = null, bestW = -1;
      for (const q of pool) {
        if (recent.includes(q.id)) continue;
        const ms = m(q.code);
        let w = opts.flat ? 1 : codeWeight(q.code) * (1.25 - ms.est);
        const target = ms.n < 5 ? 1.6 : ms.acc > 0.85 ? 3 : ms.acc < 0.7 ? 1 : 2;
        w *= Math.exp(-((Number(q.difficulty || 2) - target) ** 2) / 1.5);
        if (!seen.has(q.id)) w *= opts.unseenBoost || 1.6;
        if (focus.size && (q.concepts || []).some((c) => focus.has(c))) w *= 1.4;
        if (LISTS.has(q.format) && !onlyLists && served.slice(-9).some((f) => LISTS.has(f))) w *= 1e-6; // one in ten at most
        if (q.format === 'scenario') w *= 1.6;
        const srs = S.srs[q.id];
        if (srs && srs.due <= now) w *= 3;
        else if (srs && srs.due > now && !opts.ignoreSpacing) w *= 0.25;
        const t = recentTimes.get(q.id);
        if (t && Date.now() - t < 20 * 60 * 1000) w *= 0.02;
        if (q.code === lastCode && pool.length > 8) w *= 0.15;
        w *= 0.6 + Math.random() * 0.8; // a little chance, so no two sessions look alike
        if (w > bestW) { bestW = w; best = q; }
      }
      if (!best) { recent.length = 0; return this.next(); }
      recent.push(best.id); if (recent.length > Math.min(30, pool.length - 1)) recent.shift();
      lastCode = best.code; served.push(best.format);
      return best;
    },
    feedback(q) { mByCode.delete(q.code); seen.add(q.id); },
  };
}

/* A round for the day: `n` questions that were not asked lately, three in ten of them deep, spread among the direct ones.
   `codes` narrows it to what was just read; the rest of the bank fills in when that is not enough. */
export function buildRound(n = 10, codes = null) {
  const day = 864e5, last = new Map(); for (const a of S.answers) last.set(a.q, a);
  const due = (q) => S.srs[q.id]?.lapses > 0 && S.srs[q.id].due <= dayNum(), t0 = new Date().setHours(0, 0, 0, 0);
  const rested = (q) => { const a = last.get(q.id); return !a || (a.t < t0 && (due(q) || a.t < Date.now() - 4 * day)); };
  const all = C.bank.filter((q) => !q.pc), took = new Set(), out = [];
  const pick = (pool, k) => { const sel = makeSelector(pool.filter((q) => !took.has(q.id)), { ignoreSpacing: true, unseenBoost: 2.2 }); for (let i = 0; i < k; i++) { const q = sel.next(); if (!q || took.has(q.id)) break; took.add(q.id); out.push(q); } };
  const deep = (q) => q.format === 'scenario', fine = (q) => !q.beyond, inside = (q) => !codes || codes.includes(q.code);
  const ask = (is, k) => { const from = out.length; for (const f of [(q) => is(q) && inside(q) && rested(q), (q) => is(q) && rested(q), is]) { const miss = k - (out.length - from); if (miss > 0) pick(all.filter((q) => fine(q) && f(q)), miss); } return out.splice(from); };
  const hard = ask(deep, Math.round(n * 0.3)), easy = shuffle(ask((q) => !deep(q), n - hard.length)), gap = Math.max(1, Math.round(n / (hard.length || 1)));
  const mix = []; while (easy.length || hard.length) { if (hard.length && (!easy.length || (mix.length + 1) % gap === 0)) mix.push(hard.shift()); else mix.push(easy.shift()); }
  return mix.map((q) => q.id);
}

/* A mock exam: the SIE's mix (12/33/23/7 scored) spread over the codes of each section by how many questions each has;
   plus 5 unscored like the real one (80 in all) when `pretest`. The full mock uses the questions set apart for it first
   (core.js, ensureReserve), then others not seen; the short ones never touch those. */
export function buildMock(total = 75, pretest = true) {
  const secs = C.data.sections, used = new Set(), out = [];
  const seenAny = seenIds();
  const bank = pretest ? C.data.questions : C.bank;
  const rank = (q) => (seenAny.has(q.id) ? 2 : pretest && !C.reserved.has(q.id) ? 1 : 0) + Math.random() * 0.9 + (q.beyond ? 1.5 : 0); // finer than the exam goes: only if nothing else is left
  let lists = Math.floor((total + (pretest ? 5 : 0)) / 10); // how many EXCEPT and calculation questions fit
  const fits = (q) => !LISTS.has(q.format) || (lists > 0 && lists-- > 0);
  const take = (p, n) => { const yes = [], no = []; for (const q of p) { if (yes.length >= n) break; (fits(q) ? yes : no).push(q); } return [...yes, ...no.slice(0, n - yes.length)]; };
  const sorted = (xs) => xs.map((q) => [rank(q), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (const s of secs) {
    const want = Math.round((s.scored / 75) * total);
    const pools = s.codes.map((c) => sorted(bank.filter((q) => q.code === c)));
    // shared out over what has not been seen; seen ones only fill what is missing
    const fresh = pools.map((p) => p.filter((q) => !seenAny.has(q.id)).length), enough = fresh.reduce((a, b) => a + b, 0) >= want;
    const sizes = enough ? fresh : pools.map((p) => p.length), base = enough ? pools.map(() => 0) : fresh.slice();
    const need = want - base.reduce((a, b) => a + b, 0), room = sizes.map((n, i) => n - base[i]), sum = room.reduce((a, b) => a + b, 0) || 1;
    const quota = room.map((n, i) => base[i] + Math.min(n, Math.floor((n / sum) * need)));
    let left = want - quota.reduce((a, b) => a + b, 0);
    for (let i = 0; left > 0 && i < 200; i++) { const k = i % quota.length; if (quota[k] < sizes[k]) { quota[k]++; left--; } }
    pools.forEach((p, i) => { for (const q of take(p, quota[i])) { used.add(q.id); out.push(q); } });
  }
  const mix = shuffle(out).map((q) => ({ id: q.id, scored: true }));
  if (pretest) {
    // the five unscored come from the sections with most unseen questions to spare, so no section runs out before its time
    const spare = secs.map((s) => ({ s, xs: sorted(bank.filter((q) => secOf(q.code) === s.n && !used.has(q.id) && !LISTS.has(q.format))) }));
    for (const x of spare) x.left = x.xs.filter((q) => !seenAny.has(q.id) && (!C.reserved.size || C.reserved.has(q.id))).length;
    const extra = [];
    while (extra.length < 5) {
      const x = spare.filter((y) => y.xs.length).sort((a, b) => b.left / b.s.scored - a.left / a.s.scored)[0];
      if (!x) break;
      extra.push(x.xs.shift()); x.left--;
    }
    for (const q of extra) mix.splice(Math.floor(Math.random() * (mix.length + 1)), 0, { id: q.id, scored: false });
  }
  return mix;
}
