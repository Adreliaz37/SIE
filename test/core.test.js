'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const auth = require('../lib/auth');
const content = require('../lib/content');
const news = require('../lib/news');

test('password hashes verify and wrong passwords fail', async () => {
  const hash = auth.hashPassword('correct horse battery');
  auth.setUsers([{ u: 'ana', name: 'Ana', hash }]);
  assert.ok(await auth.verifyLogin('ana', 'correct horse battery'));
  assert.ok(await auth.verifyLogin('ANA', 'correct horse battery'), 'username is case-insensitive');
  assert.equal(await auth.verifyLogin('ana', 'wrong'), null);
  assert.equal(await auth.verifyLogin('nobody', 'x'), null);
});

test('a successful login clears the failed-try counter', () => {
  for (let i = 0; i < 8; i++) auth.failed('9.9.9.9', 'ana');
  assert.ok(auth.limited('9.9.9.9', 'ana'));
  auth.succeeded('9.9.9.9', 'ana');
  assert.ok(!auth.limited('9.9.9.9', 'ana'));
});

test('content loads, merges and keeps its references whole', () => {
  const d = content.load();
  assert.ok(d.questions.length >= 900, `questions: ${d.questions.length}`);
  assert.ok(d.concepts.length >= 400);
  const ids = new Set();
  for (const k of ['concepts', 'rules', 'laws', 'figures', 'formulas', 'traps', 'questions', 'reels']) for (const x of d[k] || []) ids.add(x.id);
  for (const r of d.relations) { assert.ok(ids.has(r.from), `dangling from ${r.from}`); assert.ok(ids.has(r.to), `dangling to ${r.to}`); }
  for (const q of d.questions) {
    assert.equal(q.choices.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
  }
  const codes = new Set(d.topics.map((t) => t.code));
  for (const q of d.questions) assert.ok(codes.has(q.code), `${q.id} has unknown code ${q.code}`);
});

test('RSS and Atom parse; stories are classified against the outline', () => {
  const rss = `<rss><channel><item><title>SEC Charges Adviser With Insider Trading</title><link>https://www.sec.gov/x</link>
    <pubDate>${new Date().toUTCString()}</pubDate><description>Material nonpublic information &amp; tippees</description></item></channel></rss>`;
  const items = news.parseFeed(rss, 'SEC', 'official');
  assert.equal(items.length, 1);
  assert.match(items[0].title, /Insider Trading/);
  const tags = news.classify(items[0]);
  assert.ok(tags.some((t) => t.code === '3.3'));
  const atom = `<feed><entry><title>FOMC statement</title><link href="https://www.federalreserve.gov/a"/><updated>${new Date().toISOString()}</updated></entry></feed>`;
  assert.equal(news.parseFeed(atom, 'Fed', 'official')[0].link || news.parseFeed(atom, 'Fed', 'official')[0].url, 'https://www.federalreserve.gov/a');
  const esc = '<rss><item><title>Fund adds an ETF - Outlet</title><link>https://news.google.com/rss/x</link><description>&lt;a href="https://news.google.com/rss/x" target="_blank"&gt;Fund adds an ETF&lt;/a&gt;&amp;nbsp;Outlet</description></item><item><title>Other</title><link>https://a.b/c</link><description>&lt;p&gt;Yields &lt;b&gt;rose&lt;/b&gt;&lt;/p&gt;</description></item></rss>';
  assert.deepEqual(news.parseFeed(esc, 'Google News', 'press').map((x) => x.what), ['', 'Yields rose']); // no HTML on screen
  assert.ok(Array.isArray(news.rank(items)));
});

test('server: pages, gate, login, content and state', async () => {
  process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sie-'));
  const app = require('../server');
  auth.setUsers([{ u: 'ana', name: 'Ana', hash: auth.hashPassword('pw-123456') }]);
  const srv = http.createServer(app).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.equal((await fetch(base + '/healthz')).status, 200);
    assert.equal((await fetch(base + '/')).status, 200);
    assert.equal((await fetch(base + '/app', { redirect: 'manual' })).status, 302);
    assert.equal((await fetch(base + '/api/content')).status, 401);
    const h = { 'content-type': 'application/json', 'x-sie': '1' };
    assert.equal((await fetch(base + '/api/login', { method: 'POST', headers: h, body: JSON.stringify({ u: 'ana', p: 'nope' }) })).status, 401);
    const ok = await fetch(base + '/api/login', { method: 'POST', headers: h, body: JSON.stringify({ u: 'ana', p: 'pw-123456' }) });
    assert.equal(ok.status, 200);
    const cookie = ok.headers.get('set-cookie').split(';')[0];
    const c = await fetch(base + '/api/content', { headers: { cookie } });
    assert.equal(c.status, 200);
    assert.ok((await c.json()).questions.length > 0);
    assert.equal((await fetch(base + '/app', { headers: { cookie } })).status, 200);
    const put = await fetch(base + '/api/state', { method: 'PUT', headers: { ...h, cookie }, body: JSON.stringify({ state: { updatedAt: 5, answers: [] } }) });
    assert.equal(put.status, 200);
    const got = await (await fetch(base + '/api/state', { headers: { cookie } })).json();
    assert.equal(got.state.updatedAt, 5);
    assert.equal((await fetch(base + '/api/state', { method: 'PUT', headers: { 'content-type': 'application/json', cookie }, body: '{}' })).status, 403, 'non-GET API needs x-sie');
  } finally { srv.close(); }
});

test('sign-in: case and accents in the name do not matter, the password does', async () => {
  const a = require('../lib/auth');
  a.setUsers([{ u: 'adela', name: 'Adela', hash: a.hashPassword('una-clave-larga') }]);
  for (const u of ['adela', 'Adéla', ' ADELA ']) assert.equal((await a.verifyLogin(u, 'una-clave-larga'))?.u, 'adela');
  assert.ok(!(await a.verifyLogin('adela', 'Una-clave-larga')));
});
