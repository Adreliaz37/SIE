'use strict';
/* What the app learns about its owner (every answer, the error type, the review calendar, the mock exams) lives first in
   the browser (localStorage) and is copied here so a second device or a cleared browser gets it back.
   Where it is kept, in order:
   - a private GitHub repository (STATE_REPO "owner/name" + STATE_GITHUB_TOKEN with Contents read/write on it only), the
     same way TRP Intel keeps its journal: it survives restarts and redeploys on any Render plan;
   - otherwise a file in DATA_DIR (default ./data): survives restarts only where the disk does.
   The newest copy wins (updatedAt), so an old tab cannot overwrite a newer study session. */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const REPO = process.env.STATE_REPO || '';
const TOKEN = process.env.STATE_GITHUB_TOKEN || '';
const FILE = (u) => `state-${String(u).toLowerCase().replace(/[^a-z0-9_-]/g, '')}.json`;

let memo = new Map(); // u -> { state, sha }

async function gh(method, file, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${encodeURIComponent(file)}`, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'sie-study', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}

async function load(u) {
  if (memo.has(u)) return memo.get(u).state;
  let state = null, sha;
  if (REPO && TOKEN) {
    try {
      const f = await gh('GET', FILE(u));
      if (f) { state = JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')); sha = f.sha; }
    } catch (e) { console.error('state: GitHub read failed:', e.message); }
  }
  if (!state) {
    try { state = JSON.parse(fs.readFileSync(path.join(DATA_DIR, FILE(u)), 'utf8')); } catch { state = null; }
  }
  memo.set(u, { state, sha });
  return state;
}

async function save(u, state) {
  const cur = await load(u);
  if (cur && Number(cur.updatedAt || 0) > Number(state.updatedAt || 0)) return { ok: false, stale: true, state: cur };
  const entry = memo.get(u) || {};
  entry.state = state;
  memo.set(u, entry);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(path.join(DATA_DIR, FILE(u)), JSON.stringify(state)); } catch (e) { console.error('state: file write failed:', e.message); }
  if (REPO && TOKEN) {
    try {
      if (!entry.sha) { const f = await gh('GET', FILE(u)); entry.sha = f ? f.sha : undefined; }
      const r = await gh('PUT', FILE(u), { message: 'SIE study progress', content: Buffer.from(JSON.stringify(state)).toString('base64'), sha: entry.sha });
      entry.sha = r && r.content ? r.content.sha : undefined;
    } catch (e) {
      console.error('state: GitHub write failed:', e.message);
      entry.sha = undefined; // read it again before the next write
    }
  }
  return { ok: true };
}

const where = () => (REPO && TOKEN ? 'github' : 'file');
module.exports = { load, save, where, _reset: () => { memo = new Map(); } };
