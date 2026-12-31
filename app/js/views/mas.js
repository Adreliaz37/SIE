/* The second screen: everything that is not today's block. Books and reflections first; courses and events apart. */
import { esc, S, dayKey, fmtDate, parseDay, errors, hoursStatus } from '../core.js';
import { BOOKS, CONCEPTS, COURSE } from '../plan-data.mjs';
import { P, adapt } from '../today.js';

const link = (href, title, sub, warn) => `<a class="ms-row" href="${href}"><span><b>${title}</b><small>${esc(sub)}</small>${warn ? `<small class="ms-warn">${esc(warn)}</small>` : ''}</span><span aria-hidden="true">→</span></a>`;
export function render(main) {
  const k = dayKey(), exam = S.settings.examDate, reading = BOOKS.filter((b) => S.books[b.id]?.st === 'leyendo'), read = BOOKS.filter((b) => S.books[b.id]?.st === 'terminado').length;
  const pages = BOOKS.map((b) => [b, P.reading(b, S.books[b.id], k)]).filter(([, r]) => r).map(([b, r]) => `${b.short || b.title}: ${r.text[0].toLowerCase()}${r.text.slice(1)}`);
  const last = Object.keys(S.reflections).sort().pop(), list = P.eventsOf(S), next = list.find((e) => e.day >= k && ['interesa', 'inscrito'].includes(e.st)), weak = adapt().weak.map((x) => P.CONCEPT.get(x.id)?.title).filter(Boolean);
  const price = P.priceOn(COURSE, k), course = S.events.find((e) => e.id === COURSE.id), soon = price.until && P.between(k, price.until) <= 7 && !['inscrito', 'descartado'].includes(course?.st);
  main.innerHTML = `<div class="view"><div class="wrap narrow ms"><div><div class="eyebrow">Lo demás</div><h1>Fuera del bloque de hoy</h1></div>
    <section class="card">${link('#/libros', 'Libros', `${read} de ${BOOKS.length} terminados${pages.length ? `. ${pages.join('. ')}` : reading.length ? `. Leyendo: ${reading.map((b) => b.title).join(', ')}` : ''}`)}
      ${link('#/semana', 'Tu semana y tus reflexiones', last ? `Última: ${fmtDate(parseDay(last), { day: 'numeric', month: 'long' })}` : 'Tres preguntas cada domingo, solo para ti')}${link('#/ideas', 'Ideas', 'Siete al día, de grandes libros. No suman horas')}</section>
    <section class="card"><h2>Tu avance</h2>${link('#/conceptos', 'Conceptos', `${P.mastered(S).length} de ${CONCEPTS.length} dominados${weak.length ? `. Más débiles: ${weak.join(', ')}` : ''}`)}
      ${link('#/errores', 'Lista de errores', `${errors().length} por resolver`)}${link('#/simulacro', 'Exámenes', `${P.fullMocks(S).length} completos`)}${link('#/plan', 'Calendario', `Examen el ${fmtDate(parseDay(exam), { weekday: 'long', day: 'numeric', month: 'long' })}`)}
      ${link('#/horas', 'Horas', `${(hoursStatus().total / 3600).toFixed(1)} de práctica y ${(hoursStatus().book / 3600).toFixed(1)} de lectura`)}${link('#/progreso', 'Progreso por sección', 'Porcentajes, ritmo y de dónde saliste')}</section>
    <section class="card"><h2>Cursos y eventos</h2>${link('#/eventos', 'Cursos y eventos', next ? `Sigue: ${next.name}, ${fmtDate(parseDay(next.day))}` : 'Nada próximo', soon ? `El precio de $${price.usd.toLocaleString('en-US')} del curso de Harris termina el ${fmtDate(parseDay(price.until), { day: 'numeric', month: 'long' })}.` : '')}</section>
    <section class="card"><h2>Más formas de estudiar</h2>${link('#/coach', 'Casos con tu coach', 'Contestas sin opciones y te corrige el razonamiento')}${link('#/practicar', 'Práctica libre', 'Por tema o por formato')}${link('#/mundo', 'El mundo real', 'La noticia del día y el caso que la explica')}${link('#/temario', 'El SIE completo', 'Las lecciones, tema por tema')}</section>
    ${link('#/ajustes', 'Ajustes', 'Fecha, metas, correos y tus datos')}</div></div>`;
}
