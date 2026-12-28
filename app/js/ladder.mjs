/* The ladder: how deep a concept is known, and which case comes next. Pure (no DOM, no network): the browser and the
   server read the same rules.
     1 qué es · 2 por qué existe · 3 caso · 4 cambio (one fact altered) · 5 contraste
   1 is recalled without notes, never a question with options. 4 is asked inside every case. A pair is mastered with 3, 4 and 5 right in new
   cases, on two different days; a hit marked "adiviné" does not count. */
export const LEVELS = [['que', 'Qué es'], ['porque', 'Por qué existe'], ['caso', 'Caso'], ['cambio', 'Cambio'], ['contraste', 'Contraste']];
export const CONF = [['seguro', 'Seguro'], ['dudo', 'Dudo'], ['adivine', 'Adiviné']];
export const SECW = { 1: 16, 2: 44, 3: 31, 4: 9 };

// the learner's own confusions, in the order asked; `concepts` are ids of content/units
export const PAIRS = [
  { id: 'open-closed', label: 'Open-end y closed-end', code: '2.1.4', concepts: ['mutual-fund', 'closed-end-fund'], ask: 'Por qué en un closed-end fund el manager no tiene que vender cuando un inversionista se va.' },
  { id: 'mercados', label: 'Second market y third market', code: '1.2', concepts: ['secondary-market', 'third-market'], ask: 'Qué hace que una operación sea third market y no una compra normal en la bolsa.' },
  { id: 'stop-limit', label: 'Stop y limit', code: '3.1', concepts: ['stop-order', 'limit-order', 'stop-limit-order'], ask: 'Qué te asegura un stop, qué te asegura un limit y qué arriesgas con cada uno.' },
  { id: 'broker-dealer', label: 'Broker y dealer', code: '3.1', concepts: ['broker-dealer'], ask: 'Cómo gana dinero la firma cuando actúa como broker y cuando actúa como dealer, y por qué te lo debe decir.' },
  { id: 'roth', label: 'Roth y traditional', code: '3.2.1', concepts: ['roth-ira'], ask: 'A quién le conviene pagar el impuesto hoy y a quién le conviene pagarlo después.' },
  { id: 'dividendos', label: 'Qualified y nonqualified', code: '2.2', concepts: ['qualified-dividend'], ask: 'Por qué dos dividendos iguales pueden pagar impuestos distintos.' },
  { id: 'etf-etn', label: 'ETF y ETN', code: '2.1.9', concepts: ['etf', 'etn'], ask: 'Qué pasa con tu dinero en un ETF y en un ETN si quiebra el banco que lo emitió.' },
  { id: 'reit-dpp', label: 'REIT y DPP', code: '2.1.6', concepts: ['reit', 'dpp', 'limited-partner'], ask: 'Quién puede usar las pérdidas del proyecto: el que tiene un REIT o el que tiene un DPP. Por qué.' },
  { id: 'warrant', label: 'Warrant y acción', code: '2.1.1', concepts: ['warrants'], ask: 'Por qué un inversionista acepta menos interés a cambio de un warrant.' },
  { id: 'arbitraje', label: 'Arbitration y mediation', code: '4.2', concepts: ['arbitration', 'mediation'], ask: 'Quién decide en arbitration, quién decide en mediation y qué pasa si no hay acuerdo.' },
  { id: 'nav-pop', label: 'NAV y POP', code: '2.1.4', concepts: ['nav', 'pop', 'forward-pricing'], ask: 'Por qué no puedes comprar un mutual fund al NAV de ayer, y a quién protege esa regla.' },
  { id: 'fed', label: 'La Fed abre y cierra la llave', code: '1.3', concepts: ['monetary-policy', 'open-market-operations', 'interest-rate-risk'], ask: 'Qué le pasa al precio de tu bono cuando la Fed sube las tasas, y por qué.' },
];
export const PAIR = new Map(PAIRS.map((p) => [p.id, p]));

const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sorted = (deep) => [...deep].sort((a, b) => a.t - b.t);
const cases_ = (deep) => sorted(deep).filter((a) => a.l !== 'que'); // rung 1 is an idea recalled without notes, not a case
const firsts = (deep) => { const seen = new Set(); return cases_(deep).filter((a) => !a.r && (seen.has(a.id) ? false : seen.add(a.id))); }; // only a case met for the first time says something
export const hit = (a) => !!a.ok1 && a.conf !== 'adivine';

/* Where a pair stands: the last result on each rung, over new cases only. */
export function standing(deep, pair) {
  const mine = firsts(deep).filter((a) => a.p === pair), rung = {}, days = new Set();
  const said = sorted(deep).filter((a) => a.l === 'que' && a.p === pair).pop(); if (said) rung.que = !!said.ok1;
  for (const a of mine) {
    rung[a.l] = hit(a);
    if (a.tw !== undefined && a.tw !== null) rung.cambio = !!a.tw && hit(a);
  }
  // the days that count are those since the last miss on rungs 3 to 5
  const top = mine.filter((a) => a.l !== 'porque');
  let from = 0; top.forEach((a, i) => { if (!hit(a) || a.tw === 0) from = i + 1; });
  for (const a of top.slice(from)) days.add(day(a.t));
  const passed = ['que', 'porque', 'caso', 'cambio', 'contraste'].filter((l) => rung[l]).length;
  const mastered = !!(rung.caso && rung.cambio && rung.contraste && days.size >= 2);
  return { pair, n: mine.length, rung, days: days.size, progress: mastered ? 1 : passed / 5, mastered, last: mine.length ? mine[mine.length - 1] : null };
}

/* Which rung now: after a miss, back to the why; otherwise the lowest one not passed. */
export function rungFor(st) {
  if (st.last && !hit(st.last) && st.last.l !== 'porque') return 'porque';
  return ['porque', 'caso', 'contraste'].find((l) => !st.rung[l]) || (st.mastered ? 'contraste' : 'caso');
}

const secOf = (code) => Number(String(code).split('.')[0]) || 2;
/* How much a pair needs you today: exam weight × what is missing × forgetting, more if the coach or your score report
   point at it. */
export function need(st, now, extra = {}) {
  const p = PAIR.get(st.pair), idle = st.last ? (now - st.last.t) / 864e5 : 3;
  const weight = Math.sqrt(SECW[secOf(p.code)] / 11);
  const forget = st.last ? Math.min(2, 0.35 + idle / (st.mastered ? 7 : 2)) : 1.2;
  return weight * (1.15 - st.progress) * forget * (extra.focus?.includes(p.id) ? 1.6 : 1) * (extra.weak?.includes(secOf(p.code)) ? 1.25 : 1);
}

/* The next case. After one case it stays on the same idea once (a different case closes it), then changes subject.
   `sample`: the ten samples go in their written order. Returns {q, again} or null when there is nothing left. */
export function nextCase(cases, deep, now, extra = {}) {
  const met = new Set(deep.map((a) => a.id)), fresh = cases.filter((c) => !met.has(c.id));
  if (extra.sample) return fresh[0] ? { q: fresh[0], again: false } : null;
  const st = new Map(PAIRS.map((p) => [p.id, standing(deep, p.id)]));
  const hist = cases_(deep), last = hist[hist.length - 1], prev = hist[hist.length - 2];
  const near = (p) => { const want = rungFor(st.get(p)), xs = fresh.filter((c) => c.pair === p); return xs.find((c) => c.level === want) || xs[0]; };
  if (last && now - last.t < 36e5 && last.p !== prev?.p) { const c = near(last.p); if (c) return { q: c, again: false }; }
  const order = PAIRS.map((p) => p.id).filter((p) => p !== last?.p).sort((a, b) => need(st.get(b), now, extra) - need(st.get(a), now, extra));
  for (const p of [...order, last?.p].filter(Boolean)) { const c = near(p); if (c) return { q: c, again: false }; }
  // nothing new left: the oldest one that was missed or guessed, never one seen in the last two days
  const old = new Map(); for (const a of hist) old.set(a.id, a);
  const back = [...old.values()].filter((a) => now - a.t > 2 * 864e5).sort((a, b) => Number(hit(a)) - Number(hit(b)) || a.t - b.t).map((a) => cases.find((c) => c.id === a.id)).filter(Boolean)[0];
  return back ? { q: back, again: true } : null;
}

/* What should be written next: the rungs that are needed and have no new case waiting. */
export function wanted(cases, deep, now, extra = {}, n = 6) {
  const met = new Set(deep.map((a) => a.id));
  return PAIRS.map((p) => standing(deep, p.id)).sort((a, b) => need(b, now, extra) - need(a, now, extra))
    .flatMap((s) => { const first = rungFor(s); return [first, ...['caso', 'contraste'].filter((l) => l !== first)].map((level, i) => ({ pair: s.pair, level, i })); })
    .filter((w) => !cases.some((c) => c.pair === w.pair && c.level === w.level && !met.has(c.id)))
    .sort((a, b) => a.i - b.i).slice(0, n).map(({ pair, level }) => ({ pair, level }));
}

/* The numbers that matter. `answers` are those of the older question bank and the mocks. */
export function measures(deep, answers = []) {
  const share = (xs, f) => (xs.length ? xs.filter(f).length / xs.length : null);
  const neu = firsts(deep), ids = new Set(neu.map((a) => `${a.t}|${a.id}`)), rep = cases_(deep).filter((a) => !ids.has(`${a.t}|${a.id}`));
  const seen = new Set(), bankNew = [], bankRep = [];
  for (const a of [...answers].sort((x, y) => x.t - y.t)) if (a.m !== 'coach') { (seen.has(a.q) ? bankRep : bankNew).push(a); seen.add(a.q); }
  const newOk = [...neu.map((a) => a.ok1), ...bankNew.slice(-60).map((a) => (a.ok && !a.g ? 1 : 0))], repOk = [...rep.map((a) => a.ok1), ...bankRep.slice(-60).map((a) => (a.ok && !a.g ? 1 : 0))];
  const sure = neu.filter((a) => a.conf === 'seguro');
  const out = {
    cases: neu.length, caseAcc: share(neu, (a) => a.ok1), solid: share(neu, hit),
    guessed: neu.filter((a) => a.ok1 && a.conf === 'adivine').length, sureRight: neu.filter((a) => a.ok1 && a.conf === 'seguro').length,
    sureWrong: sure.filter((a) => !a.ok1).length, sureN: sure.length,
    newN: newOk.length, newAcc: share(newOk, Boolean), repN: repOk.length, repAcc: share(repOk, Boolean),
  };
  out.memorizing = out.newN >= 10 && out.repN >= 10 && out.repAcc - out.newAcc >= 0.15;
  return out;
}
