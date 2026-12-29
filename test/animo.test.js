const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
// the browser module without its imports: the counting and the texts are plain functions
const src = fs.readFileSync(path.join(__dirname, '../app/js/animo.js'), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const { record, overcame, SAY } = new Function('S', `${src};return { record, overcame, SAY };`)({ log: [], answers: [] });
const min = 60000, now = new Date(2027, 0, 9, 18).getTime();

test('the coach only counts what happened', () => {
  assert.deepEqual(record({ log: [], answers: [] }, now), { times: 0, won: 0, answers: 0 });
  const log = [{ k: 'animo', t: now - 600 * min }, { k: 'animo', t: now - 595 * min }, { k: 'view', t: now - 500 * min }, { k: 'animo', t: now - 300 * min }, { k: 'animo', t: now - 2 * min }];
  const answers = [{ t: now - 610 * min }, { t: now - 590 * min }, { t: now - 580 * min }, { t: now - 100 * min }];
  assert.deepEqual(record({ log, answers }, now), { times: 2, won: 1, answers: 2 }); // two taps together are one; now does not count yet
  assert.equal(overcame({ log: [{ k: 'animo', t: now - 1440 * min }], answers }, now), '');
  assert.match(overcame({ log: [{ k: 'animo', t: now - 200 * min }], answers }, now), /contestaste 1 pregunta\./);
});
test('every feeling has more than one answer and none promises to pass', () => {
  for (const list of Object.values(SAY)) { assert.ok(list.length >= 2); for (const [a, b] of list) { assert.ok(a && b); assert.doesNotMatch(a + b, /vas a pasar|garantiz|seguro que pasas/i); } }
});
