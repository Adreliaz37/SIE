/* Drawing without a graphics card. When the browser has WebGL off (Chrome without hardware acceleration, some work computers,
   remote desktops) the phoenix and the 3D map are drawn here, on a plain canvas, from the same three.js scene. Each one offers
   what the WebGL renderer does: domElement, setPixelRatio, setSize, render, dispose. */
const fract = (x) => x - Math.floor(x), step01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* The map: sprites, lines, sparks and the ring of the selected vertex. */
export function flat(T, canvas) {
  const x = canvas.getContext('2d'), v = new T.Vector3(), M = new T.Matrix4(), tint = new Map(); let W = 1, H = 1, r = 1;
  const at = (a, i) => { v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(M); return v.z > 1 || v.z < -1 ? null : [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const colored = (img, color) => { // the spark texture is white: painted once with its colour
    const k = color.getHexString(); if (tint.has(k)) return tint.get(k);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = `#${k}`; g.fillRect(0, 0, c.width, c.height); tint.set(k, c); return c;
  };
  const lines = (o) => {
    const p = o.geometry.attributes.position, c = o.geometry.attributes.color; if (!p) return;
    const by = new Map(); for (let i = 0; i < p.count; i += 2) { const k = c ? `${c.array[i * 3] * 255 | 0},${c.array[i * 3 + 1] * 255 | 0},${c.array[i * 3 + 2] * 255 | 0}` : ''; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    x.globalAlpha = o.material.opacity; x.lineWidth = r;
    for (const [k, list] of by) { x.strokeStyle = k ? `rgb(${k})` : `#${o.material.color.getHexString()}`; x.beginPath(); for (const i of list) { const a = at(p.array, i * 3), b = a && at(p.array, i * 3 + 3); if (b) { x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } } x.stroke(); }
  };
  return {
    domElement: canvas, soft: true, setPixelRatio(n) { r = Math.min(1.5, n); }, dispose() {},
    setSize(w, h) { canvas.width = W = Math.max(1, Math.round(w * r)); canvas.height = H = Math.max(1, Math.round(h * r)); },
    render(scene, cam) {
      scene.updateMatrixWorld(); cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const F = cam.projectionMatrix.elements[5] * H / 2, far = (o) => -v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z;
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = `#${scene.background.getHexString()}`; x.fillRect(0, 0, W, H);
      const all = scene.children.filter((o) => o.visible && o.material.opacity > 0).map((o) => [o, o.isSprite || o.isMesh ? far(o) : 1e9]).sort((a, b) => a[0].renderOrder - b[0].renderOrder || b[1] - a[1]);
      for (const [o, z] of all) {
        if (o.isLineSegments) lines(o);
        else if (o.isPoints) { const p = o.geometry.attributes.position, img = colored(o.material.map.image, o.material.color); x.globalAlpha = 1; for (let i = 0; i < p.count; i++) { const q = at(p.array, i * 3); if (!q) continue; const w = cam.projectionMatrix.elements[5], s = o.material.size * F / v.set(p.array[i * 3], p.array[i * 3 + 1], p.array[i * 3 + 2]).applyMatrix4(cam.matrixWorldInverse).z / -w * 1.15; x.drawImage(img, q[0] - s / 2, q[1] - s / 2, s, s); } }
        else if (z > 1) {
          const q = at([o.position.x, o.position.y, o.position.z], 0); if (!q) continue;
          x.globalAlpha = o.material.opacity * Math.max(.25, Math.exp(-((scene.fog?.density * z) ** 2)));
          if (o.isSprite) { const w = o.scale.x * F / z, h = o.scale.y * F / z; if (w > 1.5) x.drawImage(o.material.map.image, q[0] - w / 2, q[1] - h / 2, w, h); }
          else { x.strokeStyle = `#${o.material.color.getHexString()}`; x.lineWidth = Math.max(1.5, .18 * o.scale.x * F / z); x.beginPath(); x.arc(q[0], q[1], 1.09 * o.scale.x * F / z, 0, 7); x.stroke(); }
        }
      }
    },
  };
}

/* The phoenix: light is added point by point in a buffer, as the shaders of phoenix.js do. `d` holds the same arrays. */
export function fire(T, d) {
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d'), M = new T.Matrix4(); let W = 1, H = 1, r = 1, L = null, img = null, D = null;
  const veil = document.createElement('canvas'), vx = veil.getContext('2d'); // the grain and the lights, put over the blades
  const { U, G, sway, now } = d, q = [0, 0, 0];
  const proj = (x0, y0, z0, moved = true) => { const p = moved ? sway([x0, y0, z0], U.t.value) : [x0, y0, z0], e = M.elements, w = e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15]; if (w <= 0) return 0; q[0] = ((e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]) / w + 1) / 2 * W; q[1] = (1 - (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]) / w) / 2 * H; return w; };
  const add = (px, py, R, G_, B, a) => { if (px < 0 || py < 0 || px >= W || py >= H) return; const i = (py * W + px) * 3; L[i] += R * a; L[i + 1] += G_ * a; L[i + 2] += B * a; if (D) D[py * W + px] += a; };
  const spot = (cx, cy, size, R, G_, B, a, soft) => { // a round light; `soft` gives its strength by distance, 0 at the centre and 1 at the edge
    const k = size / 2; if (k < .7) return add(cx | 0, cy | 0, R, G_, B, a * Math.min(1, size * size * .4));
    for (let j = Math.ceil(cy - k - .5); j <= cy + k - .5; j++) for (let i = Math.ceil(cx - k - .5); i <= cx + k - .5; i++) { const m = Math.hypot(i + .5 - cx, j + .5 - cy) / k; if (m < 1) add(i, j, R, G_, B, a * soft(m)); }
  };
  const line = (p, col) => { for (let i = 0; i < p.length; i += 6) { if (!proj(p[i], p[i + 1], p[i + 2])) continue; const ax = q[0], ay = q[1]; if (!proj(p[i + 3], p[i + 4], p[i + 5])) continue; const n = Math.max(1, Math.ceil(Math.max(Math.abs(q[0] - ax), Math.abs(q[1] - ay)))), c = col(i / 3); if (c[3] > .01) for (let k = 0; k < n; k++) add((ax + (q[0] - ax) * k / n) | 0, (ay + (q[1] - ay) * k / n) | 0, c[0], c[1], c[2], c[3]); } };
  const ash = (R, G_, B, f) => { const k = step01(.1, .5, f), g = .3 + (R * .3 + G_ * .5 + B * .2) * .8; return [.5 * g + (R - .5 * g) * k, .45 * g + (G_ - .45 * g) * k, .47 * g + (B - .47 * g) * k]; }; // unlit it is ash, as in the shader
  const glow = (m) => { const a = 1 - step01(0, 1, m); return a * a; }, round = (m) => 1 - step01(0, 1, m);
  return {
    domElement: canvas, soft: true, setPixelRatio(n) { r = Math.min(1.25, n); }, ratio: () => r, dispose() { L = img = null; },
    setSize(w, h) { canvas.width = W = Math.max(1, Math.round(w * r)); canvas.height = H = Math.max(1, Math.round(h * r)); veil.width = W; veil.height = H; L = new Float32Array(W * H * 3); img = x.createImageData(W, H); },
    render(scene, cam) {
      cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(scene.children[0].matrixWorld);
      const t = U.t.value, px = U.px.value, lit = U.lit.value, sel = U.sel.value, F = (i) => (i < 0 ? .55 : lit[i]), ink = U.ink.value > .5; L.fill(0); D = ink ? D?.length === W * H ? D.fill(0) : new Float32Array(W * H) : null;
      const hue = (o, e, f) => { if (!ink) { const c = ash(...d.heat(o.hot[e]), f).map((v) => v * 255 | 0); return `rgba(${c},${o.a * (o.tone[0] > .7 ? .2 + .5 * f : .13 + .26 * f)})`; } const u = o.tone[e], v = u > .7 ? Math.min(1, u + .03) : (u - .04) + (.94 - u) * .1 * (1 - f), k = u >= .85 ? 0 : e ? Math.min(.9, Math.max(0, f - .13) * 1.6) : Math.max(0, f - .5) * .7; return `rgba(${[.86, .27, .06].map((q) => Math.max(4, (v + (q - v) * k) * 255 | 0))},${o.a})`; };
      x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.globalCompositeOperation = ink ? 'source-over' : 'lighter';
      for (const o of G.polys) { const f = F(o.c), e = o.ends.map((p) => (proj(...p), [q[0], q[1]])), g = x.createLinearGradient(...e[0], ...e[1]); g.addColorStop(ink ? .4 : 0, hue(o, 0, f)); g.addColorStop(1, hue(o, 1, f)); x.fillStyle = g; x.beginPath(); o.pts.forEach((p, i) => { proj(...p); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.fill(); }
      for (let i = 0; i < G.id.length; i++) {
        const j = i * 3, a = G.pos[j], b = G.pos[j + 1], f = F(G.id[i]), w = proj(a, b, G.pos[j + 2]); if (!w) continue;
        const k = .8 + .2 * Math.sin(t * 3 + a * 9 + b * 7), m = .8 + .45 * f; if (ink) { spot(q[0], q[1], G.size[i] * px * .05 / w * k, .1, .1, .1, .34 * k, glow); continue; } spot(q[0], q[1], G.size[i] * px * (.044 + .024 * f) / w * k, ...ash(G.col[j], G.col[j + 1], G.col[j + 2], f).map((v) => v * m), (.62 + .36 * f) * k, glow);
      }
      line(G.lp, (i) => { const f = F(G.li[i]), s = step01(.9, 1, fract(G.lt[i] - t * .16)); return ink ? [.2 + .65 * s, .2 + .08 * s, .2 - .15 * s, .1 + .55 * s * (.3 + f)] : [...ash(G.lc[i * 3], G.lc[i * 3 + 1], G.lc[i * 3 + 2], f), .1 + .3 * f + .7 * s * (.35 + f)]; });
      line(d.ep, (i) => { const a = d.ec[i * 2], b = d.ec[i * 2 + 1], mine = sel < 0 ? 0 : a === sel || b === sel ? 1 : -1, s = 1 - step01(0, .12, Math.abs(fract(t * .13 + d.eb[i]) * 1.3 - .15 - d.ea[i])), k = Math.max(s, Math.max(mine, 0) * .6), base = mine > 0 ? .95 : mine < 0 ? .05 : .2; return ink ? [.32 + .53 * k, .33 - .05 * k, .36 - .31 * k, base * 1.1 + s * (mine < 0 ? .1 : .6)] : [.45 + .55 * k, .8 + .13 * k, 1 - .3 * k, base + s * (mine < 0 ? .1 : .8)]; });
      for (let i = 0; i < d.bs.length; i++) { const s = d.bs[i], k = fract(d.bp[i * 3 + 1] + t * (.02 + .035 * s)), w = proj(d.bp[i * 3] + Math.sin(t * .5 + s * 40) * .25, -3.7 + k * 7.4, d.bp[i * 3 + 2], false); if (w) spot(q[0], q[1], px * (.014 + .028 * s) / w, ...(ink ? s > .6 ? [.88, .32, .06] : [.35, .35, .35] : [1, .45 + .35 * s, .15]), Math.sin(k * 3.1416) * .75 * (.55 + .45 * Math.sin(t * 4 + s * 60)), round); }
      for (let i = 0; i < d.count; i++) {
        const w = proj(...G.at[i]), f = lit[i], hot = i === sel ? 1 : i === now ? .6 + .4 * Math.sin(t * 3) : 0, h = Math.max(f, hot); if (!w) continue;
        spot(q[0], q[1], px * (.13 + .07 * f + .13 * hot) / w, ...(ink ? h > .5 ? [.8, .24, .04] : [.12, .12, .12] : [1, .62 + .34 * h, .32 + .46 * h]), 1, (m) => Math.min(1, (1 - step01(.24, .34, m)) * (.6 + .4 * h) + (1 - step01(0, .1, Math.abs(m - .62))) * (.25 + hot) + (1 - m) ** 2.2 * (.4 + f + hot) * (ink ? .14 : .55)));
      }
      const o = img.data; if (ink) for (let i = 0, j = 0, k = 0; k < D.length; i += 4, j += 3, k++) { const a = D[k]; if (a < .004) { o[i + 3] = 0; continue; } o[i] = L[j] / a * 255; o[i + 1] = L[j + 1] / a * 255; o[i + 2] = L[j + 2] / a * 255; o[i + 3] = Math.min(1, a) * 255; }
      else for (let i = 0, j = 0; j < L.length; i += 4, j += 3) { const a = Math.max(L[j], L[j + 1], L[j + 2]); if (a < .004) { o[i + 3] = 0; continue; } const c = Math.min(1, a), n = 255 / c; o[i] = L[j] * n; o[i + 1] = L[j + 1] * n; o[i + 2] = L[j + 2] * n; o[i + 3] = c * 255; }
      vx.putImageData(img, 0, 0); x.drawImage(veil, 0, 0);
    },
  };
}
