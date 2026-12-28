// Landing: days to the exam. The phoenix is public/bird.js
(function () {
  // the date you set in the app, if this browser knows it
  var exam = new Date((function () { try { var s = JSON.parse(localStorage.getItem('ruta70-state-v1')); if (s && s.v >= 2 && s.settings.examDate) return s.settings.examDate; } catch (e) { /* first visit */ } return '2027-02-05'; })() + 'T08:00:00');
  var d = Math.ceil((exam - new Date()) / 864e5);
  var el = document.getElementById('cd-d');
  if (el) el.textContent = d > 0 ? d : d === 0 ? 'Hoy' : '✓';
})();
