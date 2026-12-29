/* The phoenix: 24 feathers, one for each concept of the calendar. A feather is dim until its concept is mastered; then it
   burns. The connectors join concepts that the syllabus relates. Drawn with three.js (window.THREE, loaded here if missing).
     const fx = await phoenix(el, { nodes:[{id,title,week,lit}], links:[[i,j]], now, labels, pick, onPick, shift })
     fx.select(i) · fx.light(i) · fx.stop()
   Weeks: 1 tail, 2 left wing, 3 right wing, 4 chest, 5 head. */
import { fire } from './soft.js';
const GROUPS = [4, 5, 6, 5, 4], MAX = 24;
const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const mix = (a, b, t) => a + (b - a) * t;
const bez = (P, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [0, 1, 2].map((k) => a * P[0][k] + b * P[1][k] + c * P[2][k] + d * P[3][k]); };
const HEAT = [[1, .95, .74], [1, .76, .3], [1, .42, .12], [.82, .1, .13], [.42, .05, .2]];
const heat = (h) => { const x = Math.min(3.999, Math.max(0, h * 4)), i = Math.floor(x); return HEAT[i].map((c, k) => mix(c, HEAT[i + 1][k], x - i)); };

// the same breath moves points, shafts, connectors and concepts: here for the shader, below for the labels
const SWAY = `vec3 sway(vec3 p,float t){float a=max(abs(p.x)-.25,0.);p.y+=sin(t*1.05-a*.55)*.13*a;p.z+=cos(t*1.05-a*.5)*.14*a;float b=max(-.7-p.y,0.);p.x+=sin(t*.8+b*1.3)*.09*b;p.z+=cos(t*.65+b)*.1*b;return p;}`;
const sway = ([x, y, z], t) => { const a = Math.max(Math.abs(x) - .25, 0); y += Math.sin(t * 1.05 - a * .55) * .13 * a; z += Math.cos(t * 1.05 - a * .5) * .14 * a; const b = Math.max(-.7 - y, 0); return [x + Math.sin(t * .8 + b * 1.3) * .09 * b, y, z + Math.cos(t * .65 + b) * .1 * b]; };

function shape() {
  const at = [], feathers = []; // where each concept sits; every feather: curve, width, concept, heat range
  const bone = (t) => bez([[.22, .55, .1], [.95, 1.25, .1], [1.75, 1.85, -.1], [2.75, 1.95, -.45]], t);
  const wing = (side, first, n) => {
    const F = 17;
    for (let f = 0; f < F; f++) {
      const k = f / (F - 1), b = bone(.06 + k * .94), an = mix(-1.75, .42, Math.pow(k, 1.25)), L = mix(.95, 2.35, Math.pow(k, .8)) * (f % 2 ? .93 : 1), c = Math.min(n - 1, Math.floor(k * n));
      const dx = Math.cos(an) * L, dy = Math.sin(an) * L, lift = .34 * L * k;
      const P = [b, [b[0] + dx * .3, b[1] + dy * .3 + lift * .1, b[2] - .05], [b[0] + dx * .72, b[1] + dy * .72 - lift * .25, b[2] - .2], [b[0] + dx, b[1] + dy + lift, b[2] - .42 * L * .5]].map(([x, y, z]) => [x * side, y, z]);
      feathers.push({ P, w: .085 + .05 * k, c: first + c, h0: .12, h1: .86, n: 130 });
      if (f === Math.round((c + .5) / n * (F - 1))) at[first + c] = bez(P, .62);
      if (f % 2 === 0) feathers.push({ P: P.map((p, i) => i ? [mix(P[0][0], p[0], .48), mix(P[0][1], p[1], .48), p[2] + .1] : [p[0], p[1], p[2] + .08]), w: .09, c: first + c, h0: .02, h1: .48, n: 70 });
    }
    feathers.push({ P: [0, .34, .67, 1].map(bone).map(([x, y, z]) => [x * side, y, z + .06]), w: .06, c: -1, h0: 0, h1: .35, n: 240 });
  };
  for (let i = 0; i < 8; i++) { // the tail: long plumes that curl at the end
    const s = (i - 3.5) / 3.5, L = 2.75 - Math.abs(s) * .7, c = Math.floor(i / 2), y0 = -.75;
    const P = [[s * .1, y0, 0], [s * .35, y0 - L * .35, .2], [s * 1.5, y0 - L * .62, -.1], [s * 1.75 + Math.sign(s) * .25, y0 - L, -.35 + Math.abs(s) * .5]];
    feathers.push({ P, w: .1, c, h0: .15, h1: .95, n: 190 });
    if (i === [0, 3, 4, 7][c]) at[c] = bez(P, [.68, .82, .6, .74][c]);
  }
  wing(-1, 4, 5); wing(1, 9, 6);
  at.push([0, -.42, .34], [-.2, -.02, .44], [.22, .1, .44], [-.12, .44, .42], [.14, .68, .34]);
  at.push([.03, 1.05, .22], [.1, 1.46, .2], [-.24, 1.86, -.02], [.06, 2.02, -.02]);
  for (const [x, y, c] of [[-.52, 1.92, 22], [-.3, 2.12, 22], [-.02, 2.24, 23], [.24, 2.2, 23]]) feathers.push({ P: [[.1, 1.5, .12], [.02 + x * .1, 1.66, .06], [x * .7, y - .22, 0], [x, y, -.08]], w: .028, c, h0: 0, h1: .6, n: 46 });
  return { at, feathers };
}

function cloud() {
  const { at, feathers } = shape(), pos = [], col = [], size = [], id = [], lp = [], lc = [], lt = [], li = [];
  const put = (p, h, s, c) => { pos.push(...p); col.push(...heat(h)); size.push(s); id.push(c); };
  feathers.forEach((f, k) => {
    for (let i = 0; i < f.n; i++) {
      const t = Math.pow(rnd(), .8), p = bez(f.P, t), w = f.w * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) + .008, a = rnd() * 6.283, r = Math.sqrt(rnd()) * w;
      put([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] + (rnd() - .5) * w], mix(f.h0, f.h1, t) + (rnd() - .5) * .12, mix(1.5, .75, t) * (.6 + rnd() * .7), f.c);
    }
    for (let i = 0; i < 22; i++) for (const t of [i / 22, (i + 1) / 22]) { lp.push(...bez(f.P, t)); lc.push(...heat(mix(f.h0, f.h1, t))); lt.push(t + (k * .37) % 1); li.push(f.c); }
  });
  const near = (p) => { let b = 15, d = 9; for (let i = 15; i < MAX; i++) { const e = Math.hypot(p[0] - at[i][0], p[1] - at[i][1]); if (e < d) { d = e; b = i; } } return b; };
  for (let i = 0; i < 3200; i++) { // chest, neck, head and beak
    const t = rnd(), a = rnd() * 6.283, y = mix(-.95, 1.55, t), w = t < .62 ? .4 * Math.sin(Math.PI * (t / .62 * .82 + .14)) : mix(.13, .1, (t - .62) / .38) + (t > .9 ? .05 : 0), x0 = t > .62 ? .1 * (t - .62) / .38 : 0;
    const p = [x0 + Math.cos(a) * w * (.75 + rnd() * .25), y, Math.sin(a) * w * .85 + .08]; put(p, .04 + rnd() * .5, .9 + rnd() * .8, near(p));
  }
  for (let i = 0; i < 90; i++) { const t = rnd(), w = (1 - t) * .06; put([.2 + t * .27, 1.5 - t * t * .1 + (rnd() - .5) * w * 2, .16 + (rnd() - .5) * w], .03, .8, 21); }
  return { at, pos, col, size, id, lp, lc, lt, li };
}

export async function phoenix(el, { nodes = [], links = [], now = -1, labels = false, pick = false, onPick, shift = 0, zoom = 1 } = {}) {
  try { if (!window.THREE) await load('/vendor/three.min.js'); } catch { return null; }
  const T = window.THREE, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!el.isConnected) return null;
  let gl, cv, seenOnce = false, gone = false;
  const over = document.createElement('div'); over.className = 'fx-labels'; el.append(over);
  const G = cloud(), scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .1, 60), bird = new T.Group(); scene.add(bird);
  const lit = new Float32Array(MAX).fill(.12); nodes.forEach((n, i) => { if (i < MAX) lit[i] = Math.max(.12, n.lit || 0); });
  const U = { t: { value: 0 }, px: { value: 1 }, lit: { value: lit }, sel: { value: -1 } };
  const buf = (o) => { const g = new T.BufferGeometry(); for (const [k, [a, n]] of Object.entries(o)) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; };
  const mat = (vertexShader, fragmentShader) => new T.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending });
  const HEAD = `uniform float t;uniform float px;uniform float sel;uniform float lit[${MAX}];${SWAY}float fire(float i){return i<-.5?.55:lit[int(i+.5)];}`;
  const add = (o) => { o.frustumCulled = false; bird.add(o); return o; };
  // the feathers
  add(new T.Points(buf({ position: [G.pos, 3], tint: [G.col, 3], size: [G.size, 1], who: [G.id, 1] }), mat(`${HEAD}attribute vec3 tint;attribute float size;attribute float who;varying vec4 c;void main(){float f=fire(who);vec4 m=modelViewMatrix*vec4(sway(position,t),1.);gl_Position=projectionMatrix*m;float k=.8+.2*sin(t*3.+position.x*9.+position.y*7.);gl_PointSize=size*px*(.044+.024*f)/-m.z*k;c=vec4(tint*mix(.8,1.25,f),mix(.62,.98,f)*k);}`,
    'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);gl_FragColor=vec4(c.rgb,c.a*a*a);}')));
  add(new T.LineSegments(buf({ position: [G.lp, 3], tint: [G.lc, 3], along: [G.lt, 1], who: [G.li, 1] }), mat(`${HEAD}attribute vec3 tint;attribute float along;attribute float who;varying vec4 c;void main(){float f=fire(who);gl_Position=projectionMatrix*modelViewMatrix*vec4(sway(position,t),1.);float p=fract(along-t*.16);c=vec4(tint,.1+.3*f+.7*smoothstep(.9,1.,p)*(.35+f));}`,
    'varying vec4 c;void main(){gl_FragColor=c;}')));
  // the connectors: an arc towards the viewer, with a spark that travels along it
  const ep = [], ea = [], eb = [], ec = [];
  links.forEach(([a, b], k) => {
    const A = G.at[a], B = G.at[b]; if (!A || !B) return;
    const d = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + d * .1, (A[2] + B[2]) / 2 + d * .42 + .15];
    const on = (t) => [0, 1, 2].map((i) => (1 - t) * (1 - t) * A[i] + 2 * t * (1 - t) * M[i] + t * t * B[i]);
    for (let i = 0; i < 26; i++) for (const t of [i / 26, (i + 1) / 26]) { ep.push(...on(t)); ea.push(t); eb.push(k * .618 % 1); ec.push(a, b); }
  });
  if (ep.length) add(new T.LineSegments(buf({ position: [ep, 3], along: [ea, 1], turn: [eb, 1], ends: [ec, 2] }), mat(`${HEAD}attribute float along;attribute float turn;attribute vec2 ends;varying vec4 c;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(sway(position,t),1.);float mine=sel<-.5?.0:(abs(ends.x-sel)<.5||abs(ends.y-sel)<.5?1.:-1.);float s=smoothstep(.12,0.,abs(fract(t*.13+turn)*1.3-.15-along));float base=mine>.5?.95:mine<-.5?.05:.2;c=vec4(mix(vec3(.45,.8,1.),vec3(1.,.93,.7),max(s,max(mine,0.)*.6)),base+s*(mine<-.5?.1:.8));}`,
    'varying vec4 c;void main(){gl_FragColor=c;}')));
  // embers
  const E = 240, bp = [], bs = []; for (let i = 0; i < E; i++) { bp.push((rnd() - .5) * 8, rnd(), (rnd() - .5) * 3.4); bs.push(rnd()); }
  add(new T.Points(buf({ position: [bp, 3], seed: [bs, 1] }), mat(`${HEAD}attribute float seed;varying vec4 c;void main(){float k=fract(position.y+t*(.02+.035*seed));vec3 p=vec3(position.x+sin(t*.5+seed*40.)*.25,-3.7+k*7.4,position.z);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.014+.028*seed)/-m.z;c=vec4(1.,.45+.35*seed,.15,sin(k*3.1416)*.75*(.55+.45*sin(t*4.+seed*60.)));}`,
    'varying vec4 c;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(c.rgb,c.a*a);}')));
  // the concepts
  const np = [], ni = []; nodes.slice(0, MAX).forEach((n, i) => { np.push(...G.at[i]); ni.push(i); });
  const NOW = `float now=${Number(now).toFixed(1)};`;
  if (np.length) add(new T.Points(buf({ position: [np, 3], who: [ni, 1] }), mat(`${HEAD}attribute float who;varying float f;varying float hot;void main(){${NOW}f=lit[int(who+.5)];hot=abs(who-sel)<.5?1.:abs(who-now)<.5?.6+.4*sin(t*3.):0.;vec4 m=modelViewMatrix*vec4(sway(position,t),1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.13+.07*f+.13*hot)/-m.z;}`,
    'varying float f;varying float hot;void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.34,.24,d);float ring=smoothstep(.1,0.,abs(d-.62))*(.25+hot);float glow=pow(max(0.,1.-d),2.2)*(.4+f+hot);vec3 k=mix(vec3(1.,.62,.32),vec3(1.,.96,.78),max(f,hot));gl_FragColor=vec4(k,core*(.6+.4*max(f,hot))+ring+glow*.55);}')));

  // WebGL if the browser has it; without it, or if it fails later or draws nothing, the plain canvas of soft.js
  const soft = () => fire(T, { U, G, sway, now, ep, ea, eb, ec, bp, bs, count: Math.min(MAX, nodes.length) });
  const use = (next) => {
    gl?.dispose(); cv?.remove(); gl = next; cv = gl.domElement; cv.className = 'fx-cv'; el.prepend(cv); seenOnce = !!gl.soft;
    if (!gl.soft) cv.addEventListener('webglcontextlost', () => { if (!gone && !gl.soft) { use(soft()); size(); } });
    cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = up; cv.onpointercancel = () => { drag = null; };
  };
  const blank = () => { const c = gl.getContext(), w = c.drawingBufferWidth, h = c.drawingBufferHeight, b = new Uint8Array(w * h * 4); c.readPixels(0, 0, w, h, c.RGBA, c.UNSIGNED_BYTE, b); return !b.some((n) => n > 8); };
  const tags = labels ? nodes.slice(0, MAX).map((n) => { const s = document.createElement('span'); s.textContent = n.title; over.append(s); return { s, w: 0, h: 0 }; }) : [];
  let W = 1, H = 1, yaw = 0, pitch = 0, vy = 0, drag = null, raf = 0, seen = true, sel = -1, T0 = performance.now(), last = 0, clock = still ? 2 : 0;
  const v = new T.Vector3(), scr = [];
  const place = () => {
    nodes.slice(0, MAX).forEach((n, i) => { v.set(...sway(G.at[i], U.t.value)).applyMatrix4(bird.matrixWorld).project(cam); scr[i] = [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; });
    if (!tags.length) return;
    const near = sel < 0 ? null : new Set(links.flatMap(([a, b]) => a === sel ? [b] : b === sel ? [a] : [])), taken = [];
    const rank = (i) => i === sel ? 0 : near?.has(i) ? 1 : i === now ? 2 : 3 + (1 - lit[i]) + scr[i][2];
    for (const i of tags.map((_, k) => k).sort((a, b) => rank(a) - rank(b))) {
      const g = tags[i]; if (!g.w) { g.w = g.s.offsetWidth; g.h = g.s.offsetHeight; }
      const x = Math.min(W - g.w - 4, Math.max(4, scr[i][0] - g.w / 2)), y = scr[i][1] + 11, box = [x - 3, y - 1, x + g.w + 3, y + g.h + 1];
      const ok = (!near || i === sel || near.has(i)) && y > 0 && y + g.h < H && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      if (ok) taken.push(box);
      g.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; g.s.className = `${ok ? 'on' : ''}${i === sel ? ' sel' : i === now ? ' now' : ''}`;
    }
  };
  const draw = (ms = performance.now()) => {
    const dt = Math.min(.05, (ms - T0) / 1000); T0 = ms; if (!still) clock += dt; U.t.value = clock;
    if (!drag) { yaw += vy; vy *= .94; yaw *= .992; pitch *= .985; }
    bird.rotation.set(.06 + pitch, Math.sin(clock * .27) * .38 + yaw, Math.sin(clock * .2) * .02); bird.updateMatrixWorld(); gl.render(scene, cam);
    if (!seenOnce && W > 40 && H > 40) { seenOnce = true; if (blank()) { use(soft()); size(); return; } }
    place();
  };
  const loop = (ms) => { raf = 0; if (!seen || document.hidden) return; if (ms - last > (gl.soft ? 38 : 15)) { last = ms; draw(ms); } raf = requestAnimationFrame(loop); };
  const go = () => { if (still) draw(); else if (!raf) { T0 = performance.now(); raf = requestAnimationFrame(loop); } };
  const size = () => { // the page may be zoomed: the drawing has as many dots as the screen
    W = el.clientWidth || 1; H = el.clientHeight || 1; const dots = Math.min(2, (devicePixelRatio || 1) * (el.getBoundingClientRect().width / W || 1)); gl.setPixelRatio(dots); const r = gl.soft ? gl.ratio() : dots; gl.setSize(W, H, false); U.px.value = H * r * 1.55 * Math.min(1.35, Math.max(.8, 420 / H));
    cam.aspect = W / H; const half = Math.tan(18 * Math.PI / 180), sh = typeof shift === 'function' ? shift() : shift, wide = 1 - Math.abs(sh) * 1.1; cam.position.z = Math.max(3.35 / half, 5.5 / (half * cam.aspect * wide)) * .92 / zoom; cam.position.y = -.35; cam.setViewOffset(W, H, -sh * W, 0, W, H); cam.updateProjectionMatrix(); go(); if (still) draw();
  };
  const ro = new ResizeObserver(size); ro.observe(el);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }); io.observe(el);
  const wake = () => go(); document.addEventListener('visibilitychange', wake);
  const hit = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height; let b = -1, d = 30; scr.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; b = i; } }); return b; };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, far: 0 }; try { cv.setPointerCapture(e.pointerId); } catch { /* already released */ } };
  const move = (e) => { if (!drag) { if (pick) cv.style.cursor = hit(e) >= 0 ? 'pointer' : 'grab'; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); yaw += dx * .008; vy = dx * .002; pitch = Math.max(-.6, Math.min(.6, pitch + dy * .004)); drag.x = e.clientX; drag.y = e.clientY; if (still) draw(); };
  const up = (e) => { const tap = drag && drag.far < 8; drag = null; if (tap && pick) { const i = hit(e); api.select(i); onPick?.(i); } };
  const api = {
    select(i) { sel = i; U.sel.value = i; if (still) draw(); },
    light(i, to = 1) { const from = .12, a = performance.now(); const rise = () => { const k = Math.min(1, (performance.now() - a) / 1600); lit[i] = mix(from, to, k) + Math.sin(k * Math.PI) * 1.2; if (still) { lit[i] = to; draw(); } else if (k < 1 && cv.isConnected) requestAnimationFrame(rise); }; rise(); },
    stop() { gone = true; cancelAnimationFrame(raf); seen = false; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); bird.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); gl.dispose(); gl.forceContextLoss?.(); cv.remove(); over.remove(); },
  };
  let hard = null; try { hard = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { /* no WebGL here */ }
  use(hard || soft()); size(); el.classList.add('fx-on');
  return api;
}

export const WEEK_SIZES = GROUPS;
