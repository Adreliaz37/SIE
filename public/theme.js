/* Light or dark before the first paint: what was chosen, or what the device uses. ruta70Theme(choice) applies and remembers it. */
(function () {
  var dark = window.matchMedia ? matchMedia('(prefers-color-scheme:dark)') : { matches: false }, chosen = 'auto';
  window.ruta70Theme = function (want) {
    if (want) { chosen = want; try { localStorage.setItem('ruta70-theme', want); } catch (e) { /* private window */ } }
    var t = chosen === 'auto' ? (dark.matches ? 'dark' : 'light') : chosen;
    document.documentElement.dataset.theme = t;
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#120a0b' : t === 'light' ? '#FBF5EE' : '#f6f6f5';
    return t;
  };
  try { chosen = localStorage.getItem('ruta70-theme') || 'auto'; } catch (e) { /* private window */ }
  window.ruta70Theme();
  // the size of letter on a computer: 0, 1 or 2
  window.ruta70Letra = function (n) { try { if (n === undefined) n = localStorage.getItem('ruta70-letra') || 0; else localStorage.setItem('ruta70-letra', n); } catch (e) { n = n || 0; } document.documentElement.dataset.letra = n; return Number(n); };
  window.ruta70Letra();
  if (dark.addEventListener) dark.addEventListener('change', function () { window.ruta70Theme(); });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-flip]'); if (b) window.ruta70Theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); });
})();
