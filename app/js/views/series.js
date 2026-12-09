/* Series: browse the SIE like a streaming catalogue. Rows built for you ("Because you missed…", "Continue"), sagas
   (Pancho el chango's banana business, from stand to public company), the traps, the cycles, each section as a season. */
import { esc, C, S, mastery, colorOf, codeTitle, qStats, figureOn } from '../core.js';
import { DIAGRAMS, FLOWS } from '../diagrams.js';
import { showUnit } from '../drawer.js';

const tile = (o) => `<button class="stile" style="--c:${o.c || 'var(--ink2)'}" ${o.href ? `data-href="${esc(o.href)}"` : `data-open="${esc(o.open)}"`}><span class="sem">${esc(o.emoji || '◆')}</span><span class="sbadge">${esc(o.badge || '')}</span><b>${esc(o.title)}</b><small>${esc(o.sub || '')}</small>${o.p != null ? `<i style="width:${Math.round(o.p * 100)}%"></i>` : ''}</button>`;
const row = (title, sub, tiles) => tiles.length ? `<section class="srow"><div class="spread"><h2>${esc(title)}</h2><span class="muted" style="font-size:12.5px">${esc(sub || '')}</span></div><div class="tiles">${tiles.join('')}</div></section>` : '';

export function render(main) {
  const reels = C.data.reels || [];
  const codes = C.data.sections.flatMap((s) => s.codes);
  const weak = codes.map((c) => ({ c, m: mastery(c, 20) })).filter((x) => x.m.n >= 3).sort((a, b) => a.m.est - b.m.est).slice(0, 2);
  const st = qStats();
  const reelTile = (r) => tile({ emoji: r.emoji, title: r.hook, sub: codeTitle(r.code)[1], c: colorOf(r.code), href: `#/reels/${r.id}`, badge: S.seen[r.id] ? '✓ visto' : 'nuevo' });
  const rows = [];
  rows.push(row('Continuar', 'Donde te quedaste', [
    ...S.mocks.filter((m) => m.status === 'active').map((m) => tile({ emoji: '⏱', title: m.label, sub: `${Object.keys(m.resp).length}/${m.qs.length}`, c: 'var(--brand)', href: '#/simulacro/run', p: Object.keys(m.resp).length / m.qs.length })),
    ...C.data.topics.filter((t) => !S.read[t.code]).slice(0, 8).map((t) => tile({ emoji: '❖', title: t.title_es || t.title, sub: `Lección ${t.code}`, c: colorOf(t.code), href: `#/tema/${t.code}`, badge: 'sin leer' })),
  ]));
  for (const w of weak) rows.push(row(`Porque fallas en ${codeTitle(w.c)[1]}`, `${Math.round(w.m.acc * 100)}% en tus últimas ${w.m.n}`, [
    ...reels.filter((r) => r.code === w.c).map(reelTile),
    ...C.data.traps.filter((t) => t.code === w.c).map((t) => tile({ emoji: '⚠', title: t.title_es, sub: 'Trampa', c: 'var(--warn)', open: t.id })),
    tile({ emoji: '◎', title: `Practicar ${w.c}`, sub: `${(C.byCode.get(w.c) || []).length} preguntas`, c: colorOf(w.c), href: `#/practicar/tema/${w.c}` }),
  ]));
  rows.push(row('La saga de Pancho el chango', 'De un puesto de plátanos a empresa pública', reels.filter((r) => /pancho/i.test(r.story + r.hook)).map(reelTile)));
  rows.push(row('Top trampas del examen', 'Las que más puntos cuestan', C.data.traps.map((t) => tile({ emoji: '⚠', title: t.title_es, sub: codeTitle(t.code)[1], c: colorOf(t.code), open: t.id }))));
  rows.push(row('Cifras que hay que saber', 'Valor vigente el día de tu examen', C.data.figures.filter((f) => f.value).map((f) => tile({ emoji: '#', title: `${figureOn(f).value}`, sub: f.label_es, c: colorOf(f.code), open: f.id, badge: f.previous ? `antes ${f.previous}` : '' }))));
  rows.push(row('Ciclos y secuencias', 'Qué va después de qué', FLOWS.map((f) => tile({ emoji: '↻', title: f.title, sub: `${f.steps.length} pasos`, c: colorOf(f.code), href: `#/esquemas/${f.id}` }))));
  rows.push(row('Esquemas', 'El SIE dibujado', Object.entries(DIAGRAMS).map(([k, d]) => tile({ emoji: '◫', title: d.title, sub: codeTitle(d.code)[1], c: colorOf(d.code), href: `#/esquemas/${k}` }))));
  rows.push(row('Fórmulas', 'Cálculos que salen', C.data.formulas.map((f) => tile({ emoji: 'ƒ', title: f.name, sub: f.expression, c: colorOf(f.code), open: f.id }))));
  for (const s of C.data.sections) rows.push(row(`Temporada ${s.n}: ${s.title_es}`, `${s.weight}% del examen`, [
    ...s.codes.map((c) => { const m = mastery(c, 20), n = (C.byCode.get(c) || []).length, seen = (C.byCode.get(c) || []).filter((q) => st.has(q.id)).length; return tile({ emoji: '❖', title: codeTitle(c)[1], sub: `${c} · ${seen}/${n} vistas`, c: colorOf(c), href: `#/tema/${c}`, p: n ? seen / n : 0, badge: m.n ? `${Math.round(m.acc * 100)}%` : '' }); }),
    ...reels.filter((r) => String(r.code).startsWith(s.n + '.')).slice(0, 10).map(reelTile),
  ]));
  rows.push(row('Leyes que fundan todo', 'Las de 1933, 1934, 1940…', C.data.laws.slice().sort((a, b) => (a.year || 0) - (b.year || 0)).map((l) => tile({ emoji: '⚖', title: l.name, sub: l.nickname_es || String(l.year || ''), c: colorOf(l.code), open: l.id }))));
  const saved = Object.keys(S.saved).map((id) => C.any.get(id)).filter(Boolean);
  rows.push(row('Tu lista', 'Lo que guardaste', saved.map((u) => tile({ emoji: '★', title: u.term || u.hook || u.number || u.name || u.label_es || u.title_es || u.id, sub: u.kind, c: colorOf(u.code), open: u.id }))));

  main.innerHTML = `<div class="view"><div class="wrap"><div class="vhead"><div><div class="eyebrow">Series</div><h1>Elige qué ver ahora</h1><p class="lede">Todo el SIE en filas: lo que te falta primero, después sagas, trampas, cifras, ciclos y cada sección como una temporada.</p></div></div>${rows.join('')}</div></div>`;
  main.querySelectorAll('.stile').forEach((b) => (b.onclick = () => (b.dataset.href ? (location.hash = b.dataset.href) : showUnit(b.dataset.open))));
}
