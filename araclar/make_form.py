"""Optik cevap formu PDF'i (A4). Düzen app/omr.js içindeki LAYOUT'tan gelir."""
import json, sys
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

pdfmetrics.registerFont(TTFont('DV', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DVB', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))

ALL = json.load(open(sys.argv[1]))
L = ALL[sys.argv[3]] if len(sys.argv) > 3 else ALL.get('q20', ALL)
out = sys.argv[2]
PW, PH = L['page']['w'], L['page']['h']


def X(x): return x * mm
def Y(y): return (PH - y) * mm


def text(c, x, y, s, font='DV', size=9, gray=0, align='left'):
    c.setFillGray(gray)
    c.setFont(font, size)
    if align == 'center': c.drawCentredString(X(x), Y(y), s)
    elif align == 'right': c.drawRightString(X(x), Y(y), s)
    else: c.drawString(X(x), Y(y), s)


def rect(c, x, y, w, h, fill=0, stroke=1, gray=0, lw=0.3):
    c.setLineWidth(lw)
    c.setStrokeGray(gray); c.setFillGray(gray)
    c.rect(X(x), Y(y + h), w * mm, h * mm, fill=fill, stroke=stroke)


def bubble(c, x, y, r, label, lsize):
    c.setLineWidth(0.35)
    c.setStrokeGray(0.15)
    c.setFillGray(1)
    c.circle(X(x), Y(y), r * mm, fill=1, stroke=1)
    if label:
        c.setFillGray(0.62)
        c.setFont('DV', lsize)
        c.drawCentredString(X(x), Y(y) - lsize * 0.36, label)


def form(c):
    m = L['marker']
    for p in L['markers']:
        o, wv, i = m['outer'], m['white'], m['inner']
        rect(c, p['x'] - o / 2, p['y'] - o / 2, o, o, fill=1, stroke=0)
        c.setFillGray(1); c.rect(X(p['x'] - wv / 2), Y(p['y'] + wv / 2), wv * mm, wv * mm, fill=1, stroke=0)
        rect(c, p['x'] - i / 2, p['y'] - i / 2, i, i, fill=1, stroke=0)
    o = L['orient']
    rect(c, o['x'], o['y'], o['w'], o['h'], fill=1, stroke=0)
    if L.get('typeBit'):
        t = L['typeMark']
        rect(c, t['x'], t['y'], t['w'], t['h'], fill=1, stroke=0)

    text(c, 84, 17.6, 'OPTİK CEVAP FORMU', 'DVB', 15)
    text(c, 84, 23, 'Yuvarlakları koyu renkli kalemle tamamen doldurun.', size=8, gray=0.25)

    # Kimlik alanları (makine okumaz)
    text(c, 22, 34, 'Ad Soyad:', 'DVB', 9)
    c.setLineWidth(0.3); c.setStrokeGray(0.4)
    c.line(X(42), Y(34.8), X(188), Y(34.8))
    text(c, 22, 44, 'Ders / Sınav:', 'DVB', 9)
    c.line(X(46), Y(44.8), X(130), Y(44.8))
    text(c, 134, 44, 'Tarih:', 'DVB', 9)
    c.line(X(146), Y(44.8), X(188), Y(44.8))
    text(c, 22, 54, 'İmza:', 'DVB', 9)
    c.line(X(34), Y(54.8), X(100), Y(54.8))

    # Öğrenci numarası
    d = L['id']
    x_last = d['x0'] + (d['digits'] - 1) * d['dx']
    rect(c, d['x0'] - 5.5, 58.5, x_last - d['x0'] + 11, d['y0'] + 9 * d['dy'] + 5 - 58.5, gray=0.55, lw=0.4)
    text(c, d['x0'] - 3.5, 63.5, 'ÖĞRENCİ NUMARASI', 'DVB', 8.5)
    text(c, x_last + 3.5, 63.5, 'soldan başlayın', size=6.5, gray=0.35, align='right')
    for col in range(d['digits']):
        x = d['x0'] + col * d['dx']
        rect(c, x - 2.9, d['boxY'], 5.8, d['boxH'], gray=0.35, lw=0.35)
        for dig in range(10):
            bubble(c, x, d['y0'] + dig * d['dy'], d['r'], str(dig), 5.5)

    # Kitapçık
    b = L['booklet']
    bx_last = b['x0'] + (len(b['opts']) - 1) * b['dx']
    rect(c, b['x0'] - 9, 58.5, bx_last - b['x0'] + 18, 31, gray=0.55, lw=0.4)
    text(c, (b['x0'] + bx_last) / 2, 63.5, 'KİTAPÇIK', 'DVB', 8.5, align='center')
    text(c, (b['x0'] + bx_last) / 2, 70, 'türünüzü işaretleyin', size=6.5, gray=0.35, align='center')
    for i, o in enumerate(b['opts']):
        bubble(c, b['x0'] + i * b['dx'], b['y'], b['r'], o, 7)

    # Açıklama ve örnek
    ix, iy = 115, 97
    text(c, ix, iy, 'Nasıl doldurulur?', 'DVB', 8.5)
    lines = ['Her soru için yalnız bir yuvarlağı doldurun.',
             'Değiştirmek isterseniz eskisini iyice silin.',
             'Numaranızı kutulara yazın, altını kodlayın.',
             'Köşedeki işaretlere ve kenarlara yazmayın.']
    for k, s in enumerate(lines):
        text(c, ix, iy + 5.5 + k * 4.6, s, size=7.2, gray=0.2)
    ey = iy + 28
    text(c, ix, ey + 1, 'Doğru:', size=7.2)
    c.setFillGray(0.08); c.setStrokeGray(0.15); c.circle(X(ix + 13), Y(ey), 2.6 * mm, fill=1, stroke=1)
    text(c, ix + 20, ey + 1, 'Yanlış:', size=7.2)
    for k in range(3):
        cx = ix + 34 + k * 8
        bubble(c, cx, ey, 2.6, '', 6)
        c.setLineWidth(0.8); c.setStrokeGray(0.1)
        if k == 0:
            c.line(X(cx - 1.6), Y(ey), X(cx - 0.4), Y(ey + 1.4)); c.line(X(cx - 0.4), Y(ey + 1.4), X(cx + 1.8), Y(ey - 1.6))
        elif k == 1:
            c.line(X(cx - 1.6), Y(ey - 1.6), X(cx + 1.6), Y(ey + 1.6)); c.line(X(cx - 1.6), Y(ey + 1.6), X(cx + 1.6), Y(ey - 1.6))
        else:
            c.setFillGray(0.1); c.wedge(X(cx) - 2.6 * mm, Y(ey) - 2.6 * mm, X(cx) + 2.6 * mm, Y(ey) + 2.6 * mm, 90, 180, fill=1, stroke=0)
    c.setLineWidth(0.3)

    # Cevaplar
    q = L['q']
    lsz = 7.5 if q['r'] >= 2.9 else 6.3
    nsz = 9.5 if q['r'] >= 2.9 else 8.2
    text(c, 105, q['y0'] - (12 if q['r'] >= 2.9 else 10.5), 'CEVAPLAR', 'DVB', 9.5, align='center')
    for col, x0 in enumerate(q['cols']):
        if col * q['perCol'] >= q['n']: break
        xl = x0 + (len(q['opts']) - 1) * q['dx']
        nx = x0 - q['r'] - 3.5
        rows = min(q['perCol'], q['n'] - col * q['perCol'])
        top, bot = q['y0'] - q['r'] - 4.5, q['y0'] + (q['perCol'] - 1) * q['dy'] + q['r'] + 3
        if len(q['cols']) <= 2:
            rect(c, nx - 8.5, top, xl + q['r'] + 4 - (nx - 8.5), bot - top, gray=0.55, lw=0.4)
        else:
            if col == 0:
                lastx = q['cols'][-1] + (len(q['opts']) - 1) * q['dx'] + q['r'] + 3
                rect(c, nx - 6.5, top, lastx - (nx - 6.5), bot - top, gray=0.55, lw=0.4)
            else:
                c.setStrokeGray(0.75); c.setLineWidth(0.25)
                sx = (q['cols'][col - 1] + (len(q['opts']) - 1) * q['dx'] + q['r'] + nx - 4) / 2
                c.line(X(sx), Y(top + 2), X(sx), Y(bot - 2))
        for row in range(rows):
            n = col * q['perCol'] + row
            y = q['y0'] + row * q['dy']
            text(c, nx, y + nsz * 0.13, str(n + 1), 'DVB', nsz, align='right')
            for k, o in enumerate(q['opts']):
                bubble(c, x0 + k * q['dx'], y, q['r'], o, lsz)
            if row % 5 == 4 and row < rows - 1:
                c.setStrokeGray(0.75); c.setLineWidth(0.25)
                c.line(X(nx - 5), Y(y + q['dy'] / 2), X(xl + q['r'] + 1.5), Y(y + q['dy'] / 2))

    text(c, 105, 273.5, 'Formu katlamayın, buruşturmayın. Fotoğraf çekilirken dört köşe işareti de görünmelidir.',
         size=6.8, gray=0.35, align='center')


c = canvas.Canvas(out, pagesize=(PW * mm, PH * mm))
c.setTitle('Optik Cevap Formu (%d soru, A–E)' % L['q']['n'])
c.setAuthor('Optik Okuma')
form(c)
c.showPage()
c.save()
print('ok', out)
