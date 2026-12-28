/* Short phrases for the road. Original lines (no attributions needed), picked by the moment: start of day, after a miss,
   after a streak, close to the exam. */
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
    'El 70 no se improvisa: se construye pregunta por pregunta.',
  ],
  miss: [
    'Fallar aquí es gratis. Fallar ese día, no. Por eso practicas.',
    'Cada error que entiendes es un punto que ya ganaste.',
    'Equivocarse y ver el porqué es la forma más rápida de aprender.',
    'Esa la vas a ver de nuevo mañana. Y la vas a sacar.',
    'El cerebro aprende más de un error corregido que de un acierto fácil.',
  ],
  streak: [
    'Estás en racha. No la sueltes.',
    'Así se ve alguien que va a pasar.',
    'Esto ya no es suerte: es dominio.',
    'Tu yo del día del examen te lo agradece.',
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

/* Achievements: small, unexpected rewards (variable reinforcement) for the behaviours that move the score. */
export const BADGES = [
  ['first10', '🌱', 'Primeras 10', 'Respondiste tus primeras 10 preguntas', (s) => s.answers.length >= 10],
  ['q100', '💯', 'Cien', '100 preguntas respondidas', (s) => s.answers.length >= 100],
  ['q500', '🏔', 'Quinientas', '500 preguntas respondidas', (s) => s.answers.length >= 500],
  ['q1000', '🚀', 'Mil', '1,000 preguntas respondidas', (s) => s.answers.length >= 1000],
  ['streak3', '🔥', 'Tres días', 'Racha de 3 días', (s, x) => x.streak >= 3],
  ['streak7', '⚡', 'Semana completa', 'Racha de 7 días', (s, x) => x.streak >= 7],
  ['domina1', '◆', 'Primer concepto dominado', '9 de 10, dos veces, con días de por medio', (s) => mastered(s).length >= 1],
  ['domina12', '◆', 'La mitad dominada', '12 conceptos dominados', (s) => mastered(s).length >= 12],
  ['domina24', '👑', 'Todo el calendario', 'Los 24 conceptos dominados', (s) => mastered(s).length >= 24],
  ['mock1', '⏱', 'Primer simulacro', 'Terminaste un simulacro completo', (s) => s.mocks.some((m) => m.status === 'done' && m.kind === 'full')],
  ['mock70', '✅', 'Arriba de 70', 'Aprobaste un simulacro completo', (s) => s.mocks.some((m) => m.status === 'done' && m.kind === 'full' && m.score >= 0.7)],
  ['mock80', '🏆', 'Arriba de 80', '80 o más en un simulacro completo', (s) => s.mocks.some((m) => m.status === 'done' && m.kind === 'full' && m.score >= 0.8)],
  ['mock5', '🎯', 'Cinco simulacros', '5 simulacros completos', (s) => s.mocks.filter((m) => m.status === 'done' && m.kind === 'full').length >= 5],
  ['reels25', '🍌', 'Fan de Pancho', 'Viste 25 explicaciones fáciles', (s) => Object.keys(s.seen).filter((k) => k.startsWith('reel')).length >= 25],
  ['cards50', '🧠', 'Memoria larga', '50 repasos espaciados', (s) => Object.keys(s.srs).length >= 50],
  ['notes5', '✍', 'Con tus palabras', 'Escribiste 5 notas', (s) => Object.keys(s.notes).length >= 5],
  ['map', '✺', 'Explorador', 'Abriste 20 conceptos', (s) => (s.opened || 0) >= 20],
];
