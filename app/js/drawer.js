/* The detail drawer: any unit (concept, rule, law, figure, formula, trap, question, reel) with its connections, the
   questions that test it and what you know of it. Every connection opens the next unit: one can walk the whole SIE here. */
import { $, esc, md, C, S, codeChip, colorOf, nameOf, srcChip, statusChip, figureOn, save, qStats, LETTERS, codeTitle, toast } from './core.js';

const REL_ES = { regulates: 'regula a', 'part-of': 'es parte de', 'type-of': 'es un tipo de', opposes: 'se opone a', replaces: 'reemplaza a', requires: 'requiere', calculates: 'se calcula con', protects: 'protege a', related: 'se relaciona con', 'example-of': 'es ejemplo de', governs: 'rige' };
const REL_IN = { regulates: 'regulado por', 'part-of': 'contiene', 'type-of': 'tipos', opposes: 'se opone a', replaces: 'reemplazado por', requires: 'lo requiere', calculates: 'se usa para', protects: 'protegido por', related: 'se relaciona con', 'example-of': 'ejemplos', governs: 'regido por' };
const KIND_ES = { concepts: 'Concepto', rules: 'Regla', laws: 'Ley', figures: 'Cifra', formulas: 'Fórmula', traps: 'Trampa', questions: 'Pregunta', reels: 'Explícamelo fácil' };
const history = [];

export function closeDrawer() { const d = $('#drawer'); d.hidden = true; history.length = 0; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').hidden && $('#palette').hidden) closeDrawer(); });

function connections(id) {
  const list = C.adj.get(id) || [];
  const groups = new Map();
  for (const e of list) {
    const u = C.any.get(e.id); if (!u) continue;
    const label = e.dir === 'out' ? (e.label || REL_ES[e.type] || e.type) : (REL_IN[e.type] || e.type);
    if (!groups.has(label)) groups.set(label, []);
    if (!groups.get(label).some((x) => x.id === u.id)) groups.get(label).push(u);
  }
  if (!groups.size) return '';
  return `<div class="sect"><span class="eyebrow">Cómo se conecta · ${list.length}</span>${[...groups].map(([g, us]) => `<div class="eyebrow" style="font-size:10px;margin-top:4px">${esc(g)}</div><div class="conn">${us.map((u) => `<button data-open="${esc(u.id)}"><span class="dot" style="--c:${colorOf(u.code)}"></span><span>${esc(nameOf(u))}<em>${KIND_ES[u.kind] || ''} · ${esc(u.code || '')}</em></span></button>`).join('')}</div>`).join('')}</div>`;
}

function questionsFor(id) {
  const qs = C.qByConcept.get(id) || [];
  if (!qs.length) return '';
  const st = qStats();
  const seen = qs.filter((q) => st.has(q.id)), ok = seen.filter((q) => st.get(q.id).lastOk);
  return `<div class="sect"><span class="eyebrow">Preguntas que lo evalúan · ${qs.length}</span><p class="muted" style="font-size:13px">Has visto ${seen.length}; la última vez acertaste ${ok.length}.</p><div class="row"><a class="btn primary sm" href="#/practicar/concepto/${encodeURIComponent(id)}">Practicar este concepto →</a><a class="btn sm" href="#/mapa/${encodeURIComponent(id)}">Ver en el mapa</a></div></div>`;
}

function body(u) {
  const k = u.kind;
  let h = `<div class="row">${codeChip(u.code)}<span class="eyebrow">${KIND_ES[k] || ''}${u.code ? ' · ' + esc(codeTitle(u.code)[1]) : ''}</span></div>`;
  if (k === 'concepts') {
    h += `<h2>${esc(u.term)}</h2><p style="font-size:15px">${esc(u.def_en)}</p>
      ${u.explain_es ? `<div class="sect"><span class="eyebrow">En español</span><p>${esc(u.explain_es)}</p></div>` : ''}
      ${u.analogy_es ? `<div class="sect"><div class="analogy"><b>Así de fácil</b>${esc(u.analogy_es)}</div></div>` : ''}
      ${u.why_es ? `<div class="sect"><div class="why"><b>Por qué existe</b>${esc(u.why_es)}</div></div>` : ''}
      ${u.example ? `<div class="sect"><span class="eyebrow">Ejemplo</span><p>${esc(u.example)}</p></div>` : ''}`;
    const reels = (C.data.reels || []).filter((r) => (r.concepts || []).includes(u.id));
    if (reels.length) h += `<div class="sect"><span class="eyebrow">Explícamelo fácil</span>${reels.map((r) => `<button class="conn" style="display:block;width:100%" data-open="${esc(r.id)}"><span class="chip">${esc(r.emoji || '▶')} ${esc(r.hook)}</span></button>`).join('')}</div>`;
    h += questionsFor(u.id) + connections(u.id);
  } else if (k === 'rules') {
    h += `<h2>${esc(u.number)}</h2><p class="muted">${esc(u.title || '')}</p><div class="row">${statusChip(u.status)}${u.effective ? `<span class="chip">Vigencia: ${esc(u.effective)}</span>` : ''}${u.regulator ? `<span class="chip">${esc(u.regulator)}</span>` : ''}</div>
      <div class="sect"><span class="eyebrow">Qué exige</span><p>${esc(u.what_es)}</p></div>
      ${u.appliesTo_es ? `<div class="sect"><span class="eyebrow">A quién aplica</span><p>${esc(u.appliesTo_es)}</p></div>` : ''}
      ${u.exceptions_es ? `<div class="sect"><span class="eyebrow">Excepciones</span><p>${esc(u.exceptions_es)}</p></div>` : ''}
      ${u.replacedBy ? `<div class="sect"><div class="why"><b>Cambio aprobado</b>La reemplaza ${esc(u.replacedBy)}. Para tu examen del ${esc(S.settings.examDate)} aplica la regla vigente ese día.</div></div>` : ''}
      <div class="sect">${srcChip({ label: u.number, url: u.url })}</div>` + connections(u.id);
  } else if (k === 'laws') {
    h += `<h2>${esc(u.name)}</h2>${u.nickname_es ? `<p class="muted">${esc(u.nickname_es)}</p>` : ''}
      <div class="sect"><p>${esc(u.summary_es)}</p></div>
      ${(u.keyProvisions || []).length ? `<div class="sect"><span class="eyebrow">Disposiciones clave</span><ul class="kp">${u.keyProvisions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${(u.examFocus_es || []).length ? `<div class="sect"><div class="why"><b>Lo que pregunta el examen</b>${u.examFocus_es.map(esc).join('<br>')}</div></div>` : ''}
      <div class="sect">${srcChip({ label: 'Texto oficial', url: u.url })}</div>` + connections(u.id);
  } else if (k === 'figures') {
    const on = figureOn(u);
    h += `<h2>${esc(u.label_es)}</h2><div style="font:700 44px var(--display);color:${colorOf(u.code)}">${esc(on.value)}</div>
      <div class="row">${u.status === 'confirmed' ? '<span class="status verified">Confirmada</span>' : '<span class="status draft">Verificar</span>'}${u.rule ? `<span class="chip">${esc(u.rule)}</span>` : ''}${u.effectiveFrom ? `<span class="chip">Desde ${esc(u.effectiveFrom)}</span>` : ''}</div>
      ${u.previous ? `<div class="sect"><div class="why"><b>Antes era</b>${esc(u.previous)} — el valor viejo es el distractor favorito.</div></div>` : ''}
      ${on.note ? `<div class="sect"><p class="muted">${esc(on.note)}${u.future?.note_es ? ' · ' + esc(u.future.note_es) : ''}</p></div>` : ''}
      <div class="sect">${srcChip(u.source)}</div>` + connections(u.id);
  } else if (k === 'formulas') {
    h += `<h2>${esc(u.name)}</h2><div class="card" style="font:600 17px var(--mono);text-align:center">${esc(u.expression)}</div>
      ${u.variables_es ? `<div class="sect"><span class="eyebrow">Variables</span><p>${esc(u.variables_es)}</p></div>` : ''}
      ${u.example_es ? `<div class="sect"><span class="eyebrow">Ejemplo resuelto</span><p>${esc(u.example_es)}</p></div>` : ''}
      ${u.commonError_es ? `<div class="sect"><div class="why"><b>Error típico</b>${esc(u.commonError_es)}</div></div>` : ''}` + connections(u.id);
  } else if (k === 'traps') {
    h += `<h2>⚠ ${esc(u.title_es)}</h2>
      ${u.signal_es ? `<div class="sect"><span class="eyebrow">Señal en la redacción</span><p>${esc(u.signal_es)}</p></div>` : ''}
      <div class="sect"><div class="why"><b>Regla para no caer</b>${esc(u.rule_es || '')}</div></div>
      ${(u.concepts || []).map((c) => C.any.get(c)).filter(Boolean).length ? `<div class="sect"><span class="eyebrow">Conceptos</span><div class="conn">${u.concepts.map((c) => C.any.get(c)).filter(Boolean).map((x) => `<button data-open="${esc(x.id)}"><span class="dot" style="--c:${colorOf(x.code)}"></span>${esc(nameOf(x))}</button>`).join('')}</div></div>` : ''}`;
  } else if (k === 'questions') {
    h += `<h2 style="font-size:17px;font-family:var(--body);font-weight:500;white-space:pre-line">${esc(u.stem)}</h2><div class="choices" style="margin-top:10px">${u.choices.map((c, i) => `<div class="choice ${i === u.answer ? 'right' : ''}" style="cursor:default"><span class="L">${LETTERS[i]}</span><span>${esc(c)}${i !== u.answer && u.distractors_es?.[i] ? `<div class="dx">${esc(u.distractors_es[i])}</div>` : ''}</span></div>`).join('')}</div>
      <div class="sect"><div class="why"><b>Por qué</b>${esc(u.why_es)}</div></div>${srcChip(u.source)}
      ${(u.concepts || []).length ? `<div class="sect"><span class="eyebrow">Evalúa</span><div class="conn">${u.concepts.map((c) => C.any.get(c)).filter(Boolean).map((x) => `<button data-open="${esc(x.id)}"><span class="dot" style="--c:${colorOf(x.code)}"></span>${esc(nameOf(x))}</button>`).join('')}</div></div>` : ''}`;
  } else if (k === 'reels') {
    h += `<div style="font-size:52px">${esc(u.emoji || '▶')}</div><h2>${esc(u.hook)}</h2><p style="font-family:var(--read);font-size:17px">${esc(u.story)}</p><div class="sect"><div class="analogy"><b>La idea</b>${esc(u.punch)}</div></div><div class="sect"><span class="eyebrow">En el examen</span><p>${esc(u.exam)}</p></div>${u.trap ? `<p style="color:var(--warn)">⚠ ${esc(u.trap)}</p>` : ''}`;
  }
  if (k !== 'questions') {
    const note = S.notes[u.id] || '';
    h += `<div class="sect"><span class="eyebrow">Tu nota</span><textarea class="field" id="unote" rows="3" placeholder="Escribe con tus palabras (explicarlo tú lo fija en la memoria)…">${esc(note)}</textarea></div>`;
  }
  if (u.status && k !== 'rules') h += `<div class="sect"><div class="row">${statusChip(u.status)}${u.source ? srcChip(u.source) : ''}</div></div>`;
  return h;
}

export function showUnit(id, push = true) {
  const u = C.any.get(id);
  if (!u) { toast('No encontré esa unidad.'); return; }
  const d = $('#drawer');
  if (push) { if (d.hidden) history.length = 0; if (history[history.length - 1] !== id) history.push(id); }
  const saved = !!S.saved[id];
  d.innerHTML = `<div class="dbar"><div class="row">${history.length > 1 ? '<button class="btn sm" id="dback">← Atrás</button>' : ''}<button class="btn sm${saved ? ' primary' : ''}" id="dsave">${saved ? '★ Guardado' : '☆ Guardar'}</button></div><button class="iconbtn" id="dclose" aria-label="Cerrar">✕</button></div>${body(u)}`;
  d.hidden = false; d.scrollTop = 0;
  d.querySelector('#dclose').onclick = closeDrawer;
  d.querySelector('#dback')?.addEventListener('click', () => { history.pop(); showUnit(history[history.length - 1], false); });
  d.querySelector('#dsave').onclick = () => { if (S.saved[id]) delete S.saved[id]; else S.saved[id] = Date.now(); save(); showUnit(id, false); };
  d.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  const ta = d.querySelector('#unote');
  if (ta) ta.onchange = () => { if (ta.value.trim()) S.notes[id] = ta.value.slice(0, 4000); else delete S.notes[id]; save(); toast('Nota guardada'); };
  S.opened = (S.opened || 0) + 1;
  document.dispatchEvent(new CustomEvent('unit-open', { detail: id }));
}
