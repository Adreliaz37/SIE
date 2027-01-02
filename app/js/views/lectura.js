/* What was read on paper (#/lectura): which book, how far, how long and what it was about. It counts as a day of study and
   moves the book; then it offers ten questions on exactly that, because reading alone does not stay. */
import { esc, S, save, dayKey, toast } from '../core.js';
import { BOOKS } from '../plan-data.mjs';
import { setPage } from './libros.js';
import { P } from '../today.js';

/* What a chapter may be about, in the words of a table of contents, and the outline codes behind it. */
export const ABOUT = [
  ['Acciones', ['2.1.1']], ['Bonos', ['2.1.2']], ['Opciones', ['2.1.3']], ['Fondos y annuities', ['2.1.4', '2.1.5', '2.1.9']], ['DPPs y REITs', ['2.1.6', '2.1.7', '2.1.8']], ['Riesgos e impuestos', ['2.2']],
  ['Mercados y órdenes', ['1.1', '1.2', '3.1']], ['Ofertas nuevas', ['1.4']], ['Economía y la Fed', ['1.3']], ['Cuentas y margin', ['3.2.1', '3.2.2']], ['AML, registros y clientes', ['3.2.3', '3.2.4', '3.2.5']], ['Reglas y conducta', ['3.3', '4.1', '4.2']],
];
const hm = (m) => (m < 60 ? `${m} minutos` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

export function render(main) {
  const today = dayKey(), open = BOOKS.filter((b) => S.books[b.id]?.st !== 'terminado' && (b.id === 'dummies' || b.id === 'manual' || S.books[b.id]?.st === 'leyendo'));
  const st = { day: today, book: open[0]?.id, ch: 0, min: 0, about: new Set() };
  const draw = () => {
    const b = BOOKS.find((x) => x.id === st.book), ch = b && P.chapters(S, b), x = S.books[st.book] || {};
    const pill = (on, attr, text) => `<button type="button" class="chip${on ? ' on' : ''}" aria-pressed="${!!on}" ${attr}>${text}</button>`;
    main.innerHTML = `<div class="view"><div class="wrap narrow bk"><div><a class="btn sm ghost vback" href="#/guia">← Inicio</a></div>
      <div class="bk-head"><h1>¿Qué leíste?</h1><p class="lede">Cuenta como día trabajado y mueve tu libro.</p></div>
      <form class="card pad-l lec">
        <div role="group" aria-label="Día"><b>Día</b><p>${pill(st.day === today, `data-day="${today}"`, 'Hoy')}${pill(st.day !== today, `data-day="${P.addDays(today, -1)}"`, 'Ayer')}</p></div>
        <div role="group" aria-label="Libro"><b>Libro</b><p>${open.map((o) => pill(o.id === st.book, `data-book="${o.id}"`, esc(o.short || o.title))).join('')}</p></div>
        ${ch ? `<div role="group" aria-label="Capítulo"><b>Último capítulo que terminaste</b><p>${Array.from({ length: ch[1] - ch[0] + 1 }, (_, i) => ch[0] + i).map((n) => pill(st.ch === n, `data-ch="${n}"`, n === ch[1] ? `${n}, el último` : n)).join('')}</p><small class="muted">Te falta${ch[0] === ch[1] ? ' el' : 'n los'} ${P.chapterText(ch)}. Si no terminaste ninguno, déjalo así.</small></div>`
          : b ? `<label>Página en la que vas (opcional)<input class="field" name="pg" type="number" inputmode="numeric" min="0" max="${x.pgs || 3000}" value="${st.pg ?? x.pg ?? ''}"></label>` : ''}
        <div role="group" aria-label="Tiempo"><b>Tiempo</b><p>${[15, 30, 45, 60, 90, 120, 180].map((m) => pill(st.min === m, `data-min="${m}"`, hm(m).replace(' minutos', ' min'))).join('')}</p></div>
        <div role="group" aria-label="Tema"><b>¿De qué trataba? (opcional)</b><p>${ABOUT.map(([t], i) => pill(st.about.has(i), `data-about="${i}"`, t)).join('')}</p></div>
        <button class="btn brand lg bk-go"${st.min && b ? '' : ' disabled'}>${st.min ? 'Guardar' : 'Elige el tiempo'}</button></form></div></div>`;
    const keep = () => { const pg = main.querySelector('[name=pg]'); if (pg) st.pg = pg.value; };
    main.querySelectorAll('.lec .chip').forEach((c) => (c.onclick = () => {
      keep(); const d = c.dataset, [k] = Object.keys(d), v = d[k];
      if (k === 'day') st.day = v; else if (k === 'book') { st.book = v; st.ch = 0; delete st.pg; } else if (k === 'ch') st.ch = st.ch === Number(v) ? 0 : Number(v); else if (k === 'min') st.min = Number(v); else if (st.about.has(Number(v))) st.about.delete(Number(v)); else st.about.add(Number(v));
      const at = main.querySelector('.view').scrollTop; draw(); main.querySelector('.view').scrollTop = at; main.querySelector(`[data-${k}="${v}"]`)?.focus({ preventScroll: true });
    }));
    main.querySelector('form').onsubmit = (e) => {
      e.preventDefault(); if (!st.min || !b) return; keep();
      const pg = Math.round(Number(st.pg) || 0); if (!ch && x.pgs && pg > x.pgs) return toast('Tu página no puede pasar del total.');
      const now = Date.now(), from = ch && st.ch ? (ch[0] === st.ch ? `capítulo ${st.ch}` : `capítulos ${ch[0]} a ${st.ch}`) : '';
      S.hours.push({ id: `h${now.toString(36)}${b.id}`, day: st.day, min: st.min, kind: 'libro', book: b.id, note: `${b.short || b.title}${from ? `, ${from}` : ''}`, t: now });
      if (ch && st.ch) setPage(b.id, { ch: st.ch, tot: ch[1], st: st.ch >= ch[1] ? 'terminado' : 'leyendo', ...(st.ch >= ch[1] ? { end: st.day } : {}) }); else if (!ch && pg && pg !== x.pg) setPage(b.id, { pg });
      save(); done(b, from);
    };
  };
  const done = (b, from) => {
    const over = S.books[b.id]?.st === 'terminado', left = P.chapters(S, b), codes = [...st.about].flatMap((i) => ABOUT[i][1]), next = over && b.id === 'dummies';
    main.innerHTML = `<div class="view"><div class="wrap narrow bk"><div class="bk-head"><div class="eyebrow">Anotado: ${hm(st.min)}${st.day === dayKey() ? '' : ', ayer'}${from ? `, ${from}` : ''}</div>
      <h1>${over ? `Terminaste ${esc(b.short || b.title)}.` : 'Eso también es trabajo.'}</h1><p class="lede">${next ? 'Un libro completo. Sigue Kaplan, un tema por tarde.' : left ? `Te queda${left[0] === left[1] ? ' el' : 'n los'} ${P.chapterText(left)}.` : 'Ya cuenta en tu semana.'} Ahora a correr: diez preguntas${codes.length ? ' de lo que leíste' : ''}, y ves qué se quedó.</p></div>
      <a class="btn brand lg bk-go" href="#/practicar/tanda${codes.length ? `/${codes.join(',')}` : ''}">Diez preguntas</a><a class="btn ghost bk-end" href="#/guia">Luego</a></div></div>`;
  };
  draw();
}
