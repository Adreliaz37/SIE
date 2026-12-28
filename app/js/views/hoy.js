/* Hoy: where you stand and the next best thing to do. The verdict (readiness, weighted 16/44/31/9 on the last 14 days),
   the day's goal, a short queue of actions ranked by what moves the score most, and the figure and trap of the day. */
import { esc, C, S, readiness, verdictFor, today, streak, daysTo, dueIds, mastery, codeChip, colorOf, codeTitle, dayKey, figureOn, pct, pick, fmtDate, parseDay } from '../core.js';
import { pickQuote } from '../motivation.js';
import { todayPlan } from './plan.js';
import { showUnit } from '../drawer.js';

const daySeed = () => [...dayKey()].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
const ofDay = (list, salt = 0) => list.length ? list[(daySeed() + salt) % list.length] : null;

function nextActions() {
  const out = [], due = dueIds(), plan = todayPlan();
  const act = S.mocks.find((m) => m.status === 'active');
  if (act) out.push(['⏱', 'Retoma tu simulacro', `${Object.keys(act.resp).length}/${act.qs.length} respondidas`, '#/simulacro/run', 'var(--brand)']);
  else if (plan?.kind === 'mock' && !plan.mocksDone) out.push(['⏱', 'Hoy toca simulacro completo', '80 preguntas, 105 min. Un día sí y un día no.', '#/simulacro/full', 'var(--brand)']);
  if (due.length) out.push(['↻', `${due.length} repasos pendientes`, 'Lo que fallaste vuelve justo cuando lo estás olvidando.', '#/tarjetas', 'var(--s3)']);
  const weak = C.data.sections.flatMap((s) => s.codes).map((c) => ({ c, m: mastery(c, 20) })).filter((x) => (C.byCode.get(x.c) || []).length).sort((a, b) => a.m.est * (a.m.n ? 1 : 0.9) - b.m.est * (b.m.n ? 1 : 0.9))[0];
  if (weak) out.push(['◎', `Refuerza ${weak.c} · ${codeTitle(weak.c)[1]}`, weak.m.n ? `Vas en ${pct(weak.m.acc)} en tus últimas ${weak.m.n}.` : 'Todavía no lo practicas.', `#/practicar/tema/${weak.c}`, colorOf(weak.c)]);
  const unread = C.data.topics.find((t) => !S.read[t.code]);
  if (unread) out.push(['❖', `Lee: ${unread.code} ${unread.title_es || unread.title}`, 'Lección corta en español, con esquemas y el porqué.', `#/tema/${unread.code}`, colorOf(unread.code)]);
  out.push(['✦', 'Para ti', 'Tu feed: reels, preguntas, cifras y noticias mezcladas a tu medida.', '#/parati', 'var(--gold)']);
  return out.slice(0, 5);
}

function heat() {
  const start = new Date(); start.setDate(start.getDate() - 20);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = dayKey(d), q = S.days[k]?.q || 0;
    const l = q >= 80 ? 4 : q >= 40 ? 3 : q >= 15 ? 2 : q > 0 ? 1 : 0;
    cells.push(`<i data-l="${l}" class="${k === dayKey() ? 'today' : ''} ${k === S.settings.examDate ? 'isexam' : ''}" title="${k}: ${q} preguntas"></i>`);
  }
  return `<div class="heat" style="--cols:21">${cells.join('')}</div>`;
}

export function render(main) {
  const r = readiness(), v = verdictFor(r.score), t = today(), goal = S.settings.dailyGoal, d = daysTo(S.settings.examDate), st = streak();
  const full = S.mocks.filter((m) => m.status === 'done' && m.kind === 'full');
  const fig = ofDay(C.data.figures.filter((f) => f.value)), trap = ofDay(C.data.traps, 3), reel = ofDay(C.data.reels || [], 5);
  const enough = r.n >= 40;
  main.innerHTML = `<div class="view"><div class="wrap">
    <div class="hero">
      <div class="vbox">
        <div class="eyebrow">${d > 0 ? `Faltan ${d} días · ${fmtDate(parseDay(S.settings.examDate), { day: 'numeric', month: 'long' })}` : d === 0 ? 'Hoy es el examen' : 'Examen'}</div>
        <div class="vlabel">${enough ? `Hoy sacarías <em>${Math.round(r.score * 100)}</em>. ${esc(v.text)}` : 'Empecemos a medir dónde estás.'}</div>
        <p class="lede" style="margin:0">${enough ? esc(v.more) : `Responde unas ${40 - r.n} preguntas más y la app estima tu calificación por sección, ponderada como el examen real.`}</p>
        <div class="secbars">${r.per.map((s) => `<div class="secrow" style="--c:${colorOf(s.code)}"><span class="n">${s.n}</span><div><div class="lbl"><span>${esc(s.title_es)}</span><span class="muted">${s.weight}% · ${s.scored} preg.</span></div><div class="bar" style="--c:${colorOf(s.code)}"><span style="width:${s.n ? s.est * 100 : 0}%"></span><i style="left:70%"></i></div></div><b>${s.n ? Math.round(s.est * 100) : '—'}</b></div>`).join('')}</div>
        <div class="row"><a class="btn brand lg" href="#/practicar/inteligente">Practicar ahora →</a><a class="btn lg" href="#/parati">Scroll que enseña ✦</a></div>
      </div>
      <div style="display:grid;gap:14px">
        <div class="card"><div class="row" style="gap:18px;flex-wrap:nowrap"><div class="ring" style="--p:${Math.min(100, (t.q / goal) * 100)};--c:var(--ok)"><div><b>${t.q}</b><span>de ${goal} hoy</span></div></div>
          <div style="display:grid;gap:6px"><h2>Meta del día</h2><p class="muted" style="font-size:13.5px">${t.q >= goal ? '¡Meta cumplida! Lo que sigue es ganancia.' : `${goal - t.q} preguntas para cumplir. ~${Math.ceil(((goal - t.q) * 1.3) / 5) * 5} min.`}</p><div class="row"><span class="chip">🔥 ${st} día${st === 1 ? '' : 's'} de racha</span><span class="chip">⏱ ${full.length}/${S.settings.mocksGoal} simulacros</span></div></div></div></div>
        <div class="card"><p class="quote">${esc(pickQuote(d <= 3 ? 'final' : st >= 3 ? 'streak' : 'start'))}</p></div>
        <div class="card"><div class="spread"><h3>Tus últimas 6 semanas</h3><a href="#/progreso" class="muted" style="font-size:12.5px">Progreso →</a></div><div style="margin-top:10px">${heat()}</div></div>
      </div>
    </div>
    <div class="grid2">
      <div class="card"><h2>Lo siguiente</h2><div class="next" style="margin-top:12px">${nextActions().map(([ic, h, p, href, c]) => `<a class="nextitem" href="${href}" style="--c:${c};text-decoration:none;color:inherit"><span class="ic">${ic}</span><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div><span class="muted">→</span></a>`).join('')}</div></div>
      <div style="display:grid;gap:14px">
        ${fig ? `<button class="card" data-open="${esc(fig.id)}" style="text-align:left;border-left:4px solid ${colorOf(fig.code)}"><div class="spread"><span class="eyebrow">Cifra del día</span>${codeChip(fig.code)}</div><div style="font:700 36px var(--display);color:${colorOf(fig.code)};margin:6px 0">${esc(figureOn(fig).value)}</div><p>${esc(fig.label_es)}</p>${fig.previous ? `<p class="muted" style="font-size:12.5px;margin-top:4px">Antes: ${esc(fig.previous)} (distractor típico)</p>` : ''}</button>` : ''}
        ${trap ? `<button class="card" data-open="${esc(trap.id)}" style="text-align:left;border-left:4px solid var(--warn)"><span class="eyebrow">Trampa del día</span><h3 style="margin:6px 0">⚠ ${esc(trap.title_es)}</h3><p class="muted" style="font-size:13.5px">${esc(trap.rule_es || '')}</p></button>` : ''}
        ${reel ? `<a class="card" href="#/reels/${esc(reel.id)}" style="text-decoration:none;color:inherit;border-left:4px solid var(--gold)"><span class="eyebrow">Explícamelo fácil</span><h3 style="margin:6px 0">${esc(reel.emoji || '▶')} ${esc(reel.hook)}</h3><p class="muted" style="font-size:13.5px">${esc(reel.punch)}</p></a>` : ''}
      </div>
    </div>
    <div class="grid4">
      <div class="kpi"><b>${S.answers.length}</b><span>Preguntas respondidas</span><small>de ${C.data.questions.length} en el banco</small></div>
      <div class="kpi"><b>${r.n ? Math.round((S.answers.filter((a) => a.t > Date.now() - 14 * 864e5).reduce((s, a) => s + a.ok, 0) / Math.max(1, r.n)) * 100) : '—'}%</b><span>Acierto 14 días</span><small>meta: 80%+</small></div>
      <div class="kpi"><b>${r.pace ? (r.pace / 60).toFixed(1) : '—'}</b><span>Min por pregunta</span><small>meta: 1.3 o menos</small></div>
      <div class="kpi"><b>${Math.round(r.coverage * 100)}%</b><span>Del banco visto</span><small>preguntas distintas</small></div>
    </div>
  </div></div>`;
  main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
}
