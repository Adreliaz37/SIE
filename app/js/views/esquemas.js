/* Esquemas y ciclos: every diagram and every sequence of the SIE in one place, by section. */
import { esc, C, colorOf, codeChip, codeTitle } from '../core.js';
import { DIAGRAMS, FLOWS, figure } from '../diagrams.js';
import { showUnit } from '../drawer.js';

export function render(main, name, args) {
  const focus = args[0];
  const flows = FLOWS.map((f) => `<div class="card" id="${f.id}" style="border-top:3px solid ${colorOf(f.code)}"><div class="spread"><h3>↻ ${esc(f.title)}</h3>${codeChip(f.code)}</div>
    <div style="display:grid;grid-template-columns:repeat(${f.steps.length},minmax(120px,1fr));gap:8px;margin-top:12px;overflow-x:auto">${f.steps.map((s, i) => `<div style="position:relative;padding:10px;border-radius:10px;background:color-mix(in srgb,${colorOf(f.code)} ${8 + i * 4}%,var(--card));border:1px solid var(--line)"><div class="mono" style="font-size:11px;color:${colorOf(f.code)}">${i + 1}</div><b style="font-size:13px">${esc(s[0])}</b><p class="muted" style="font-size:12px;margin-top:4px">${esc(s[1])}</p>${s[2] && C.any.get(s[2]) ? `<button class="chip" data-open="${esc(s[2])}" style="margin-top:6px">◆ ${esc(C.any.get(s[2]).term || s[2])}</button>` : ''}</div>`).join('')}</div></div>`).join('');
  main.innerHTML = `<div class="view"><div class="wrap"><div class="vhead"><div><div class="eyebrow">Esquemas y ciclos</div><h1>El SIE dibujado</h1><p class="lede">Lo que va después de qué (ciclos y secuencias) y los esquemas que resuelven medio examen: el sube y baja de los bonos, la fila de liquidación, BLiSS, las gráficas de opciones, quién vigila a quién.</p></div><a class="btn" href="#/mapa">Recorrerlos en 3D ✺</a></div>
    <h2>Ciclos y secuencias</h2>${flows}
    <h2>Esquemas</h2><div class="autogrid" style="grid-template-columns:repeat(auto-fill,minmax(360px,1fr))">${Object.entries(DIAGRAMS).map(([k, d]) => `<div id="${k}" class="card" style="padding:10px">${codeChip(d.code)} <span class="eyebrow">${esc(codeTitle(d.code)[1])}</span>${figure(k)}</div>`).join('')}</div>
  </div></div>`;
  main.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showUnit(b.dataset.open)));
  if (focus) setTimeout(() => { const el = document.getElementById(focus); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.style.boxShadow = '0 0 0 3px var(--brand)'; } }, 100);
}
