/* Noticias y fuentes: the news read against the exam (as TRP Intel's: tag · headline · what happened · a box that says
   what it means for you · outlet · date · Read ↗), refreshed by the server every three hours, and the official pages
   a future registered rep should follow. */
import { esc, fold, api, C, codeChip, colorOf, fmtDate, dayKey } from '../core.js';
import { addNews } from '../search.js';
import { showUnit } from '../drawer.js';

const FOLLOW = [
  ['FINRA · SIE', 'https://www.finra.org/registration-exams-ce/qualification-exams/securities-industry-essentials-exam', 'El examen: outline, logística, reglas del candidato.', '4.1'],
  ['FINRA · Regulatory Notices', 'https://www.finra.org/rules-guidance/notices', 'Cambios aprobados y su fecha. Revísalo cada semana.', '4.2'],
  ['FINRA · Rulebook', 'https://www.finra.org/rules-guidance/rulebooks/finra-rules', 'Texto vigente de cada regla citada en el outline.', '3.2.5'],
  ['FINRA · Disciplinary actions', 'https://www.finra.org/rules-guidance/oversight-enforcement/finra-disciplinary-actions', 'Casos reales: churning, selling away, OBAs.', '3.3'],
  ['SEC · Press releases', 'https://www.sec.gov/newsroom/press-releases', 'Acciones de enforcement, reglas nuevas.', '1.1'],
  ['Investor.gov', 'https://www.investor.gov/introduction-investing', 'Productos y riesgos en lenguaje llano (SEC).', '2.2'],
  ['MSRB · EMMA', 'https://emma.msrb.org/', 'Bonos municipales reales: official statements, precios.', '2.1.2'],
  ['Federal Reserve · FOMC', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', 'Decisiones de política monetaria.', '1.3'],
  ['TreasuryDirect', 'https://www.treasurydirect.gov/marketable-securities/', 'T-bills, notes, bonds, TIPS, STRIPS.', '2.1.2'],
  ['IRS · Retirement plans', 'https://www.irs.gov/retirement-plans', 'Límites anuales de IRA y 401(k).', '3.2.1'],
  ['FinCEN', 'https://www.fincen.gov/resources/statutes-regulations', 'AML: CTR, SAR, CIP.', '3.2.3'],
  ['SIPC', 'https://www.sipc.org/for-investors/what-sipc-protects', 'Qué cubre y qué no cubre SIPC.', '1.1'],
  ['BrokerCheck', 'https://brokercheck.finra.org/', 'Registros y disclosures de firmas y representantes.', '4.2'],
];

export function render(main) {
  let data = null, q = '', code = '', busy = false;
  const draw = () => {
    const items = (data?.items || []).filter((n) => (!code || (n.codes || []).some((c) => c.startsWith(code))) && (!q || fold(n.head + ' ' + n.what + ' ' + n.forSie).includes(fold(q))));
    const byDay = {}; for (const n of items) (byDay[n.date ? dayKey(new Date(n.date)) : 'sin fecha'] ||= []).push(n);
    main.innerHTML = `<div class="view"><div class="wrap">
      <div class="vhead"><div><div class="eyebrow">Noticias y fuentes</div><h1>Lo que pasa, leído para tu examen</h1><p class="lede">SEC, FINRA, la Fed y los mercados. Cada noticia dice qué tema del outline toca y qué repasar. El servidor las vuelve a leer cada 3 horas.</p></div>
        <button class="btn" id="refresh"${busy ? ' disabled' : ''}>${busy ? 'Leyendo fuentes…' : '↻ Actualizar'}</button></div>
      <div class="spread"><input class="field" id="nq" placeholder="Filtrar noticias…" value="${esc(q)}" style="max-width:360px"><div class="seg">${[['', 'Todas'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']].map(([k, l]) => `<button aria-pressed="${code === k}" data-c="${k}">${k ? 'Sección ' + l : l}</button>`).join('')}</div></div>
      ${!data ? '<p class="muted">Cargando…</p>' : !items.length ? `<div class="empty">${data.items?.length ? 'Nada con ese filtro.' : 'Todavía no hay noticias leídas. Usa Actualizar.'}${data.errors?.length ? `<br><small>${data.errors.length} fuentes no respondieron.</small>` : ''}</div>` :
        Object.entries(byDay).map(([d, ns]) => `<div class="nday">${d === 'sin fecha' ? d : fmtDate(new Date(d + 'T12:00'), { weekday: 'long', day: 'numeric', month: 'long' })}<i></i></div><div class="ngrid">${ns.map((n) => `<article class="ncard"><div class="nhead"><span class="ntag" style="--c:${n.codes?.[0] ? colorOf(n.codes[0]) : 'var(--muted)'}">${esc(n.tag)}</span><span class="nscore${n.score >= 7 ? ' hi' : ''}" title="Qué tanto ayuda al examen">señal ${n.score}/10</span></div><h3>${esc(n.head)}</h3>${n.what ? `<p class="nwhat">${esc(n.what)}</p>` : ''}${n.forSie ? `<div class="nsie"><b>Para tu SIE</b><span>${esc(n.forSie)}</span><div class="row" style="margin-top:4px">${(n.codes || []).map(codeChip).join('')}${(n.concepts || []).filter((c) => C.any.get(c)).map((c) => `<button class="chip" data-open="${esc(c)}">◆ ${esc(C.any.get(c).term)}</button>`).join('')}</div></div>` : ''}<footer><span>${esc(n.outlet || '')}${n.date ? ' · ' + fmtDate(n.date, { hour: '2-digit', minute: '2-digit' }) : ''}${n.also?.length ? ` · también ${esc(n.also.join(', '))}` : ''}</span><a href="${esc(n.url)}" target="_blank" rel="noopener">Leer ↗</a></footer></article>`).join('')}</div>`).join('')}
      ${data?.fetchedAt ? `<p class="muted" style="font-size:12px">Leídas ${fmtDate(data.fetchedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${data.feeds || ''} fuentes${data.errors?.length ? ` · ${data.errors.length} sin respuesta` : ''}</p>` : ''}
      <h2 style="margin-top:12px">Páginas que debes seguir</h2>
      <div class="autogrid">${FOLLOW.map(([t, u, d, c]) => `<a class="card" href="${u}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit;display:grid;gap:6px;border-top:3px solid ${colorOf(c)}"><div class="spread"><b>${esc(t)}</b>${codeChip(c)}</div><small class="muted">${esc(d)}</small><small style="color:var(--accent)">${esc(new URL(u).hostname)} ↗</small></a>`).join('')}</div>
    </div></div>`;
    main.querySelector('#refresh').onclick = () => load(true);
    const inp = main.querySelector('#nq'); inp.oninput = () => { q = inp.value; draw(); const n = main.querySelector('#nq'); n.focus(); n.setSelectionRange(q.length, q.length); };
    main.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { code = b.dataset.c; draw(); }));
    main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  };
  const load = async (force) => { busy = true; draw(); try { data = await api('/api/news' + (force ? '?refresh=1' : '')); addNews(data.items || []); } catch { data = data || { items: [], errors: [] }; } busy = false; if (main.isConnected) draw(); };
  load(false);
}
