// Before the landing is drawn: does the phoenix rise with the scroll here? Decided first so the page has its real height from
// the start (going back or reloading returns to the same place). public/site.js decides again only if the width changes.
window.ruta70Rise = function () {
  var on = matchMedia('(min-height:600px) and (prefers-reduced-motion:no-preference)').matches;
  document.documentElement.classList.toggle('rise', on); return on;
};
window.ruta70Rise();
