/* The phoenix on the public pages, half graphite and half fire: <div class="fx-net" data-bird="<shift>">. The links are the ones
   app/js/fenix.js finds in the syllabus, written here because the content is only served with a session. */
import { phoenix } from './phoenix.js';
const links = [[0,1],[0,2],[0,3],[0,5],[0,12],[0,13],[0,16],[1,4],[1,5],[1,14],[2,5],[3,14],[3,23],[4,5],[4,6],[4,7],[4,13],[4,14],[4,22],[5,14],[5,22],[6,14],[6,21],[7,8],[7,14],[7,23],[8,9],[8,22],[9,10],[9,14],[9,19],[9,21],[10,14],[10,20],[11,14],[11,21],[12,16],[12,17],[13,14],[13,21],[14,22],[14,23],[15,17],[16,17],[16,22],[17,18],[17,22],[18,19],[20,21],[22,23]];
const nodes = Array.from({ length: 24 }, () => ({ title: '', lit: 0.5 }));
const AT = [0, 0, .2, .45, .75, 1]; // how lit it is at the start of each age, and at the end
function ascent(fx) {
  let was = -1;
  const go = () => {
    const a = window.ruta70Ascent; if (!a?.on) return fx.pose({ burn: .5, turn: 0, tilt: 0, near: 1, up: 0 });
    const x = Math.min(4.999, a.q * 5), i = Math.floor(x), t = x - i, v = i === 0 ? t * .03 : i === 1 ? .03 + t * .17 : AT[i] + (AT[i + 1] - AT[i]) * t;
    fx.pose({ burn: v, turn: Math.sin(a.q * Math.PI * 2.5) * .72, tilt: -.34 * Math.sin(a.q * Math.PI), ...(innerWidth > 860 ? { near: .94 + .14 * Math.sin(a.q * Math.PI), up: 0 } : a.q ? { near: .9 + .07 * Math.sin(a.q * Math.PI), up: 0 } : { near: .77, up: .115 }) }); // on a phone the title needs the room at first
    if (i === 4 && was === 3) fx.flare(); was = i;
  };
  addEventListener('ascent', go); go(); if (window.ruta70Ascent?.on && !window.ruta70Ascent.q) fx.flare(); // it burns once and ash is left
}
for (const el of document.querySelectorAll('[data-bird]')) phoenix(el, { nodes, links, fire: 'ascent' in el.dataset ? (window.ruta70Ascent?.on ? 0 : .5) : undefined, shift: () => (innerWidth > 860 ? Number(el.dataset.bird) : 0), zoom: Number(el.dataset.zoom) || 1 }).then((fx) => { if (fx && 'ascent' in el.dataset) ascent(fx); }).catch(() => {});
