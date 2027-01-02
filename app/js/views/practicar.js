/* Práctica: question by question, never the whole exam at once. Modes pick the pool; the selector (select.js) picks
   the order; the player (player.js) teaches. */
import { esc, C, S, errors, dayNum, qStats, codeChip, colorOf, codeTitle, mastery, pct, logEv, save } from '../core.js';
import { makeSelector } from '../select.js';
import { mountPlayer } from '../player.js';
import { icon } from '../icons.js';
import { startTanda, tandaKey, askedToday, goalOf, openTanda } from '../today.js';

function modes() {
  const st = qStats();
  const missed = C.bank.filter((q) => st.has(q.id) && !st.get(q.id).lastOk);
  const due = errors().filter((e) => e.due <= dayNum());
  const unseen = C.bank.filter((q) => !st.has(q.id));
  return [
    ['tanda', '⇥', 'Tanda de 10', 'Siete directas y tres a profundidad. Si la dejas a medias, sigue donde iba.', 'var(--s4)', 10],
    ['inteligente', '✦', 'Práctica inteligente', 'El algoritmo elige: tus temas débiles, mezclando temas.', 'var(--brand)', C.bank.length],
    ['repaso', '↻', 'Lo que toca repasar hoy', 'Preguntas que fallaste o adivinaste y cuyo día de repaso llegó.', 'var(--s3)', due.length],
    ['fallas', '⟲', 'La misma idea, otra pregunta', 'Lo que fallaste, preguntado de otra manera. Así sabes si entendiste.', 'var(--brand)', missed.length],
    ['errores', '✗', 'Mis errores', 'Solo las que fallaste la última vez. Hasta acertarlas.', 'var(--risk)', missed.length],
    ['nuevas', '✧', 'Nunca vistas', 'Preguntas nuevas para ti, en el orden del peso del examen.', 'var(--s1)', unseen.length],
    ['cinco', '✓', 'Cinco minutos', 'Cuatro preguntas y ya. Para arrancar cuando cuesta.', 'var(--ok)', 4],
    ['formato/except', '¬', 'Entrena "except"', 'Las de "todas, excepto": el error de lectura más caro.', 'var(--warn)', C.bank.filter((q) => q.format === 'except').length],
    ['formato/calc', 'ƒ', 'Entrena cálculos', 'Current yield, breakeven, margen, splits, TEY.', 'var(--s1)', C.bank.filter((q) => q.format === 'calc').length],
    ['formato/scenario', '☺', 'Escenarios de clientes', 'Perfil, cuenta y la decisión correcta: idoneidad, registro, AML.', 'var(--s3)', C.bank.filter((q) => q.format === 'scenario').length],
    ['guardadas', '★', 'Guardadas', 'Las preguntas y conceptos que marcaste.', 'var(--gold)', Object.keys(S.saved).filter((id) => !id.startsWith('idea-')).length],
  ];
}

function pool(kind, arg) {
  const all = C.bank, st = qStats();
  switch (kind) {
    case 'repaso': { const d = new Set(errors().filter((e) => e.due <= dayNum()).map((e) => e.id)); return all.filter((q) => d.has(q.id)); }
    case 'fallas': { // the concepts missed lately, asked with a question that is not the one missed
      const bad = new Map([...st].filter(([, s]) => !s.lastOk).sort((a, b) => b[1].last - a[1].last).slice(0, 40)), miss = [...bad.keys()].map((id) => C.any.get(id)).filter(Boolean), ids = new Set(miss.flatMap((q) => q.concepts || [])), codes = new Set(miss.map((q) => q.code));
      const same = all.filter((q) => !bad.has(q.id) && (q.concepts || []).some((c) => ids.has(c)));
      return same.length >= 6 ? same : all.filter((q) => !bad.has(q.id) && codes.has(q.code));
    }
    case 'errores': return all.filter((q) => st.has(q.id) && !st.get(q.id).lastOk);
    case 'nuevas': return all.filter((q) => !st.has(q.id));
    case 'formato': return all.filter((q) => q.format === arg);
    case 'tema': return all.filter((q) => q.code === arg);
    case 'seccion': return all.filter((q) => String(q.code).startsWith(arg + '.'));
    case 'concepto': { const qs = C.qByConcept.get(arg) || []; return qs.length ? qs : all.filter((q) => q.stem.toLowerCase().includes(String(C.any.get(arg)?.term || '').toLowerCase())); }
    case 'guardadas': { const ids = new Set(Object.keys(S.saved)); return all.filter((q) => ids.has(q.id) || (q.concepts || []).some((c) => ids.has(c))); }
    default: return all;
  }
}
const titleOf = (kind, arg) => ({ inteligente: 'Práctica inteligente', repaso: 'Repaso de hoy', errores: 'Mis errores', fallas: 'Lo que fallaste, con otra pregunta', nuevas: 'Nunca vistas', cinco: 'Cinco minutos', guardadas: 'Guardadas',
  formato: `Formato: ${arg}`, tema: `${arg} · ${codeTitle(arg)[1]}`, seccion: `Sección ${arg}`, concepto: `Concepto: ${C.any.get(arg)?.term || arg}` }[kind] || 'Práctica');

/* A round of ten (#/practicar/tanda[/<codes read>]): where it was, if one was left open. */
function tanda(main, codes) {
  const r = startTanda(codes);
  if (!r) { location.replace('#/practicar'); return; }
  const key = tandaKey(r.n, r.day), left = [...r.left], size = r.qs.length, skip = size - left.length;
  main.innerHTML = '<div class="view"><div id="pl"></div></div>';
  return mountPlayer(main.querySelector('#pl'), {
    title: codes ? 'De lo que leíste' : 'Tu tanda', mode: 'tanda', goal: size, start: skip, extra: { k: key }, exit: '#/guia', next: () => C.q.get(left.shift()) || null,
    onEnd: () => {
      const mine = S.answers.filter((a) => a.k === key), ok = mine.filter((a) => a.ok && !a.g).length, n = askedToday(), { goal, floor } = goalOf();
      const say = n >= goal ? 'Llegaste a tu meta de hoy. Lo que sigue es extra.' : n >= floor ? `Ya pasaste tu mínimo de ${floor}. Con ${goal - n} más llegas a ${goal}.` : `Te faltan ${floor - n} para tu mínimo de hoy.`;
      main.innerHTML = `<div class="view"><div class="wrap narrow bk"><div class="bk-head"><div class="eyebrow">Hoy llevas ${n} preguntas</div><h1>${ok} de ${mine.length}.</h1><p class="lede">${say}${ok < mine.length ? ' Las que fallaste te vuelven solas.' : ''}</p></div>
        <div class="bar" style="--c:var(--brand)"><span style="width:${Math.min(100, (n / goal) * 100)}%"></span></div>
        <a class="btn ${n >= goal ? '' : 'brand '}lg bk-go" href="#/guia">Seguir con mi día</a><button class="btn ghost bk-end" id="more">Otra tanda de 10</button></div></div>`;
      main.querySelector('#more').onclick = () => tanda(main, null);
    },
  });
}

export function render(main, name, args) {
  const [kind, arg] = args;
  if (kind === 'tanda' || kind === 'rapida10') return tanda(main, arg ? arg.split(',') : null);
  if (kind) {
    let p = pool(kind, arg);
    if (!p.length) { if (kind === 'fallas') { logEv('fallas', {}); save(); } main.innerHTML = `<div class="view"><div class="wrap narrow"><div class="empty">No hay preguntas en este modo todavía. <a href="#/practicar">Elegir otro</a></div></div></div>`; return; }
    const sel = makeSelector(p, { ignoreSpacing: ['repaso', 'errores', 'concepto', 'guardadas'].includes(kind), flat: ['tema', 'concepto', 'formato'].includes(kind) && p.length < 40 });
    let count = 0;
    const limit = Number(args[2]) > 0 ? Number(args[2]) : kind === 'cinco' ? 4 : kind === 'errores' || kind === 'repaso' ? p.length : 0;
    main.innerHTML = '<div class="view"><div id="pl"></div></div>';
    return mountPlayer(main.querySelector('#pl'), {
      title: titleOf(kind, arg), mode: kind === 'fallas' ? 'fallas' : 'practice', goal: limit || S.settings.dailyGoal,
      next: () => (limit && count++ >= limit ? null : sel.next()),
      onAnswer: (q) => sel.feedback(q),
    });
  }
  const secs = C.data.sections;
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="vhead"><div><div class="eyebrow">Práctica</div><h1>Pregunta, respuesta, porqué. Repite.</h1><p class="lede">Responder antes de releer es lo que fija la memoria (práctica de recuperación). Aquí nunca tienes que hacer el examen completo: elige un modo y para cuando quieras.</p></div>
    <a class="btn brand lg" href="#/practicar/tanda">${openTanda() ? 'Seguir mi tanda' : 'Tanda de 10'} →</a></div>
    <div class="mo-tiles only-m">${[['simulacro', 'Exámenes'], ['errores', 'Errores'], ['coach', 'Casos con tu coach'], ['juegos', 'Juegos'], ['tarjetas', 'Repaso con tarjetas'], ['practicar/cinco', 'Cinco minutos']].map(([id, t]) => `<a class="mo-tile" href="#/${id}">${icon(id === 'practicar/cinco' ? 'horas' : id)}<span>${t}</span></a>`).join('')}</div>
    <div class="modes">${modes().map(([id, ic, t, d, c, n]) => `<a class="mode" href="#/practicar/${id}" style="--c:${c};text-decoration:none;color:inherit"><span class="ic" style="color:${c}">${ic}</span><h3>${t}</h3><p>${d}</p><span class="chip" style="justify-self:start">${n} preguntas</span></a>`).join('')}</div>
    <div class="card"><div class="spread"><h2>Por tema del outline</h2><span class="muted" style="font-size:13px">Acierto de tus últimas 20 en cada código</span></div>
      <div class="grid2" style="margin-top:12px">${secs.map((s) => `<div><div class="eyebrow" style="color:${colorOf(s.code)};margin:6px 0">${s.n} · ${esc(s.title_es)} · ${s.weight}%</div><div class="topic-list">${s.codes.map((c) => { const m = mastery(c, 20), n = (C.byCode.get(c) || []).length; return `<a class="topic-row" href="#/practicar/tema/${c}" style="text-decoration:none;color:inherit">${codeChip(c)}<div><h3>${esc(codeTitle(c)[1])}</h3><small>${n} preguntas${m.n ? ` · ${pct(m.acc)} en ${m.n}` : ' · sin intentar'}</small></div><div class="bar" style="--c:${m.acc >= .9 ? 'var(--ok)' : m.acc >= .7 ? 'var(--warn)' : m.n ? 'var(--risk)' : 'var(--line2)'}"><span style="width:${m.n ? m.acc * 100 : 0}%"></span><i style="left:70%"></i></div></a>`; }).join('')}</div></div>`).join('')}</div>
    </div>
  </div></div>`;
}
