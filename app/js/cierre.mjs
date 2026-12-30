/* The words at the end of the day: what was really done, and something kind. They change with the date and never promise a
   result. Whoever stopped early hears that it counts too. {n} is the learner's name with its comma, or nothing. */
import { dayTime, sumTime } from './merge.mjs';
import * as P from './plan.mjs';

export const DONE = [
  ['{n}cumpliste.', 'Te sentaste cuando tocaba y llegaste hasta el final. Así se construye esto.'],
  ['Día ganado.', 'Hoy sabes algo que ayer no sabías, y eso ya nadie te lo quita.'],
  ['{n}hoy sí se hizo.', 'No hizo falta un día perfecto. Hizo falta que te sentaras, y lo hiciste.'],
  ['Otro día a tu favor.', 'El examen se prepara en tardes como esta. Hoy pusiste la tuya.'],
  ['{n}qué buen cierre.', 'Le diste tu tiempo a algo que te importa. Eso es para sentirse bien.'],
  ['Hoy no te fallaste.', 'Costó, y aun así lo terminaste. Esa constancia ya es tuya.'],
  ['{n}ya puedes soltarlo.', 'Lo de hoy está guardado. Lo que estudiaste se acomoda mientras duermes.'],
  ['Eso es disciplina.', 'No fue suerte ni fueron ganas: fuiste tú, cumpliéndote la palabra.'],
];
export const PART = [
  ['Por hoy, hasta aquí.', 'Lo que hiciste cuenta. Descansa y mañana seguimos.'],
  ['{n}algo hiciste, y eso vale.', 'Un día corto mantiene el hilo. Mañana lo retomas donde quedó.'],
];
const said = (min) => { const h = Math.floor(min / 60), m = min % 60; return [h && `${h} hora${h > 1 ? 's' : ''}`, m && `${m} minuto${m > 1 ? 's' : ''}`].filter(Boolean).join(' y '); };
const minutes = (s, k) => Math.floor(sumTime(dayTime(s, k)) / 60);
/* The hours of the day are complete, even if a step was left open. */
export const full = (s, k) => P.dayGoal(s, k) > 0 && minutes(s, k) >= P.dayGoal(s, k);

export function closing(s, k, name = globalThis.localStorage?.getItem('ruta70-name')) {
  const min = minutes(s, k), goal = P.dayGoal(s, k), n = s.answers.filter((a) => P.localDay(a.t) === k).length;
  const whole = min >= goal * 0.7, list = whole ? DONE : PART, at = Math.abs(P.between('2026-12-29', k)) % list.length;
  const won = s.rounds.filter((r) => r.done && P.localDay(r.done) === k && P.standing(s, r.c).state === 'dominado').map((r) => P.CONCEPT.get(r.c)?.title).filter(Boolean);
  let [title, why] = list[at]; title = title.replace('{n}', name ? `${name}, ` : ''); title = title[0].toUpperCase() + title.slice(1);
  const did = [min && said(min), n && `${n} pregunta${n > 1 ? 's' : ''}`].filter(Boolean).join(', '), fact = [did && `Hoy: ${did}.`, won.length && `Dominaste ${won.join(' y ')}.`].filter(Boolean).join(' ');
  return { title, fact, why: `${why}${P.isRest(P.addDays(k, 1)) ? ' Mañana es de tu familia.' : ''}`, whole };
}
