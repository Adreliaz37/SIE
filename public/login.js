(function () { var el = document.getElementById('cd-d'); if (!el) return; var d = Math.ceil((new Date((function () { try { var s = JSON.parse(localStorage.getItem('ruta70-state-v1')); if (s && s.v >= 2 && s.settings.examDate) return s.settings.examDate; } catch (e) { /* first visit */ } return '2027-02-05'; })() + 'T08:00:00') - new Date()) / 864e5); el.textContent = d > 0 ? d : d === 0 ? 'Hoy' : '✓'; })();
(function () {
  var f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
  f.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = ''; go.disabled = true; go.textContent = 'Entrando…';
    fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-sie': '1' }, body: JSON.stringify({ u: f.u.value, p: f.p.value }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (r) { if (r.ok) location.href = '/app'; else { err.textContent = r.j.error || 'No se pudo entrar.'; go.disabled = false; go.textContent = 'Entrar'; f.p.select(); } })
      .catch(function () { err.textContent = 'Sin conexión. Intenta de nuevo.'; go.disabled = false; go.textContent = 'Entrar'; });
  });
})();
