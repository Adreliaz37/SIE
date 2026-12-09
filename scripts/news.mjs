// The news script: reads every feed in lib/news.js, groups and scores the stories against the SIE outline and writes
// data/news.json (the server serves that file until its own hourly refresh). Prints a short report.
//   npm run news            # fetch and write
//   npm run news -- --print # also print the top 15
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { fetchFeeds } = require('../lib/news.js');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(process.env.DATA_DIR || join(root, 'data'), 'news.json');
const r = await fetchFeeds();
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(r, null, 1));
console.log(`${r.items.length} stories from ${r.feeds - r.errors.length}/${r.feeds} feeds → ${out}`);
for (const e of r.errors) console.log(`  ✗ ${e.feed}: ${e.error}`);
if (process.argv.includes('--print')) for (const n of r.items.slice(0, 15)) console.log(`  [${n.score}] ${n.tag} · ${n.head} (${n.outlet}) ${n.codes.join(',')}`);
