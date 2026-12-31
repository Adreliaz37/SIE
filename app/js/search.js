/* Search across everything: concepts, rules, laws, figures, formulas, traps, lessons, questions, reels, news and the app's
   own views. Accent- and case-insensitive; every word of the query must match somewhere; the name counts most, then the
   definition, then the rest. Synonyms fold Spanish and exam shorthand onto the same words (margen ≈ margin, T+1 ≈ settlement). */
import { $, esc, fold, C, codeChip, nameOf } from './core.js';
import { showUnit } from './drawer.js';

const SYN = {
  margen: 'margin', opcion: 'option', opciones: 'option', bono: 'bond', bonos: 'bond', accion: 'stock', acciones: 'stock equity',
  dividendo: 'dividend', liquidacion: 'settlement', regalo: 'gift gifts', regalos: 'gift gifts', lavado: 'aml laundering',
  fondo: 'fund', fondos: 'fund', riesgo: 'risk', riesgos: 'risk', cuenta: 'account', cuentas: 'account', prospecto: 'prospectus',
  municipal: 'municipal muni', muni: 'municipal', idoneidad: 'suitability', retiro: 'retirement ira', impuesto: 'tax', impuestos: 'tax',
  't+1': 'settlement t+1', bi: 'best interest', sipc: 'sipc', fed: 'federal reserve', corto: 'short', venta: 'sale sell',
};
const VIEWS = [
  ['Ideas de hoy', '#/ideas', 'libros enfoque mindset scroll'], ['Ideas guardadas', '#/ideas/guardadas', 'libros favoritas'], ['En el camino', '#/camino', 'cartas flashcards deslizar traslado'], ['Lo de hoy', '#/guia', 'inicio bloque empezar'], ['Conceptos', '#/conceptos', 'escalera dominado'], ['Lista de errores', '#/errores', 'fallas repaso'], ['Tu semana', '#/semana', 'reflexiones domingo resumen'], ['Libros', '#/libros', 'lectura capitulos'], ['Cursos y eventos', '#/eventos', 'harris cfa agenda'],
  ['Tablero', '#/hoy', 'panel dashboard'], ['Para ti', '#/parati', 'feed algoritmo scroll'], ['Explícamelo fácil', '#/reels', 'reels videos analogias facil'],
  ['Series', '#/series', 'netflix filas'], ['El SIE completo', '#/temario', 'temario outline lecciones'], ['Práctica', '#/practicar', 'preguntas quiz'],
  ['Simulacro completo', '#/simulacro', 'examen mock 80 preguntas'], ['Repaso espaciado', '#/tarjetas', 'flashcards tarjetas srs'], ['Juegos', '#/juegos', 'contrarreloj empareja'],
  ['Mapa 3D', '#/mapa', 'grafo red conexiones'], ['Esquemas y ciclos', '#/esquemas', 'diagramas visualizaciones ciclos tiempos'], ['Leyes, reglas y cifras', '#/biblioteca', 'ley regla cifra formula'],
  ['Glosario', '#/glosario', 'terminos definiciones'], ['Noticias y fuentes', '#/noticias', 'news'], ['Horas de estudio', '#/horas', 'tiempo reloj libro ritmo'], ['Progreso', '#/progreso', 'estadisticas'], ['Plan', '#/plan', 'calendario plan'], ['Ajustes', '#/ajustes', 'configuracion tema'],
];
const KIND = {
  view: ['→', 'Ir a'], concepts: ['◆', 'Conceptos'], rules: ['§', 'Reglas'], laws: ['⚖', 'Leyes'], figures: ['#', 'Cifras'], formulas: ['ƒ', 'Fórmulas'],
  traps: ['⚠', 'Trampas'], topics: ['❖', 'Lecciones'], reels: ['▶', 'Explícamelo fácil'], questions: ['?', 'Preguntas'], news: ['◧', 'Noticias'],
};

let IDX = null, bank = null;
function build() {
  const news = (IDX || []).filter((x) => x.kind === 'news'); bank = C.bank;
  const d = C.data, out = [];
  const add = (kind, id, name, sub, fields, code) => out.push({ kind, id, name, sub, code, n: fold(name), f: [0, 1, 2].map((i) => fold(fields[i])) });
  for (const [n, h, k] of VIEWS) add('view', h, n, '', [k]);
  for (const c of d.concepts) add('concepts', c.id, c.term, c.def_en, [c.def_en, c.explain_es + ' ' + (c.tags || []).join(' '), c.analogy_es || ''], c.code);
  for (const r of d.rules) add('rules', r.id, `${r.number} · ${r.title || ''}`, r.what_es, [r.what_es, r.appliesTo_es || '', r.regulator || ''], r.code);
  for (const l of d.laws) add('laws', l.id, `${l.name}`, l.summary_es, [l.summary_es, (l.keyProvisions || []).join(' '), l.nickname_es || ''], l.code);
  for (const f of d.figures) add('figures', f.id, `${f.label_es}: ${f.value}`, f.rule, [f.rule || '', f.value, ''], f.code);
  for (const f of d.formulas) add('formulas', f.id, f.name, f.expression, [f.expression, f.example_es || '', f.commonError_es || ''], f.code);
  for (const t of d.traps) add('traps', t.id, t.title_es, t.rule_es, [t.rule_es || '', t.signal_es || '', t.confusedWith || ''], t.code);
  for (const t of d.topics) add('topics', t.code, `${t.code} ${t.title_es || t.title}`, t.title, [t.title, (t.keyPoints || []).join(' '), t.lesson_es || ''], t.code);
  for (const r of d.reels || []) add('reels', r.id, r.hook, r.punch, [r.punch || '', r.story || '', r.exam || ''], r.code);
  for (const q of C.bank) add('questions', q.id, q.stem.slice(0, 140), q.choices[q.answer], [q.choices.join(' '), q.why_es || '', ''], q.code);
  IDX = out.concat(news);
}
export function addNews(items) { if (!IDX) build(); IDX = IDX.filter((x) => x.kind !== 'news'); for (const n of items) IDX.push({ kind: 'news', id: n.url, name: n.head, sub: `${n.outlet} · ${n.tag}`, n: fold(n.head), f: [fold(n.what), fold(n.forSie), ''], code: n.codes?.[0] }); }

export function search(q, limit = 60) {
  if (!IDX || bank !== C.bank) build(); // the bank changes when a mock gives its questions back
  const words = fold(q).split(/\s+/).filter(Boolean).flatMap((w) => (SYN[w] ? [w + '|' + SYN[w]] : [w]));
  if (!words.length) return [];
  const res = [];
  for (const x of IDX) {
    let score = 0, ok = true;
    for (const w of words) {
      const alts = w.split('|').flatMap((a) => a.split(' '));
      let best = 0;
      for (const a of alts) {
        if (!a) continue;
        if (x.n === a) best = Math.max(best, 30);
        else if (x.n.startsWith(a)) best = Math.max(best, 18);
        else if (new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(x.n)) best = Math.max(best, 14);
        else if (x.n.includes(a)) best = Math.max(best, 9);
        else if (x.f[0].includes(a)) best = Math.max(best, 6);
        else if (x.f[1].includes(a)) best = Math.max(best, 4);
        else if (x.f[2].includes(a)) best = Math.max(best, 2);
      }
      if (!best) { ok = false; break; }
      score += best;
    }
    if (!ok) continue;
    const boost = { view: 6, concepts: 5, rules: 4, laws: 4, figures: 4, formulas: 4, traps: 3, topics: 3, reels: 2, news: 1, questions: 0 }[x.kind] || 0;
    res.push({ ...x, score: score + boost - Math.min(4, x.n.length / 40) });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function openItem(x) {
  if (x.kind === 'view') { location.hash = x.id; return; }
  if (x.kind === 'topics') { location.hash = `#/tema/${x.id}`; return; }
  if (x.kind === 'news') { window.open(x.id, '_blank', 'noopener'); return; }
  showUnit(x.id);
}

const hl = (s, q) => { let h = esc(s); for (const w of fold(q).split(/\s+/).filter((w) => w.length > 1)) { h = h.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>'); } return h; };

export function openSearch(initial = '') {
  const pal = $('#palette'), inp = $('#pq'), box = $('#pres');
  pal.hidden = false; inp.value = initial; inp.focus();
  let items = [], on = 0;
  const draw = () => {
    const q = inp.value.trim();
    items = q ? search(q, 50) : search('', 0);
    if (!q) { box.innerHTML = `<div class="pgroup">Prueba</div>${['margin', 'Rule 3220', 'breakeven', 'cumulative preferred', 'T+1', 'GNMA', 'churning', 'Reg BI', 'yield curve', 'Form U5'].map((s) => `<button class="pitem" data-try="${esc(s)}"><span class="pi">⌕</span><span><b>${esc(s)}</b></span></button>`).join('')}`; $('#pcount').textContent = ''; return; }
    let html = '', last = '';
    items.forEach((x, i) => {
      if (x.kind !== last) { html += `<div class="pgroup">${KIND[x.kind][1]}</div>`; last = x.kind; }
      html += `<button class="pitem${i === on ? ' on' : ''}" data-i="${i}"><span class="pi">${KIND[x.kind][0]}</span><span><b>${hl(x.name, q)}</b>${x.sub ? `<small>${esc(String(x.sub).slice(0, 140))}</small>` : ''}</span>${x.code ? codeChip(x.code) : ''}</button>`;
    });
    box.innerHTML = html || `<div class="empty" style="margin:10px">Nada coincide con «${esc(q)}». Prueba en inglés o con menos palabras.</div>`;
    $('#pcount').textContent = items.length ? `${items.length} resultados` : '';
  };
  const close = () => { pal.hidden = true; document.removeEventListener('keydown', key, true); };
  const go = (i) => { const x = items[i]; if (!x) return; close(); openItem(x); };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); on = Math.min(items.length - 1, on + 1); draw(); box.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); on = Math.max(0, on - 1); draw(); box.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); go(on); }
  };
  document.addEventListener('keydown', key, true);
  inp.oninput = () => { on = 0; draw(); };
  box.onclick = (e) => { const t = e.target.closest('[data-try]'); if (t) { inp.value = t.dataset.try; on = 0; draw(); inp.focus(); return; } const b = e.target.closest('[data-i]'); if (b) go(Number(b.dataset.i)); };
  pal.onclick = (e) => { if (e.target === pal) close(); };
  draw();
}
