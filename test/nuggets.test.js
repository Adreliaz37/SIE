const test = require('node:test');
const assert = require('node:assert');
const c = require('../lib/content.js').get();

test('every question ends with one short line to remember', () => {
  const all = [...c.questions, ...c.plan.flatMap((p) => p.questions)], ids = new Set(all.map((q) => q.id));
  assert.deepEqual(all.filter((q) => !q.nugget).map((q) => q.id), []);
  for (const q of all) {
    assert.ok(q.nugget.length >= 12 && q.nugget.length <= 120, `${q.id}: ${q.nugget}`);
    assert.doesNotMatch(q.nugget, /\b(correct answer|this question|this case|choice [A-D]|option [A-D])\b/i, q.id);
    // no figure that the question itself does not carry
    const src = [q.stem, ...q.choices, q.why_es].join(' ').replace(/,/g, '');
    for (const n of q.nugget.replace(/,/g, '').match(/\d+(\.\d+)?/g) || []) assert.ok(src.includes(n), `${q.id}: ${n} is not in the question`);
  }
  for (const id of Object.keys(require('../content/nuggets.json'))) assert.ok(ids.has(id), `unknown ${id}`);
});
