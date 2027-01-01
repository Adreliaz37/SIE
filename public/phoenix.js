/* The phoenix: it is ash until there is work behind it, and then it burns from the heart outwards (`fire`, 0 to 1; or `lit`
   on each node). On a light page it is graphite on paper and burns at the tips; on a dark one it is all fire (`--ave: ink`, in CSS). The connectors join concepts that the syllabus relates. Drawn with three.js (window.THREE, loaded here if missing).
     const fx = await phoenix(el, { nodes:[{id,title,week,lit}], links:[[i,j]], now, labels, pick, onPick, shift })
     fx.select(i) · fx.flare() · fx.pose({ burn, turn, tilt, near, up }) · fx.stop() */
import { fire } from './soft.js';
import { ave, edge, unit, AT, LEG } from './ave.js';
import { glow } from './glow.js';
const GROUPS = [4, 5, 6, 5, 4], MAX = 24;
const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const mix = (a, b, t) => a + (b - a) * t;
const HEAT = [[1, .95, .74], [1, .76, .3], [1, .42, .12], [.82, .1, .13], [.42, .05, .2]];
const heat = (h) => { const x = Math.min(3.999, Math.max(0, h * 4)), i = Math.floor(x); return HEAT[i].map((c, k) => mix(c, HEAT[i + 1][k], x - i)); };

// the same breath moves points, shafts, connectors and concepts: here for the shader, below for the labels
const SWAY = `vec3 sway(vec3 p,float t){float a=max(abs(p.x)-.25,0.),b=max(-.7-p.y,0.);p.x-=sign(p.x)*sin(t*1.05-a*.55)*.07*a;p.y+=sin(t*1.05-a*.55)*.05*a;p.z+=cos(t*1.05-a*.5)*.16*a;p.x+=sin(t*.8+b*1.3)*.09*b;p.z+=cos(t*.65+b)*.1*b;return p;}`;
const sway = ([x, y, z], t) => { const a = Math.max(Math.abs(x) - .25, 0); const b = Math.max(-.7 - y, 0), g = Math.sin(t * 1.05 - a * .55); x -= Math.sign(x) * g * .07 * a; y += g * .05 * a; z += Math.cos(t * 1.05 - a * .5) * .16 * a; return [x + Math.sin(t * .8 + b * 1.3) * .09 * b, y, z + Math.cos(t * .65 + b) * .1 * b]; };

/* The drawing of ave.js in space: the wings lean back as they open, the head comes forward. */
const depth = (x, y) => -.16 * Math.pow(Math.abs(x), 1.6) + (y > .6 && Math.abs(x) < .5 ? .18 : 0) - (y < -1 ? .06 * (-1 - y) : 0);
const lift = (p, up = 0) => { const [x, y] = unit(p); return [x, y, depth(x, y) + up]; };
function cloud() {
  const { blades, legs, skull } = ave(), at = AT.map((p) => lift(p, .16)), pos = [], col = [], size = [], id = [], lp = [], lc = [], lt = [], li = [], mp = [], mc = [], ma = [], mw = [], polys = [];
  const put = (p, h, s, c) => { pos.push(...p); col.push(...heat(h)); size.push(s); id.push(c); };
  // tone: how light the ink is there; heat: how hot the fire
  const tri = (pts, tone, hot, a, c, far = [0, 0, 0]) => pts.forEach((p, k) => { mp.push(...p); mc.push(...heat(hot[k])); ma.push(tone[k], a[k], far[k]); mw.push(c); });
  const paint = (f, k) => {
    const N = 9, light = f.tone > .7, up = light ? .03 : 0, T = (t) => light ? f.tone - .12 + .14 * t : f.tone + t * (f.tone < .17 ? .24 : .34), Q = (t) => light ? .02 + .22 * t : mix(.28, .16, f.tone) + .62 * t, A = (t) => (light ? .95 : f.tone < .2 ? .88 : .74) * (light ? 1 : mix(1, .8, t));
    let a = edge(f, 0).map((p) => lift(p, up)), Lft = [a[0]], Rgt = [a[1]];
    for (let i = 1; i <= N; i++) {
      const s = (i - 1) / N, t = i / N, b = edge(f, t).map((p) => lift(p, up)); Lft.push(b[0]); Rgt.push(b[1]);
      for (const [e, fold] of [[0, .1], [1, 0]]) { const tn = [T(s), T(s), T(t)].map((v) => v + fold), tm = [T(s), T(t), T(t)].map((v) => v + fold); tri([a[2], a[e], b[e]], tn, [Q(s), Q(s), Q(t)], [A(s), A(s), A(t)], f.c, [s, s, t]); tri([a[2], b[e], b[2]], tm, [Q(s), Q(t), Q(t)], [A(s), A(t), A(t)], f.c, [s, t, t]); }
      a = b;
    }
    polys.push({ pts: [...Lft, ...Rgt.reverse()], tone: [T(0), T(1)], hot: [Q(.05), Q(.95)], a: A(.4), ends: [lift(f.P[0]), lift(f.P[3])], c: f.c });
    const n = Math.round(Math.hypot(f.P[0][0] - f.P[3][0], f.P[0][1] - f.P[3][1]) * (light ? .05 : .2));
    for (let i = 0; i < n; i++) { const t = Math.pow(rnd(), .8), [l, r] = edge(f, t), q = rnd(); const p = lift([mix(l[0], r[0], q), mix(l[1], r[1], q)], up + (rnd() - .5) * .06); put(p, Q(t) * .8 + (rnd() - .5) * .12, mix(1.3, .7, t) * (.5 + rnd() * .7), f.c); }
    for (const e of [0, 1]) for (let i = 0; i < 12; i++) for (const t of [i / 12, (i + 1) / 12]) { lp.push(...lift(edge(f, t)[e], up)); lc.push(...heat(Q(t) * .85)); lt.push(t + (k * .37) % 1); li.push(f.c); }
  };
  const flat = (o, hot0, hot1) => { // the closed outlines: a fan from the middle
    const ys = o.p.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), pts = o.p.map((p) => lift(p, .05)), g = (p) => (p[1] - y0) / (y1 - y0);
    const half = o.p.length / 2, T = (p) => o.eye ? .72 - .7 * Math.min(1, Math.max(0, (p[0] - 566) / 90)) : o.tone - .16 * g(p), H = (p) => mix(hot0, hot1, g(p));
    const pairs = o.eye ? o.p.map((_, i) => [0, i, (i + 1) % o.p.length]) : Array.from({ length: half - 1 }, (_, i) => [[i, i + 1, o.p.length - 1 - i], [i + 1, o.p.length - 2 - i, o.p.length - 1 - i]]).flat();
    for (const tr of pairs) tri(tr.map((i) => pts[i]), tr.map((i) => T(o.p[i])), tr.map((i) => H(o.p[i])), [.97, .97, .97], o.c);
    polys.push({ pts, tone: o.eye ? [.6, .05] : [o.tone, o.tone - .16], hot: [hot0, hot1], a: .97, ends: o.eye ? [pts[0], pts[6]] : [pts[0], pts[3]], c: o.c });
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) { lp.push(...p.map((v, m) => mix(v, q[m], t))); lc.push(...heat(.05)); lt.push(t); li.push(o.c); } });
  };
  const W = blades.findIndex((f) => !f.wing);
  blades.forEach((f, k) => { if (k === W + LEG) legs.forEach((o) => flat(o, 0, .2)); paint(f, k); });
  flat(skull, .02, .12);
  return { at, pos, col, size, id, lp, lc, lt, li, mp, mc, ma, mw, polys, eye: lift(skull.eye, .08) };
}
export async function phoenix(el, { nodes = [], links = [], now = -1, labels = false, pick = false, onPick, shift = 0, zoom = 1, rise = 0, fire: burn } = {}) {
  try { if (!window.THREE) await load('/vendor/three.min.js'); } catch { return null; }
  const T = window.THREE, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!el.isConnected) return null;
  let gl, cv, seenOnce = false, gone = false;
  const over = document.createElement('div'); over.className = 'fx-labels'; el.append(over);
  const G = cloud(), scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .1, 60), bird = new T.Group(); scene.add(bird);
  const lit = new Float32Array(MAX).fill(.12); nodes.forEach((n, i) => { if (i < MAX) lit[i] = Math.max(.12, n.lit || 0); });
  const far = G.at.map((p) => Math.hypot(p[0], p[1] - .1)), most = Math.max(...far); far.forEach((d, i) => { far[i] = d / most; if (burn !== undefined) lit[i] = glow(burn, far[i]); });
  const base = Float32Array.from(lit), gust = new Float32Array(MAX), to = { burn, turn: 0, tilt: 0, near: 1, up: 0 }, is = { ...to }; let Z = 1;
  const shine = () => { for (let i = 0; i < MAX; i++) lit[i] = base[i] + gust[i]; };
  const ease = (k) => { // moves towards the pose asked for; true while there is way to go
    let way = 0; for (const q of ['turn', 'tilt', 'near', 'up', 'burn']) { if (to[q] === undefined) continue; const d = to[q] - is[q]; is[q] = Math.abs(d) < .0005 ? to[q] : is[q] + d * k; way += Math.abs(d); }
    if (to.burn !== undefined) { for (let i = 0; i < MAX; i++) base[i] = glow(is.burn, far[i] ?? 1); shine(); } return way > .0005;
  };
  const U = { t: { value: 0 }, px: { value: 1 }, lit: { value: lit }, sel: { value: -1 }, ink: { value: 0 } };
  const buf = (o) => { const g = new T.BufferGeometry(); for (const [k, [a, n]] of Object.entries(o)) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; };
  const mat = (vertexShader, fragmentShader) => new T.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending });
  const HEAD = `uniform float t;uniform float px;uniform float ink;uniform float sel;uniform float lit[${MAX}];${SWAY}float fire(float i){return i<-.5?.55:lit[int(i+.5)];}vec3 ash(vec3 c,float f){float g=dot(c,vec3(.3,.5,.2));return mix(vec3(.5,.45,.47)*(.3+g*.8),c,smoothstep(.1,.5,f));}`;
  const add = (o) => { o.frustumCulled = false; bird.add(o); return o; };
  // the blades: translucent, one over the other, as in the emblem
  add(new T.Mesh(buf({ position: [G.mp, 3], tint: [G.mc, 3], look: [G.ma, 3], who: [G.mw, 1] }), mat(`${HEAD}attribute vec3 tint;attribute vec3 look;attribute float who;varying vec4 c;void main(){float f=fire(who);gl_Position=projectionMatrix*modelViewMatrix*vec4(sway(position,t),1.);float g=look.x>.7?clamp(look.x+.03,.0,1.):mix(clamp(look.x-.04,.02,.99),.9,.1*(1.-f));vec3 dark=mix(vec3(g,g,g+.008),vec3(.86,.27,.06),min(.95,max(0.,f-.13)*1.7)*smoothstep(mix(.5,-.5,f),mix(1.,.75,f),look.z)*(1.-smoothstep(.62,.95,look.x)));c=ink>.5?vec4(dark,look.y):vec4(ash(tint,f),look.y*(look.x>.7?.2+.5*f:.13+.26*f));}`,
    'varying vec4 c;void main(){gl_FragColor=c;}')));
  // the grain of the feathers
  add(new T.Points(buf({ position: [G.pos, 3], tint: [G.col, 3], size: [G.size, 1], who: [G.id, 1] }), mat(`${HEAD}attribute vec3 tint;attribute float size;attribute float who;varying vec4 c;void main(){float f=fire(who);vec4 m=modelViewMatrix*vec4(sway(position,t),1.);gl_Position=projectionMatrix*m;float k=.8+.2*sin(t*3.+position.x*9.+position.y*7.);gl_PointSize=size*px*(.044+.024*f)/-m.z*k;c=ink>.5?vec4(mix(vec3(.1),vec3(.8,.24,.05),max(0.,f-.14)*step(.5,fract(position.x*37.))*.5),.34*k):vec4(ash(tint,f)*mix(.8,1.25,f),mix(.62,.98,f)*k);}`,
    'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);gl_FragColor=vec4(c.rgb,c.a*a*a);}')));
  add(new T.LineSegments(buf({ position: [G.lp, 3], tint: [G.lc, 3], along: [G.lt, 1], who: [G.li, 1] }), mat(`${HEAD}attribute vec3 tint;attribute float along;attribute float who;varying vec4 c;void main(){float f=fire(who);gl_Position=projectionMatrix*modelViewMatrix*vec4(sway(position,t),1.);float p=fract(along-t*.16);float q=smoothstep(.9,1.,p);c=ink>.5?vec4(mix(vec3(.2),vec3(.85,.28,.05),q),.1+.55*q*(.3+f)):vec4(ash(tint,f),.12+.3*f+.7*q*(.35+f));}`,
    'varying vec4 c;void main(){gl_FragColor=c;}')));
  // the connectors: an arc towards the viewer, with a spark that travels along it
  const ep = [], ea = [], eb = [], ec = [];
  links.forEach(([a, b], k) => {
    const A = G.at[a], B = G.at[b]; if (!A || !B) return;
    const d = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + d * .1, (A[2] + B[2]) / 2 + d * .42 + .15];
    const on = (t) => [0, 1, 2].map((i) => (1 - t) * (1 - t) * A[i] + 2 * t * (1 - t) * M[i] + t * t * B[i]);
    for (let i = 0; i < 26; i++) for (const t of [i / 26, (i + 1) / 26]) { ep.push(...on(t)); ea.push(t); eb.push(k * .618 % 1); ec.push(a, b); }
  });
  if (ep.length) add(new T.LineSegments(buf({ position: [ep, 3], along: [ea, 1], turn: [eb, 1], ends: [ec, 2] }), mat(`${HEAD}attribute float along;attribute float turn;attribute vec2 ends;varying vec4 c;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(sway(position,t),1.);float mine=sel<-.5?.0:(abs(ends.x-sel)<.5||abs(ends.y-sel)<.5?1.:-1.);float s=smoothstep(.12,0.,abs(fract(t*.13+turn)*1.3-.15-along));float base=mine>.5?.95:mine<-.5?.05:.2;float h=max(s,max(mine,0.)*.6);c=ink>.5?vec4(mix(vec3(.32,.33,.36),vec3(.85,.28,.05),h),base*1.1+s*(mine<-.5?.1:.6)):vec4(mix(vec3(.45,.8,1.),vec3(1.,.93,.7),h),base+s*(mine<-.5?.1:.8));}`,
    'varying vec4 c;void main(){gl_FragColor=c;}')));
  // embers
  const E = 240, bp = [], bs = []; for (let i = 0; i < E; i++) { bp.push((rnd() - .5) * 7, rnd(), (rnd() - .5) * 3.4); bs.push(rnd()); }
  add(new T.Points(buf({ position: [bp, 3], seed: [bs, 1] }), mat(`${HEAD}attribute float seed;varying vec4 c;void main(){float k=fract(position.y+t*(.02+.035*seed));vec3 p=vec3(position.x+sin(t*.5+seed*40.)*.25,-3.7+k*7.4,position.z);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.014+.028*seed)/-m.z;c=vec4(1.,.45+.35*seed,.15,sin(k*3.1416)*.75*(.55+.45*sin(t*4.+seed*60.)));if(ink>.5)c=vec4(mix(vec3(.35),vec3(.88,.32,.06),step(.6,seed)),c.a*.7);}`,
    'varying vec4 c;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(c.rgb,c.a*a);}')));
  // the concepts
  const np = [], ni = []; nodes.slice(0, MAX).forEach((n, i) => { np.push(...G.at[i]); ni.push(i); });
  const NOW = `float now=${Number(now).toFixed(1)};`;
  if (np.length) add(new T.Points(buf({ position: [np, 3], who: [ni, 1] }), mat(`${HEAD}attribute float who;varying float f;varying float hot;varying float n;void main(){${NOW}n=ink;f=lit[int(who+.5)];hot=abs(who-sel)<.5?1.:abs(who-now)<.5?.6+.4*sin(t*3.):0.;vec4 m=modelViewMatrix*vec4(sway(position,t),1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.13+.07*f+.13*hot)/-m.z;}`,
    'varying float f;varying float hot;varying float n;void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.34,.24,d);float ring=smoothstep(.1,0.,abs(d-.62))*(.25+hot);float glow=pow(max(0.,1.-d),2.2)*(.4+f+hot);vec3 k=mix(vec3(1.,.62,.32),vec3(1.,.96,.78),max(f,hot));if(n>.5){k=mix(vec3(.12),vec3(.8,.24,.04),max(f,hot)>.5?1.:0.);glow*=.25;}gl_FragColor=vec4(k,core*(.6+.4*max(f,hot))+ring+glow*.55);}')));

  // WebGL if the browser has it; without it, or if it fails later or draws nothing, the plain canvas of soft.js
  const soft = () => fire(T, { U, G, sway, now, heat, ep, ea, eb, ec, bp, bs, count: Math.min(MAX, nodes.length) });
  const use = (next) => {
    gl?.dispose(); cv?.remove(); gl = next; cv = gl.domElement; cv.className = 'fx-cv'; el.prepend(cv); seenOnce = !!gl.soft;
    if (!gl.soft) cv.addEventListener('webglcontextlost', () => { if (!gone && !gl.soft) { use(soft()); size(); } });
    cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = up; cv.onpointercancel = () => { drag = null; };
  };
  const blank = () => { const c = gl.getContext(), w = c.drawingBufferWidth, h = c.drawingBufferHeight, b = new Uint8Array(w * h * 4); c.readPixels(0, 0, w, h, c.RGBA, c.UNSIGNED_BYTE, b); return !b.some((n) => n > 8); };
  const tags = labels ? nodes.slice(0, MAX).map((n) => { const s = document.createElement('span'); s.textContent = n.title; over.append(s); return { s, w: 0, h: 0 }; }) : [];
  const tune = () => { // ink on paper, or fire: what the page says where the bird stands
    const ink = getComputedStyle(el).getPropertyValue('--ave').trim() === 'ink'; U.ink.value = ink ? 1 : 0;
    bird.children.forEach((o) => { o.material.blending = ink ? T.NormalBlending : T.AdditiveBlending; o.material.needsUpdate = true; });
  };
  const looks = new MutationObserver(() => { tune(); if (still) draw(); }); looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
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
    ease(still ? 1 : 1 - Math.exp(-dt * 7)); cam.position.z = Z / is.near; bird.position.y = is.up * .65 * cam.position.z;
    bird.rotation.set(.06 + pitch + is.tilt, Math.sin(clock * .27) * .3 + yaw + is.turn, Math.sin(clock * .2) * .02); bird.updateMatrixWorld(); gl.render(scene, cam);
    if (!seenOnce && W > 40 && H > 40) { seenOnce = true; if (blank()) { use(soft()); size(); return; } }
    place();
  };
  const loop = (ms) => { raf = 0; if (!seen || document.hidden) return; if (ms - last > (gl.soft ? 38 : 15)) { last = ms; draw(ms); } raf = requestAnimationFrame(loop); };
  const go = () => { if (still) draw(); else if (!raf) { T0 = performance.now(); raf = requestAnimationFrame(loop); } };
  const size = () => { // the page may be zoomed: the drawing has as many dots as the screen
    W = el.clientWidth || 1; H = el.clientHeight || 1; const dots = Math.min(2, (devicePixelRatio || 1) * (el.getBoundingClientRect().width / W || 1)); gl.setPixelRatio(dots); const r = gl.soft ? gl.ratio() : dots; gl.setSize(W, H, false); U.px.value = H * r * 1.55 * Math.min(1.35, Math.max(.8, 420 / H));
    cam.aspect = W / H; const half = Math.tan(18 * Math.PI / 180), sh = typeof shift === 'function' ? shift() : shift, wide = 1 - Math.abs(sh) * 1.1; cam.position.z = Z = Math.max(3.5 / half, 2.1 / (half * cam.aspect * wide)) / (typeof zoom === 'function' ? zoom() : zoom); cam.position.y = typeof rise === 'function' ? rise() : rise; cam.setViewOffset(W, H, -sh * W, 0, W, H); cam.updateProjectionMatrix(); go(); if (still) draw();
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
    flare() { if (still) return; const a = performance.now(); const wave = () => { const t = (performance.now() - a) / 1000, on = t < 2.1 && cv.isConnected; for (let i = 0; i < MAX; i++) gust[i] = on ? Math.max(0, 1 - Math.abs(t - .35 - (far[i] ?? 1) * 1.1) / .45) * 1.1 : 0; shine(); if (on) requestAnimationFrame(wave); }; wave(); }, // a gust of fire from the heart to the tips
    pose(p) { if (is.burn === undefined && p.burn !== undefined) is.burn = p.burn; Object.assign(to, p); if (still) draw(); }, // how lit (0 to 1), turned, tilted, near, and up (a part of its box)
    stop() { gone = true; cancelAnimationFrame(raf); seen = false; ro.disconnect(); looks.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); bird.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); gl.dispose(); gl.forceContextLoss?.(); cv.remove(); over.remove(); },
  };
  let hard = null; try { hard = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { /* no WebGL here */ }
  tune(); use(hard || soft()); size(); el.classList.add('fx-on');
  return api;
}

export const WEEK_SIZES = GROUPS;
