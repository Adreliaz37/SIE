'use strict';
/* The study content: every file in content/units/*.json merged into one object the app reads once.
   Each file was written to content/SCHEMA.md. Duplicated ids (two writers defining the same core concept) are merged:
   the first file keeps the id and the other fills only what the first left empty. Relations that point to no unit are
   dropped, so the 3D map never draws a line to nowhere. */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'content', 'units');
// units taken out of the app until they are checked again (a rule changed): content/hold.json = [{ids, why, source}]
const HOLD = path.join(__dirname, '..', 'content', 'hold.json');
function held() { try { return new Set(JSON.parse(fs.readFileSync(HOLD, 'utf8')).flatMap((h) => h.ids)); } catch (e) { if (e.code !== 'ENOENT') throw e; return new Set(); } }

// the cases with one single idea that the coach plays (content/cases/*.json)
const CASES = path.join(__dirname, '..', 'content', 'cases');
const loadCases = () => (fs.existsSync(CASES) ? fs.readdirSync(CASES).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { try { return JSON.parse(fs.readFileSync(path.join(CASES, f), 'utf8')).cases || []; } catch (e) { console.error(`content: ${f}: ${e.message}`); return []; } }) : []);

// real cases from history (each with its question) and the study methods with their sources
const extra = (f, k) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', f), 'utf8'))[k] || []; } catch { return []; } };

// the concepts of the calendar (content/plan/*.json), in its order, with their ladder and their own questions
const PLAN = path.join(__dirname, '..', 'content', 'plan');
function loadPlan() {
  if (!fs.existsSync(PLAN)) return [];
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'plan-data.mjs'), 'utf8');
  const order = [...src.matchAll(/\{ id: '([a-z-]+)', week: (\d), code: '([\d.]+)', title: '([^']+)' \}/g)];
  return order.flatMap(([, id, week, code, title]) => { try { return [{ ...JSON.parse(fs.readFileSync(path.join(PLAN, `${id}.json`), 'utf8')), id, week: Number(week), code, title }]; } catch (e) { console.error(`content: plan/${id}: ${e.message}`); return []; } });
}

// the one line to remember of each question (content/nuggets.json: question id -> text)
const NUGGETS = path.join(__dirname, '..', 'content', 'nuggets.json');
// and its card for the way home: a prompt (p), the right answer (a) and the tempting one (b)
const SWIPE = path.join(__dirname, '..', 'content', 'swipe.json');
function withNuggets(...lists) {
  let n = {}; try { n = JSON.parse(fs.readFileSync(NUGGETS, 'utf8')); } catch (e) { console.error(`content: nuggets: ${e.message}`); }
  let w = {}; try { w = JSON.parse(fs.readFileSync(SWIPE, 'utf8')); } catch (e) { console.error(`content: cards: ${e.message}`); }
  for (const list of lists) for (const q of list) { if (n[q.id]) q.nugget = n[q.id]; if (w[q.id]) q.swipe = w[q.id]; }
}

const SECTIONS = [
  { n: 1, code: '1', title: 'Knowledge of Capital Markets', title_es: 'Mercados de capitales', weight: 16, scored: 12,
    codes: ['1.1', '1.2', '1.3', '1.4'] },
  { n: 2, code: '2', title: 'Understanding Products and Their Risks', title_es: 'Productos y sus riesgos', weight: 44, scored: 33,
    codes: ['2.1.1', '2.1.2', '2.1.3', '2.1.4', '2.1.5', '2.1.6', '2.1.7', '2.1.8', '2.1.9', '2.2'] },
  { n: 3, code: '3', title: 'Understanding Trading, Customer Accounts and Prohibited Activities', title_es: 'Trading, cuentas y actividades prohibidas', weight: 31, scored: 23,
    codes: ['3.1', '3.2.1', '3.2.2', '3.2.3', '3.2.4', '3.2.5', '3.3'] },
  { n: 4, code: '4', title: 'Overview of the Regulatory Framework', title_es: 'Marco regulatorio', weight: 9, scored: 7,
    codes: ['4.1', '4.2'] },
];
const CODE_TITLES = {
  '1.1': ['Regulatory Entities, Agencies and Market Participants', 'Reguladores y participantes'],
  '1.2': ['Market Structure', 'Estructura del mercado'],
  '1.3': ['Economic Factors', 'Factores económicos'],
  '1.4': ['Offerings', 'Ofertas de valores'],
  '2.1.1': ['Equity', 'Acciones'],
  '2.1.2': ['Debt', 'Deuda'],
  '2.1.3': ['Options', 'Opciones'],
  '2.1.4': ['Packaged Products', 'Productos empaquetados'],
  '2.1.5': ['Municipal Fund Securities', 'Municipal fund securities (529, ABLE)'],
  '2.1.6': ['Direct Participation Programs', 'DPPs'],
  '2.1.7': ['REITs', 'REITs'],
  '2.1.8': ['Hedge Funds', 'Hedge funds'],
  '2.1.9': ['Exchange-Traded Products', 'ETPs (ETFs y ETNs)'],
  '2.2': ['Investment Risks', 'Riesgos de inversión'],
  '3.1': ['Trading, Settlement and Corporate Actions', 'Trading, liquidación y acciones corporativas'],
  '3.2.1': ['Account Types', 'Tipos de cuenta'],
  '3.2.2': ['Account Registrations', 'Registro de cuentas'],
  '3.2.3': ['Anti-Money Laundering', 'Prevención de lavado (AML)'],
  '3.2.4': ['Books, Records and Privacy', 'Libros, registros y privacidad'],
  '3.2.5': ['Communications, Best Interest and Suitability', 'Comunicaciones, Reg BI e idoneidad'],
  '3.3': ['Prohibited Activities', 'Actividades prohibidas'],
  '4.1': ['SRO Requirements for Associated Persons', 'Registro y educación continua'],
  '4.2': ['Employee Conduct and Reportable Events', 'Conducta y eventos reportables'],
};
const sectionOf = (code) => Number(String(code || '').split('.')[0]) || 0;

const ARRAYS = ['topics', 'concepts', 'relations', 'questions', 'traps', 'formulas', 'figures', 'rules', 'laws', 'reels'];

function mergeInto(a, b) {
  for (const [k, v] of Object.entries(b)) {
    const cur = a[k];
    if (cur == null || cur === '' || (Array.isArray(cur) && !cur.length)) a[k] = v;
    else if (Array.isArray(cur) && Array.isArray(v)) a[k] = [...new Set([...cur, ...v])];
  }
}

function load(dir = DIR) {
  const out = Object.fromEntries(ARRAYS.map((k) => [k, []]));
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const seen = {};
  for (const f of files) {
    let data;
    try { data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error(`content: ${f} skipped (${e.message})`); continue; }
    for (const k of ARRAYS) {
      for (const item of Array.isArray(data[k]) ? data[k] : []) {
        if (!item || typeof item !== 'object') continue;
        if (k === 'relations') { out.relations.push(item); continue; }
        const key = k === 'topics' ? item.code : item.id;
        if (!key) continue;
        seen[k] = seen[k] || new Map();
        if (seen[k].has(key)) { mergeInto(seen[k].get(key), item); continue; }
        const copy = { ...item, file: f };
        seen[k].set(key, copy);
        out[k].push(copy);
      }
    }
  }
  const hold = held();
  for (const k of ARRAYS) if (k !== 'topics' && k !== 'relations') out[k] = out[k].filter((x) => !hold.has(x.id));
  for (const k of ['questions', 'rules', 'laws', 'topics']) for (const x of out[k]) if (Array.isArray(x.concepts)) x.concepts = x.concepts.filter((c) => !hold.has(c));
  // questions only keep what the app can play: 4 choices and a valid answer
  out.questions = out.questions.filter((q) => Array.isArray(q.choices) && q.choices.length === 4 && q.format !== 'roman' /* the exam does not use them any more */ && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && q.stem);
  // every id a relation may point to
  const ids = new Set();
  for (const k of ['concepts', 'rules', 'laws', 'figures', 'formulas', 'traps']) for (const x of out[k]) ids.add(x.id);
  const relSeen = new Set();
  out.relations = out.relations.filter((r) => {
    if (!r || !ids.has(r.from) || !ids.has(r.to) || r.from === r.to) return false;
    const key = [r.from, r.to, r.type].join('|');
    if (relSeen.has(key)) return false;
    relSeen.add(key);
    return true;
  });
  // rules and laws link to concepts through their `concepts` field too: those become relations for the map
  for (const k of ['rules', 'laws']) for (const x of out[k]) for (const c of x.concepts || []) {
    const key = [x.id, c, 'governs'].join('|');
    if (ids.has(c) && !relSeen.has(key)) { relSeen.add(key); out.relations.push({ from: x.id, to: c, type: 'governs', label_es: 'rige' }); }
  }
  const stats = { files: files.length, questions: out.questions.length, concepts: out.concepts.length, relations: out.relations.length, byCode: {} };
  for (const q of out.questions) stats.byCode[q.code] = (stats.byCode[q.code] || 0) + 1;
  const plan = loadPlan();
  withNuggets(out.questions, ...plan.map((c) => c.questions || []));
  return { sections: SECTIONS, codeTitles: CODE_TITLES, ...out, cases: loadCases(), plan, stories: extra('stories.json', 'stories'), methods: extra('methods.json', 'methods'), ideas: extra('ideas.json', 'ideas'), stats, builtAt: new Date().toISOString() };
}

let cache = null;
const get = () => (cache ||= load());
const reload = () => (cache = load());

module.exports = { load, get, reload, SECTIONS, CODE_TITLES, sectionOf };
