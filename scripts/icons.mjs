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
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const out = new URL('../public/', import.meta.url), { defs, art } = drawing({ steps: 8 }), both = `<g opacity=".85">${small()}</g>${art}`;
  fs.writeFileSync(new URL('logo.svg', out), tile([-36, 110, 1250, 1250], both, defs, 270));
  fs.writeFileSync(new URL('icon.svg', out), tile([-146, 40, 1470, 1470], both, defs, 0));
  fs.writeFileSync(new URL('favicon.svg', out), tile([-36, 110, 1250, 1250], small(), '', 270));
  fs.writeFileSync(new URL('circuito.svg', out), circuits());
}
