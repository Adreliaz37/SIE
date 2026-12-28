/* Progreso: the SIE read as a book (chapter by chapter, page X of 1000), the readiness estimate and its history, the
   kinds of errors you make, your pace, your mocks and your achievements. */
import { save, toast, esc, C, S, readiness, verdictFor, bookProgress, codeChip, colorOf, codeTitle, dayKey, pct, fmtDate } from '../core.js';
import { ETYPES } from '../player.js';
import { PAIRS, SECW, standing, measures } from '../ladder.mjs';
import { ladder, officialReport } from '../coach.js';
import { BADGES } from '../motivation.js';

const two = (x) => (x === null ? '—' : `${Math.round(x * 100)}%`);
/* what counts: cases never seen, how sure you were, and the rung of each idea */
function depth() {
  const m = measures(S.deep, S.answers), r = officialReport(), lv = { bajo: 'Bajo', medio: 'Medio', alto: 'Alto' };
  return `<section class="cx-depth">
    <div class="card cx-main"><div class="eyebrow">Lo que cuenta</div><b class="cx-num">${two(m.newAcc)}</b><p>de acierto en preguntas <b>nunca vistas</b>${m.newN ? ` (${m.newN})` : ''}. La meta es 80%.</p>
      <div class="bar" style="--c:${m.newAcc >= 0.8 ? 'var(--ok)' : 'var(--brand)'}"><span style="width:${(m.newAcc || 0) * 100}%"></span><i style="left:80%"></i></div>
      <p class="${m.memorizing ? 'cx-warn' : 'muted'}">${m.memorizing ? `Estás memorizando: ${two(m.repAcc)} en las repetidas contra ${two(m.newAcc)} en las nuevas.` : m.repN ? `En las repetidas llevas ${two(m.repAcc)}. Esa no cuenta: puede ser memoria.` : 'Las repetidas se miden aparte, porque pueden ser memoria.'}</p></div>
    <div class="card"><h2>Qué tan seguro estabas</h2><dl class="cx-sure"><div><dt>Seguro y bien</dt><dd class="ok">${m.sureRight}</dd></div><div><dt>Adivinaste y salió</dt><dd class="warn">${m.guessed}</dd></div><div><dt>Seguro y mal</dt><dd class="risk">${m.sureWrong}</dd></div></dl><p class="muted">Seguro y mal es lo más urgente: ahí hay una idea equivocada. Adivinar no cuenta como acierto.</p></div>
    <div class="card cx-wide"><h2>Tus doce confusiones</h2><p class="muted">Dominada: caso, cambio y contraste bien, en casos nuevos y en dos días distintos.</p><div class="cx-pairs">${PAIRS.map((p) => { const s = standing(S.deep, p.id); return `<div><span><b>${esc(p.label)}</b><small>${s.mastered ? 'Dominada' : s.n ? `${s.n} caso${s.n > 1 ? 's' : ''}` : 'Sin empezar'}</small></span>${ladder(p.id, { mini: true })}</div>`; }).join('')}</div>
      <p class="cx-key muted">De izquierda a derecha: qué es, por qué existe, caso, cambio, contraste.</p></div>
    <a class="cx-wide muted" href="#/mundo/metodo">Por qué estudias así: los estudios detrás de cada paso</a>
    <details class="card cx-wide gmore"${r ? '' : ' open'}><summary><b>Tu reporte oficial</b>${r ? `<span class="muted">${esc(r.date || '')} · ${r.score ?? ''}</span>` : ''}</summary>
      <form id="rep" class="cx-rep"><p class="muted">Copia lo que dice tu reporte de FINRA por sección. Las que marques bajas salen más seguido. No escribas preguntas del examen.</p>
        <label>Fecha<input class="field" type="date" name="date" value="${esc(r?.date || '')}" required></label><label>Calificación<input class="field" type="number" name="score" min="0" max="100" inputmode="numeric" value="${r?.score ?? ''}"></label>
        ${C.data.sections.map((s) => `<label>${esc(s.title_es)} <small class="muted">${SECW[s.n]}%</small><select class="field" name="s${s.n}"><option value="">Sin dato</option>${Object.entries(lv).map(([k, l]) => `<option value="${k}"${r?.sec?.[s.n] === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}
        <button class="btn primary">Guardar</button></form></details></section>`;
}

function line(points, { h = 160, w = 640, min = 0, max = 1, color = 'var(--ink2)', target = null } = {}) {
  if (points.length < 2) return '<div class="empty">Aún no hay suficientes días para dibujar la curva.</div>';
  const X = (i) => 36 + (i / (points.length - 1)) * (w - 50), Y = (v) => h - 24 - ((v - min) / (max - min)) * (h - 40);
  const pts = points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">${[0, .25, .5, .75, 1].map((g) => `<line x1="36" x2="${w - 14}" y1="${Y(min + g * (max - min))}" y2="${Y(min + g * (max - min))}" stroke="var(--line)"/><text x="30" y="${Y(min + g * (max - min)) + 4}" font-size="10" text-anchor="end" fill="var(--muted)">${Math.round((min + g * (max - min)) * 100)}</text>`).join('')}
    ${target != null ? `<line x1="36" x2="${w - 14}" y1="${Y(target)}" y2="${Y(target)}" stroke="var(--brand)" stroke-dasharray="5 4"/><text x="${w - 14}" y="${Y(target) - 5}" font-size="10" text-anchor="end" fill="var(--brand)">aprobar 70</text>` : ''}
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>${points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="3.5" fill="${color}"><title>${p.l}: ${Math.round(p.v * 100)}%</title></circle>`).join('')}
    ${points.map((p, i) => (i % Math.ceil(points.length / 8) === 0 ? `<text x="${X(i)}" y="${h - 6}" font-size="10" text-anchor="middle" fill="var(--muted)">${p.l}</text>` : '')).join('')}</svg>`;
}

export function render(main) {
  const bk = bookProgress(), r = readiness(), v = verdictFor(r.score);
  // daily accuracy, last 21 days with activity
  const byDay = {};
  for (const a of S.answers) { const k = dayKey(new Date(a.t)); (byDay[k] ||= { n: 0, ok: 0 }); byDay[k].n++; byDay[k].ok += a.ok; }
  const days = Object.keys(byDay).sort().slice(-21).map((k) => ({ l: k.slice(5), v: byDay[k].ok / byDay[k].n, n: byDay[k].n }));
  const mocks = S.mocks.filter((m) => m.status === 'done').sort((a, b) => a.finished - b.finished).map((m) => ({ l: fmtDate(m.finished), v: m.score }));
  const misses = S.answers.filter((a) => !a.ok), typed = misses.filter((a) => a.e);
  const etc = ETYPES.map(([k, l, d]) => ({ k, l, d, n: typed.filter((a) => a.e === k).length }));
  const stateColor = { Dominado: 'var(--ok)', Practicando: 'var(--warn)', Empezado: 'var(--s1)', 'Sin empezar': 'var(--line2)' };
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">Progreso</div><h1>Vas en la página ${bk.page} de ${bk.pages}</h1><p class="lede">El SIE como un libro de 23 capítulos (los códigos del outline). Cada capítulo avanza con cuatro cosas: leer la lección (20%), ver sus preguntas (30%), dominarlo con 80% de acierto (30%) y meter sus conceptos al repaso espaciado (20%). El total pondera cada sección por su peso en el examen.</p></div></div>
    ${depth()}
    <div class="card pad-l"><div class="spread"><h2>${(bk.p * 100).toFixed(1)}% del SIE</h2><span class="muted">${bk.done} de 23 capítulos dominados</span></div>
      <div class="bar" style="--c:var(--brand);height:16px;margin-top:12px;border-radius:8px"><span style="width:${bk.p * 100}%;border-radius:8px"></span></div>
      <div class="grid4" style="margin-top:16px">${bk.secs.map((s) => `<div><div class="spread" style="font-size:13px"><b style="color:${colorOf(s.code)}">${s.n} · ${esc(s.title_es)}</b><span class="mono">${Math.round(s.p * 100)}%</span></div><div class="bar" style="--c:${colorOf(s.code)};margin-top:6px"><span style="width:${s.p * 100}%"></span></div></div>`).join('')}</div></div>
    ${S.baseline ? `<div class="card"><h2>De dónde saliste</h2><p class="muted" style="font-size:13px">Tus simulacros en papel, por tema, contra lo que respondes aquí. "Aquí" incluye preguntas repetidas.</p><div class="tscroll"><table class="ttab"><tr><th>Tema</th><th>Antes</th><th>Aquí</th></tr>${S.baseline.topics.map((t) => { const xs = S.answers.filter((a) => t.codes.includes(a.c)); return `<tr><td>${esc(t.label)}</td><td>${Math.round((t.right / t.total) * 100)}% <small>${t.right}/${t.total}</small></td><td>${xs.length >= 5 ? `${pct(xs.reduce((n, a) => n + a.ok, 0) / xs.length)} <small>${xs.length}</small>` : '—'}</td></tr>`; }).join('')}${(S.baseline.formats || []).map((t) => `<tr><td>${esc(t.label)}</td><td>${Math.round((t.right / t.total) * 100)}% <small>${t.right}/${t.total}</small></td><td>—</td></tr>`).join('')}</table></div></div>` : ''}
    <div class="card"><h2>Capítulos</h2><table class="tbl" style="margin-top:8px"><tr><th>Capítulo</th><th>Estado</th><th>Lección</th><th>Preguntas vistas</th><th>Acierto (últ. 20)</th><th>Conceptos en repaso</th><th style="width:160px">Avance</th></tr>
      ${bk.chapters.map((c) => `<tr class="click" data-href="#/tema/${c.code}"><td>${codeChip(c.code)} ${esc(codeTitle(c.code)[1])}</td><td><span class="pill" style="background:color-mix(in srgb,${stateColor[c.state]} 16%,transparent);color:${c.state === 'Sin empezar' ? 'var(--muted)' : stateColor[c.state]}">${c.state}</span></td><td>${c.parts.read ? '✓' : '—'}</td><td class="num">${c.seen}/${c.total}</td><td class="num">${c.m.n ? pct(c.m.acc) + ` (${c.m.n})` : '—'}</td><td class="num">${c.inSrs}/${c.concepts}</td><td><div class="bar" style="--c:${stateColor[c.state]}"><span style="width:${c.p * 100}%"></span></div><small class="muted num">${Math.round(c.p * 100)}%</small></td></tr>`).join('')}</table></div>
    <div class="grid2">
      <div class="card"><h2>Calificación estimada</h2><p class="muted" style="font-size:13px">${r.n >= 40 ? `${Math.round(r.score * 100)} hoy · ${esc(v.text)}` : 'Necesita unas 40 respuestas de los últimos 14 días.'}</p><div style="margin-top:10px">${line(days, { target: 0.7, color: 'var(--s1)' })}</div><p class="muted" style="font-size:12px">Acierto diario (todas las respuestas del día).</p></div>
      <div class="card"><h2>Simulacros</h2><div style="margin-top:10px">${line(mocks, { target: 0.7, color: 'var(--brand)' })}</div><p class="muted" style="font-size:12px">${S.mocks.filter((m) => m.status === 'done' && m.kind === 'full').length} completos de ${S.settings.mocksGoal}.</p></div>
    </div>
    <div class="grid2">
      <div class="card"><h2>Por qué fallas</h2><p class="muted" style="font-size:13px">${misses.length} errores; clasificaste ${typed.length}. Clasificarlos te enseña dónde está el hueco.</p><div style="display:grid;gap:10px;margin-top:12px">${etc.map((e) => `<div class="secrow" style="grid-template-columns:90px 1fr 40px"><span style="font-weight:600">${e.l}</span><div class="bar" style="--c:var(--risk)"><span style="width:${typed.length ? (e.n / typed.length) * 100 : 0}%"></span></div><b>${e.n}</b></div>`).join('')}</div>
        <p style="font-size:13px;margin-top:12px">${(() => { const top = etc.slice().sort((a, b) => b.n - a.n)[0]; if (!top || !top.n) return ''; return { concepto: 'Más errores de concepto: vuelve a las lecciones y a "Explícamelo fácil" de tus temas débiles.', cifra: 'Más errores de cifra: juega "La cifra correcta" y repasa la tabla de cifras.', lectura: 'Más errores de lectura: entrena EXCEPT/NOT y lee la última línea primero.', calculo: 'Más errores de cálculo: entrena "Cálculos" y repasa las fórmulas.', trampa: 'Caes en trampas: repasa la fila "Top trampas" en Series.' }[top.k]; })()}</p></div>
      <div class="card"><h2>Ritmo</h2><div class="grid2" style="margin-top:10px"><div class="kpi"><b>${r.pace ? (r.pace / 60).toFixed(2) : '—'}</b><span>min por pregunta (14 días)</span><small>meta ≤ 1.3 · examen: 105 min / 80</small></div><div class="kpi"><b>${Object.keys(byDay).length}</b><span>días estudiados</span><small>${S.answers.length} respuestas en total</small></div><div class="kpi"><b>${Object.keys(S.srs).length}</b><span>tarjetas en repaso</span></div><div class="kpi"><b>${Object.values(S.days).reduce((a, d) => a + (d.reels || 0), 0)}</b><span>reels vistos</span></div></div></div>
    </div>
    <div class="card"><h2>Logros</h2><div class="autogrid" style="margin-top:10px">${BADGES.map(([id, ic, n, d]) => `<div class="kpi" style="${S.badges[id] ? '' : 'opacity:.45;filter:grayscale(1)'}"><b style="font-size:28px">${ic}</b><span style="font-weight:600;color:var(--ink)">${n}</span><small>${d}${S.badges[id] ? ' · ' + fmtDate(S.badges[id]) : ''}</small></div>`).join('')}</div></div>
  </div></div>`;
  main.querySelector('#rep').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target), sec = {}; for (const n of [1, 2, 3, 4]) if (f.get('s' + n)) sec[n] = f.get('s' + n); S.report = { at: Date.now(), date: f.get('date'), score: f.get('score') ? Number(f.get('score')) : null, sec }; save(); toast('Guardado. Tus próximos casos ya lo toman en cuenta.'); };
  main.querySelectorAll('[data-href]').forEach((r2) => (r2.onclick = () => (location.hash = r2.dataset.href)));
}
