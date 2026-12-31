'use strict';
/* SIE Study: one Express service. Public: landing, sign-in, privacy, error pages. Signed in: the app (app/) and its API.
   No build step: the browser loads app/js/*.js as ES modules, three.js is served from public/vendor. */
const path = require('path');
const fs = require('fs');
const express = require('express');
const auth = require('./lib/auth');
const content = require('./lib/content');
const news = require('./lib/news');
const state = require('./lib/state');
const coach = require('./lib/coach');
const remind = require('./lib/remind');
const push = require('./lib/push');

const PROD = process.env.NODE_ENV === 'production';
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render puts one proxy in front

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  if (PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

const PUB = path.join(__dirname, 'public');
const APP = path.join(__dirname, 'app');
const session = (req) => auth.read(req);
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- pages ---------- */
app.get('/', (req, res) => res.sendFile(path.join(PUB, 'index.html')));
app.get('/login', (req, res) => (session(req) ? res.redirect('/app') : res.sendFile(path.join(PUB, 'login.html'))));
app.get('/privacy', (req, res) => res.sendFile(path.join(PUB, 'privacy.html')));
// our own scripts and styles are checked on every visit, so a fix is seen at once; the rest may be kept for an hour
app.use(express.static(PUB, { index: false, maxAge: PROD ? '1h' : 0, setHeaders: (res, f) => { if (/\.(js|css)$/.test(f) && !f.includes(`${path.sep}vendor${path.sep}`)) res.set('Cache-Control', 'no-cache'); } }));

// the app and its files only with a session
app.use('/app', (req, res, next) => {
  if (session(req)) return next();
  if (req.path === '/' || req.path === '') return res.redirect('/login');
  res.status(401).end();
});
app.get(['/app', '/app/'], (req, res) => { res.set('Cache-Control', 'no-store'); res.sendFile(path.join(APP, 'app.html')); });
app.use('/app', express.static(APP, { index: false, maxAge: 0 }));

/* ---------- API ---------- */
// writes only from our own pages: the browser never adds this header to a cross-site form
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.get('x-sie') !== '1') return res.status(403).json({ error: 'forbidden' });
  res.set('Cache-Control', 'no-store');
  next();
});
const need = (req, res, next) => (session(req) ? next() : res.status(401).json({ error: 'unauthenticated' }));
app.use('/api/state', need, express.json({ limit: '12mb' })); // the session first: nobody else gets 12 MB read
app.use('/api', express.json({ limit: '32kb' }));

app.post('/api/login', wrap(async (req, res) => {
  const { u, p } = req.body || {};
  if (auth.limited(req.ip, u)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
  auth.failed(req.ip, u); // counted before hashing, so a burst cannot slip through
  const user = await auth.verifyLogin(u, p);
  if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  auth.succeeded(req.ip, u);
  auth.issue(res, user);
  res.json({ ok: true });
}));
app.post('/api/logout', (req, res) => { auth.clear(res); res.json({ ok: true }); });
// when and where the exam is: private, so it lives in the environment and only goes to who signed in
let EXAM = null; try { EXAM = JSON.parse(process.env.SIE_EXAM || 'null'); } catch { console.error('SIE_EXAM is not valid JSON'); }
// which build this is: an app left open on a phone asks, and loads itself again when it changes
const BUILD = (process.env.RENDER_GIT_COMMIT || 'local').slice(0, 12);
app.get('/api/version', need, (req, res) => res.json({ v: BUILD }));
app.get('/api/me', need, (req, res) => { const s = session(req); res.json({ u: s.u, name: s.name, store: state.where(), baseline: BASELINE, exam: EXAM }); });

// scores from before the app: personal, so they come from the environment and not from this repository
let BASELINE = null;
if (process.env.SIE_BASELINE) {
  import('./app/js/baseline.mjs').then(({ validBaseline }) => {
    const b = JSON.parse(process.env.SIE_BASELINE);
    if (validBaseline(b)) BASELINE = b; else console.error('SIE_BASELINE: wrong shape, ignored');
  }).catch((e) => console.error('SIE_BASELINE: not valid JSON, ignored:', e.name));
}

app.get('/api/content', need, (req, res) => res.json(content.get()));

/* news: one fetch at a time, kept an hour in memory and in data/news.json (scripts/news.mjs writes the same file) */
const NEWS_FILE = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'news.json');
let newsCache = null, newsBusy = null;
try { newsCache = JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8')); } catch { /* none yet */ }
async function freshNews(force) {
  const age = newsCache ? Date.now() - Date.parse(newsCache.fetchedAt) : Infinity;
  if (!force && age < 60 * 60 * 1000) return newsCache;
  if (!newsBusy) newsBusy = news.fetchFeeds().then((r) => {
    if (r.items.length || !newsCache) { newsCache = r; try { fs.mkdirSync(path.dirname(NEWS_FILE), { recursive: true }); fs.writeFileSync(NEWS_FILE, JSON.stringify(r)); } catch { /* read-only disk */ } }
    return newsCache;
  }).finally(() => { newsBusy = null; });
  return newsBusy;
}
let lastForced = 0;
app.get('/api/news', need, wrap(async (req, res) => {
  const force = req.query.refresh === '1' && Date.now() - lastForced > 2 * 60 * 1000;
  if (force) lastForced = Date.now();
  res.json((await freshNews(force)) || { items: [], errors: [], fetchedAt: null });
}));

app.get('/api/state', need, wrap(async (req, res) => res.json({ state: await state.load(session(req).u), store: state.where() })));
app.put('/api/state', need, wrap(async (req, res) => {
  const s = req.body && req.body.state;
  if (!s || typeof s !== 'object' || Array.isArray(s)) return res.status(400).json({ error: 'bad state' });
  const r = await state.save(session(req).u, s);
  res.status(r.ok ? 200 : 507).json(r);
}));

/* ---------- the coach ---------- */
const coached = (fn) => wrap(async (req, res) => {
  try { res.json(await fn(session(req).u, req)); } catch (e) {
    if (!(e instanceof coach.Off)) console.error('coach:', e.status || e.name, String(e.message || '').slice(0, 300));
    res.status(e instanceof coach.Off ? e.status : 502).json({ error: e.why || 'sin respuesta' });
  }
});
app.get('/api/coach', need, coached(async (u) => { coach.stock(u, await state.load(u)); return coach.info(u); }));
app.post('/api/coach/turno', need, coached((u, req) => coach.turn(u, req.body)));
app.post('/api/coach/lectura', need, coached((u, req) => coach.reading(req.body?.tipo === 'semana' ? 'semana' : 'hoy', req.body?.datos || {})));
app.get('/api/mundo', need, coached(async () => ({ day: await coach.world((await freshNews(false))?.items || []) })));
app.get('/api/correo', need, (req, res) => res.json({ on: remind.on() }));
app.post('/api/correo/prueba', need, wrap(async (req, res) => res.json(await remind.test(session(req).u))));
// notices on the phone: this device, which kinds, and one to try
app.get('/api/avisos', need, (req, res) => res.json(push.info(session(req).u)));
app.post('/api/avisos', need, (req, res) => { const r = push.set(session(req).u, req.body || {}); res.status(r ? 200 : 400).json(r || { error: 'bad subscription' }); });
app.post('/api/avisos/quitar', need, (req, res) => res.json(push.remove(session(req).u, String(req.body?.endpoint || ''))));
app.post('/api/avisos/prueba', need, wrap(async (req, res) => res.json(await push.test(session(req).u, String(req.body?.endpoint || '')))));
// the question a reminder carries: an idea already worked on, a different one each day
async function quick() {
  const { PAIRS, PAIR } = await import('./app/js/ladder.mjs');
  return (s) => { const seen = [...new Set((s.deep || []).map((a) => a.p))].filter((p) => PAIR.has(p)), pool = seen.length ? seen.map((p) => PAIR.get(p)) : PAIRS; const p = pool[Math.floor(Date.now() / 864e5) % pool.length]; return { text: `Explica con tus palabras: ${p.ask.charAt(0).toLowerCase()}${p.ask.slice(1)}`, href: 'coach' }; };
}
app.get('/api/backups', need, (req, res) => res.json({ backups: state.backups(session(req).u) }));
app.get('/api/backups/:name', need, wrap(async (req, res) => {
  const b = state.readBackup(session(req).u, req.params.name);
  if (!b) return res.status(404).json({ error: 'not found' });
  res.json({ state: b });
}));

/* ---------- errors ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
app.use((req, res) => res.status(404).sendFile(path.join(PUB, '404.html')));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const code = err.status || err.statusCode || 500;
  if (code >= 500) console.error(err);
  if (req.path.startsWith('/api')) return res.status(code).json({ error: code === 413 ? 'too large' : 'error' });
  res.status(code).sendFile(path.join(PUB, code === 404 ? '404.html' : '500.html'));
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`SIE Study on http://localhost:${port} · accounts: ${auth.userCount()} · progress kept in: ${state.where()}`);
    state.boot().catch((e) => console.error('state:', e.message));
    quick().then((ask) => remind.start(() => auth.names(), ask)).catch((e) => console.error('reminders:', e.message));
    push.start(() => auth.names());
    coach.boot().catch((e) => console.error('coach:', e.message));
    const pull = () => freshNews(true).then((r) => console.log(`news: ${r?.items?.length || 0} stories · ${(r?.errors || []).length} feeds without answer`)).catch((e) => console.error('news:', e.message));
    setTimeout(pull, 5000).unref();
    setInterval(pull, 3 * 60 * 60 * 1000).unref();
    freshNews(false).catch(() => {});
    setInterval(() => freshNews(true).catch(() => {}), 3 * 60 * 60 * 1000).unref();
  });
}
module.exports = app;
