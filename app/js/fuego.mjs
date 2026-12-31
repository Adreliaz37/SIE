/* The fire of the phoenix: one number for all the work, never a list to tick off. Half of it is the hours of practice towards
   the goal; the other half, what is already mastered. Neither can go down, so neither can the fire. */
export const STAGES = [
  { at: 0, name: 'Ceniza', say: 'Todo fénix empieza aquí. Hoy buscas la primera chispa.' },
  { at: 3, name: 'Chispa', say: 'Ya prendió. Ahora cuídala: un día seguido de otro.' },
  { at: 20, name: 'Brasa', say: 'Arde por dentro, aunque por fuera casi no se note.' },
  { at: 45, name: 'Llama', say: 'Ya alumbra. Lo que antes adivinabas, ahora lo razonas.' },
  { at: 75, name: 'Vuelo', say: 'Ya vuelas. Renacer es pasar el examen.' },
];
const part = (a, b) => (b > 0 ? Math.min(1, Math.max(0, a / b)) : 0);
export function fuego({ hours = 0, goal = 100, done = 0, of = 24 } = {}) {
  const v = (part(hours, goal) + part(done, of)) / 2, pct = Math.floor(v * 100 + 1e-9);
  const i = STAGES.reduce((n, s, k) => (pct >= s.at ? k : n), 0), next = STAGES[i + 1] || null;
  return { v, pct, i, stage: STAGES[i], next, road: 20 * (i + (pct - STAGES[i].at) / ((next?.at ?? 100) - STAGES[i].at)), left: next ? next.at - pct : 0, perHour: 50 / goal, perConcept: 50 / of };
}
