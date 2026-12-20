/* Optik okuma çekirdeği: köşe işaretlerini bulur, perspektifi düzeltir,
   yuvarlakların doluluğunu ölçer. Tarayıcıda ve Node'da çalışır. */
(function (root) {
  'use strict';

  // Form düzenleri (mm, A4 dikey, sol üst köşe başlangıç). PDF ve yazdırılan form bundan üretilir.
  // İki düzenin köşe işaretleri, numara ve kitapçık alanları aynıdır. 50 soruluk formda
  // başlık çubuğunun sağındaki küçük kare (typeMark) doludur.
  const BASE = {
    page: { w: 210, h: 297 },
    markers: [ { x: 15, y: 15 }, { x: 195, y: 15 }, { x: 195, y: 282 }, { x: 15, y: 282 } ],
    marker: { outer: 10, white: 7, inner: 3.6 },
    orient: { x: 28, y: 11, w: 44, h: 8 },
    typeMark: { x: 75.5, y: 12, w: 5, h: 6 },
    id: { digits: 10, x0: 34, dx: 6.4, y0: 82, dy: 6.2, r: 2.3, boxY: 68, boxH: 7 },
    booklet: { opts: ['A', 'B'], x0: 131, dx: 11, y: 82, r: 2.8 }
  };
  const LAYOUTS = {
    q20: Object.assign({}, BASE, { name: 'q20', version: 1, maxQ: 20, typeBit: 0,
      q: { n: 20, perCol: 10, cols: [45, 125], dx: 10, y0: 166, dy: 10.6, r: 3.0, opts: ['A', 'B', 'C', 'D', 'E'] } }),
    q50: Object.assign({}, BASE, { name: 'q50', version: 1, maxQ: 50, typeBit: 1,
      q: { n: 50, perCol: 13, cols: [28, 72, 116, 160], dx: 7.0, y0: 158, dy: 8.6, r: 2.5, opts: ['A', 'B', 'C', 'D', 'E'] } })
  };
  const LAYOUT = LAYOUTS.q20;
  function layoutFor(n) { return (+n || 20) > 20 ? LAYOUTS.q50 : LAYOUTS.q20; }

  function bubbles(L) {
    L = L || LAYOUT;
    const id = [];
    for (let c = 0; c < L.id.digits; c++) {
      const col = [];
      for (let d = 0; d < 10; d++) col.push({ x: L.id.x0 + c * L.id.dx, y: L.id.y0 + d * L.id.dy, r: L.id.r });
      id.push(col);
    }
    const booklet = L.booklet.opts.map((_, i) => ({ x: L.booklet.x0 + i * L.booklet.dx, y: L.booklet.y, r: L.booklet.r }));
    const q = [];
    for (let i = 0; i < L.q.n; i++) {
      const col = Math.floor(i / L.q.perCol), row = i % L.q.perCol;
      q.push(L.q.opts.map((_, k) => ({ x: L.q.cols[col] + k * L.q.dx, y: L.q.y0 + row * L.q.dy, r: L.q.r })));
    }
    return { id, booklet, q };
  }

  // ---- yardımcılar ----
  function toGray(rgba, w, h) {
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    return g;
  }

  function integral(g, w, h) {
    const S = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += g[y * w + x];
        S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row;
      }
    }
    return S;
  }

  // Bradley uyarlamalı eşik: koyu piksel = 1
  function binarize(g, w, h, win, t) {
    const S = integral(g, w, h), b = new Uint8Array(w * h), r = win >> 1, W = w + 1;
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
        const cnt = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum = S[(y1 + 1) * W + x1 + 1] - S[y0 * W + x1 + 1] - S[(y1 + 1) * W + x0] + S[y0 * W + x0];
        if (g[y * w + x] * cnt < sum * t) b[y * w + x] = 1;
      }
    }
    return b;
  }

  function label(b, w, h) {
    const lab = new Int32Array(w * h), comps = [null], stack = new Int32Array(w * h);
    let n = 0;
    for (let p = 0; p < b.length; p++) {
      if (!b[p] || lab[p]) continue;
      n++;
      let sp = 0, area = 0, sx = 0, sy = 0, minx = w, miny = h, maxx = 0, maxy = 0;
      stack[sp++] = p; lab[p] = n;
      while (sp) {
        const q = stack[--sp], x = q % w, y = (q - x) / w;
        area++; sx += x; sy += y;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && b[q - 1] && !lab[q - 1]) { lab[q - 1] = n; stack[sp++] = q - 1; }
        if (x < w - 1 && b[q + 1] && !lab[q + 1]) { lab[q + 1] = n; stack[sp++] = q + 1; }
        if (y > 0 && b[q - w] && !lab[q - w]) { lab[q - w] = n; stack[sp++] = q - w; }
        if (y < h - 1 && b[q + w] && !lab[q + w]) { lab[q + w] = n; stack[sp++] = q + w; }
      }
      comps.push({ area, cx: sx / area, cy: sy / area, minx, miny, maxx, maxy });
    }
    return { lab, comps };
  }

  // Köşe işareti: içinde merkezi ayrı bir kare olan kare halka
  function findMarkers(g, w, h) {
    const Lw = Math.max(w, h);
    const b = binarize(g, w, h, Math.max(15, Math.round(Lw / 8)) | 1, 0.78);
    const { lab, comps } = label(b, w, h);
    const out = [];
    for (let i = 1; i < comps.length; i++) {
      const A = comps[i];
      const bw = A.maxx - A.minx + 1, bh = A.maxy - A.miny + 1;
      if (bw < Lw * 0.008 || bh < Lw * 0.008 || bw > Lw * 0.15 || bh > Lw * 0.15) continue;
      if (bw / bh > 2.2 || bh / bw > 2.2) continue;
      const cx = Math.round(A.cx), cy = Math.round(A.cy);
      if (Math.abs(A.cx - (A.minx + A.maxx) / 2) > bw * 0.2 || Math.abs(A.cy - (A.miny + A.maxy) / 2) > bh * 0.2) continue;
      // merkezdeki küçük bileşeni ara (merkez veya yakını)
      let j = 0;
      for (let dy = -1; dy <= 1 && !j; dy++) for (let dx = -1; dx <= 1 && !j; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const l = lab[y * w + x];
        if (l && l !== i) j = l;
      }
      if (!j) continue;
      const B = comps[j];
      if (B.minx <= A.minx || B.maxx >= A.maxx || B.miny <= A.miny || B.maxy >= A.maxy) continue;
      const ratio = B.area / A.area;
      if (ratio < 0.08 || ratio > 0.8) continue;
      const dist = Math.hypot(B.cx - A.cx, B.cy - A.cy);
      if (dist > Math.max(bw, bh) * 0.15) continue;
      // halka doluluğu: kare halka bbox'ın ~%50'si
      const fill = A.area / (bw * bh);
      if (fill < 0.25 || fill > 0.85) continue;
      out.push({ x: (A.cx * A.area + B.cx * B.area) / (A.area + B.area), y: (A.cy * A.area + B.cy * B.area) / (A.area + B.area), size: (bw + bh) / 2 });
    }
    return out;
  }

  function polyArea(p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; s += a.x * c.y - c.x * a.y; }
    return s / 2;
  }

  function orderCyclic(pts) {
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return pts.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  }

  function isConvex(p) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
      const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(z) < 1e-9) return false;
      if (!sign) sign = Math.sign(z); else if (Math.sign(z) !== sign) return false;
    }
    return true;
  }

  function pickFour(c) {
    if (c.length < 4) return null;
    c = c.slice().sort((a, b) => b.size - a.size).slice(0, 14);
    let best = null, bestScore = -1;
    const n = c.length;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let d = b + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const set = [c[a], c[b], c[d], c[e]];
      const sz = set.map(p => p.size), mx = Math.max(...sz), mn = Math.min(...sz);
      if (mx / mn > 2.5) continue;
      const o = orderCyclic(set);
      if (!isConvex(o)) continue;
      const area = Math.abs(polyArea(o));
      // köşe işaretleri arasında mesafe işaret boyuna göre çok büyük olmalı
      const side = Math.sqrt(area);
      if (side < mx * 6) continue;
      const score = area / (1 + (mx / mn - 1));
      if (score > bestScore) { bestScore = score; best = o; }
    }
    return best;
  }

  // 4 noktadan homografi (kaynak -> hedef)
  function homography(src, dst) {
    const A = [], bv = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = src[i], X = dst[i].x, Y = dst[i].y;
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); bv.push(X);
      A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); bv.push(Y);
    }
    const h = solve(A, bv);
    if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }

  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r][c] / M[c][c];
        if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map((r, i) => r[n] / r[i]);
  }

  function apply(H, x, y) {
    const d = H[6] * x + H[7] * y + H[8];
    return { x: (H[0] * x + H[1] * y + H[2]) / d, y: (H[3] * x + H[4] * y + H[5]) / d };
  }

  function makeSampler(g, w, h, H) {
    return function (mx, my) {
      const p = apply(H, mx, my);
      let x = p.x, y = p.y;
      if (x < 0) x = 0; if (y < 0) y = 0; if (x > w - 1.001) x = w - 1.001; if (y > h - 1.001) y = h - 1.001;
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
      return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
    };
  }

  function pct(arr, p) {
    const s = arr.slice().sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  }

  // Bir yuvarlağın koyuluğu: 0 boş, 1 tam siyah
  function bubbleDark(S, bub, step) {
    const ri = bub.r * 0.58, inner = [];
    for (let dy = -ri; dy <= ri + 1e-9; dy += step) for (let dx = -ri; dx <= ri + 1e-9; dx += step) {
      if (dx * dx + dy * dy <= ri * ri) inner.push(S(bub.x + dx, bub.y + dy));
    }
    const ring = [], rr = bub.r * 1.42;
    for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10; ring.push(S(bub.x + rr * Math.cos(a), bub.y + rr * Math.sin(a))); }
    const white = Math.max(pct(ring, 0.75), 1);
    // iç bölgede ortalama, ama tek tük açık pikseller (ışık yansıması) etkisini azaltmak için medyan ile harmanla
    const mean = inner.reduce((s, v) => s + v, 0) / inner.length;
    const med = pct(inner, 0.5);
    const v = 1 - (0.5 * mean + 0.5 * med) / white;
    return Math.max(0, Math.min(1, v));
  }

  function otsu(vals) {
    const bins = 50, hist = new Array(bins).fill(0);
    vals.forEach(v => hist[Math.min(bins - 1, Math.floor(v * bins))]++);
    const total = vals.length;
    let sum = 0; for (let i = 0; i < bins; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, thr = 0;
    for (let i = 0; i < bins; i++) {
      wB += hist[i]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = i; }
    }
    return (thr + 1) / bins;
  }

  // t: {hi, lo} eşikleri. Dönen pick: indeks, -1 boş, -2 çoklu
  function decide(vals, t) {
    const idx = vals.map((v, i) => i).sort((a, b) => vals[b] - vals[a]);
    const top = vals[idx[0]], second = vals[idx[1]];
    if (top < t.lo) return (top >= t.lo * 0.6 && top >= second * 3.5) ? { pick: idx[0], flag: 'zayıf' } : { pick: -1, flag: '' };
    if (top < t.hi) return (second < t.lo || top >= second * 1.6) ? { pick: idx[0], flag: 'zayıf' } : { pick: -1, flag: 'belirsiz' };
    if (second >= t.hi && second >= top * 0.72) return { pick: -2, flag: 'çoklu' };
    if (second >= t.lo && second >= top * 0.5) return { pick: idx[0], flag: 'silinti' };
    return { pick: idx[0], flag: '' };
  }

  // Basılı yuvarlak çizgilerinin beklenen yerde olup olmadığını ölçer (hizalama kontrolü)
  function alignScore(S, list) {
    let tot = 0;
    for (const b of list) {
      let best = 1e9, out = 0;
      for (const f of [0.9, 1.0, 1.1]) {
        let s = 0;
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + 0.13; s += S(b.x + b.r * f * Math.cos(a), b.y + b.r * f * Math.sin(a)); }
        if (s < best) best = s;
      }
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + 0.13; out += S(b.x + b.r * 1.5 * Math.cos(a), b.y + b.r * 1.5 * Math.sin(a)); }
      tot += (out - best) / Math.max(out, 1);
    }
    return tot / list.length;
  }

  /**
   * gray: Uint8Array (w*h). Dönen: {ok, error?, corners, id, booklet, answers[], flags[], values}
   */
  // Kâğıt kıvrımı ve mercek bozulmasına karşı: bir yuvarlak grubunu küçük kaydırmalarla yerine oturt
  function refineOffset(S, list, base, span, step) {
    let best = { dx: base.dx, dy: base.dy, s: -1 };
    for (let dy = -span; dy <= span + 1e-9; dy += step) for (let dx = -span; dx <= span + 1e-9; dx += step) {
      const ox = base.dx + dx, oy = base.dy + dy;
      const sc = alignScore((x, y) => S(x + ox, y + oy), list);
      // küçük kaydırmaları tercih et (gürültüye karşı)
      const pen = sc - 0.004 * Math.hypot(dx, dy);
      if (pen > best.s) best = { dx: ox, dy: oy, s: pen };
    }
    return best;
  }

  function shifted(S, o) { return (x, y) => S(x + o.dx, y + o.dy); }

  function orientFit(gray, w, h, L, quad) {
    let best = null;
    for (let r = 0; r < 4; r++) {
      const dst = [quad[r], quad[(r + 1) % 4], quad[(r + 2) % 4], quad[(r + 3) % 4]];
      const H = homography(L.markers, dst);
      if (!H) continue;
      const S = makeSampler(gray, w, h, H);
      const o = L.orient, vals = [], white = [];
      for (let y = o.y + 1.5; y <= o.y + o.h - 1.5; y += 1.5) for (let x = o.x + 2; x <= o.x + o.w - 2; x += 2) vals.push(S(x, y));
      for (let x = o.x; x <= o.x + o.w; x += 2) { white.push(S(x, o.y + o.h + 3)); white.push(S(x, o.y + o.h + 5)); }
      const wv = Math.max(pct(white, 0.8), 1), d = 1 - pct(vals, 0.5) / wv;
      if (!best || d > best.d) best = { d, H, S, dst };
    }
    return best;
  }

  /**
   * gray: Uint8Array (w*h). Dönen: {ok, error?, corners, studentNo, booklet, answers[], flags[], values}
   */
  function read(gray, w, h, opts) {
    opts = opts || {};
    const sens = opts.sensitivity || 1;
    let L = LAYOUT, B = bubbles(L);
    // hizalama ölçüsü: her iki form düzeni için dene, iyi olanı al
    const alignLists = [LAYOUTS.q20, LAYOUTS.q50].map(LL => { const BB = bubbles(LL); return [].concat(...BB.q, ...BB.id); });
    const fitScore = Sx => Math.max(...alignLists.map(l => alignScore(Sx, l)));
    const cands = findMarkers(gray, w, h);
    let quad = pickFour(cands), inferred = false, fit = null;
    if (quad) {
      fit = orientFit(gray, w, h, L, quad);
      if (fit) fit.score = fitScore(fit.S);
    }
    // 4 işaret bulunamadıysa ya da hizalama kötüyse: 3 işaretten dördüncüyü ara
    if ((!fit || fit.d < 0.35 || fit.score < 0.07) && cands.length >= 3) {
      const pool = cands.slice().sort((a, b) => b.size - a.size).slice(0, 8);
      let bestTry = fit && fit.d >= 0.35 ? fit : null;
      for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
        const p = [pool[i], pool[j], pool[k]];
        for (let m = 0; m < 3; m++) {
          const a = p[m], b2 = p[(m + 1) % 3], c = p[(m + 2) % 3];
          const q0 = { x: b2.x + c.x - a.x, y: b2.y + c.y - a.y, size: a.size };
          const diag = Math.hypot(b2.x - c.x, b2.y - c.y);
          // dördüncü köşeyi basılı yuvarlaklara en iyi oturacak yerde ara
          let cur = null;
          const tryAt = (qx, qy) => {
            const o = orderCyclic([a, b2, c, { x: qx, y: qy, size: a.size }]);
            if (!isConvex(o)) return;
            const f = orientFit(gray, w, h, L, o);
            if (!f || f.d < 0.35) return;
            f.score = fitScore(f.S);
            if (!cur || f.score > cur.score) cur = f;
          };
          const span = diag * 0.12;
          for (let dy = -span; dy <= span; dy += span / 6) for (let dx = -span; dx <= span; dx += span / 6) tryAt(q0.x + dx, q0.y + dy);
          if (!cur) continue;
          let st = span / 12;
          for (let it = 0; it < 4; it++, st /= 2) {
            const c0 = cur.dst.find(pt => pt !== a && pt !== b2 && pt !== c);
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) tryAt(c0.x + dx * st, c0.y + dy * st);
          }
          if (!bestTry || cur.score > bestTry.score) bestTry = cur;
        }
      }
      if (bestTry && bestTry !== fit) { fit = bestTry; inferred = true; }
    }
    if (!fit) return { ok: false, error: 'Köşe işaretleri bulunamadı (' + cands.length + ' bulundu). Formun dört köşesi de görünsün.', candidates: cands };
    if (fit.d < 0.35) return { ok: false, error: 'Formun yönü anlaşılamadı. Fotoğrafı formun tamamı görünecek şekilde yeniden çekin.' };
    if (fit.score < 0.07) {
      // kıvrık kâğıt: bloklar ayrı ayrı kaydırılınca oturuyor mu?
      const Sx = fit.S, z = { dx: 0, dy: 0 };
      const blockBest = [LAYOUTS.q20, LAYOUTS.q50].map(LL => {
        const BB = bubbles(LL), per = LL.q.perCol, blocks = [[].concat(...BB.id)];
        for (let c = 0; c * per < BB.q.length; c++) blocks.push([].concat(...BB.q.slice(c * per, (c + 1) * per)));
        return blocks.reduce((a, bl) => a + refineOffset(Sx, bl, z, 2.4, 0.4).s, 0) / blocks.length;
      });
      fit.score = Math.max(fit.score, ...blockBest) - 0.02;
    }
    if (fit.score < 0.07) return { ok: false, error: 'Form hizalanamadı. Kâğıdı düz bir yere koyup dört köşe işareti görünecek şekilde yeniden çekin.' };
    const S = fit.S, step = 0.45;
    // form türü: başlık çubuğunun sağındaki küçük kare ve iki düzenin cevap bloklarının hangisinin kâğıda oturduğu
    const idShift = refineOffset(S, [].concat(...B.id), { dx: 0, dy: 0 }, 2.4, 0.4);
    {
      const tm = L.typeMark, wv = [];
      for (let x = tm.x - 1; x <= tm.x + tm.w + 1; x += 1.5) { wv.push(S(x, tm.y + tm.h + 3)); wv.push(S(x, tm.y + tm.h + 4.5)); }
      const wref = Math.max(pct(wv, 0.8), 1);
      let dark = 0;
      for (let oy = -1.2; oy <= 1.2; oy += 0.6) for (let ox = -1.2; ox <= 1.2; ox += 0.6) {
        const v = [];
        for (let y = tm.y + 1.5; y <= tm.y + tm.h - 1.5; y += 1) for (let x = tm.x + 1.2; x <= tm.x + tm.w - 1.2; x += 0.9) v.push(S(x + ox, y + oy));
        dark = Math.max(dark, 1 - pct(v, 0.5) / wref);
      }
      const z = { dx: 0, dy: 0 };
      const fitOf = LL => { const BB = bubbles(LL), per = LL.q.perCol; let t = 0, k = 0; for (let c = 0; c * per < BB.q.length; c++) { t += refineOffset(S, [].concat(...BB.q.slice(c * per, (c + 1) * per)), z, 2.4, 0.4).s; k++; } return t / k; };
      const s20 = fitOf(LAYOUTS.q20), s50 = fitOf(LAYOUTS.q50);
      const vote = (s50 - s20) + (dark > 0.5 ? 0.04 : dark < 0.2 ? -0.04 : 0);
      if (opts.debug) console.log('form türü', { dark: +dark.toFixed(3), s20: +s20.toFixed(3), s50: +s50.toFixed(3) });
      L = vote > 0 ? LAYOUTS.q50 : LAYOUTS.q20;
      const want = opts.layout ? opts.layout.name : null;
      if (want && want !== L.name) return { ok: false, wrongLayout: true, layout: L.name, error: L.name === 'q50' ? 'Bu kâğıt 50 soruluk form. Seçili sınav 20 soruluk formla ayarlı.' : 'Bu kâğıt 20 soruluk form. Seçili sınav 50 soruluk formla ayarlı.' };
      B = bubbles(L);
    }

    // blok ve satır düzeyinde ince hizalama
    const zero = { dx: 0, dy: 0 };
    const offs = { q: [], id: [], bk: null };
    const per = L.q.perCol;
    const colBlocks = [];
    for (let c = 0; c * per < B.q.length; c++) colBlocks.push(B.q.slice(c * per, (c + 1) * per));
    colBlocks.forEach((rows, c) => {
      const blk = refineOffset(S, [].concat(...rows), zero, 2.4, 0.4);
      rows.forEach((row, r) => { const o1 = refineOffset(S, row, blk, 1.2, 0.4); offs.q[c * per + r] = refineOffset(S, row, o1, 0.2, 0.2); });
    });
    const idBlk = idShift;
    B.id.forEach((col, c) => { const o1 = refineOffset(S, col, idBlk, 0.9, 0.3); offs.id[c] = o1; });
    offs.bk = refineOffset(S, B.booklet, idBlk, 1.2, 0.3);

    const qv = B.q.map((o5, i) => o5.map(b => bubbleDark(shifted(S, offs.q[i]), b, step)));
    const idv = B.id.map((col, c) => col.map(b => bubbleDark(shifted(S, offs.id[c]), b, step)));
    const bv = B.booklet.map(b => bubbleDark(shifted(S, offs.bk), b, step));

    // Bu kâğıttaki tipik dolu yuvarlak koyuluğu (kalem/tükenmez farkını dengeler)
    const tops = [].concat(qv, idv).map(v => Math.max(...v)).filter(v => v > 0.18).sort((a, b) => a - b);
    const typ = tops.length >= 3 ? tops[Math.floor(tops.length * 0.6)] : 0.6;
    const t = { hi: Math.max(0.2, 0.55 * typ) * sens, lo: Math.max(0.13, 0.3 * typ) * sens };

    const flags = [];
    const answers = qv.map((vals, i) => {
      const d = decide(vals, t);
      if (d.flag) flags.push({ kind: 'soru', i, flag: d.flag });
      return d.pick >= 0 ? L.q.opts[d.pick] : d.pick === -2 ? '*' : '';
    });
    const digits = idv.map((vals, c) => {
      const d = decide(vals, t);
      if (d.flag) flags.push({ kind: 'no', i: c, flag: d.flag });
      return d.pick >= 0 ? String(d.pick) : d.pick === -2 ? '?' : '';
    });
    let lastUsed = -1;
    digits.forEach((x, i) => { if (x !== '') lastUsed = i; });
    for (let c = 0; c < lastUsed; c++) if (digits[c] === '' && !flags.some(f => f.kind === 'no' && f.i === c)) flags.push({ kind: 'no', i: c, flag: 'boş hane' });
    const studentNo = digits.join('');
    const bd = decide(bv, t);
    const booklet = bd.pick >= 0 ? L.booklet.opts[bd.pick] : '';
    if (bd.flag) flags.push({ kind: 'kitapçık', i: 0, flag: bd.flag });
    if (inferred && cands.length < 4) flags.push({ kind: 'köşe', i: 0, flag: 'bir köşe tahmin edildi' });

    return {
      ok: true, layout: L.name, corners: fit.dst, H: fit.H, thr: t, typ, studentNo, booklet, answers, flags,
      values: { q: qv, id: idv, booklet: bv }, offsets: offs, orientDark: fit.d, align: fit.score
    };
  }

  // Görselleştirme için: form koordinatını görüntü koordinatına çevir
  function project(H, x, y) { return apply(H, x, y); }

  const api = { LAYOUT, LAYOUTS, layoutFor, bubbles, read, toGray, project, findMarkers, _decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OMR = api;
})(typeof self !== 'undefined' ? self : this);
