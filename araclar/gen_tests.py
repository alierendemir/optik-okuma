"""Doldurulmuş form fotoğrafları üretir (gerçeğe benzer bozulmalarla) + doğru cevaplar.
Kullanım: python3 gen_tests.py layout.json form.png outdir N seed"""
import json, sys, os, random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ALL = json.load(open(sys.argv[1]))
L = ALL[sys.argv[6]] if len(sys.argv) > 6 else ALL['q20']
form = Image.open(sys.argv[2]).convert('L')
out = sys.argv[3]; N = int(sys.argv[4]); seed = int(sys.argv[5])
os.makedirs(out, exist_ok=True)
rng = random.Random(seed); nrng = np.random.default_rng(seed)
PW, PH = L['page']['w'], L['page']['h']
S = form.width / PW  # px/mm
OPTS = L['q']['opts']


def bpos():
    q = []
    for i in range(L['q']['n']):
        col, row = divmod(i, L['q']['perCol'])
        q.append([(L['q']['cols'][col] + k * L['q']['dx'], L['q']['y0'] + row * L['q']['dy'], L['q']['r']) for k in range(5)])
    idp = [[(L['id']['x0'] + c * L['id']['dx'], L['id']['y0'] + d * L['id']['dy'], L['id']['r']) for d in range(10)] for c in range(L['id']['digits'])]
    bk = [(L['booklet']['x0'] + i * L['booklet']['dx'], L['booklet']['y'], L['booklet']['r']) for i in range(len(L['booklet']['opts']))]
    return q, idp, bk


Q, ID, BK = bpos()


def mark(img, x, y, r, style):
    """Bir yuvarlağı farklı tarzlarda doldur (img: L modu, mm koordinat)."""
    layer = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(layer)
    ox, oy = rng.uniform(-0.45, 0.45), rng.uniform(-0.45, 0.45)
    if style == 'pen':
        rr = r * rng.uniform(0.82, 1.08); tone = rng.randint(15, 70); alpha = 255
    elif style == 'pencil':
        rr = r * rng.uniform(0.8, 1.02); tone = rng.randint(85, 125); alpha = 255
    elif style == 'partial':
        rr = r * rng.uniform(0.75, 0.9); tone = rng.randint(30, 80); alpha = 255
    elif style == 'erased':
        rr = r * rng.uniform(0.85, 1.0); tone = rng.randint(185, 215); alpha = 255
    cx, cy = (x + ox) * S, (y + oy) * S
    if style == 'partial':
        # yarım doldurma: yuvarlağın ~%60'ı
        d.pieslice([cx - rr * S, cy - rr * S, cx + rr * S, cy + rr * S], rng.uniform(0, 360), 0, fill=alpha)
        d.pieslice([cx - rr * S, cy - rr * S, cx + rr * S, cy + rr * S], 0, 0, fill=alpha)
        a0 = rng.uniform(0, 360)
        layer = Image.new('L', img.size, 0); d = ImageDraw.Draw(layer)
        d.pieslice([cx - rr * S, cy - rr * S, cx + rr * S, cy + rr * S], a0, a0 + 230, fill=alpha)
    else:
        # karalama: birkaç kayık elips
        for _ in range(rng.randint(3, 6)):
            jx, jy = rng.uniform(-0.25, 0.25) * rr * S, rng.uniform(-0.25, 0.25) * rr * S
            rx, ry = rr * S * rng.uniform(0.75, 1.0), rr * S * rng.uniform(0.75, 1.0)
            d.ellipse([cx + jx - rx, cy + jy - ry, cx + jx + rx, cy + jy + ry], fill=alpha)
    arr = np.array(layer, dtype=np.float32) / 255
    if style == 'pencil':
        tex = nrng.uniform(0.55, 1.0, arr.shape).astype(np.float32)
        arr *= tex
    base = np.array(img, dtype=np.float32)
    mixed = base * (1 - arr) + np.minimum(base, tone) * arr
    img.paste(Image.fromarray(mixed.astype(np.uint8)))


def handwriting(img, digits):
    d = ImageDraw.Draw(img)
    for c, ch in enumerate(digits):
        x = (L['id']['x0'] + c * L['id']['dx'] - 1.2) * S
        y = (L['id']['boxY'] + 1) * S
        d.text((x, y), ch, fill=40)
    d.text((44 * S, 29 * S), 'Ogrenci ' + digits[-3:], fill=30)


def make_sheet(i):
    img = form.copy()
    style = rng.choice(['pen', 'pen', 'pen', 'pencil'])
    truth = {'answers': [], 'studentNo': '', 'booklet': ''}
    ndig = rng.choice([9, 10, 10])
    digits = ''.join(str(rng.randint(0, 9)) for _ in range(ndig))
    truth['studentNo'] = digits
    for c, ch in enumerate(digits):
        x, y, r = ID[c][int(ch)]
        mark(img, x, y, r, style)
    handwriting(img, digits)
    if rng.random() < 0.8:
        b = rng.randint(0, 1)
        x, y, r = BK[b]; mark(img, x, y, r, style); truth['booklet'] = L['booklet']['opts'][b]
    for qi in range(L['q']['n']):
        p = rng.random()
        if p < 0.08:
            truth['answers'].append('')
            continue
        if p < 0.12:
            a, b = rng.sample(range(5), 2)
            mark(img, *Q[qi][a], style); mark(img, *Q[qi][b], style)
            truth['answers'].append('*')
            continue
        a = rng.randint(0, 4)
        if p < 0.18:
            # önce yanlışı işaretleyip silmiş
            e = rng.choice([k for k in range(5) if k != a])
            mark(img, *Q[qi][e], 'erased')
        st = 'partial' if rng.random() < 0.04 else style
        mark(img, *Q[qi][a], st)
        truth['answers'].append(OPTS[a])
    return img, truth, style


def curl(img, amp_mm):
    a = np.array(img, dtype=np.float32)
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    lam1, lam2 = rng.uniform(0.8, 1.6) * h, rng.uniform(0.8, 1.6) * w
    p1, p2 = rng.uniform(0, 6.28), rng.uniform(0, 6.28)
    dx = amp_mm * S * np.sin(2 * np.pi * yy / lam1 + p1)
    dy = amp_mm * S * 0.6 * np.sin(2 * np.pi * xx / lam2 + p2)
    sx = np.clip(xx + dx, 0, w - 1.001); sy = np.clip(yy + dy, 0, h - 1.001)
    x0 = sx.astype(np.int32); y0 = sy.astype(np.int32); fx = sx - x0; fy = sy - y0
    v = (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy
    return Image.fromarray(v.astype(np.uint8))


def persp_coeffs(src, dst):
    # PIL: çıktı (dst) -> girdi (src)
    A, B = [], []
    for (x, y), (X, Y) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -X * x, -X * y]); B.append(X)
        A.append([0, 0, 0, x, y, 1, -Y * x, -Y * y]); B.append(Y)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()


def photograph(page, hard):
    w, h = page.size
    # telefon fotoğrafı boyutu
    OW, OH = rng.choice([(3024, 4032), (2268, 3024), (1536, 2048), (1200, 1600)])
    rot = rng.choice([0, 0, 0, 0, 90, 180, 270]) if hard else 0
    fill = rng.uniform(0.62, 0.9)
    pw = OW * fill; ph = pw * h / w
    if ph > OH * 0.95: ph = OH * 0.95 * fill / 0.9; pw = ph * w / h
    cx, cy = OW / 2 + rng.uniform(-0.04, 0.04) * OW, OH / 2 + rng.uniform(-0.04, 0.04) * OH
    ang = math.radians(rng.uniform(-12, 12) if hard else rng.uniform(-4, 4))
    jit = 0.09 if hard else 0.04
    corners = []
    for (sx, sy) in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        x, y = sx * pw / 2, sy * ph / 2
        x += rng.uniform(-jit, jit) * pw; y += rng.uniform(-jit, jit) * ph
        corners.append((cx + x * math.cos(ang) - y * math.sin(ang), cy + x * math.sin(ang) + y * math.cos(ang)))
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    # köşe işaretlerinin kaçı kadrajda?
    Hm = np.array(persp_coeffs(corners, src) + [1.0]).reshape(3, 3)
    inside = 0
    for mk in L['markers']:
        v = Hm @ np.array([mk['x'] * S, mk['y'] * S, 1.0]); px, py = v[0] / v[2], v[1] / v[2]
        m = 6 * S * pw / w
        inside += (m < px < OW - m and m < py < OH - m)
    co = persp_coeffs(src, corners)
    bgv = rng.randint(40, 150)
    bg = Image.fromarray(np.clip(nrng.normal(bgv, 18, (OH, OW)), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    warped = page.transform((OW, OH), Image.PERSPECTIVE, co, Image.BILINEAR)
    mask = Image.new('L', page.size, 255).transform((OW, OH), Image.PERSPECTIVE, co, Image.BILINEAR)
    photo = Image.composite(warped, bg, mask)
    a = np.array(photo, dtype=np.float32)
    # ışık: gradyan + gölge
    yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32)
    gx, gy = rng.uniform(-1, 1), rng.uniform(-1, 1)
    lo = rng.uniform(0.5 if hard else 0.75, 0.95)
    grad = lo + (1 - lo) * ((gx * (xx / OW - 0.5) + gy * (yy / OH - 0.5)) / (abs(gx) / 2 + abs(gy) / 2 + 1e-6) * 0.5 + 0.5)
    a *= grad * rng.uniform(0.85, 1.0)
    if hard and rng.random() < 0.5:
        sx0, sy0, sr = rng.uniform(0, OW), rng.uniform(0, OH), rng.uniform(0.15, 0.35) * OW
        sh = np.exp(-(((xx - sx0) ** 2 + (yy - sy0) ** 2) / (2 * sr * sr)))
        a *= 1 - rng.uniform(0.2, 0.4) * sh
    a += nrng.normal(0, rng.uniform(2, 7), a.shape)
    photo = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    br = rng.uniform(0, 2.2 if hard else 1.0) * OW / 3000
    if br > 0.3: photo = photo.filter(ImageFilter.GaussianBlur(br))
    if rot: photo = photo.rotate(rot, expand=True)
    return photo, {'markersInFrame': int(inside), 'rot': rot, 'angle': round(math.degrees(ang), 1), 'size': [OW, OH], 'blur': round(br, 2)}


truths = []
for i in range(N):
    hard = i % 2 == 1
    page, truth, style = make_sheet(i)
    if hard: page = curl(page, rng.uniform(0.3, 1.6))
    photo, meta = photograph(page, hard)
    name = f's{seed}_{i:03d}.jpg'
    photo.convert('RGB').save(os.path.join(out, name), quality=rng.randint(60, 90))
    truth.update({'file': name, 'style': style, 'hard': hard, **meta})
    truths.append(truth)
json.dump(truths, open(os.path.join(out, 'truth.json'), 'w'), ensure_ascii=False, indent=1)
print('ok', N)
