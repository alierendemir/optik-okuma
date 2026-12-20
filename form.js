/* Cevap formunu OMR.LAYOUTS düzeninden SVG olarak çizer (A4, mm birimi).
   Sınav adı, kurum ve tarih forma basılabilir. Okuma için gereken her şey
   (köşe işaretleri, yön çubuğu, form türü karesi, yuvarlaklar) düzenle birebir aynıdır. */
(function (root) {
  'use strict';
  const PT = 0.3528; // 1 pt = 0.3528 mm
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FONT = "'DejaVu Sans','Inter',Arial,Helvetica,sans-serif";

  function svg(L, info) {
    info = info || {};
    const n = Math.max(1, Math.min(L.q.n, +info.n || L.q.n));
    const out = [];
    const rect = (x, y, w, h, fill, stroke, sw) => out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${sw || 0.14}"` : ''}/>`);
    const text = (x, y, s, size, opt) => {
      opt = opt || {};
      const anchor = opt.align === 'center' ? 'middle' : opt.align === 'right' ? 'end' : 'start';
      const fit = opt.maxW ? ` textLength="${opt.maxW}" lengthAdjust="spacingAndGlyphs"` : '';
      out.push(`<text x="${x}" y="${y}" font-size="${(size * PT).toFixed(3)}" font-weight="${opt.bold ? 700 : 400}" fill="${opt.color || '#000'}" text-anchor="${anchor}"${fit}>${esc(s)}</text>`);
    };
    const line = (x1, y1, x2, y2, col, sw) => out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col || '#666'}" stroke-width="${sw || 0.106}"/>`);
    const bubble = (x, y, r, label, lsize) => {
      out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#262626" stroke-width="0.123"/>`);
      if (label) text(x, y + lsize * PT * 0.36, label, lsize, { align: 'center', color: '#9e9e9e' });
    };

    // köşe işaretleri, yön çubuğu, form türü
    const m = L.marker;
    L.markers.forEach(p => {
      rect(p.x - m.outer / 2, p.y - m.outer / 2, m.outer, m.outer, '#000');
      rect(p.x - m.white / 2, p.y - m.white / 2, m.white, m.white, '#fff');
      rect(p.x - m.inner / 2, p.y - m.inner / 2, m.inner, m.inner, '#000');
    });
    rect(L.orient.x, L.orient.y, L.orient.w, L.orient.h, '#000');
    if (L.typeBit) rect(L.typeMark.x, L.typeMark.y, L.typeMark.w, L.typeMark.h, '#000');

    // başlık
    const title = (info.institution || 'OPTİK CEVAP FORMU').toLocaleUpperCase('tr');
    const W = 98, cw = 0.78 * PT; // başlık için 100 mm, büyük harf ortalama genişliği
    let lines = [title];
    if (title.length * cw * 15 > W) {
      // iki satıra böl
      const words = title.split(/\s+/); let best = null;
      for (let i = 1; i < words.length; i++) { const l1 = words.slice(0, i).join(' '), l2 = words.slice(i).join(' '); const m2 = Math.max(l1.length, l2.length); if (!best || m2 < best.m) best = { m: m2, l: [l1, l2] }; }
      if (best) lines = best.l;
    }
    const longest = Math.max(...lines.map(l => l.length));
    const tsize = Math.min(lines.length > 1 ? 11 : 15, W / (longest * cw));
    if (lines.length > 1) { text(84, 14.6, lines[0], tsize, { bold: true }); text(84, 19.6, lines[1], tsize, { bold: true }); }
    else text(84, 17.6, title, tsize, { bold: true });
    text(84, lines.length > 1 ? 24.4 : 23, 'Yuvarlakları koyu renkli kalemle tamamen doldurun.', lines.length > 1 ? 7.2 : 8, { color: '#404040' });

    // kimlik alanları
    text(22, 34, 'Ad Soyad:', 9, { bold: true }); line(42, 34.8, 188, 34.8);
    text(22, 44, 'Ders / Sınav:', 9, { bold: true }); line(46, 44.8, 130, 44.8);
    if (info.title) { const ts = Math.min(9.5, 80 / (String(info.title).length * 0.62 * PT)); text(48, 43.6, info.title, ts, {}); }
    text(134, 44, 'Tarih:', 9, { bold: true }); line(146, 44.8, 188, 44.8);
    if (info.date) text(148, 43.6, info.date, 9.5, {});
    text(22, 54, 'İmza:', 9, { bold: true }); line(34, 54.8, 100, 54.8);

    // öğrenci numarası
    const d = L.id, xl = d.x0 + (d.digits - 1) * d.dx;
    rect(d.x0 - 5.5, 58.5, xl - d.x0 + 11, d.y0 + 9 * d.dy + 5 - 58.5, null, '#8c8c8c', 0.141);
    text(d.x0 - 3.5, 63.5, 'ÖĞRENCİ NUMARASI', 8.5, { bold: true });
    text(xl + 3.5, 63.5, 'soldan başlayın', 6.5, { align: 'right', color: '#595959' });
    for (let c = 0; c < d.digits; c++) {
      const x = d.x0 + c * d.dx;
      rect(x - 2.9, d.boxY, 5.8, d.boxH, null, '#595959', 0.123);
      for (let g = 0; g < 10; g++) bubble(x, d.y0 + g * d.dy, d.r, String(g), 5.5);
    }

    // kitapçık
    const b = L.booklet, bl = b.x0 + (b.opts.length - 1) * b.dx;
    rect(b.x0 - 9, 58.5, bl - b.x0 + 18, 31, null, '#8c8c8c', 0.141);
    text((b.x0 + bl) / 2, 63.5, 'KİTAPÇIK', 8.5, { bold: true, align: 'center' });
    text((b.x0 + bl) / 2, 70, 'türünüzü işaretleyin', 6.5, { align: 'center', color: '#595959' });
    b.opts.forEach((o, i) => bubble(b.x0 + i * b.dx, b.y, b.r, o, 7));

    // açıklama
    const ix = 115, iy = 97;
    text(ix, iy, 'Nasıl doldurulur?', 8.5, { bold: true });
    ['Her soru için yalnız bir yuvarlağı doldurun.', 'Değiştirmek isterseniz eskisini iyice silin.', 'Numaranızı kutulara yazın, altını kodlayın.', 'Köşedeki işaretlere ve kenarlara yazmayın.']
      .forEach((s, k) => text(ix, iy + 5.5 + k * 4.6, s, 7.2, { color: '#333' }));
    const ey = iy + 28;
    text(ix, ey + 1, 'Doğru:', 7.2, {});
    out.push(`<circle cx="${ix + 13}" cy="${ey}" r="2.6" fill="#141414" stroke="#262626" stroke-width="0.123"/>`);
    text(ix + 20, ey + 1, 'Yanlış:', 7.2, {});
    for (let k = 0; k < 3; k++) {
      const cx = ix + 34 + k * 8;
      bubble(cx, ey, 2.6, '', 6);
      if (k === 0) out.push(`<polyline points="${cx - 1.6},${ey} ${cx - 0.4},${ey + 1.4} ${cx + 1.8},${ey - 1.6}" fill="none" stroke="#1a1a1a" stroke-width="0.28"/>`);
      else if (k === 1) { line(cx - 1.6, ey - 1.6, cx + 1.6, ey + 1.6, '#1a1a1a', 0.28); line(cx - 1.6, ey + 1.6, cx + 1.6, ey - 1.6, '#1a1a1a', 0.28); }
      else out.push(`<path d="M${cx},${ey - 2.6} A2.6,2.6 0 0 0 ${cx},${ey + 2.6} Z" fill="#1a1a1a"/>`);
    }

    // cevaplar
    const q = L.q, big = q.r >= 2.9;
    const lsz = big ? 7.5 : 6.3, nsz = big ? 9.5 : 8.2;
    text(105, q.y0 - (big ? 12 : 10.5), 'CEVAPLAR', 9.5, { bold: true, align: 'center' });
    const top = q.y0 - q.r - 4.5, bot = q.y0 + (q.perCol - 1) * q.dy + q.r + 3;
    q.cols.forEach((x0, col) => {
      if (col * q.perCol >= n) return;
      const xe = x0 + (q.opts.length - 1) * q.dx, nx = x0 - q.r - 3.5;
      const rows = Math.min(q.perCol, n - col * q.perCol);
      if (q.cols.length <= 2) rect(nx - 8.5, top, xe + q.r + 4 - (nx - 8.5), bot - top, null, '#8c8c8c', 0.141);
      else if (col === 0) { const lastx = q.cols[q.cols.length - 1] + (q.opts.length - 1) * q.dx + q.r + 3; rect(nx - 6.5, top, lastx - (nx - 6.5), bot - top, null, '#8c8c8c', 0.141); }
      else { const sx = (q.cols[col - 1] + (q.opts.length - 1) * q.dx + q.r + nx - 4) / 2; line(sx, top + 2, sx, bot - 2, '#bfbfbf', 0.088); }
      for (let row = 0; row < rows; row++) {
        const k = col * q.perCol + row, y = q.y0 + row * q.dy;
        text(nx, y + nsz * PT * 0.37, String(k + 1), nsz, { bold: true, align: 'right' });
        q.opts.forEach((o, j) => bubble(x0 + j * q.dx, y, q.r, o, lsz));
        if (row % 5 === 4 && row < rows - 1) line(big ? nx - 7 : nx - 5, y + q.dy / 2, xe + q.r + (big ? 2 : 1.5), y + q.dy / 2, '#bfbfbf', 0.088);
      }
    });
    text(105, 273.5, 'Formu katlamayın, buruşturmayın. Fotoğraf çekilirken dört köşe işareti de görünmelidir.', 6.8, { align: 'center', color: '#595959' });

    return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="${FONT}"><rect width="210" height="297" fill="#fff"/>${out.join('')}</svg>`;
  }

  const api = { svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OMRForm = api;
})(typeof self !== 'undefined' ? self : this);
