/* The head coach: for the moment when studying feels like a fight. One button on every screen (not during a timed exam):
   say what you are feeling, hear a short straight answer, and go back to the very same question.
   What it leans on: naming the feeling, reading nerves as energy, speaking to yourself by your name, picturing the steps and
   not the prize, and one tiny next action. It never promises a result, and it says so when the honest answer is to rest.
   Everything is written here: what is felt and the reason for studying are saved with your progress and never go to the AI
   or into an email. */
import { esc, S, logEv, save, setSetting } from './core.js';
import { mission } from './guide.js';

const FEEL = [
  ['nervios', 'Nervios', 'El cuerpo acelerado, incomodidad'],
  ['escape', 'Ganas de escaparme', 'Café, comida, el celular'],
  ['coraje', 'Coraje', 'Me choca fallar'],
  ['nopuedo', 'Siento que no puedo', 'Es demasiado'],
  ['cansancio', 'Cansancio', 'Ya no me entra nada'],
];
/* Each one: [the line, what follows]. {n} is the learner's name with its comma, or nothing. */
export const SAY = {
  nervios: [
    ['{n}eso no es miedo. Es energía.', 'El cuerpo se acelera cuando algo te importa. No tienes que calmarte para empezar: úsala. Di «estoy listo» y lee la primera línea.'],
    ['Que se sienta incómodo es la señal de que vas bien.', 'Lo que ya dominas no incomoda. Estás parado justo donde se aprende. Quédate ahí una pregunta más.'],
    ['{n}los nervios pueden venir. Que no manejen.', 'No tienes que sacarlos del cuarto. Que se sienten a un lado, y tú contesta la que sigue.'],
  ],
  escape: [
    ['Eso no es hambre. Es la salida de emergencia.', 'Tu cabeza encontró algo difícil y te está ofreciendo una puerta. Ya la conoces. Una pregunta más, y si después todavía quieres el café, ve por él.'],
    ['{n}el café va a seguir ahí en cinco minutos.', 'Primero la pregunta, después el café. En ese orden te sabe a premio. Al revés, te sabe a que te saliste.'],
    ['Las ganas suben, llegan arriba y bajan.', 'No tienes que pelearte con ellas ni obedecerlas. Déjalas pasar mientras lees la siguiente.'],
  ],
  coraje: [
    ['Bien. El coraje es de alguien a quien sí le importa.', 'Ahora apúntalo. No contra ti: contra la pregunta. ¿Qué palabra te engañó? Encuéntrala y ya es tuya.'],
    ['{n}fallar aquí es barato. Para eso es este lugar.', 'Cada error que entiendes hoy es uno que no te agarra el día del examen. No lo borres. Cóbraselo.'],
    ['No perdiste. Encontraste dónde duele.', 'Un error dice exactamente qué estudiar. Eso vale más que tres que ya te sabías.'],
  ],
  nopuedo: [
    ['{n}no tienes que poder con todo. Tienes que poder con una.', 'Nadie pasa un examen completo de un jalón. Se pasa de una en una. La que sigue es la única que existe ahorita.'],
    ['«No puedo» casi siempre quiere decir «todavía no».', 'Todo lo que hoy ya te sabes, un día tampoco lo podías. Esto entra igual: poquito y seguido.'],
    ['Ándale. No te estoy pidiendo ganas, te pido una pregunta.', 'Las ganas llegan después de empezar, no antes. Empieza feo, empieza lento, pero empieza.'],
  ],
  cansancio: [
    ['{n}cansado no es lo mismo que flojo.', 'Si dormiste mal o fue un día pesado, haz lo mínimo: cuatro preguntas y cierras. Mantener el hilo ya es ganar el día.'],
    ['Descansar también es parte del plan. Rendirse no.', 'Lo que estudias se acomoda mientras duermes. Haz cuatro bien hechas, vete a dormir y mañana sigues.'],
  ],
};
const SEE = ['Te sientas. Hay una pregunta en la pantalla y te late rápido el corazón. Está bien.', 'La lees completa, despacio. Encuentras la palabra que manda.', 'Dudas entre dos. Respiras. Tachas la que no contesta lo que preguntan.', 'Eliges. Pasas a la siguiente. Así, una por una, hasta la última.'];

const HOUR = 3600000;
/* How it has gone the other times: each moment counts once (taps within 30 minutes are the same one), and it was won if at
   least one question was answered in the next hour and a half. */
export function record(state, now = Date.now()) {
  const at = []; for (const e of state.log) if (e.k === 'animo' && now - e.t > HOUR / 2 && !(at.length && e.t - at.at(-1) < HOUR / 2)) at.push(e.t);
  let won = 0; const met = new Set();
  for (const t of at) { const got = state.answers.filter((a) => a.t > t && a.t <= t + 1.5 * HOUR); if (got.length) won++; got.forEach((a) => met.add(a)); }
  return { times: at.length, won, answers: met.size };
}
const proof = () => {
  const r = record(S), n = S.answers.length;
  if (r.won) return `Ya te había pasado ${r.times === 1 ? 'una vez' : `${r.times} veces`}. ${r.won === r.times ? (r.times === 1 ? 'Seguiste' : 'Todas seguiste') : `En ${r.won} seguiste`} y contestaste ${r.answers} pregunta${r.answers === 1 ? '' : 's'}.`;
  return n >= 10 ? `Llevas ${n} preguntas contestadas. Ninguna se contestó sola.` : '';
};

const voice = () => { const v = window.speechSynthesis?.getVoices() || []; return v.find((x) => /es[-_]MX/i.test(x.lang)) || v.find((x) => /es[-_](US|419)/i.test(x.lang)) || v.find((x) => /^es/i.test(x.lang)); };
export const hush = () => window.speechSynthesis?.cancel();
export function say(text, done) { hush(); const u = new SpeechSynthesisUtterance(text), v = voice(); u.lang = v?.lang || 'es-MX'; if (v) u.voice = v; u.rate = 1; if (done) u.onend = done; window.speechSynthesis.speak(u); }

const STUDY = /^#\/(bloque\/\w+\/\w|concepto\/|practicar\/\w|coach|errores|jugar|tarjetas|tema\/)/;
let box = null, timer = 0;
export function openAnimo(start) {
  if (box) return;
  const here = STUDY.test(location.hash), name = localStorage.getItem('ruta70-name');
  let feel = null, turn = 0;
  box = document.createElement('dialog'); box.className = 'an'; box.setAttribute('aria-label', 'Tu coach');
  document.body.append(box);
  const quit = () => { clearInterval(timer); hush(); box?.remove(); box = null; };
  box.addEventListener('close', quit);
  box.addEventListener('keydown', (e) => e.stopPropagation()); // 1-4 must not answer the question behind
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  window.addEventListener('hashchange', () => box?.close(), { once: true });
  const show = (html) => { clearInterval(timer); hush(); box.innerHTML = `<div class="an-in"><button class="iconbtn an-x" aria-label="Cerrar">✕</button>${html}</div>`; box.querySelector('.an-x').onclick = () => box.close(); };
  const on = (sel, fn) => box.querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  // back to work: to the same question, or to what today has next
  const go = (small) => {
    let to = '#/practicar/cinco';
    if (!small) { if (here) return box.close(); try { const m = mission(); to = /simulacro/.test(m.now?.href) ? `#/bloque/${m.b}` : m.now?.href || to; /* never start an exam's clock by surprise */ } catch { /* the four questions */ } }
    box.close(); location.hash = to;
  };

  const ask = () => {
    show(`<p class="an-k">Para tantito</p><h2 tabindex="-1">¿Qué traes ahorita?</h2><div class="an-list">${FEEL.map(([k, t, s]) => `<button class="an-f" data-f="${k}"><b>${t}</b><small>${s}</small></button>`).join('')}</div>`);
    on('[data-f]', (b) => { feel = b.dataset.f; turn = S.log.filter((e) => e.k === 'animo' && e.v === feel).length; logEv('animo', { v: feel }); save(); talk(); });
  };
  const talk = () => {
    const list = SAY[feel], [a, b] = list[turn % list.length], tired = feel === 'cansancio';
    let line = a.replace('{n}', name ? `${name}, ` : ''); line = line[0].toUpperCase() + line.slice(1);
    const why = S.settings.why, p = proof();
    show(`<p class="an-k">${FEEL.find(([k]) => k === feel)[1]}</p><h2 tabindex="-1">${esc(line)}</h2><p class="an-b">${esc(b)}</p>
      ${p ? `<p class="an-p">${esc(p)}</p>` : ''}${why ? `<p class="an-w"><span>Lo haces por esto</span>${esc(why)}</p>` : ''}
      <button class="btn brand lg an-go" data-go>${tired ? 'Solo cuatro y cierro' : here ? 'Va, la que sigue' : 'Va, un paso'}</button>
      <div class="an-more"><button class="btn sm" data-air>Respirar un minuto</button><button class="btn sm" data-see>Visualizarlo</button><button class="btn sm" data-turn>Dime otra cosa</button>${window.speechSynthesis && voice() ? '<button class="btn sm" data-say>Escucharlo</button>' : ''}<button class="btn sm ghost" data-why>${why ? 'Cambiar mi porqué' : 'Escribir mi porqué'}</button></div>`);
    on('[data-go]', () => go(tired)); on('[data-turn]', () => { turn++; talk(); }); on('[data-air]', air); on('[data-see]', () => see(0)); on('[data-why]', reason); on('[data-say]', () => say(`${line} ${b}`));
    box.querySelector('[data-go]').focus();
  };
  const air = () => {
    show('<p class="an-k">Un minuto</p><div class="an-air"><i></i><b aria-live="polite">Inhala</b></div><p class="an-b an-c" data-left></p><button class="btn brand lg an-go" data-go>Ya, vamos</button>');
    on('[data-go]', () => go(feel === 'cansancio'));
    const t0 = Date.now(), b = box.querySelector('.an-air b'), left = box.querySelector('[data-left]');
    const tick = () => {
      const s = Math.floor((Date.now() - t0) / 1000), w = s % 10 < 4 ? 'Inhala' : 'Suelta despacio';
      if (s >= 60) { clearInterval(timer); box.querySelector('.an-air').classList.add('end'); b.textContent = 'Listo'; left.textContent = 'Los nervios pueden seguir ahí. Tú también.'; return; }
      if (b.textContent !== w) b.textContent = w; left.textContent = `Quedan ${60 - s} segundos`;
    };
    tick(); timer = setInterval(tick, 250); box.querySelector('[data-go]').focus();
  };
  const see = (i) => {
    const end = i === SEE.length - 1;
    show(`<p class="an-k">Visualízalo · ${i + 1} de ${SEE.length}</p><h2 tabindex="-1" class="an-see">${esc(SEE[i])}</h2><button class="btn brand lg an-go" ${end ? 'data-go' : 'data-n'}>${end ? 'Va, ahora de verdad' : 'Lo veo'}</button>`);
    on('[data-n]', () => see(i + 1)); on('[data-go]', () => go(feel === 'cansancio')); box.querySelector('.an-go').focus();
  };
  const reason = () => {
    show(`<p class="an-k">Tu porqué</p><h2>¿Para qué haces esto?</h2><p class="an-b">Una frase, con tus palabras. Te la recuerdo cuando te pegue. Solo la ves tú: no va a la IA ni a los correos.</p><form><textarea class="field" name="w" maxlength="200" rows="3" aria-label="Mi porqué">${esc(S.settings.why || '')}</textarea><button class="btn brand lg an-go">Guardar</button></form>`);
    box.querySelector('form').onsubmit = (e) => { e.preventDefault(); setSetting('why', e.target.elements.w.value.trim()); talk(); };
    box.querySelector('textarea').focus();
  };
  window.speechSynthesis?.getVoices(); // the first call only starts loading them
  box.showModal(); ask(); start?.();
}
/* For the end of a block: only on a day when it was hard. */
export function overcame(state = S, now = Date.now()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  const first = state.log.find((e) => e.k === 'animo' && e.t >= d.getTime()); if (!first) return '';
  const n = state.answers.filter((a) => a.t > first.t && a.t <= now).length;
  return n ? `Hoy te pegó y no te fuiste: después de eso contestaste ${n} pregunta${n === 1 ? '' : 's'}.` : '';
}
