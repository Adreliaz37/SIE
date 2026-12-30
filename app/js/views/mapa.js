/* Mapa 3D: every concept, rule, law, figure and formula as a vertex, every relation as an edge, in a space laid out by
   the outline: each of the 23 codes has an anchor on a sphere (sections side by side), each unit is pulled to its code's
   anchor and to what it is linked with, and pushed away from everything else (a force layout run once, in 3D).
   Shape = kind (● concept, ■ rule, ◆ law, ▲ figure, ⬢ formula). Colour = lens: section, what you know, or kind.
   Click a vertex: its neighbours light up and its card opens. "Ruta" finds the shortest chain between two ideas;
   "Recorridos" walk the cycles (an offering, a trade, a dividend, a rep's career…) step by step. */
import { flat } from '/soft.js';
import { $, esc, fold, C, S, mastery, colorOf, codeTitle, nameOf, qStats, secOf } from '../core.js';
import { FLOWS } from '../diagrams.js';
import { showUnit } from '../drawer.js';

const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888';
const SEC_HEX = { light: ['#0e7490', '#6d28d9', '#c2410c', '#15803d'], discreet: ['#4b5563', '#57534e', '#6b7280', '#52525b'], dark: ['#4fb3c8', '#a68bf0', '#f2a541', '#3ccf7e'] };
const KIND_HEX = { concepts: '#c2570c', rules: '#b3202c', laws: '#a87a12', figures: '#0e7490', formulas: '#6d28d9' };
const REL_HEX = { regulates: '#802729', governs: '#a87a12', 'part-of': '#1b6d84', 'type-of': '#6c4bcf', opposes: '#c62828', replaces: '#c2410c', requires: '#0e7490', protects: '#15803d', calculates: '#7c3aed', related: '#94a3b8', 'example-of': '#64748b' };
const REL_ES = { regulates: 'regula', governs: 'rige', 'part-of': 'parte de', 'type-of': 'tipo de', opposes: 'opuesto', replaces: 'reemplaza', requires: 'requiere', protects: 'protege', calculates: 'cálculo', related: 'relacionado', 'example-of': 'ejemplo' };
const SHAPE = { concepts: 'circle', rules: 'square', laws: 'diamond', figures: 'triangle', formulas: 'hex' };
let LAYOUT = null; // computed once per page load

function graph() {
  const nodes = [], idx = new Map();
  for (const k of ['concepts', 'rules', 'laws', 'figures', 'formulas']) for (const u of C.data[k]) if (u.code && !idx.has(u.id)) { idx.set(u.id, nodes.length); nodes.push({ id: u.id, u, kind: k, code: u.code, deg: 0 }); }
  const edges = [];
  for (const r of C.data.relations) { const a = idx.get(r.from), b = idx.get(r.to); if (a == null || b == null) continue; edges.push({ a, b, type: r.type }); nodes[a].deg++; nodes[b].deg++; }
  return { nodes, edges, idx };
}

function anchors() {
  const codes = C.data.sections.flatMap((s) => s.codes), n = codes.length, A = {};
  codes.forEach((c, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = i * 2.39996; A[c] = { x: Math.cos(th) * r * 520, y: y * 420, z: Math.sin(th) * r * 520 }; });
  return A;
}

function layout(G) {
  if (LAYOUT && LAYOUT.n === G.nodes.length) return LAYOUT;
  const A = anchors(), N = G.nodes.length;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const P = G.nodes.map((n) => { const a = A[n.code] || { x: 0, y: 0, z: 0 }; return { x: a.x + rnd() * 120, y: a.y + rnd() * 120, z: a.z + rnd() * 120, vx: 0, vy: 0, vz: 0 }; });
  for (let it = 0; it < 220; it++) {
    const t = 1 - it / 220;
    for (let i = 0; i < N; i++) {
      const p = P[i];
      for (let j = i + 1; j < N; j++) {
        const q = P[j]; let dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; let d2 = dx * dx + dy * dy + dz * dz + 0.01;
        if (d2 > 90000) continue;
        const f = 2200 / d2; dx *= f; dy *= f; dz *= f;
        p.vx += dx; p.vy += dy; p.vz += dz; q.vx -= dx; q.vy -= dy; q.vz -= dz;
      }
    }
    for (const e of G.edges) { const p = P[e.a], q = P[e.b]; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01; const f = (d - 60) * 0.012; p.vx += dx / d * f * d * 0.02; p.vy += dy / d * f * d * 0.02; p.vz += dz / d * f * d * 0.02; q.vx -= dx / d * f * d * 0.02; q.vy -= dy / d * f * d * 0.02; q.vz -= dz / d * f * d * 0.02; }
    for (let i = 0; i < N; i++) { const p = P[i], a = A[G.nodes[i].code]; p.vx += (a.x - p.x) * 0.035; p.vy += (a.y - p.y) * 0.035; p.vz += (a.z - p.z) * 0.035; const k = 0.5 * t + 0.05; const sp = Math.hypot(p.vx, p.vy, p.vz), max = 30 * t + 2; const s = sp > max ? max / sp : 1; p.x += p.vx * k * s; p.y += p.vy * k * s; p.z += p.vz * k * s; p.vx *= 0.5; p.vy *= 0.5; p.vz *= 0.5; }
  }
  LAYOUT = { n: N, P, A };
  return LAYOUT;
}

function markTex(shape, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = color; x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 9; x.beginPath();
  if (shape === 'circle') x.arc(64, 64, 46, 0, Math.PI * 2);
  else if (shape === 'square') x.rect(22, 22, 84, 84);
  else if (shape === 'diamond') { x.moveTo(64, 12); x.lineTo(116, 64); x.lineTo(64, 116); x.lineTo(12, 64); x.closePath(); }
  else if (shape === 'triangle') { x.moveTo(64, 14); x.lineTo(114, 106); x.lineTo(14, 106); x.closePath(); }
  else { for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; x.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); } x.closePath(); }
  x.fill(); x.stroke();
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipMapLinearFilter; return t;
}
function labelTex(text, big, ink, halo) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), fs = big ? 44 : 30;
  x.font = `${big ? 700 : 600} ${fs}px Inter, sans-serif`;
  const w = Math.ceil(x.measureText(text).width) + 24; c.width = w; c.height = fs + 22;
  x.font = `${big ? 700 : 600} ${fs}px Inter, sans-serif`; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = halo; x.lineJoin = 'round'; x.strokeText(text, 12, c.height / 2); x.fillStyle = ink; x.fillText(text, 12, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return { t, w: c.width, h: c.height };
}

let noGL = false; // the browser lost WebGL once: from then on the plain canvas
export function render(main, name, args) {
  if (!window.THREE) { main.innerHTML = '<div class="view"><div class="empty">No se pudo cargar el mapa. Recarga la página.</div></div>'; return; }
  const G = graph(), L = layout(G), P = L.P;
  const theme = document.documentElement.dataset.theme || 'light';
  const SEC = SEC_HEX[theme] || SEC_HEX.light;
  const st = qStats();
  const masteryOf = (n) => { const qs = C.qByConcept.get(n.id) || []; const seen = qs.filter((q) => st.has(q.id)); if (seen.length) return seen.filter((q) => st.get(q.id).lastOk).length / seen.length; const m = mastery(n.code, 20); return m.n ? m.acc : null; };
  let lens = 'seccion', sel = null, rotate = true, secOn = new Set([1, 2, 3, 4]), pathIds = null;

  main.innerHTML = `<div class="mapview" id="mv"><canvas id="gl"></canvas><div id="tip" hidden></div>
    <div class="mapui">
      <div class="panel"><div class="spread"><b style="font-family:var(--display)">El SIE en 3D</b><span class="muted mono" style="font-size:11px">${G.nodes.length} · ${G.edges.length}</span></div>
        <input class="field" id="mq" placeholder="Buscar un concepto, regla, cifra…" style="margin-top:8px"><div class="mres" id="mres"></div>
        <div class="seg" style="margin-top:8px">${[['seccion', 'Sección'], ['dominio', 'Lo que sé'], ['tipo', 'Tipo']].map(([k, l]) => `<button data-lens="${k}" aria-pressed="${k === lens}">${l}</button>`).join('')}</div>
        <div class="row" style="margin-top:8px">${C.data.sections.map((s) => `<button class="chip on" data-sec="${s.n}" style="border-color:${SEC[s.n - 1]}"><span class="dot" style="--c:${SEC[s.n - 1]}"></span>${s.n}</button>`).join('')}<button class="chip" id="rot">⟳ Girar</button></div>
      </div>
      <div class="panel scroll" id="side2">
        <details${innerWidth > 760 ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">Ruta entre dos ideas</summary><div class="pathbox" style="margin-top:8px"><input class="field" id="pa" placeholder="Desde (p. ej. SEC)" list="dl"><input class="field" id="pb" placeholder="Hasta (p. ej. churning)" list="dl"><button class="btn sm primary" id="pgo">Trazar ruta</button><div id="pout"></div></div></details>
        <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Recorridos: qué va después de qué</summary><div style="display:grid;gap:6px;margin-top:8px">${FLOWS.map((f) => `<button class="chip" style="justify-content:flex-start" data-flow="${f.id}">↻ ${esc(f.title)}</button>`).join('')}</div><div id="fout" style="margin-top:8px;font-size:13px"></div></details>
        <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Leyenda</summary><div class="keys" style="margin-top:8px">${[['●', 'Concepto'], ['■', 'Regla'], ['◆', 'Ley'], ['▲', 'Cifra'], ['⬢', 'Fórmula']].map(([s, l]) => `<span><b>${s}</b>${l}</span>`).join('')}${Object.entries(REL_ES).map(([k, l]) => `<span><i style="width:14px;height:3px;background:${REL_HEX[k]};display:inline-block"></i>${l}</span>`).join('')}</div><p class="muted" style="font-size:12px;margin-top:6px" id="lensnote"></p></details>
      </div>
    </div>
    <datalist id="dl">${G.nodes.map((n) => `<option value="${esc(nameOf(n.u))}">`).join('')}</datalist>
    <div class="maphint">Arrastra para girar · pellizca o usa la rueda para acercar · toca un punto</div></div>`;
  const mv = $('#mv'), canvas = $('#gl');

  let renderer, again = null;
  try { if (noGL) throw 0; renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { renderer = flat(THREE, canvas); /* no WebGL: the same map on a plain canvas */ }
  renderer.setPixelRatio(Math.min(2, (devicePixelRatio || 1) * (mv.getBoundingClientRect().width / mv.clientWidth || 1)));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(css('--bg')); scene.fog = new THREE.FogExp2(css('--bg'), 0.00045);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 8000); camera.position.set(0, 160, 1500);
  const controls = new THREE.OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches; controls.autoRotateSpeed = 0.35; controls.minDistance = 120; controls.maxDistance = 3200;
  const ink = css('--ink'), halo = css('--bg');

  const MARK = {};
  const colorOfNode = (n) => {
    if (lens === 'tipo') return KIND_HEX[n.kind];
    if (lens === 'dominio') { const m = masteryOf(n); if (m == null) return theme === 'dark' ? '#3a4a5c' : '#b8bec6'; return m >= 0.9 ? '#15803d' : m >= 0.7 ? '#ca8a04' : '#c62828'; }
    return SEC[secOf(n.code) - 1] || '#555';
  };
  const tex = (n) => { const key = SHAPE[n.kind] + colorOfNode(n); return MARK[key] ||= markTex(SHAPE[n.kind], colorOfNode(n)); };
  const sizeOf = (n) => 7 + Math.min(16, Math.sqrt(n.deg) * 3.2) + (n.kind === 'laws' ? 5 : 0);
  const sprites = G.nodes.map((n, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(n), transparent: true, depthWrite: false })); const s = sizeOf(n); m.scale.setScalar(s * 2); m.position.set(P[i].x, P[i].y, P[i].z); m.userData = { i, s }; scene.add(m); return m; });

  // edges
  const eg = new THREE.BufferGeometry(), pos = new Float32Array(G.edges.length * 6), col = new Float32Array(G.edges.length * 6);
  G.edges.forEach((e, k) => { const a = P[e.a], b = P[e.b]; pos.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6); const c = new THREE.Color(REL_HEX[e.type] || '#94a3b8'); col.set([c.r, c.g, c.b, c.r, c.g, c.b], k * 6); });
  eg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); eg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: theme === 'dark' ? 0.45 : 0.38, depthWrite: false });
  scene.add(new THREE.LineSegments(eg, lineMat));
  // sparks: each one runs along an edge and jumps to another; with something selected, only along its own edges
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, SP = calm ? [] : Array.from({ length: 170 }, () => ({ e: 0, t: 1, v: 0 })), sg = new THREE.BufferGeometry(), sp3 = new Float32Array(SP.length * 3);
  sg.setAttribute('position', new THREE.BufferAttribute(sp3, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: new THREE.Color(theme === 'dark' ? '#ffd27a' : '#e2570f'), size: 17, transparent: true, depthWrite: false, blending: theme === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending })); sparks.frustumCulled = false; scene.add(sparks);
  let live = G.edges;
  const run = () => { SP.forEach((s, i) => { s.t += s.v; if (s.t >= 1 || !s.e) { s.e = live[Math.floor(Math.random() * live.length)]; s.t = Math.random() * 0.3; s.v = 0.006 + Math.random() * 0.012; } if (!s.e) return; const a = P[s.e.a], b = P[s.e.b]; sp3[i * 3] = a.x + (b.x - a.x) * s.t; sp3[i * 3 + 1] = a.y + (b.y - a.y) * s.t; sp3[i * 3 + 2] = a.z + (b.z - a.z) * s.t; }); sg.attributes.position.needsUpdate = true; };
  // highlighted edges (selection / route)
  const hg = new THREE.BufferGeometry(); const hl = new THREE.LineSegments(hg, new THREE.LineBasicMaterial({ color: new THREE.Color(css('--brand')), transparent: true, opacity: 0.95, depthTest: false })); hl.renderOrder = 5; scene.add(hl);

  // code labels at the anchors + labels of the most connected vertices
  const labels = [];
  const addLabel = (text, p, big, color) => { const T = labelTex(text, big, color || ink, halo); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.t, transparent: true, depthWrite: false, depthTest: false })); const k = big ? 0.55 : 0.42; s.scale.set(T.w * k, T.h * k, 1); s.position.set(p.x, p.y + (big ? 0 : 18), p.z); s.renderOrder = 10; scene.add(s); labels.push(s); return s; };
  for (const [code, a] of Object.entries(L.A)) addLabel(`${code} ${codeTitle(code)[1]}`, { x: a.x * 1.28, y: a.y * 1.28, z: a.z * 1.28 }, true, SEC[secOf(code) - 1]);
  const nodeLabels = new Map();
  const ensureLabel = (i) => { if (!nodeLabels.has(i)) nodeLabels.set(i, addLabel(nameOf(G.nodes[i].u).slice(0, 38), P[i], false)); return nodeLabels.get(i); };
  G.nodes.map((n, i) => [n.deg, i]).sort((a, b) => b[0] - a[0]).slice(0, 45).forEach(([, i]) => ensureLabel(i));
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.18, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(css('--ink')), transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide })); ring.renderOrder = 9; scene.add(ring);

  const neighbors = (i) => { const s = new Set([i]); for (const e of G.edges) { if (e.a === i) s.add(e.b); if (e.b === i) s.add(e.a); } return s; };
  function paint() {
    const focus = pathIds ? new Set(pathIds) : sel != null ? neighbors(sel) : null;
    G.nodes.forEach((n, i) => {
      const sp = sprites[i], vis = secOn.has(secOf(n.code));
      sp.visible = vis; sp.material.map = tex(n); sp.material.needsUpdate = true;
      sp.material.opacity = !focus ? 1 : focus.has(i) ? 1 : 0.12;
      const lb = nodeLabels.get(i); if (lb) lb.visible = vis && (!focus || focus.has(i));
    });
    if (focus) focus.forEach((i) => ensureLabel(i).visible = true);
    live = G.edges.filter((e) => secOn.has(secOf(G.nodes[e.a].code)) && secOn.has(secOf(G.nodes[e.b].code)) && (!focus || (pathIds ? focus.has(e.a) && focus.has(e.b) : e.a === sel || e.b === sel))); SP.forEach((s) => (s.e = 0)); sparks.visible = !!live.length;
    lineMat.opacity = focus ? 0.08 : theme === 'dark' ? 0.45 : 0.38;
    const hp = [];
    if (pathIds) for (let k = 0; k < pathIds.length - 1; k++) { const a = P[pathIds[k]], b = P[pathIds[k + 1]]; hp.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    else if (sel != null) for (const e of G.edges) if (e.a === sel || e.b === sel) { const a = P[e.a], b = P[e.b]; hp.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
    $('#lensnote').textContent = lens === 'dominio' ? 'Verde: 90% o más. Ámbar: casi. Rojo: repásalo. Gris: sin preguntas respondidas.' : lens === 'tipo' ? 'Color por tipo de unidad.' : 'Color por sección del examen.';
  }
  function focusOn(i, fly = true) {
    sel = i; pathIds = null; paint();
    const p = P[i];
    ring.position.set(p.x, p.y, p.z); ring.material.opacity = 0.9; ring.scale.setScalar(sprites[i].userData.s * 1.5);
    if (fly) flyTo(p);
    showUnit(G.nodes[i].id);
  }
  let fly = null;
  function flyTo(p, dist = 380) { const dir = camera.position.clone().sub(controls.target).normalize(); fly = { t0: performance.now(), from: controls.target.clone(), to: new THREE.Vector3(p.x, p.y, p.z), cf: camera.position.clone(), ct: new THREE.Vector3(p.x, p.y, p.z).add(dir.multiplyScalar(dist)) }; rotate = false; controls.autoRotate = false; $('#rot').classList.remove('on'); }

  // interaction
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
  const pickAt = (ev) => { const r = canvas.getBoundingClientRect(); mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1; ray.setFromCamera(mouse, camera); const hit = ray.intersectObjects(sprites.filter((s) => s.visible && s.material.opacity > 0.5))[0]; return hit ? hit.object.userData.i : null; };
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; const i = pickAt(e); if (i != null) focusOn(i, false); else { sel = null; pathIds = null; ring.material.opacity = 0; paint(); } });
  canvas.addEventListener('dblclick', (e) => { const i = pickAt(e); if (i != null) focusOn(i, true); });
  const tip = $('#tip');
  canvas.addEventListener('pointermove', (e) => { const i = pickAt(e); if (i == null) { tip.hidden = true; canvas.style.cursor = ''; return; } const n = G.nodes[i]; canvas.style.cursor = 'pointer'; tip.hidden = false; tip.innerHTML = `<b>${esc(nameOf(n.u))}</b><br><span class="muted">${esc(n.code)} · ${n.deg} conexiones</span>`; const r = mv.getBoundingClientRect(); const z = r.width / mv.clientWidth || 1; tip.style.left = (e.clientX - r.left) / z + 14 + 'px'; tip.style.top = (e.clientY - r.top) / z + 10 + 'px'; });

  // panel
  const findNode = (q) => { const f = fold(q).trim(); if (!f) return null; let best = null, bs = 0; G.nodes.forEach((n, i) => { const t = fold(nameOf(n.u)); const s = t === f ? 3 : t.startsWith(f) ? 2 : t.includes(f) ? 1 : 0; if (s > bs || (s === bs && s && n.deg > G.nodes[best].deg)) { bs = s; best = i; } }); return bs ? best : null; };
  $('#mq').oninput = () => { const f = fold($('#mq').value).trim(); $('#mres').innerHTML = !f ? '' : G.nodes.map((n, i) => [n, i]).filter(([n]) => fold(nameOf(n.u)).includes(f)).slice(0, 12).map(([n, i]) => `<button data-i="${i}"><span class="dot" style="--c:${SEC[secOf(n.code) - 1]}"></span>${esc(nameOf(n.u))} <span class="muted" style="font-size:11px">${esc(n.code)}</span></button>`).join(''); $('#mres').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { focusOn(Number(b.dataset.i)); $('#mres').innerHTML = ''; })); };
  mv.querySelectorAll('[data-lens]').forEach((b) => (b.onclick = () => { lens = b.dataset.lens; mv.querySelectorAll('[data-lens]').forEach((x) => x.setAttribute('aria-pressed', x === b)); paint(); }));
  mv.querySelectorAll('[data-sec]').forEach((b) => (b.onclick = () => { const s = Number(b.dataset.sec); if (secOn.has(s)) secOn.delete(s); else secOn.add(s); b.classList.toggle('on'); paint(); }));
  $('#rot').classList.add('on'); $('#rot').onclick = () => { rotate = !rotate; controls.autoRotate = rotate; $('#rot').classList.toggle('on', rotate); };
  $('#pgo').onclick = () => {
    const a = findNode($('#pa').value), b = findNode($('#pb').value), out = $('#pout');
    if (a == null || b == null) { out.innerHTML = '<p class="muted">No encontré uno de los dos.</p>'; return; }
    const adj = G.nodes.map(() => []); G.edges.forEach((e) => { adj[e.a].push(e.b); adj[e.b].push(e.a); });
    const prev = new Map([[a, -1]]), qu = [a];
    while (qu.length) { const x = qu.shift(); if (x === b) break; for (const y of adj[x]) if (!prev.has(y)) { prev.set(y, x); qu.push(y); } }
    if (!prev.has(b)) { out.innerHTML = '<p class="muted">No hay una cadena entre esos dos todavía.</p>'; return; }
    const path = []; for (let x = b; x !== -1; x = prev.get(x)) path.unshift(x);
    pathIds = path; sel = null; paint(); flyTo(P[path[Math.floor(path.length / 2)]], 700);
    out.innerHTML = `<ol>${path.map((i) => `<li><a href="#" data-pi="${i}">${esc(nameOf(G.nodes[i].u))}</a></li>`).join('')}</ol><p class="muted">${path.length - 1} paso(s).</p>`;
    out.querySelectorAll('[data-pi]').forEach((l) => (l.onclick = (e) => { e.preventDefault(); showUnit(G.nodes[Number(l.dataset.pi)].id); }));
  };
  mv.querySelectorAll('[data-flow]').forEach((b) => (b.onclick = () => {
    const f = FLOWS.find((x) => x.id === b.dataset.flow), ids = f.steps.map((s) => (s[2] ? G.idx.get(s[2]) : null));
    const present = ids.filter((x) => x != null);
    $('#fout').innerHTML = `<ol style="padding-left:18px;margin:0;display:grid;gap:4px">${f.steps.map((s, k) => `<li${ids[k] != null ? ` data-fi="${ids[k]}" style="cursor:pointer"` : ''}><b>${esc(s[0])}</b>${ids[k] != null ? ' ◆' : ''}<br><span class="muted">${esc(s[1])}</span></li>`).join('')}</ol>`;
    $('#fout').querySelectorAll('[data-fi]').forEach((li) => (li.onclick = () => focusOn(Number(li.dataset.fi))));
    if (present.length) { pathIds = present; sel = null; paint(); let k = 0; const step = () => { if (k >= present.length || pathIds !== present) return; const p = P[present[k]]; ring.position.set(p.x, p.y, p.z); ring.material.opacity = 0.9; ring.scale.setScalar(sprites[present[k]].userData.s * 1.6); flyTo(p, 520); k++; setTimeout(step, 1600); }; step(); }
  }));

  // render loop
  let raf, alive = true;
  const size = () => { const w = mv.clientWidth, h = mv.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; const side = w > 900 ? 280 : 0; camera.setViewOffset(w, h, -side / 2, 0, w, h); /* centered in what the panel leaves free */ camera.updateProjectionMatrix(); };
  size(); const ro = new ResizeObserver(size); ro.observe(mv);
  let last = 0;
  const loop = (t) => {
    if (!alive) return;
    if (renderer.soft && t - last < 38) { raf = requestAnimationFrame(loop); return; }
    last = t;
    if (fly) { const k = Math.min(1, (t - fly.t0) / 900), e = 1 - Math.pow(1 - k, 3); controls.target.lerpVectors(fly.from, fly.to, e); camera.position.lerpVectors(fly.cf, fly.ct, e); if (k >= 1) fly = null; }
    run(); controls.update(); ring.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera); raf = requestAnimationFrame(loop);
  };
  const stop = () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); };
  if (!renderer.soft) canvas.addEventListener('webglcontextlost', () => { if (!alive) return; noGL = true; stop(); again = render(main, name, args); });
  paint(); raf = requestAnimationFrame(loop);
  // #/mapa/<id> or #/mapa/code:<code>
  const arg = args[0];
  if (arg && arg.startsWith('code:')) { const a = L.A[arg.slice(5)]; if (a) setTimeout(() => flyTo(a, 520), 200); }
  else if (arg && G.idx.has(arg)) setTimeout(() => focusOn(G.idx.get(arg)), 200);
  return () => (again ? again() : stop());
}
