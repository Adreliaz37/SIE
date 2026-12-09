/* El SIE completo: the whole outline on one page (4 sections, 23 codes) with what you know of each; and the lesson of
   each code: why it is on the exam, the lesson in Spanish with the exam's English terms, the diagrams and cycles, the
   figures, formulas, traps, rules and laws, the concepts, the easy explanations, and the way to practise it. */
import { esc, md, C, S, save, logEv, toast, mastery, codeChip, colorOf, codeTitle, figureOn, srcChip, statusChip, qStats, pct } from '../core.js';
import { diagramsFor, figure, FLOWS } from '../diagrams.js';
import { showUnit } from '../drawer.js';

function overview(main) {
  const st = qStats();
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">SIE Content Outline · 4 secciones · 23 códigos</div><h1>El SIE completo, de un vistazo</h1><p class="lede">Cada código del outline de FINRA con su lección, sus preguntas y lo que ya dominas. El peso de cada sección es el de su número de preguntas en el examen.</p></div>
    <div class="row"><a class="btn" href="#/mapa">Verlo en 3D ✺</a><a class="btn primary" href="#/practicar/inteligente">Practicar →</a></div></div>
    <div class="grid4">${C.data.sections.map((s) => `<div class="kpi" style="border-top:3px solid ${colorOf(s.code)}"><b style="color:${colorOf(s.code)}">${s.weight}%</b><span>${s.n} · ${esc(s.title_es)}</span><small>${s.scored} de 75 preguntas</small></div>`).join('')}</div>
    ${C.data.sections.map((s) => `<div class="card sect-card" style="--c:${colorOf(s.code)}"><div class="spread"><div><div class="eyebrow" style="color:${colorOf(s.code)}">Sección ${s.n} · ${s.weight}% · ${s.scored} preguntas</div><h2>${esc(s.title)}</h2><p class="muted">${esc(s.title_es)}</p></div><a class="btn sm" href="#/practicar/seccion/${s.n}">Practicar sección</a></div>
      <div class="topic-list">${s.codes.map((c) => {
        const t = C.topic.get(c), qs = C.byCode.get(c) || [], seen = qs.filter((q) => st.has(q.id)).length, m = mastery(c, 20);
        const nc = C.data.concepts.filter((x) => x.code === c).length;
        return `<a class="topic-row" href="#/tema/${c}" style="text-decoration:none;color:inherit">${codeChip(c)}<div><h3>${esc(codeTitle(c)[1])} ${S.read[c] ? '<span class="pill ok">leída</span>' : ''}</h3><small>${esc(codeTitle(c)[0])} · ${qs.length} preguntas · ${nc} conceptos · vistas ${seen}${m.n ? ` · acierto ${pct(m.acc)}` : ''}${t ? '' : ' · sin lección'}</small></div><div class="bar" style="--c:${m.acc >= .8 ? 'var(--ok)' : m.acc >= .7 ? 'var(--warn)' : m.n ? 'var(--risk)' : 'var(--line2)'}"><span style="width:${m.n ? m.acc * 100 : 0}%"></span><i style="left:70%"></i></div></a>`;
      }).join('')}</div></div>`).join('')}
  </div></div>`;
}

function lesson(main, code) {
  const t = C.topic.get(code);
  if (!t) { main.innerHTML = `<div class="view"><div class="wrap narrow"><div class="empty">Esta lección todavía no está escrita. <a href="#/practicar/tema/${esc(code)}">Practica sus preguntas</a>.</div></div></div>`; return; }
  const col = colorOf(code);
  const same = (x) => x.code === code;
  const concepts = C.data.concepts.filter(same), figs = C.data.figures.filter(same), forms = C.data.formulas.filter(same), traps = C.data.traps.filter(same);
  const rules = C.data.rules.filter(same), laws = C.data.laws.filter(same), reels = (C.data.reels || []).filter(same), flows = FLOWS.filter(same);
  const m = mastery(code, 20), nq = (C.byCode.get(code) || []).length;
  const codes = C.data.sections.flatMap((s) => s.codes), i = codes.indexOf(code);
  const prev = codes[i - 1], next = codes[i + 1];
  const html = md(t.lesson_es);
  const toc = [...html.matchAll(/<h[34] id="([^"]+)">(.*?)<\/h[34]>/g)].map((x) => `<a href="#" data-toc="${x[1]}">${x[2].replace(/<[^>]+>/g, '')}</a>`).join('');
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="row">${codeChip(code)}<span class="eyebrow">${esc(t.title)}</span></div><h1 style="margin-top:6px">${esc(t.title_es || t.title)}</h1></div>
      <div class="row"><a class="btn" href="#/mapa/code:${code}">Ver en 3D</a><a class="btn primary" href="#/practicar/tema/${code}">Practicar ${nq} preguntas →</a></div></div>
    <div class="lesson">
      <article style="display:grid;gap:18px;min-width:0">
        ${t.why_es ? `<div class="why"><b>Por qué está en el examen</b>${esc(t.why_es)}</div>` : ''}
        ${(t.keyPoints || []).length ? `<div class="card"><h3 style="margin-bottom:10px">Lo esencial (como lo dice el examen)</h3><ul class="kp">${t.keyPoints.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></div>` : ''}
        <div class="card pad-l prose">${html}</div>
        ${diagramsFor(code).map(([k]) => figure(k)).join('')}
        ${flows.map((f) => `<div class="card"><h3>↻ ${esc(f.title)}</h3><ol style="margin:10px 0 0;padding-left:20px;display:grid;gap:6px">${f.steps.map((s) => `<li><b>${esc(s[0])}</b> — ${esc(s[1])}${s[2] && C.any.get(s[2]) ? ` <button class="chip" data-open="${esc(s[2])}">◆ ${esc(C.any.get(s[2]).term || s[2])}</button>` : ''}</li>`).join('')}</ol></div>`).join('')}
        ${forms.length ? `<div class="card"><h3>Fórmulas</h3><div class="autogrid" style="margin-top:10px">${forms.map((f) => `<button class="card" style="text-align:left;background:var(--sunk)" data-open="${esc(f.id)}"><b>${esc(f.name)}</b><div class="mono" style="margin:6px 0">${esc(f.expression)}</div><small class="muted">${esc(f.example_es || '')}</small></button>`).join('')}</div></div>` : ''}
        ${traps.length ? `<div class="card"><h3>⚠ Trampas</h3><div style="display:grid;gap:8px;margin-top:10px">${traps.map((x) => `<button class="nextitem" style="--c:var(--warn)" data-open="${esc(x.id)}"><span class="ic">⚠</span><div><h3>${esc(x.title_es)}</h3><p>${esc(x.rule_es || '')}</p></div><span></span></button>`).join('')}</div></div>` : ''}
        ${reels.length ? `<div class="card"><div class="spread"><h3>▶ Explícamelo fácil</h3><a class="btn sm" href="#/reels/${esc(reels[0].id)}">Ver en modo reels</a></div><div class="autogrid" style="margin-top:10px">${reels.map((r) => `<button class="card" style="text-align:left;background:var(--sunk)" data-open="${esc(r.id)}"><span style="font-size:26px">${esc(r.emoji || '▶')}</span><b style="display:block;margin-top:4px">${esc(r.hook)}</b><small class="muted">${esc(r.punch)}</small></button>`).join('')}</div></div>` : ''}
        <div class="card"><div class="spread"><div><h3>¿Ya la leíste?</h3><p class="muted" style="font-size:13px">Márcala y pasa a practicar: leer sin responder casi no deja huella.</p></div><button class="btn ${S.read[code] ? '' : 'primary'}" id="markRead">${S.read[code] ? '✓ Leída' : 'Marcar como leída'}</button></div></div>
        <div class="spread">${prev ? `<a class="btn" href="#/tema/${prev}">← ${prev} ${esc(codeTitle(prev)[1])}</a>` : '<span></span>'}${next ? `<a class="btn" href="#/tema/${next}">${next} ${esc(codeTitle(next)[1])} →</a>` : ''}</div>
      </article>
      <aside class="sticky">
        <div class="card" style="border-top:3px solid ${col}"><div class="eyebrow">Tu dominio</div><div style="font:700 30px var(--display);margin:4px 0">${m.n ? pct(m.acc) : '—'}</div><p class="muted" style="font-size:12.5px">${m.n ? `En tus últimas ${m.n} de este código.` : 'Aún sin responder.'} Meta: 80%.</p><div class="bar" style="--c:${col};margin-top:8px"><span style="width:${m.n ? m.acc * 100 : 0}%"></span><i style="left:80%"></i></div></div>
        ${toc ? `<div class="card toc"><div class="eyebrow" style="margin-bottom:6px">En esta lección</div>${toc}</div>` : ''}
        ${figs.length ? `<div class="card"><div class="eyebrow" style="margin-bottom:8px">Cifras</div>${figs.map((f) => `<button data-open="${esc(f.id)}" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px"><span>${esc(f.label_es)}</span><b class="mono">${esc(figureOn(f).value)}</b></button>`).join('')}</div>` : ''}
        ${rules.length || laws.length ? `<div class="card"><div class="eyebrow" style="margin-bottom:8px">Leyes y reglas</div><div class="conn">${[...laws, ...rules].map((r) => `<button data-open="${esc(r.id)}"><span>${r.kind === 'laws' ? '⚖' : '§'}</span><span>${esc(r.name || r.number)}<em>${esc(r.title || r.nickname_es || '')}</em></span></button>`).join('')}</div></div>` : ''}
        ${concepts.length ? `<div class="card"><div class="eyebrow" style="margin-bottom:8px">Conceptos · ${concepts.length}</div><div class="row">${concepts.map((c) => `<button class="chip" data-open="${esc(c.id)}">${esc(c.term)}</button>`).join('')}</div></div>` : ''}
        ${(t.bullets || []).length ? `<div class="card"><div class="eyebrow" style="margin-bottom:8px">Lo que el outline pide saber</div><ul style="margin:0;padding-left:18px;font-size:12.5px;display:grid;gap:4px">${t.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>` : ''}
        ${(t.sources || []).length ? `<div class="card"><div class="eyebrow" style="margin-bottom:8px">Fuentes oficiales</div><div style="display:grid;gap:6px">${t.sources.map(srcChip).join('')}</div><div style="margin-top:8px">${statusChip('draft')}</div></div>` : ''}
      </aside>
    </div>
  </div></div>`;
  main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  main.querySelectorAll('[data-toc]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); document.getElementById(a.dataset.toc)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  const finish = (how) => { if (!S.read[code]) { S.read[code] = Date.now(); S.readPos[code] = { f: 1, t: Date.now() }; logEv('read', { code, how }); save(); } };
  main.querySelector('#markRead').onclick = () => { finish('button'); lesson(main, code); main.scrollTop = 0; };
  // continuous reading: the lesson remembers how far you got and opens there; reaching the end after 90 s counts as read
  const t0 = Date.now(), pos = S.readPos[code]?.f || 0;
  if (!S.read[code] && pos > 0.05 && pos < 0.97) requestAnimationFrame(() => { main.scrollTop = pos * (main.scrollHeight - main.clientHeight); toast(`Seguimos donde te quedaste (${Math.round(pos * 100)}%)`); });
  let st = null;
  const onScroll = () => {
    clearTimeout(st);
    st = setTimeout(() => {
      const f = main.scrollTop / Math.max(1, main.scrollHeight - main.clientHeight);
      if (!S.read[code] && f > (S.readPos[code]?.f || 0) + 0.02) { S.readPos[code] = { f: Math.min(1, f), t: Date.now() }; save(); }
      if (!S.read[code] && f >= 0.97 && Date.now() - t0 > 90000) { finish('scroll'); toast('📖 Capítulo leído. Lo registré en tu diario.', 4200); }
    }, 400);
  };
  main.addEventListener('scroll', onScroll, { passive: true });
  return () => main.removeEventListener('scroll', onScroll);
}

export function render(main, name, args) {
  if (name === 'tema' && args[0]) return lesson(main, args[0]);
  overview(main);
}
