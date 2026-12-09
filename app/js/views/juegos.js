/* Juegos: short, timed, scored. Speed builds the fluency the exam needs (1.3 min per question leaves no time to
   reconstruct a definition from scratch). Each game keeps your best score. */
import { esc, C, S, save, record, shuffle, pick, LETTERS, stemHTML, codeChip, figureOn, addXP, confetti, colorOf } from '../core.js';

const GAMES = [
  ['contrarreloj', '⚡', 'Contrarreloj', '60 segundos. Cuantas puedas. Cada acierto seguido multiplica.', 'var(--brand)'],
  ['empareja', '⇄', 'Empareja', 'Seis términos, seis definiciones. Contra el reloj.', 'var(--s2)'],
  ['cifras', '#', 'La cifra correcta', 'T+1, $300, 50%, $10,000… ¿cuál es la vigente?', 'var(--s1)'],
  ['vf', '✓✗', 'Verdadero o falso', 'Una definición: ¿le corresponde a ese término? Rápido.', 'var(--s3)'],
];
const best = (g) => S.games[g]?.best || 0;
function setBest(g, score) { const cur = S.games[g] || { best: 0, plays: 0 }; cur.plays++; const nb = score > cur.best; if (nb) cur.best = score; S.games[g] = cur; addXP(Math.round(score / 2)); save(); return nb; }
const ended = (main, g, score, extra = '') => { const nb = setBest(g, score); if (nb && score > 0) confetti(); main.innerHTML = `<div class="view"><div class="game"><div class="card pad-l" style="text-align:center;display:grid;gap:10px"><div style="font-size:54px">${nb && score ? '🏆' : '⏱'}</div><h2>${score} puntos${nb && score ? ' · ¡nuevo récord!' : ''}</h2><p class="muted">Récord: ${best(g)}. ${extra}</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/juegos/${g}?r=${Date.now()}">Otra vez</a><a class="btn" href="#/juegos">Otros juegos</a></div></div></div></div>`; };

function contrarreloj(main) {
  const pool = shuffle(C.data.questions.filter((q) => (q.difficulty || 2) <= 2 && q.format !== 'scenario' && q.stem.length < 260));
  let i = 0, score = 0, combo = 0, right = 0, end = Date.now() + 60000, timer;
  const draw = () => {
    const q = pool[i % pool.length], left = Math.max(0, end - Date.now());
    main.innerHTML = `<div class="view"><div class="game"><div class="spread"><div class="gstat"><span class="chip">⚡ ${score} pts</span><span class="chip">🔥 x${1 + Math.floor(combo / 3)}</span><span class="chip">✓ ${right}</span></div><b class="mono" id="tl">${Math.ceil(left / 1000)} s</b></div><div class="timer"><span id="tb" style="width:${(left / 60000) * 100}%"></span></div>
      <div class="qcard"><div class="row">${codeChip(q.code)}</div><div class="stem" style="font-size:17px">${stemHTML(q.stem)}</div><div class="choices">${q.choices.map((c, k) => `<button class="choice" data-k="${k}"><span class="L">${LETTERS[k]}</span><span>${esc(c)}</span></button>`).join('')}</div></div></div></div>`;
    const t0 = performance.now();
    main.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      const k = Number(b.dataset.k), ok = k === q.answer;
      record(q, k, performance.now() - t0, 'game');
      if (ok) { right++; combo++; score += 10 * (1 + Math.floor(combo / 3)); } else { combo = 0; end -= 3000; }
      b.classList.add(ok ? 'right' : 'wrong');
      setTimeout(() => { i++; if (Date.now() < end) draw(); }, ok ? 180 : 650);
    }));
  };
  timer = setInterval(() => { const left = end - Date.now(); const tl = main.querySelector('#tl'), tb = main.querySelector('#tb'); if (tl) tl.textContent = Math.max(0, Math.ceil(left / 1000)) + ' s'; if (tb) tb.style.width = Math.max(0, (left / 60000) * 100) + '%'; if (left <= 0) { clearInterval(timer); ended(main, 'contrarreloj', score, `${right} correctas. Un error resta 3 segundos.`); } }, 200);
  draw();
  return () => clearInterval(timer);
}

function empareja(main) {
  const code = pick(C.data.sections.flatMap((s) => s.codes).filter((c) => C.data.concepts.filter((x) => x.code === c).length >= 6));
  const set = shuffle(C.data.concepts.filter((x) => x.code === code)).slice(0, 6);
  const terms = shuffle(set), defs = shuffle(set);
  let sel = null, done = 0, misses = 0; const t0 = Date.now();
  const short = (s) => (s.length > 130 ? s.slice(0, 127) + '…' : s);
  main.innerHTML = `<div class="view"><div class="game"><div class="spread"><div><div class="eyebrow">Empareja · ${esc(code)}</div><h2>Toca un término y luego su definición</h2></div><span class="chip" id="st">0/6</span></div>
    <div class="match"><div style="display:grid;gap:10px">${terms.map((c) => `<button class="term" data-t="${esc(c.id)}">${esc(c.term)}</button>`).join('')}</div><div style="display:grid;gap:10px">${defs.map((c) => `<button data-d="${esc(c.id)}">${esc(short(c.def_en))}</button>`).join('')}</div></div></div></div>`;
  main.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { main.querySelectorAll('[data-t]').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); sel = b.dataset.t; }));
  main.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => {
    if (!sel) return;
    if (b.dataset.d === sel) { b.classList.add('done'); main.querySelector(`[data-t="${CSS.escape(sel)}"]`).classList.add('done'); sel = null; done++; main.querySelector('#st').textContent = `${done}/6`; if (done === 6) { const secs = Math.round((Date.now() - t0) / 1000); ended(main, 'empareja', Math.max(10, 120 - secs - misses * 8), `${secs} s, ${misses} errores.`); } }
    else { misses++; b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 300); }
  }));
}

function cifras(main) {
  const figs = shuffle(C.data.figures.filter((f) => f.value && String(f.value).length < 40));
  let i = 0, score = 0, lives = 3;
  const draw = () => {
    if (lives <= 0 || i >= figs.length) return ended(main, 'cifras', score, `${i} cifras vistas.`);
    const f = figs[i], right = figureOn(f).value;
    const others = shuffle(figs.filter((x) => x.id !== f.id && x.value !== right).map((x) => x.value));
    const opts = shuffle([right, ...(f.previous ? [f.previous] : []), ...others].filter((v, k, a) => a.indexOf(v) === k).slice(0, 4));
    if (!opts.includes(right)) opts[0] = right;
    main.innerHTML = `<div class="view"><div class="game"><div class="spread"><div class="gstat"><span class="chip"># ${score}</span><span class="chip">${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}</span></div>${codeChip(f.code)}</div>
      <div class="card pad-l" style="text-align:center;display:grid;gap:14px"><div class="eyebrow">¿Cuál es la cifra vigente el día de tu examen?</div><h2 style="font-size:22px">${esc(f.label_es)}</h2>${f.rule ? `<span class="chip" style="justify-self:center">${esc(f.rule)}</span>` : ''}
      <div class="tf" style="grid-template-columns:1fr 1fr">${shuffle(opts).map((o) => `<button data-v="${esc(o)}" style="font-size:16px">${esc(o)}</button>`).join('')}</div><p id="why" class="muted"></p></div></div></div>`;
    main.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.v === right;
      main.querySelectorAll('[data-v]').forEach((x) => { x.disabled = true; if (x.dataset.v === right) x.style.borderColor = 'var(--ok)'; });
      if (ok) score += 10; else { lives--; b.style.borderColor = 'var(--risk)'; main.querySelector('#why').textContent = `Es ${right}${f.previous && b.dataset.v === f.previous ? ' (el que elegiste era el valor anterior: trampa clásica)' : ''}.`; }
      setTimeout(() => { i++; draw(); }, ok ? 450 : 1700);
    }));
  };
  draw();
}

function vf(main) {
  const cs = shuffle(C.data.concepts.filter((c) => c.def_en && c.def_en.length < 220));
  let i = 0, score = 0, streak = 0, end = Date.now() + 75000, timer;
  const draw = () => {
    const c = cs[i % cs.length], truth = Math.random() < 0.5;
    const other = truth ? c : pick(cs.filter((x) => x.code === c.code && x.id !== c.id)) || pick(cs);
    main.innerHTML = `<div class="view"><div class="game"><div class="spread"><div class="gstat"><span class="chip">${score} pts</span><span class="chip">🔥 ${streak}</span></div><b class="mono" id="tl"></b></div><div class="timer"><span id="tb"></span></div>
      <div class="card pad-l" style="display:grid;gap:12px"><div class="row">${codeChip(c.code)}</div><h2 style="font-size:24px">${esc(c.term)}</h2><p style="font-size:16px">${esc(other.def_en)}</p></div>
      <div class="tf"><button data-a="1" style="color:var(--ok)">✓ Verdadero</button><button data-a="0" style="color:var(--risk)">✗ Falso</button></div></div></div>`;
    main.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      const ok = (b.dataset.a === '1') === (other.id === c.id);
      if (ok) { streak++; score += 5 + Math.min(10, streak); } else { streak = 0; end -= 4000; }
      b.style.background = ok ? 'var(--okbg)' : 'var(--riskbg)';
      setTimeout(() => { i++; if (Date.now() < end) draw(); }, ok ? 200 : 900);
    }));
  };
  timer = setInterval(() => { const left = end - Date.now(); const tl = main.querySelector('#tl'), tb = main.querySelector('#tb'); if (tl) tl.textContent = Math.max(0, Math.ceil(left / 1000)) + ' s'; if (tb) tb.style.width = Math.max(0, (left / 75000) * 100) + '%'; if (left <= 0) { clearInterval(timer); ended(main, 'vf', score); } }, 200);
  draw();
  return () => clearInterval(timer);
}

export function render(main, name, args) {
  const g = (args[0] || '').split('?')[0];
  if (g === 'contrarreloj') return contrarreloj(main);
  if (g === 'empareja') return empareja(main);
  if (g === 'cifras') return cifras(main);
  if (g === 'vf') return vf(main);
  main.innerHTML = `<div class="view"><div class="wrap"><div class="vhead"><div><div class="eyebrow">Juegos</div><h1>Velocidad y reflejos de examen</h1><p class="lede">Juegos cortos para cuando tienes 2 minutos. Lo que entrenan: reconocer al instante términos, cifras y definiciones.</p></div></div>
    <div class="modes">${GAMES.map(([id, ic, t, d, c]) => `<a class="mode" href="#/juegos/${id}" style="--c:${c};text-decoration:none;color:inherit"><span class="ic" style="color:${c}">${ic}</span><h3>${t}</h3><p>${d}</p><span class="chip" style="justify-self:start">Récord: ${best(id)} · ${S.games[id]?.plays || 0} partidas</span></a>`).join('')}</div></div></div>`;
}
