/* Writes the logo and the icon from public/ave.js: node scripts/icons.mjs. The PNG sizes are taken from logo.svg by a browser. */
import fs from 'node:fs';
import { ave, edge, LEG } from '../public/ave.js';
const n = (v) => Math.round(v), d = (pts) => `M${pts.map((p) => p.map(n).join(' ')).join('L')}Z`;
const grey = (t, k = 0) => { const v = n(20 + (246 - 20) * Math.min(1, Math.max(0, t + k))); return `rgb(${v},${v},${v + 2})`; };
export function drawing({ steps = 12 } = {}) {
  const { blades, legs, skull } = ave(), defs = [`<linearGradient id="sk" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="${grey(.8)}"/><stop offset=".45" stop-color="${grey(.4)}"/><stop offset="1" stop-color="${grey(.02)}"/></linearGradient>`], out = [];
  const one = (f, i) => {
    const L = [], R = []; for (let k = 0; k <= steps; k++) { const [a, b] = edge(f, k / steps); L.push(a); R.unshift(b); }
    const [a, , , b] = f.P, light = f.tone > .7;
    defs.push(`<linearGradient id="g${i}" gradientUnits="userSpaceOnUse" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"><stop stop-color="${grey(f.tone, light ? -.14 : 0)}"/><stop offset="1" stop-color="${grey(f.tone, light ? .1 : f.tone < .13 ? .24 : .4)}"/></linearGradient>`);
    // a fold along the middle: one half a little lighter
    const mid = []; for (let k = 0; k <= steps; k++) mid.push(edge(f, k / steps)[2]);
    return `<path d="${d([...L, ...R])}" fill="url(#g${i})" fill-opacity="${light ? .96 : f.tone < .2 ? .9 : .78}"/><path d="${d([...L, ...mid.reverse()])}" fill="#fff" fill-opacity="${light ? .35 : .13}"/>`;
  };
  const W = blades.findIndex((f) => !f.wing), wings = blades.slice(0, W), body = blades.slice(W);
  wings.forEach((f, i) => out.push(one(f, i)));
  body.forEach((f, i) => { if (i === LEG) legs.forEach((l, k) => { defs.push(`<linearGradient id="a${k}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${k ? '#fff' : '#d9d9dc'}"/><stop offset=".55" stop-color="#f6f6f7"/><stop offset="1" stop-color="#c4c4c9"/></linearGradient>`); out.push(`<path d="${d(l.p)}" fill="url(#a${k})"/>`); }); out.push(one(f, W + i)); });
  out.push(`<path d="${d(skull.p)}" fill="url(#sk)"/><circle cx="${skull.eye[0]}" cy="${skull.eye[1]}" r="3.4" fill="#fff"/>`);
  return { defs: defs.join(''), art: out.join('') };
}

// the circuits behind the bird: thin lines that end in a dot, and a few hexagons
export function circuits() {
  let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, L = [], O = [], hex = (x, y, s) => `M${[0, 1, 2, 3, 4, 5].map((k) => `${n(x + s * Math.sin(k * Math.PI / 3))} ${n(y - s * Math.cos(k * Math.PI / 3))}`).join('L')}Z`;
  for (let i = 0; i < 64; i++) { const x = n(30 + i * 24.5 + r() * 14), up = r() < .5, a = n(up ? -10 : 1010), b = n(up ? 60 + r() * 380 : 560 + r() * 380), k = r() < .3 ? n((r() - .5) * 120) : 0, e = up ? 1 : -1; L.push(`M${x} ${a}V${b}${k ? `l${k} ${Math.abs(k) * e}v${n(e * 40)}` : ''}`); O.push([x + k, b + (k ? Math.abs(k) * e + e * 40 : 0) + e * 5]); }
  for (const [x, y, s] of [[180, 640, 30], [420, 820, 24], [1180, 780, 32], [1390, 560, 24], [1290, 210, 26], [260, 250, 22], [980, 890, 20]]) { L.push(hex(x, y, s)); O.push([x, y]); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><g fill="none" stroke="#000" stroke-width="1.1"><path d="${L.join('')}" opacity=".62"/>${O.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="4"/>`).join('')}</g></svg>`;
}
/* The icon is the same bird, on paper. Small sizes get a cut of it with fewer feathers and more ink. */
const tile = (box, art, defs, rx) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"><defs>${defs}<radialGradient id="pp" cx=".5" cy=".36" r=".8"><stop stop-color="#fff"/><stop offset=".6" stop-color="#f1f1f3"/><stop offset="1" stop-color="#d9d9de"/></radialGradient></defs><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" rx="${rx}" fill="url(#pp)"/>${art}</svg>`;
export function small() {
  const { blades, legs, skull } = ave(), fat = (f, k) => { const L = [], R = []; for (let i = 0; i <= 8; i++) { const [a, b] = edge({ ...f, w: f.w * k }, i / 8); L.push(a); R.unshift(b); } return d([...L, ...R]); };
  const wing = blades.filter((f) => f.wing && f.tone < .6), body = blades.filter((f) => !f.wing && f.tone < .6);
  const pen = (list, k, c) => `<path fill="${c}" d="${list.map((f) => fat(f, k)).join('')}"/>`;
  return pen(wing.filter((f) => f.tone > .3), 1.15, '#55575e') + pen(wing.filter((f) => f.tone < .3), 1.3, '#121317') + pen(body, 1.35, '#17181c') + `<path fill="#17181c" d="${d(skull.p)}"/>` + legs.map((l) => `<path fill="#fff" d="${d(l.p)}"/>`).join('') + `<path fill="#fff" d="${blades.filter((f) => !f.wing && f.tone > .85).map((f) => fat(f, 1.25)).join('')}"/>`;
}
/* The icon on a phone: the bird on fire over black, large, with few feathers so that it reads at the size of a thumb. */
export function burning(box) {
  // the body a third larger and higher than in the emblem: on a phone the head and the A must be seen
  const near = ([x, y]) => [589 + (x - 589) * 1.24, 1010 + (y - 1010) * 1.3 - 40], raw = ave(), blades = raw.blades.map((f) => (f.wing ? f : { ...f, P: f.P.map(near), w: f.w * 1.22 })), legs = raw.legs.map((l) => ({ ...l, p: l.p.map(near) })), skull = { p: [[556, 792], [590, 776], [622, 776], [650, 790], [672, 806], [690, 826], [694, 850], [680, 838], [658, 836], [640, 846], [628, 866], [618, 890], [596, 894], [580, 866], [566, 830]].map(near) };
  const defs = [], pick = { wing: blades.filter((f) => f.wing), body: blades.filter((f) => !f.wing) };
  const shape = (f, k) => { const L = [], R = []; for (let i = 0; i <= 12; i++) { const [a, b] = edge({ ...f, w: f.w * k }, i / 12); L.push(a); R.unshift(b); } return d([...L, ...R]); };
  const half = (f, k) => { const L = [], M = []; for (let i = 0; i <= 12; i++) { const [a, , m] = edge({ ...f, w: f.w * k }, i / 12); L.push(a); M.unshift(m); } return d([...L, ...M]); };
  const one = (f, k, stops, fold = .2) => { const i = defs.length, a = f.P[0], b = f.P[3]; defs.push(`<linearGradient id="f${i}" gradientUnits="userSpaceOnUse" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}">${stops.map((c, j) => `<stop offset="${j / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`); return `<path d="${shape(f, k)}" fill="url(#f${i})"/><path d="${half(f, k)}" fill="#fff3c4" fill-opacity="${fold}"/>`; };
  const flat = (list, k) => list.map((f) => shape(f, k)).join('');
  const long = pick.wing.filter((f) => f.tone > .3 && f.tone < .6), core = pick.wing.filter((f) => f.tone < .3), light = pick.wing.filter((f) => f.tone > .8 && f.w > 14), under = pick.body.filter((f) => f.tone < .6), turn = pick.body.filter((f) => f.tone > .85);
  const all = flat([...long, ...core, ...under], 1.2) + d(skull.p);
  const art = `<path d="${all}" fill="#ff5a1f" filter="url(#hz)" opacity=".75"/><path d="${all}" fill="#2a0708"/>`
    + long.map((f, i) => one(f, 1.22, i % 2 ? ['#ffb13d', '#ff6a1f', '#e02a1c'] : ['#ffc450', '#ff7d27', '#f03a1c'])).join('') + core.map((f) => one(f, 1.05, ['#7a0f16', '#c4231b', '#ff6a24'], .1)).join('') + light.map((f) => one(f, 1.15, ['#ffb648', '#fff0bd'], .3)).join('')
    + under.map((f) => one(f, 1.12, f.tone < .2 ? ['#5c0a12', '#c4231b', '#ff7a2a'] : ['#c4231b', '#ff8a30', '#ffc450'], .1)).join('')
    + `<path d="${d(skull.p)}" fill="url(#hd)"/>` + legs.map((l, i) => `<path d="${d(l.p)}" fill="${i ? '#fffaf0' : '#ffe2a0'}" stroke="#2a0708" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>`).join('') + turn.map((f) => one(f, 1.2, ['#fff6dd', '#ffc862'], .25)).join('') + `<path d="${d([[614, 797], [634, 802], [654, 814], [636, 815], [622, 809]].map(near))}" fill="#2a0708"/><path d="${d([[658, 797], [672, 806], [690, 826], [694, 850], [680, 838], [658, 836], [664, 818]].map(near))}" fill="#fffaf0"/>`;
  const [x, y, w, h] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"><defs>${defs.join('')}<linearGradient id="hd" x1="0" y1=".2" x2="1" y2=".6"><stop stop-color="#ff8a30"/><stop offset="1" stop-color="#fff0bd"/></linearGradient><radialGradient id="bk" cx=".5" cy=".52" r=".72"><stop stop-color="#7d1712"/><stop offset=".45" stop-color="#2c0a0e"/><stop offset="1" stop-color="#070304"/></radialGradient><linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset=".9" stop-color="#070304" stop-opacity="0"/><stop offset="1" stop-color="#2a0708" stop-opacity=".35"/></linearGradient><filter id="hz" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="46"/></filter></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#bk)"/>${art}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#fd)"/></svg>`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const out = new URL('../public/', import.meta.url), { defs, art } = drawing({ steps: 8 }), both = `<g opacity=".85">${small()}</g>${art}`;
  fs.writeFileSync(new URL('logo.svg', out), tile([-36, 110, 1250, 1250], both, defs, 270));
  fs.writeFileSync(new URL('icon.svg', out), burning([-1, 92, 1180, 1180]));
  fs.writeFileSync(new URL('favicon.svg', out), tile([-36, 110, 1250, 1250], small(), '', 270));
  fs.writeFileSync(new URL('circuito.svg', out), circuits());
}
