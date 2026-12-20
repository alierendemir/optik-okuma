import sys, os
from PIL import Image, ImageOps
src, dst, M = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.jpg'): continue
    im = ImageOps.exif_transpose(Image.open(os.path.join(src, f))).convert('L')
    s = min(1, M / max(im.size))
    if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.BILINEAR, reducing_gap=2.0)
    im.save(os.path.join(dst, f[:-4] + '.pgm'))
print('ok')
