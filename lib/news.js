'use strict';
/* The news, read for the exam. Stories come from RSS feeds (official regulators first, then Google News searches on the
   SIE's themes), the same story told by several outlets is grouped into one, and each story is matched against the
   outline: which code it touches, which concept or rule, and one line "Para tu SIE" that says what to review because of it.
   Score 1–10 = how much it helps the exam (outline matches, official source, recency, outlets carrying it), with its parts.
   Pure functions except `fetchFeeds`, which reads the feeds over the network. */

const GN = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
const FEEDS = [
  ['SEC', 'https://www.sec.gov/news/pressreleases.rss', 'official'],
  ['Federal Reserve', 'https://www.federalreserve.gov/feeds/press_all.xml', 'official'],
  ['FINRA', GN('site:finra.org when:30d'), 'official'],
  ['MSRB', GN('MSRB municipal securities rulemaking when:30d'), 'news'],
  ['Google News', GN('FINRA fines OR censures OR bars broker when:14d'), 'news'],
  ['Google News', GN('SEC charges insider trading when:14d'), 'news'],
  ['Google News', GN('SEC charges fraud broker-dealer OR "investment adviser" when:14d'), 'news'],
  ['Google News', GN('"Regulation Best Interest" OR "Reg BI" when:30d'), 'news'],
  ['Google News', GN('FINRA rule change regulatory notice when:30d'), 'news'],
  ['Google News', GN('Federal Reserve FOMC interest rates decision when:14d'), 'news'],
  ['Google News', GN('Treasury yields bond market yield curve when:7d'), 'news'],
  ['Google News', GN('IPO market pricing underwriters when:14d'), 'news'],
  ['Google News', GN('municipal bonds issuance when:14d'), 'news'],
  ['Google News', GN('ETF OR "mutual fund" fees investors SEC when:14d'), 'news'],
  ['Google News', GN('options trading volume OCC Cboe when:14d'), 'news'],
  ['Google News', GN('anti-money laundering broker-dealer FinCEN when:30d'), 'news'],
  ['Google News', GN('market manipulation "pump and dump" OR spoofing charges when:30d'), 'news'],
  ['Google News', GN('inflation CPI report when:14d'), 'news'],
];

/* What a story is about, as the outline names it. Each entry: words that must appear (any), the code, a concept id of the
   content, the tag shown on the card, and what to review. Order matters only for the tag: the first match names it. */
const TOPICS = [
  [/insider trading|material nonpublic|tipp(ee|er)/i, '3.3', 'insider-trading', 'Prohibido', 'Insider trading: información material no pública, tipper/tippee, sanción civil hasta 3 veces la ganancia.'],
  [/pump[- ]and[- ]dump|manipulat|spoof|wash trad|layering|marking the close/i, '3.3', 'market-manipulation', 'Prohibido', 'Manipulación de mercado: wash trades, spoofing, pump and dump, marking the close.'],
  [/churn|excessive trading|unauthori[sz]ed trad/i, '3.3', 'churning', 'Prohibido', 'Churning y trading no autorizado: idoneidad cuantitativa (Rule 2111) y Reg BI.'],
  [/best interest|reg(ulation)? bi\b|form crs/i, '3.2.5', 'reg-bi', 'Reg BI', 'Reg BI: obligaciones de disclosure, care, conflicto de interés y compliance; Form CRS.'],
  [/suitab/i, '3.2.5', 'suitability', 'Idoneidad', 'Suitability (Rule 2111): reasonable-basis, customer-specific y cuantitativa.'],
  [/money launder|\baml\b|fincen|suspicious activity|bank secrecy|ofac|sanction/i, '3.2.3', 'aml', 'AML', 'AML: CIP, SAR (umbral $5,000), CTR (más de $10,000 en efectivo), OFAC y el programa de Rule 3310.'],
  [/cyber|data breach|privacy|identity theft|reg(ulation)? s-p/i, '3.2.4', 'reg-s-p', 'Privacidad', 'Reg S-P y Reg S-ID: aviso de privacidad, opt-out, banderas rojas de robo de identidad.'],
  [/recordkeep|off-channel|whatsapp|text messag|books and records/i, '3.2.4', 'books-and-records', 'Registros', 'Libros y registros: SEC 17a-3/17a-4, retención 3 y 6 años; las comunicaciones de negocio deben conservarse.'],
  [/advertis|social media|testimonial|communications with the public|misleading/i, '3.2.5', 'communications-with-public', 'Comunicaciones', 'Rule 2210: retail communications, correspondence e institucionales; aprobación de principal.'],
  [/bar(red|s)? from|censure|suspend|expel|aw[c]|letter of acceptance|disciplin/i, '4.2', 'statutory-disqualification', 'Disciplina', 'Proceso disciplinario de FINRA: AWC, censure, multa, suspensión, bar y expulsión; U4/U5.'],
  [/arbitrat|mediat/i, '4.2', 'arbitration', 'Arbitraje', 'Arbitraje de FINRA: obligatorio entre miembros, final y vinculante; mediación no vinculante.'],
  [/continuing education|qualification exam|registration|form u4|form u5/i, '4.1', 'form-u4', 'Registro', 'Registro de personas asociadas: U4, U5 en 30 días, educación continua, SIE válido 4 años.'],
  [/fomc|federal reserve|fed (raises|cuts|holds)|interest rate|rate cut|rate hike|powell/i, '1.3', 'monetary-policy', 'Economía', 'Política monetaria: FOMC, open market operations, discount rate, fed funds; efecto en precios de bonos.'],
  [/inflation|\bcpi\b|consumer price/i, '1.3', 'inflation', 'Economía', 'Inflación y riesgo de poder adquisitivo; CPI como indicador; TIPS como protección.'],
  [/\bgdp\b|recession|jobs report|unemployment|payroll/i, '1.3', 'business-cycle', 'Economía', 'Ciclo económico e indicadores: GDP (coincidente), desempleo (rezagado), etc.'],
  [/yield curve|treasury yield|10-year|t-bill|treasur(y|ies) auction/i, '2.1.2', 'treasury-securities', 'Deuda', 'Treasuries y la curva de rendimiento: precio y rendimiento se mueven al revés.'],
  [/municipal|muni bond|\bmsrb\b|general obligation|revenue bond/i, '2.1.2', 'municipal-bond', 'Municipales', 'Bonos municipales: GO vs revenue, exención fiscal, MSRB y EMMA.'],
  [/\b529\b|college savings|able account/i, '2.1.5', '529-plan', '529', 'Municipal fund securities: 529 y ABLE, reguladas por el MSRB.'],
  [/\bipo\b|initial public offering|underwrit|go(es|ing)? public|prospectus|s-1/i, '1.4', 'ipo', 'Ofertas', 'Ofertas: registro bajo la Ley de 1933, cooling-off, red herring, prospecto final, underwriting.'],
  [/private placement|regulation d|reg d|accredited investor|crowdfunding/i, '1.4', 'reg-d', 'Ofertas', 'Ofertas exentas: Reg D 506(b)/(c), inversionista acreditado, Reg CF.'],
  [/\boption(s)?\b.*(volume|trad)|\bcboe\b|\bocc\b/i, '2.1.3', 'option', 'Opciones', 'Opciones: calls y puts, OCC como garante, Cboe, punto de equilibrio y pérdida máxima.'],
  [/\betf\b|exchange-traded|leveraged etf|inverse etf|\betn\b/i, '2.1.9', 'etf', 'ETPs', 'ETFs y ETNs: negociación intradía, ETN con riesgo de crédito del emisor, apalancados se reajustan diario.'],
  [/mutual fund|share class|12b-1|breakpoint/i, '2.1.4', 'mutual-fund', 'Fondos', 'Fondos mutuos: NAV, POP, cargos de venta, breakpoints y clases de acciones.'],
  [/annuit/i, '2.1.4', 'variable-annuity', 'Anualidades', 'Anualidades variables: cuenta separada, unidades de acumulación, cargos de rescate.'],
  [/hedge fund/i, '2.1.8', 'hedge-fund', 'Alternativos', 'Hedge funds: solo inversionistas acreditados, apalancamiento, lock-ups.'],
  [/\breit\b|real estate investment trust/i, '2.1.7', 'reit', 'Alternativos', 'REITs: distribuyen 90% del ingreso; dividendos ordinarios; no transfieren pérdidas.'],
  [/short sell|short sale|reg sho|naked short/i, '3.1', 'short-sale', 'Trading', 'Ventas en corto: Reg SHO, locate, riesgo ilimitado.'],
  [/settlement|t\+1|clearing|\bdtcc\b/i, '3.1', 't-plus-1', 'Liquidación', 'Liquidación regular T+1 (SEC 15c6-1); ex-date = record date.'],
  [/dividend|stock split|buyback|tender offer|merger|acquisition|spin-?off/i, '3.1', 'stock-split', 'Corporativo', 'Acciones corporativas: splits, dividendos, tender offers, fusiones y spin-offs.'],
  [/margin|leverage|day trad/i, '3.2.1', 'margin-account', 'Margen', 'Cuentas de margen: Reg T 50%, mínimo $2,000, mantenimiento 25%. La regla del pattern day trader ($25,000) fue reemplazada en junio de 2026.'],
  [/\bira\b|401\(k\)|retirement|roth|required minimum/i, '3.2.1', 'ira', 'Retiro', 'Cuentas de retiro: límites 2026 (IRA $7,500, 401(k) $24,500), penalidad 10% antes de 59½.'],
  [/elder|senior investor|financial exploitation|trusted contact/i, '3.2.2', 'trusted-contact', 'Clientes', 'Trusted contact (Rule 4512) y retención temporal por explotación financiera (Rule 2165).'],
  [/\bsipc\b|broker.{0,20}(fail|bankrupt|liquidat)/i, '1.1', 'sipc', 'SIPC', 'SIPC: hasta $500,000 por cliente, de ello $250,000 en efectivo; no cubre pérdidas de mercado.'],
  [/\bfinra\b/i, '1.1', 'finra', 'FINRA', 'FINRA: la SRO de los broker-dealers, supervisada por la SEC.'],
  [/\bsec\b|securities and exchange commission/i, '1.1', 'sec', 'SEC', 'SEC: creada por la Ley de 1934; supervisa a las SROs y hace cumplir las leyes de valores.'],
];

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')
  .replace(/<\/?[a-z][^>]*(>|$)/gi, ' ') // Google News sends its summary as escaped HTML
  .replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(xml); return m ? decode(m[1]) : ''; };

// RSS 2.0 <item> and Atom <entry>
function parseFeed(xml, feedName, kind) {
  const items = [];
  const blocks = String(xml || '').match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks.slice(0, 60)) {
    let title = tag(b, 'title');
    let link = tag(b, 'link');
    if (!link) { const m = /<link[^>]*href="([^"]+)"/i.exec(b); link = m ? m[1] : ''; }
    const date = tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published') || tag(b, 'dc:date');
    let outlet = tag(b, 'source') || feedName;
    // Google News titles end with " - Outlet"
    if (feedName === 'Google News' || /news\.google\.com/.test(link)) {
      const m = / - ([^-]{2,60})$/.exec(title);
      if (m) { outlet = tag(b, 'source') || m[1].trim(); title = title.slice(0, m.index).trim(); }
    }
    const desc = tag(b, 'description') || tag(b, 'summary') || tag(b, 'content');
    if (!title || !/^https?:\/\//.test(link)) continue;
    const t = Date.parse(date);
    items.push({ title, url: link, outlet, date: Number.isFinite(t) ? new Date(t).toISOString() : null, what: desc && !fold(desc).startsWith(fold(title)) ? desc.slice(0, 320) : '', kind });
  }
  return items;
}

// Grouping: two stories are the same when their titles share most of their meaningful words
const STOP = new Set('the a an of to in on for and or with by at from as is are be its it this that after over new says said will has have into amid'.split(' '));
const words = (s) => new Set(fold(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
function jaccard(a, b) { let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n || 1); }

function classify(item) {
  const text = `${item.title} ${item.what}`;
  const hits = TOPICS.filter(([re]) => re.test(text));
  return hits.map(([, code, concept, label, review]) => ({ code, concept, label, review }));
}

function rank(items, now = Date.now()) {
  const groups = [];
  for (const it of items) {
    const w = words(it.title);
    const g = groups.find((x) => jaccard(x.w, w) >= 0.6);
    if (g) { g.items.push(it); if (it.kind === 'official' && g.lead.kind !== 'official') g.lead = it; continue; }
    groups.push({ w, lead: it, items: [it] });
  }
  const out = [];
  for (const g of groups) {
    const n = g.lead;
    const topics = classify({ title: n.title, what: g.items.map((x) => x.what).join(' ') });
    // the generic FINRA/SEC tags only count when nothing more specific matched
    const specific = topics.filter((t) => !['finra', 'sec'].includes(t.concept));
    const use = (specific.length ? specific : topics).slice(0, 3);
    const ageH = n.date ? Math.max(0, (now - Date.parse(n.date)) / 3600e3) : 96;
    const parts = {
      outline: Math.min(4, use.length * 1.5 + (specific.length ? 1 : 0)),
      official: n.kind === 'official' ? 2 : 0,
      fresh: ageH < 24 ? 2 : ageH < 72 ? 1.5 : ageH < 168 ? 1 : 0.5,
      outlets: Math.min(2, (new Set(g.items.map((x) => x.outlet)).size - 1) * 0.7),
    };
    const score = Math.max(1, Math.min(10, Math.round(parts.outline + parts.official + parts.fresh + parts.outlets)));
    out.push({
      id: Buffer.from(n.url).toString('base64url').slice(-16),
      head: n.title, what: n.what, url: n.url, outlet: n.outlet, date: n.date, kind: n.kind,
      tag: use[0] ? use[0].label : 'Mercados', codes: [...new Set(use.map((t) => t.code))], concepts: use.map((t) => t.concept),
      forSie: use.map((t) => t.review).join(' '), score, parts, also: [...new Set(g.items.map((x) => x.outlet))].filter((o) => o !== n.outlet).slice(0, 4),
    });
  }
  // stories that touch nothing on the exam go last; then by score, then by date
  return out.sort((a, b) => (b.codes.length > 0) - (a.codes.length > 0) || b.score - a.score || String(b.date).localeCompare(String(a.date)));
}

async function fetchFeeds({ feeds = FEEDS, timeoutMs = 9000, fetchImpl = globalThis.fetch } = {}) {
  const errors = [];
  const results = await Promise.all(feeds.map(async ([name, url, kind]) => {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), timeoutMs);
      const r = await fetchImpl(url, { signal: ctl.signal, headers: { 'user-agent': 'SIE-Study/1.0 (personal study app)', accept: 'application/rss+xml, application/xml, text/xml' } });
      clearTimeout(t);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return parseFeed(await r.text(), name, kind);
    } catch (e) { errors.push({ feed: name, url, error: String(e.message || e) }); return []; }
  }));
  const seen = new Set(), items = [];
  for (const it of results.flat()) if (!seen.has(it.url)) { seen.add(it.url); items.push(it); }
  return { items: rank(items), errors, fetchedAt: new Date().toISOString(), feeds: feeds.length };
}

module.exports = { FEEDS, TOPICS, parseFeed, classify, rank, fetchFeeds, decode };
