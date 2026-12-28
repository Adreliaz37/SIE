'use strict';
/* Sign-in for one owner (or a few accounts), the way TRP Intel does it: scrypt password hashes in an environment
   variable, a signed session cookie (HttpOnly, SameSite=Lax, Secure in production), and a limit on failed tries.
   SIE_USERS = [{"u":"ana","name":"Ana","hash":"scrypt$…"}]   (npm run user:hash -- ana "Ana") */
const crypto = require('crypto');

const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-sie_s' : 'sie_s';
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days: one person, one laptop, studying every day
if (PROD && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is required in production');
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// case and accents do not matter in the name: Adela, adela and ADÉLA are the same person
const plain = (x) => String(x).trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function loadUsers(raw = process.env.SIE_USERS) {
  try {
    const list = JSON.parse(raw || '[]');
    return (Array.isArray(list) ? list : []).filter((u) => u && typeof u.u === 'string' && typeof u.hash === 'string');
  } catch {
    console.error('SIE_USERS is not valid JSON; no one can sign in');
    return [];
  }
}
let USERS = loadUsers();
const setUsers = (list) => { USERS = list; }; // tests

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
const scrypt = (pw, salt, n) => new Promise((ok, ko) => crypto.scrypt(pw, salt, n, (e, k) => (e ? ko(e) : ok(k))));
async function checkPassword(password, stored) {
  const [alg, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const want = Buffer.from(key, 'base64url');
  const got = await scrypt(password, Buffer.from(salt, 'base64url'), want.length);
  return crypto.timingSafeEqual(want, got);
}
const DUMMY = hashPassword(crypto.randomBytes(8).toString('hex'));

async function verifyLogin(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 64 || password.length > 256) return null;
  const name = plain(username);
  const user = USERS.find((u) => plain(u.u) === name);
  const ok = await checkPassword(password, user ? user.hash : DUMMY); // same time for unknown users
  return user && ok ? { u: user.u, name: user.name || user.u } : null;
}

// The account's hash is part of what is signed: a new password ends every session
const account = (u) => USERS.find((x) => x.u === u);
const sign = (body, hash) => crypto.createHmac('sha256', SECRET).update(body + '.' + hash).digest('base64url');

function issue(res, user) {
  const acct = account(user.u);
  if (!acct) throw new Error('unknown account');
  const body = Buffer.from(JSON.stringify({ u: user.u, name: user.name, exp: Date.now() + TTL_MS })).toString('base64url');
  const flags = [`${COOKIE}=${body}.${sign(body, acct.hash)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${TTL_MS / 1000}`];
  if (PROD) flags.push('Secure');
  res.setHeader('Set-Cookie', flags.join('; '));
}
function clear(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${PROD ? '; Secure' : ''}`);
}
function read(req) {
  const raw = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [body, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!body || !mac) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString());
    const acct = s && typeof s.u === 'string' ? account(s.u) : null;
    if (!acct) return null;
    const want = Buffer.from(sign(body, acct.hash)), got = Buffer.from(mac);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}

/* Limits: 8 failed tries per address every 15 minutes, 20 per username per hour, 60 tries a minute in all */
const WIN = 15 * 60 * 1000, HOUR = 60 * 60 * 1000;
const byIp = new Map(), byName = new Map();
let all = { n: 0, reset: 0 };
const over = (m, k, max) => { const t = m.get(k); return !!t && Date.now() <= t.reset && t.n >= max; };
const bump = (m, k, win) => { const now = Date.now(), t = m.get(k); if (!t || now > t.reset) m.set(k, { n: 1, reset: now + win }); else t.n++; };
function limited(ip, username) {
  const name = plain(username || '').slice(0, 64);
  if (over(byIp, ip, 8) || (name && over(byName, name, 20))) return true;
  const now = Date.now();
  if (now > all.reset) all = { n: 0, reset: now + 60 * 1000 };
  return ++all.n > 60;
}
function failed(ip, username) {
  bump(byIp, ip, WIN);
  const name = plain(username || '').slice(0, 64);
  if (name) bump(byName, name, HOUR);
}
function succeeded(ip, username) {
  byIp.delete(ip);
  byName.delete(plain(username || '').slice(0, 64));
}
setInterval(() => { const now = Date.now(); for (const m of [byIp, byName]) for (const [k, v] of m) if (now > v.reset) m.delete(k); }, 5 * 60 * 1000).unref();

module.exports = { COOKIE, hashPassword, verifyLogin, issue, clear, read, limited, failed, succeeded, loadUsers, setUsers, userCount: () => USERS.length, names: () => USERS.map((x) => x.u) };
