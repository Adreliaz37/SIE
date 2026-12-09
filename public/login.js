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
