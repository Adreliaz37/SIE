/* Short phrases for the road. Original lines (no attributions needed), picked by the moment: start of day, after a miss,
   close to the exam. */
import { mastered } from './plan.mjs';

export const QUOTES = {
  start: [
    'Hoy no tienes que saberlo todo. Tienes que saber un poco más que ayer.',
    'Cada pregunta que respondes hoy es una que no te sorprende el día del examen.',
    'La disciplina es elegir entre lo que quieres ahora y lo que quieres más.',
    'Diez minutos ahora valen más que una hora "luego".',
    'El examen premia al que practicó responder, no al que leyó más.',
    'Primero la constancia; la confianza llega sola.',
    'No estudias para un examen: estudias para la carrera que empieza después.',
    'Una tanda más. Siempre una tanda más.',
    'Lo difícil hoy es lo fácil el día del examen.',
    'El 90 no se improvisa: se construye pregunta por pregunta.',
  ],
  miss: [
    'Fallar aquí es gratis. Fallar ese día, no. Por eso practicas.',
    'Cada error que entiendes es un punto que ya ganaste.',
    'Equivocarse y ver el porqué es la forma más rápida de aprender.',
    'Esa la vas a ver de nuevo mañana. Y la vas a sacar.',
    'El cerebro aprende más de un error corregido que de un acierto fácil.',
  ],
  final: [
    'Ya hiciste el trabajo. Ahora confía en él.',
    'Duerme bien la noche anterior: la memoria se consolida dormido.',
    'Lee la pregunta completa. Respira. Elige. Sigue.',
    'Marca, sigue, regresa. El tiempo te alcanza.',
  ],
};
export const pickQuote = (kind = 'start', seed = new Date().toDateString()) => {
  const list = QUOTES[kind] || QUOTES.start;
  let h = 0; for (const c of seed + kind) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};

/* Achievements: concepts mastered and exams passed. Never the time on screen. */
export const BADGES = [
  ['domina1', '◆', 'Primer concepto dominado', '9 de 10, dos veces, con días de por medio', (s) => mastered(s).length >= 1],
  ['domina12', '◆', 'La mitad dominada', '12 conceptos dominados', (s) => mastered(s).length >= 12],
  ['domina24', '👑', 'Todo el calendario', 'Los 24 conceptos dominados', (s) => mastered(s).length >= 24],
  ['mock70', '✅', 'Primer vuelo', 'Aprobaste un simulacro completo', (s) => s.mocks.some((m) => m.status === 'done' && m.kind === 'full' && m.score >= 0.7)],
  ['mock80', '🏆', 'Arriba de 80', '80 o más en un simulacro completo', (s) => s.mocks.some((m) => m.status === 'done' && m.kind === 'full' && m.score >= 0.8)],
];
