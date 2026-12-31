'use strict';
/* Reminders by email, sent by the server so they arrive with the app closed. Everything is read from the saved progress:
     every day at the chosen hour, only if the day's minimum is not done; it carries one quick question
     away 2 days, 1 week, 2 weeks, 1 month, 2 months: one email each, and no daily ones meanwhile
     Sunday: hours, percentage by section, the three weakest concepts, next week's plan, and the decision about the date
   The address, the hour and the pause are set in Ajustes. Sending needs RESEND_API_KEY (and MAIL_FROM once a domain is
   verified); without it nothing is sent and the app says so. What was sent is kept in DATA_DIR, so a restart never repeats
   an email. */
const fs = require('fs');
const path = require('path');
const state = require('./state');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const TZ = 'America/Chicago';
const AWAY = [60, 30, 14, 7, 2];
const URL_ = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const on = () => !!process.env.RESEND_API_KEY;
const file = (u) => path.join(DATA_DIR, `mail-${String(u).toLowerCase().replace(/[^a-z0-9_-]/g, '')}.json`);
const sentOf = (u) => { try { return JSON.parse(fs.readFileSync(file(u), 'utf8')); } catch { return {}; } };
const validTo = (x) => typeof x === 'string' && x.length < 200 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(x);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function clock(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), min: Number(p.minute), sunday: p.weekday === 'Sun' };
}
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const back = (day, n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);

/* Which email goes now, or null. `min(day)` gives the active minutes of a day; `sent` what already went. */
function due(s, sent, now, min, practice = min, start = '2026-12-29') { // paper counts as having studied, not toward the practice of the day
  const m = s?.settings?.mail;
  if (!m?.on || !validTo(m.to)) return null;
  const { day, hour, sunday } = clock(now), at = Number.isInteger(m.hour) ? m.hour : 21;
  if (hour < at || sent.last === day) return null; // at most one a day
  const days = [...new Set([...Object.keys(s.time || {}), ...Object.keys(s.days || {}), ...(s.hours || []).map((h) => h.day)])].filter((d) => d <= day && min(d) >= 5).sort();
  const left = s.settings.examDate ? between(day, s.settings.examDate) : 99;
  if (left <= 0) return null; // exam day and after: nothing to ask for
  let lastDay = days[days.length - 1];
  if (day >= start && (!lastDay || lastDay < back(start, 1))) lastDay = back(start, 1); // the plan has begun: its empty days count
  if (!lastDay) return sent.first ? null : { kind: 'hoy', min: 0 }; // never studied here: one invitation, not one a day
  const away = between(lastDay, day), free = away === 2 && new Date(Date.parse(back(day, 1))).getUTCDay() === 0, gone = away >= 2 && !free ? { away, step: AWAY.find((x) => away >= x), lastDay } : null;
  if (sunday) return { kind: 'semana', left, ...gone, week: Array.from({ length: 7 }, (_, i) => min(back(day, i))) };
  if (gone) return sent.away?.[lastDay] >= gone.step ? null : { kind: 'fuera', ...gone };
  const goal = left === 1 ? 20 : Math.max(5, Number(s.settings.dayMin) || 120), done = practice(day);
  return done < goal ? { kind: 'hoy', min: done, goal, left } : null;
}

const button = (href, label) => `<p style="margin:26px 0"><a href="${href}" style="background:#c2410c;color:#fff;text-decoration:none;font-weight:700;padding:15px 26px;border-radius:999px;display:inline-block">${label}</a></p>`;
function letter(d, s, ask) {
  const five = `${URL_}/app#/practicar/cinco`, name = 'Fénix';
  let subject, body, cta = [five, 'Empezar con 5 minutos'];
  if (d.kind === 'hoy') {
    subject = d.min ? `Te faltan ${d.goal - d.min} minutos hoy` : 'Tu estudio de hoy: una pregunta para empezar';
    body = `<p>${d.min ? `Hoy llevas ${d.min} minutos. Con ${d.goal - d.min} más cierras el día.` : 'Empieza con esta. Piénsala antes de abrir la app:'}</p>`;
    if (ask) { body += `<p style="font:italic 20px/1.45 Georgia,serif;color:#63301f;border-left:3px solid #c2410c;padding-left:16px">${esc(ask.text)}</p>`; cta = [`${URL_}/app#/${ask.href}`, 'Contestar']; }
  } else if (d.kind === 'fuera') {
    subject = d.away < 7 ? 'Cinco minutos y ya volviste' : 'Aquí sigue todo, cuando quieras';
    body = `<p>${d.away < 7 ? 'Dos días pasan rápido. Volver cuesta menos de lo que parece: cuatro preguntas.' : 'Tu progreso está guardado. No hay nada que ponerse al corriente: solo cuatro preguntas para retomar.'}</p>`;
  } else {
    const w = d.plan;
    subject = 'Tu semana en Fénix';
    const row = (a, b) => `<tr><td style="padding:7px 0;border-top:1px solid #e9e1d5">${a}</td><td style="padding:7px 0;border-top:1px solid #e9e1d5;text-align:right"><b>${b}</b></td></tr>`;
    body = `<p style="font-size:20px"><b>${w.hours} de ${w.goal} horas</b> de práctica${w.book ? `, y ${w.book} min de lectura aparte` : ''}.${d.left > 0 ? ` ${d.left === 1 ? 'Mañana es tu examen.' : `Faltan ${d.left} días para tu examen.`}` : ''}</p>
      ${w.lack >= 30 ? `<p><b>No alcanzó: faltaron ${(w.lack / 60).toFixed(1).replace('.0', '')} horas.</b></p>` : ''}${d.away >= 2 ? `<p>Llevas ${d.away} días sin estudiar: hoy bastan cuatro preguntas.</p>` : ''}
      ${w.got.length ? `<p>Dominaste: <b>${w.got.map(esc).join(', ')}</b>.</p>` : '<p>Esta semana no hubo conceptos dominados todavía.</p>'}
      <table style="width:100%;border-collapse:collapse">${w.secs.map((x) => row(esc(x.title), x.p === null ? 'Sin datos' : `${Math.round(x.p * 100)}%`)).join('')}</table>
      ${w.low?.length ? `<p><b>Por debajo de 70: ${w.low.map(esc).join(', ')}.</b> Así todavía no pasas.</p>` : ''}
      ${w.weak.length ? `<p><b>Entran primero:</b> ${w.weak.map((x) => `${esc(x.title)} (${Math.round(x.p * 100)}%)`).join(', ')}.</p>` : ''}
      ${w.next ? `<p><b>La semana que viene:</b> ${esc(w.next.title)}. ${esc(w.next.what)}.${w.next.aim ? ` Meta del examen: ${esc(w.next.aimText)}.` : ''}</p>` : ''}
      ${w.date ? `<p style="background:#fbf2df;padding:12px 14px;border-radius:10px"><b>Tu fecha.</b> ${esc(w.date)}</p>` : ''}`;
    cta = [`${URL_}/app#/semana`, 'Contestar mis tres preguntas'];
  }
  const html = `<div style="max-width:520px;margin:0 auto;padding:28px 22px;font:16px/1.55 -apple-system,Segoe UI,sans-serif;color:#24130f"><p style="color:#c2410c;font-weight:700">${name}</p>${body}${button(...cta)}<p style="font-size:13px;color:#5b6b73">¿Demasiados correos? <a href="${URL_}/app#/ajustes" style="color:#5b6b73">Cambia la hora o ponlos en pausa</a>.</p></div>`;
  return { subject, html };
}
async function send(to, mail, key) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json', ...(key ? { 'idempotency-key': key } : {}) }, body: JSON.stringify({ from: process.env.MAIL_FROM || 'Fénix <onboarding@resend.dev>', to: [to], ...mail }) });
  if (!r.ok) throw new Error(`mail ${r.status}: ${(await r.text()).slice(0, 160)}`);
}

/* The week in numbers, with the same rules the app shows (app/js/plan.mjs). Reflections never go in an email. */
async function weekly(s, now) {
  const P = await import('../app/js/plan.mjs'), data = require('./content').get(), dayOf = (t) => clock(t).day, day = clock(now).day, mon = P.mondayOf(day);
  const index = new Map();
  for (const p of data.plan) { for (const q of p.questions) index.set(q.id, [p.id]); for (const q of data.questions) if ((q.concepts || []).some((c) => p.concepts.includes(c))) index.set(q.id, [...(index.get(q.id) || []), p.id]); }
  const w = P.week(s, day), a = P.adapt(s, P.addDays(mon, 7), { dayOf, index }), date = P.decision(s, day, { dayOf });
  return { hours: (w.min / 60).toFixed(1), goal: (w.goal / 60).toFixed(1).replace('.0', ''), book: w.book, lack: Math.max(0, w.goal - w.min), low: a.low.map((n) => data.sections.find((x) => x.n === n).title_es), secs: data.sections.map((x) => ({ title: x.title_es, p: a.secs[x.n].p })), weak: a.weak.map((x) => ({ title: P.CONCEPT.get(x.id).title, p: x.p })),
    got: P.mastered(s, { dayOf }).filter((c) => (s.rounds || []).some((r) => r.c === c.id && r.done && dayOf(r.done) >= mon)).map((c) => c.title), next: P.weekFor(P.addDays(mon, 7), s.settings.examDate), date: date?.text || '' };
}

/* Looks at one user. `ask(state)` gives the quick question of the day: {text, href}. */
async function check(u, ask, now = Date.now(), post = send) {
  const s = await state.load(u);
  if (!s) return null;
  const { dayTime, sumTime } = await import('../app/js/merge.mjs'), { START } = await import('../app/js/plan-data.mjs');
  const sent = sentOf(u), d = due(s, sent, now, (k) => Math.floor(sumTime(dayTime(s, k)) / 60), (k) => { const t = dayTime(s, k); return Math.floor((sumTime(t) - (t.libro || 0)) / 60); }, START);
  if (!d) return null;
  if (d.kind === 'semana') d.plan = await weekly(s, now);
  const mail = letter(d, s, d.kind === 'hoy' ? ask?.(s) : null), day = clock(now).day;
  const next = { ...sent, last: clock(now).day, first: sent.first || clock(now).day, away: d.step ? { [d.lastDay]: d.step } : sent.away };
  // written down before it goes: if the disk fails nothing is sent, and a refused one is tried again
  const keep = (x) => { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(`${file(u)}.tmp`, JSON.stringify(x)); fs.renameSync(`${file(u)}.tmp`, file(u)); };
  keep(next);
  try { await post(s.settings.mail.to, mail, `${path.basename(file(u), '.json')}-${day}-${d.kind}`); } catch (e) { keep(sent); throw e; }
  return d.kind;
}
let tested = 0;
async function test(u) {
  if (!on()) return { error: 'sin-llave' };
  const s = await state.load(u), to = s?.settings?.mail?.to;
  if (!validTo(to)) return { error: 'correo' };
  if (Date.now() - tested < 60000) return { error: 'espera' };
  tested = Date.now();
  try { await send(to, letter({ kind: 'hoy', min: 0 }, s, { text: '¿Qué te asegura un stop, y qué no te asegura?', href: 'coach' })); return { ok: true }; } catch (e) { console.error('remind:', e.message); return { error: 'envio' }; }
}
function start(users, ask) {
  console.log(`reminders: ${on() ? 'on' : 'off (no RESEND_API_KEY)'}`);
  if (!on()) return;
  let busy = false;
  const run = async () => { if (busy) return; busy = true; for (const u of users()) await check(u, ask).then((k) => k && console.log(`reminders: sent (${k})`)).catch((e) => console.error('reminders:', e.message)); busy = false; };
  setTimeout(run, 20000).unref(); setInterval(run, 10 * 60 * 1000).unref();
}
module.exports = { weekly, on, due, letter, check, test, start, clock };
