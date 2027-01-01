const test = require('node:test');
const assert = require('node:assert');
process.env.TZ = 'America/Chicago';
const lib = import('../app/js/plan.mjs'), merging = import('../app/js/merge.mjs'), decks = import('../app/js/deck.mjs');
const base = async () => (await merging).migrate({ v: 1, updatedAt: 1, answers: [] });

test('the week: lunch and evening, Saturday from two to four, Sunday free', async () => {
  const P = await lib, s = await base();
  assert.equal(P.dayGoal(s, '2027-01-05'), 180); assert.equal(P.planned(s, '2027-01-05'), 150);
  assert.deepEqual(P.blocksOf(s, '2027-01-09'), ['examen']); assert.equal(P.dayGoal(s, '2027-01-09'), 120);
  assert.deepEqual(P.blocksOf(s, '2027-01-10'), []); assert.equal(P.dayGoal(s, '2027-01-10'), 0);
  assert.equal(P.blockNow(s, '2027-01-05', 13), 'comida'); assert.equal(P.blockNow(s, '2027-01-05', 19), 'casa');
  assert.equal(P.whenOf('2027-01-05', 'casa'), '6 a 8'); assert.equal(P.whenOf('2027-01-09', 'examen'), '2 a 4');
  for (const b of Object.values(P.BLOCKS)) assert.ok(b.min <= 120);
  const { CONCEPTS } = await import('../app/js/plan-data.mjs');
  for (const c of CONCEPTS) assert.ok(!P.isWeekend(P.nightOf(c.id)), `${c.id} on a weekend`);
  assert.equal(new Set(CONCEPTS.map((c) => P.nightOf(c.id))).size, CONCEPTS.length);
});
test('the date the hours are reached moves with what is done and with the cards', async () => {
  const P = await lib, s = await base(), a = P.reach(s, '2026-12-29'), b = P.reach(s, '2026-12-29', 30);
  assert.ok(b < a); assert.ok(a > '2027-02-05' && a < '2027-03-01', a);
  s.settings.hoursGoal = 2; assert.equal(P.reach(s, '2026-12-29'), '2026-12-29');
});
test('a hand of cards: due and missed first, no repeats, nothing without a card', async () => {
  const { hand, KEY } = await decks, bank = Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, swipe: i === 5 ? undefined : { p: `p${i === 7 ? 6 : i}`, a: 'x', b: 'y' } }));
  const srs = { [KEY('q1')]: { due: 10 }, [KEY('q2')]: { due: 12 } }, h = hand({ bank, srs, today: 10, errors: ['q40', 'q5', 'q41'], topic: (q) => (q.id === 'q50' ? 1 : 0) }).map((q) => q.id);
  assert.equal(h.length, 20); assert.equal(new Set(h).size, 20);
  for (const id of ['q1', 'q40', 'q41', 'q50']) assert.ok(h.includes(id), id);
  assert.ok(!h.includes('q5')); assert.ok(!h.includes('q2')); assert.ok(!(h.includes('q6') && h.includes('q7')));
  assert.equal(hand({ bank: bank.slice(0, 3), srs, today: 1 }).length, 3, 'a small bank still deals what it has');
});
test('every question has its card, and the figures are its own', () => {
  const c = require('../lib/content.js').get(), all = [...c.questions, ...c.plan.flatMap((p) => p.questions)];
  assert.deepEqual(all.filter((q) => !q.swipe).map((q) => q.id), []);
  for (const q of all) {
    const { p, a, b } = q.swipe; assert.ok(p && a && b && a.toLowerCase() !== b.toLowerCase(), q.id); assert.ok(p.length <= 95 && a.length <= 34 && b.length <= 34, q.id);
    const src = [q.stem, ...q.choices, q.why_es, q.nugget].join(' ').replace(/,/g, '');
    for (const n of `${p} ${a}`.replace(/,/g, '').match(/\d+(\.\d+)?/g) || []) assert.ok(src.includes(n), `${q.id}: ${n} is not in the question`);
  }
});
test('the evening ends Dummies by chapters, and then goes by concept', async () => {
  const P = await lib, s = await base(), bk = P.evening(s, '2026-12-30');
  assert.deepEqual(P.chapters(s, bk), [11, 16]); s.books = { dummies: { ch: 15 } }; assert.equal(P.chapterText(P.chapters(s, bk)), 'capítulo 16');
  s.books.dummies = { ch: 16 }; assert.equal(P.chapters(s, bk), null); assert.equal(P.chapters(s, P.evening(s, '2027-01-04')), null);
});
test('the words at the end of the day: true, kind, and different each day', async () => {
  const { closing, full, DONE, PART } = await import('../app/js/cierre.mjs'), s = await base(), k = '2026-12-30';
  s.time = { [k]: { x: { practica: 9300, libro: 1800 } } }; s.answers = [{ q: 'a', c: '1.1', ok: 1, t: new Date(k + 'T18:30').getTime() }];
  const c = closing(s, k, 'Ana'); assert.ok(full(s, k)); assert.ok(c.whole); assert.equal(c.fact, 'Hoy: 3 horas y 5 minutos, 1 pregunta.');
  assert.notEqual(c.title, closing(s, '2026-12-31').title); assert.match(closing(s, '2027-01-02').why, /familia/);
  s.time[k].x = { practica: 1500 }; const p = closing(s, k, 'Ana'); assert.ok(!p.whole && !full(s, k)); assert.equal(p.title, 'Ana, algo hiciste, y eso vale.'); assert.equal(p.fact, 'Hoy: 25 minutos, 1 pregunta.');
  s.time = {}; s.answers = []; assert.equal(closing(s, k).fact, '');
  for (const [a, b] of [...DONE, ...PART]) assert.doesNotMatch(a + b, /vas a pasar|garantiz|seguro que/i);
});
test('the exam has its real date: the last week, the free days to move it, and one chosen by hand is kept', async () => {
  const P = await lib, { migrate } = await merging, s = await base(), old = migrate({ v: 2, updatedAt: 5, answers: [{ q: 'a', t: 1 }], settings: { examDate: '2027-02-05', plan: 1 } });
  assert.equal(old.settings.examDate, '2027-02-06'); assert.equal(old.settings.examSet, true); assert.equal(old.answers.length, 1);
  assert.equal(migrate({ v: 2, settings: { examDate: '2027-03-01' } }).settings.examDate, '2027-03-01');
  assert.equal(migrate({ ...old, settings: { ...old.settings, examDate: '2027-02-05', examSet: false } }).settings.examDate, '2027-02-05', 'only once');
  assert.deepEqual(['2027-02-01', '2027-02-02', '2027-02-04', '2027-02-05', '2027-02-06'].map((k) => P.blocksOf(s, k).join()), ['comida,casa', 'comida,examen', 'comida,cierre', 'ligero', '']);
  assert.equal(P.lastFree('2027-02-06'), '2027-01-21');
  assert.equal(P.freeNote(s, '2027-01-16'), ''); assert.match(P.freeNote(s, '2027-01-17'), /El 21 es el último día/); assert.match(P.freeNote(s, '2027-01-21'), /sin cargo/); assert.equal(P.freeNote(s, '2027-01-22'), '');
});
test('the hour and the place come from the server once, and what is written by hand stays', async () => {
  const P = await lib, s = await base(), e = { day: s.settings.examDate, at: '09:15', place: 'Calle 1 & 2' };
  assert.equal(P.examPlace(s).at, ''); assert.equal(P.fillExam(s, { ...e, day: '2027-03-01' }), false); assert.equal(P.fillExam(s, null), false);
  assert.equal(P.fillExam(s, e), true); const x = P.examPlace(s); assert.equal(x.at, '9:15 a. m.'); assert.equal(x.arrive, 'a las 8:45 a. m.'); assert.match(x.map, /Calle%201%20%26%202$/);
  s.settings.examPlace = ''; assert.equal(P.fillExam(s, e), false); assert.equal(s.settings.examPlace, '');
  s.settings.examAt = '14:15'; assert.equal(P.examPlace(s).at, '2:15 p. m.'); s.settings.examAt = 'x'; assert.equal(P.examPlace(s).at, '');
});
test('a missed lunch comes back the same day', async () => {
  const P = await lib, s = await base(), k = '2027-01-05', now = (h, d = k) => P.blockNow(s, d, h), put = (b, x) => s.sessions.push({ id: P.sessionId(k, b), b, day: k, sec: {}, done: {}, qs: {}, fin: 0, end: 1, ...x });
  assert.equal(now(16), 'comida'); assert.equal(now(17), 'casa', 'from five on, the evening carries it');
  assert.equal(now(16, '2027-02-02'), 'comida'); assert.equal(now(17, '2027-02-02'), 'examen', 'the exam is not pushed back');
  put('casa', { done: { leer: 1 } }); assert.equal(now(18), 'casa', 'what is begun goes on');
  s.sessions[0].fin = 5; assert.equal(now(21), 'comida', 'after the evening it is still there');
  put('comida', { fin: 6 }); assert.equal(now(21), null);
});
test('the ideas of the day: the same all day, new ones first, no book twice, and it ends', async () => {
  const { handOf, readToday, THEMES, DAILY } = await import('../app/js/ideas.mjs'), T = Object.keys(THEMES), day = '2027-01-05', t = new Date('2027-01-05T12:00').getTime();
  const ideas = Array.from({ length: 60 }, (_, i) => ({ id: `idea-${i}`, theme: T[i % 8], book: `b${i % 25}` })), ids = (x) => x.map((y) => y.id), a = handOf({ ideas, day });
  assert.equal(a.length, DAILY); assert.deepEqual(ids(a), ids(handOf({ ideas, day }))); assert.notDeepEqual(ids(a), ids(handOf({ ideas, day: '2027-01-06' })));
  assert.equal(new Set(a.map((x) => x.book)).size, DAILY); for (let i = 1; i < a.length; i++) assert.notEqual(a[i].theme, a[i - 1].theme);
  const seen = { [a[0].id]: t, [a[1].id]: t + 9 }; assert.deepEqual(ids(handOf({ ideas, seen, day })), ids(a), 'what was read stays in its place'); assert.equal(readToday(ideas, seen, day), 2);
  const old = Object.fromEntries(ideas.map((x, i) => [x.id, t - 9e8 + i])); assert.equal(handOf({ ideas, seen: old, day })[0].id, 'idea-0'); assert.equal(handOf({ ideas: ideas.slice(0, 3), day }).length, 3);
});
test('every idea is complete and says where it comes from', async () => {
  const { THEMES } = await import('../app/js/ideas.mjs'), list = require('../lib/content.js').get().ideas;
  assert.ok(list.length >= 100); assert.equal(new Set(list.map((x) => x.id)).size, list.length); assert.equal(new Set(list.map((x) => x.title)).size, list.length);
  for (const x of list) { assert.match(x.id, /^idea-/); assert.ok(THEMES[x.theme], x.id); for (const k of ['title', 'idea', 'more', 'limit', 'act', 'book', 'by', 'year']) assert.ok(x[k]?.trim(), `${x.id}: ${k}`); assert.ok(x.title.length <= 64 && x.idea.length <= 270 && x.more.length <= 500, `${x.id}: too long`); assert.doesNotMatch(Object.values(x).join(' '), /—|[“”«»"]/, x.id); }
});
test('the phoenix has a place and at least one feather for each of the 24 concepts, and the icons are its own', async () => {
  const { ave, AT, edge } = await import('../public/ave.js'), a = ave(), own = new Set([...a.blades, ...a.legs, a.skull].map((f) => f.c));
  assert.equal(AT.length, 24); for (let i = 0; i < 24; i++) assert.ok(own.has(i), `concept ${i} has no feather`);
  for (const f of a.blades) for (const t of [0, .5, 1]) for (const p of edge(f, t)) assert.ok(p.every(Number.isFinite));
  const fs = require('node:fs'), dir = `${__dirname}/../public/`; for (const f of ['favicon.svg', 'logo.svg', 'circuito.svg']) assert.match(fs.readFileSync(dir + f, 'utf8'), /^<svg /); assert.match(fs.readFileSync(`${dir}manifest.webmanifest`, 'utf8'), /icon-512\.png/);
});
test('the phone bar: every screen has a tab, answering hides the bar, and the arrow never loops', async () => {
  const { TABS, tabOf, isRoot, focused, walk, backTo } = await import('../app/js/tabs.mjs'), fs = require('node:fs');
  const views = [...fs.readFileSync(`${__dirname}/../app/js/main.js`, 'utf8').matchAll(/^  (\w+): \(\) => import/gm)].map((m) => m[1]), ids = TABS.map(([id]) => id);
  assert.equal(ids.length, 5); for (const v of views) assert.ok(ids.includes(tabOf(v)), v); for (const id of ids) { assert.ok(views.includes(id)); assert.ok(isRoot(`#/${id}`)); assert.ok(!focused(id)); }
  assert.ok(isRoot('')); assert.equal(tabOf('#/errores'), 'practicar'); assert.equal(tabOf('#/glosario'), 'mas');
  for (const h of ['concepto/common-stock/1/casa', 'practicar/inteligente', 'simulacro/run', 'bloque/casa/leer', 'coach']) assert.ok(focused(h), h);
  for (const h of ['bloque/casa', 'simulacro', 'simulacro/externo', 'plan', 'tema/2.1.1']) assert.ok(!focused(h), h);
  const go = (...hs) => hs.reduce(walk, []);
  assert.equal(backTo(go('guia', 'plan')), 'guia'); assert.equal(backTo(go('guia', 'libros'), '#/mas'), 'guia'); assert.equal(backTo(go('libros'), '#/mas'), 'mas');
  assert.equal(backTo(go('mas', 'temario', 'tema/1.1', 'tema/1.2')), 'tema/1.1'); assert.deepEqual(go('mas', 'temario', 'tema/1.1', 'temario'), ['mas', 'temario']);
  assert.equal(backTo(go('guia', 'bloque/casa', 'concepto/x/1/casa', 'concepto/x/2/casa'), '#/bloque/casa'), 'bloque/casa'); assert.equal(backTo(go('practicar', 'coach'), '#/guia'), 'practicar');
  assert.equal(backTo(go('tema/1.1')), 'temario'); assert.equal(backTo(go('simulacro/run')), 'simulacro'); assert.equal(backTo(go('glosario')), 'mas');
  const all = ['app.html', 'js/views/mas.js', 'js/views/practicar.js'].map((f) => fs.readFileSync(`${__dirname}/../app/${f}`, 'utf8')).join('');
  for (const v of views.filter((x) => !['bloque', 'concepto', 'tema', 'jugar', ...ids].includes(x))) assert.ok(all.includes(`'${v}'`), `${v} cannot be reached from the bar`);
});
test('an app left open learns that there is a new version, and the build is only told to who signed in', () => {
  const fs = require('node:fs'), srv = fs.readFileSync(`${__dirname}/../server.js`, 'utf8'), main = fs.readFileSync(`${__dirname}/../app/js/main.js`, 'utf8');
  assert.match(srv, /'\/api\/version', need,/); assert.match(main, /visibilitychange.*checkBuild/); assert.match(main, /sessionStorage\.setItem\('ruta70-build'/);
});
test('the fire: five stages, half hours and half mastery, it never goes down and it starts at the heart', async () => {
  const { fuego, STAGES } = await import('../app/js/fuego.mjs'), { glow } = await import('../public/glow.js'), fs = require('node:fs');
  assert.deepEqual(STAGES.map((s) => s.name), ['Ceniza', 'Chispa', 'Brasa', 'Llama', 'Vuelo']);
  assert.equal(fuego().pct, 0); assert.equal(fuego().stage.name, 'Ceniza'); assert.equal(fuego({ hours: 100, done: 24 }).pct, 100); assert.equal(fuego({ hours: 500 }).pct, 50); assert.equal(fuego({ hours: 100, done: 24 }).next, null);
  assert.equal(fuego({ hours: 6 }).stage.name, 'Chispa'); assert.equal(fuego({ hours: 40 }).stage.name, 'Brasa'); assert.equal(fuego({ hours: 40, goal: 0 }).v, 0);
  let last = -1; for (let i = 0; i <= 48; i++) { const f = fuego({ hours: i * 2, done: i >> 1 }); assert.ok(f.v >= last && f.road >= 0 && f.road <= 100); last = f.v; }
  for (let v = 0; v < 1; v += .1) { assert.ok(glow(v, 0) >= glow(v, 1)); for (const far of [0, .5, 1]) { assert.ok(glow(v + .1, far) >= glow(v, far) - 1e-9); assert.ok(glow(v, far) <= 1.0001); } } assert.ok(glow(0, 0) < .13 && glow(1, 1) > .99);
  for (const f of ['app/js/views/guia.js', 'app/js/views/concepto.js', 'public/index.html', 'public/login.html']) assert.doesNotMatch(fs.readFileSync(`${__dirname}/../${f}`, 'utf8'), /pluma/i);
});
test('the landing tells the same five stages as the app, and every screen knows which way it comes', async () => {
  const fs = require('node:fs'), { STAGES } = await import('../app/js/fuego.mjs'), { walk, way } = await import('../app/js/tabs.mjs'), html = fs.readFileSync(`${__dirname}/../public/index.html`, 'utf8');
  assert.deepEqual([...html.matchAll(/<li><b>(.+?)<\/b><p>(.+?)<\/p><\/li>/g)].map((m) => [m[1], m[2]]), STAGES.map((s) => [s.name, s.say]));
  let t = []; const go = (h) => { const was = t; t = walk(t, h); return way(was, t); };
  assert.deepEqual(['#/guia', '#/guia', '#/mas', '#/ajustes', '#/avisos', '#/ajustes', '#/mas', '#/camino', '#/camino/q-1', '#/practicar'].map(go), ['', '', 'tab', 'in', 'in', 'out', 'out', 'tab', 'in', 'tab']);
});
