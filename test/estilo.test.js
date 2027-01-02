const test = require('node:test');
const assert = require('node:assert');
const qs = require('../lib/content.js').get().questions;
const words = (t) => t.trim().split(/\s+/).length, med = (a) => a.sort((x, y) => x - y)[a.length >> 1], share = (f, list = qs) => list.filter(f).length / list.length;
const sentences = (t) => (t.replace(/U\.S\.|\bvs\.|Inc\.|Co\.|\d\.\d/g, '').match(/[.?!](\s|$)/g) || []).length;
const longest = (choices, a) => choices.every((c, i) => i === a || c.length < choices[a].length);

test('the direct questions read like the exam, each one', () => {
  for (const q of qs) {
    assert.match(q.stem, /[:?]$/, q.id); assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 4, q.id);
    assert.doesNotMatch(q.stem, /\b(EXCEPT|NOT|LEAST|BEST|MOST|TRUE|FALSE)\b/, q.id); assert.doesNotMatch(q.choices.join(' '), /all of the above|none of the above/i, q.id);
    if (q.format === 'except') assert.match(q.stem, /\bexcept:$/, q.id);
    const dots = q.choices.filter((c) => /\.$/.test(c)).length; assert.ok(/:$/.test(q.stem) ? dots === 4 : dots === 0 || dots === 4, `${q.id}: periods`);
    assert.ok(q.distractors_es.every((d, i) => (i === q.answer ? true : d)), `${q.id}: every wrong choice says why`);
  }
});
test('the whole bank keeps the measures of the exam', () => {
  assert.ok(share((q) => sentences(q.stem) <= 1) >= 0.8); const of = share((q) => /of the following/i.test(q.stem)); assert.ok(of >= 0.5 && of <= 0.7, `${of}`);
  const colon = share((q) => /:$/.test(q.stem)); assert.ok(colon >= 0.18 && colon <= 0.4, `${colon}`);
  const m = med(qs.map((q) => words(q.stem))); assert.ok(m >= 12 && m <= 20, `${m}`); assert.ok(med(qs.flatMap((q) => q.choices.map(words))) <= 6);
  assert.ok(share((q) => longest(q.choices, q.answer)) <= 0.27, 'length does not give the answer away');
});
test('every scenario has its deep version, and there the length gives nothing away either', () => {
  const deep = qs.filter((q) => q.format === 'scenario');
  for (const q of deep) { assert.ok(q.deep?.stem && q.deep.choices.length === 4, q.id); assert.match(q.deep.stem, /[:?]$/, q.id); }
  assert.ok(share((q) => longest(q.deep.choices, q.answer), deep) <= 0.32);
});
