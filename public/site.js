// Landing: days to the exam. The phoenix is public/bird.js
(function () {
  // the date you set in the app, if this browser knows it
  var exam = new Date((function () { try { var s = JSON.parse(localStorage.getItem('ruta70-state-v1')); if (s && s.v >= 2 && s.settings.examDate) return s.settings.examDate; } catch (e) { /* first visit */ } return '2027-02-05'; })() + 'T08:00:00');
  var d = Math.ceil((exam - new Date()) / 864e5);
  var el = document.getElementById('cd-d');
  if (el) el.textContent = d > 0 ? d : d === 0 ? 'Hoy' : '✓';
})();

/* Going down the page lights the phoenix: the stage stays still while its five ages go by, and the word at the foot fills
   with fire. Everything reads from where the scroll is, so going back up undoes it. With reduced motion, or on a very low
   screen, the page is a plain one. public/bird.js listens to `ascent`. */
(function () {
  var wrap = document.getElementById('ascent'), end = document.getElementById('end'); if (!wrap || !end) return;
  var ages = [].slice.call(wrap.querySelectorAll('.ages li')), caption = wrap.querySelector('.caption'), busy = false, HERO = 0.13, on = window.ruta70Rise(), wide = innerWidth, last = 0, foot = 0;
  function read() {
    busy = false;
    var vh = innerHeight, r = wrap.getBoundingClientRect(), p = on ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh))) : 0;
    last = p; foot = r.bottom;
    var q = (p - HERO) / (1 - HERO), k = !on || q < 0 ? -1 : Math.min(4, Math.floor(q * 5));
    wrap.classList.toggle('going', k >= 0); caption.inert = k >= 0;
    ages.forEach(function (li, i) { li.className = i === k ? 'now' : i < k ? 'was' : ''; });
    wrap.style.setProperty('--p', Math.max(0, q).toFixed(4));
    var e = end.getBoundingClientRect(); end.style.setProperty('--f', (on ? Math.min(1, Math.max(0, (vh - e.top) / Math.max(1, e.height))) : 1).toFixed(3));
    window.ruta70Ascent = { on: on, p: p, q: Math.max(0, q) }; dispatchEvent(new Event('ascent'));
  }
  function ask() { if (!busy) { busy = true; requestAnimationFrame(read); } }
  // turning the phone can change the kind of page: the reader stays where they were. Its bars, which come and go, do not.
  function turn() {
    if (innerWidth !== wide) {
      wide = innerWidth; var was = on, p = last, inside = was ? p < 1 : foot > innerHeight * 0.5; on = window.ruta70Rise();
      if (on !== was) { var h = wrap.offsetHeight, top = wrap.getBoundingClientRect().top + scrollY; scrollTo(0, inside ? top + (on ? p * (h - innerHeight) : 0) : top + h - foot); }
    }
    ask();
  }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', turn);
  matchMedia('(prefers-reduced-motion:reduce)').addEventListener?.('change', function () { wide = -1; turn(); });
  read();
})();
