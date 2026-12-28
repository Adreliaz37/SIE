// Landing: days to the exam and a slowly turning constellation of concepts (no library, plain SVG)
(function () {
  // the date you set in the app, if this browser knows it
  var exam = new Date((function () { try { var s = JSON.parse(localStorage.getItem('ruta70-state-v1')); if (s && s.v >= 2 && s.settings.examDate) return s.settings.examDate; } catch (e) { /* first visit */ } return '2027-02-05'; })() + 'T08:00:00');
  var d = Math.ceil((exam - new Date()) / 864e5);
  var el = document.getElementById('cd-d');
  if (el) el.textContent = d > 0 ? d : d === 0 ? 'Hoy' : '✓';
  var svg = document.getElementById('constellation');
  if (!svg) return;
  var NS = 'http://www.w3.org/2000/svg';
  var labels = ['SEC', 'FINRA', 'MSRB', 'Fed', 'Reg BI', 'T+1', 'Options', 'Bonds', 'Mutual funds', 'Margin', 'AML', 'IPO', 'Reg D', 'Insider trading', 'REIT', 'ETF', 'Suitability', 'U4', 'SIPC', 'Yield curve', 'Rule 3220', 'Muni', 'Short sale', 'Prospectus'];
  var colors = ['#1b6d84', '#6c4bcf', '#9a520f', '#157a45', '#802729'];
  var pts = labels.map(function (l, i) {
    var phi = Math.acos(1 - 2 * (i + .5) / labels.length), th = Math.PI * (1 + Math.sqrt(5)) * i;
    return { l: l, x: Math.cos(th) * Math.sin(phi), y: Math.sin(th) * Math.sin(phi), z: Math.cos(phi), c: colors[i % colors.length] };
  });
  var links = [];
  pts.forEach(function (p, i) { pts.forEach(function (q, j) { if (j > i && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < .78) links.push([i, j]); }); });
  var gl = document.createElementNS(NS, 'g'), gn = document.createElementNS(NS, 'g');
  svg.appendChild(gl); svg.appendChild(gn);
  var lines = links.map(function () { var l = document.createElementNS(NS, 'line'); l.setAttribute('stroke', '#1F4A59'); gl.appendChild(l); return l; });
  var nodes = pts.map(function (p) {
    var g = document.createElementNS(NS, 'g'), c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text');
    c.setAttribute('fill', p.c); t.textContent = p.l; t.setAttribute('font-family', 'Inter, sans-serif'); t.setAttribute('font-size', '12'); t.setAttribute('fill', '#0f2433');
    g.appendChild(c); g.appendChild(t); gn.appendChild(g); return { g: g, c: c, t: t };
  });
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, a = 0.6;
  function frame() {
    a += reduce ? 0 : 0.0025;
    var ca = Math.cos(a), sa = Math.sin(a), P = pts.map(function (p) {
      var x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca, y = p.y * .92 + z * .2, s = 1 / (1.9 - z * .5);
      return { x: 250 + x * 190 * s, y: 250 + y * 190 * s, z: z, s: s };
    });
    links.forEach(function (l, i) { var p = P[l[0]], q = P[l[1]], o = .07 + .16 * ((p.z + q.z) / 2 + 1) / 2;
      lines[i].setAttribute('x1', p.x); lines[i].setAttribute('y1', p.y); lines[i].setAttribute('x2', q.x); lines[i].setAttribute('y2', q.y); lines[i].setAttribute('stroke-opacity', o.toFixed(3)); });
    P.forEach(function (p, i) { var n = nodes[i], o = .35 + .65 * (p.z + 1) / 2;
      n.c.setAttribute('cx', p.x); n.c.setAttribute('cy', p.y); n.c.setAttribute('r', (4 + 4 * p.s).toFixed(2)); n.c.setAttribute('fill-opacity', o.toFixed(2));
      n.t.setAttribute('x', p.x + 9); n.t.setAttribute('y', p.y + 4); n.t.setAttribute('fill-opacity', (o * .95).toFixed(2)); });
    if (!reduce) requestAnimationFrame(frame);
  }
  frame();
})();
