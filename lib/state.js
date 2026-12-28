'use strict';
/* What the app learns about its owner (every answer, the error type, the review calendar, the mock exams, study time)
   lives first in the browser (localStorage) and is copied here so a second device or a cleared browser gets it back.
   Where it is kept, in order:
   - a private GitHub repository (STATE_REPO "owner/name" + STATE_GITHUB_TOKEN with Contents read/write on it only);
   - and always a file in DATA_DIR (default ./data), which survives restarts only where the disk does.
   A copy that arrives never replaces the one kept: both are merged (app/js/merge.mjs, the same code the browser runs),
   so studying on the phone and on the laptop adds up.
   Copies in DATA_DIR/backups: before an older format is migrated, before progress is erased, and one a day. */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const BACKUPS = path.join(DATA_DIR, 'backups');
const REPO = process.env.STATE_REPO || '';
const TOKEN = process.env.STATE_GITHUB_TOKEN || '';
const KEEP_DAILY = 30, KEEP_OTHER = 20;
const slug = (u) => String(u).toLowerCase().replace(/[^a-z0-9_-]/g, '');
const FILE = (u) => `state-${slug(u)}.json`;
const mergeLib = import('../app/js/merge.mjs');

let memo = new Map(); // u -> { state, sha }

async function gh(method, file, body, raw) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${encodeURIComponent(file)}`, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'user-agent': 'sie-study', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}

/* ---------- backups ---------- */
const REASONS = { diaria: KEEP_DAILY, migracion: KEEP_OTHER, borrado: KEEP_OTHER };
function backups(u) {
  let names = [];
  try { names = fs.readdirSync(BACKUPS); } catch { return []; }
  const pre = `${slug(u)}.`;
  return names.filter((n) => n.startsWith(pre) && n.endsWith('.json')).map((n) => {
    const [stamp, reason] = n.slice(pre.length, -5).split('.');
    return { name: n, at: Number(stamp), reason };
  }).filter((b) => b.at && REASONS[b.reason]).sort((a, b) => b.at - a.at);
}
function backup(u, state, reason, now = Date.now()) {
  if (!state) return false;
  try {
    fs.mkdirSync(BACKUPS, { recursive: true });
    writeSafe(path.join(BACKUPS, `${slug(u)}.${now}.${reason}.json`), JSON.stringify(state));
    for (const old of backups(u).filter((b) => b.reason === reason).slice(REASONS[reason])) fs.rmSync(path.join(BACKUPS, old.name), { force: true });
    return true;
  } catch (e) { console.error('state: backup failed:', e.message); return false; }
}
function readBackup(u, name) {
  if (!backups(u).some((b) => b.name === name)) return null; // only names this function lists: never a path from outside
  return JSON.parse(fs.readFileSync(path.join(BACKUPS, name), 'utf8'));
}

// written whole or not at all: a restart in the middle of a write cannot leave half a file
function writeSafe(file, text) { const tmp = `${file}.tmp`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }

function readFile(u) {
  const file = path.join(DATA_DIR, FILE(u));
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  try { return JSON.parse(raw); } catch (e) {
    console.error('state: the file cannot be read, kept aside:', e.message);
    fs.copyFileSync(file, `${file}.${Date.now()}.corrupt`);
    for (const b of backups(u)) { try { return readBackup(u, b.name); } catch { /* the next one */ } }
    return null;
  }
}

async function load(u) {
  if (memo.has(u)) return memo.get(u).state;
  let state = readFile(u), sha;
  if (REPO && TOKEN) {
    // if GitHub cannot be read this throws, and the caller answers with an error: guessing here could lose progress
    const f = await gh('GET', FILE(u));
    if (f) {
      sha = f.sha;
      // over 1 MB GitHub sends the file apart from its description
      const remote = f.content ? JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')) : await gh('GET', FILE(u), null, true);
      const { merge, same } = await mergeLib;
      if (state && !same(state, remote)) { backup(u, state, 'migracion'); state = merge(state, remote); } else state = remote;
    }
  }
  if (memo.has(u)) return memo.get(u).state; // another request loaded it meanwhile
  memo.set(u, { state, sha });
  return state;
}

/* Merges what arrives with what is kept. Returns { ok, state? }: `state` only when the sender is missing something. */
async function save(u, incoming) {
  const { merge, migrate, same } = await mergeLib;
  const cur = await load(u);
  // from here to the write there is no await: two requests at once cannot step on each other
  const entry = memo.get(u);
  const latest = entry.state || cur;
  const sent = migrate(incoming);
  const next = latest ? merge(latest, sent) : sent;
  if (latest) {
    const last = backups(u).find((b) => b.reason === 'diaria');
    let safe = true;
    if (Number(latest.v || 1) < next.v) safe = backup(u, latest, 'migracion');
    else if (Number(next.epoch || 0) > Number(latest.epoch || 0)) safe = backup(u, latest, 'borrado');
    else if (!last || Date.now() - last.at > 864e5) backup(u, latest, 'diaria');
    if (!safe) return { ok: false, error: 'backup' }; // no copy, no migration
  }
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); writeSafe(path.join(DATA_DIR, FILE(u)), JSON.stringify(next)); } catch (e) {
    console.error('state: file write failed:', e.message);
    return { ok: false, error: 'write' };
  }
  entry.state = next;
  if (REPO && TOKEN) {
    try {
      if (!entry.sha) { const f = await gh('GET', FILE(u)); entry.sha = f ? f.sha : undefined; }
      const r = await gh('PUT', FILE(u), { message: 'SIE study progress', content: Buffer.from(JSON.stringify(entry.state)).toString('base64'), sha: entry.sha });
      entry.sha = r && r.content ? r.content.sha : undefined;
    } catch (e) {
      console.error('state: GitHub write failed:', e.message);
      entry.sha = undefined; // read it again before the next write
    }
  }
  return same(next, incoming) ? { ok: true } : { ok: true, state: next };
}

/* At start: copy aside every file still in an older format, before anyone can touch it, and say in the log how much is
   kept (counts only). */
async function boot() {
  const { VERSION } = await mergeLib;
  let names = [];
  try { names = fs.readdirSync(DATA_DIR).filter((n) => /^state-[a-z0-9_-]+\.json$/.test(n)); } catch { /* no folder yet */ }
  if (!names.length) console.log('state: no progress file yet');
  for (const n of names) {
    try {
      const u = n.slice(6, -5), s = JSON.parse(fs.readFileSync(path.join(DATA_DIR, n), 'utf8')), v = Number(s.v || 1);
      const done = backups(u).some((b) => b.reason === 'migracion');
      const saved = v < VERSION && !done ? backup(u, s, 'migracion') : done;
      const day = s.updatedAt ? new Date(Number(s.updatedAt)).toISOString().slice(0, 10) : 'never';
      console.log(`state: v${v} · ${(s.answers || []).length} answers · ${(s.mocks || []).length} mocks · ${Object.keys(s.srs || {}).length} cards · ${Object.keys(s.days || {}).length} days · last saved ${day} · pre-migration backup: ${saved ? 'yes' : 'no'}`);
    } catch (e) { console.error('state: could not check a progress file:', e.message); }
  }
}

const where = () => (REPO && TOKEN ? 'github' : 'file');
module.exports = { load, save, where, boot, backups, readBackup, _reset: () => { memo = new Map(); } };
