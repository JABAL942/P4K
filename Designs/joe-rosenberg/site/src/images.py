"""Make every web image the site uses: python3 site/src/images.py
Reads ../source-photos/unsplash (real photos) and assets/photos (the AI stand-ins),
crops, warms slightly and writes assets/img/<name>-<width>.jpg at each width."""
import os
from PIL import Image, ImageEnhance
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
U = os.path.join(SITE, '..', 'source-photos', 'unsplash'); A = os.path.join(SITE, 'assets', 'photos')
OUT = os.path.join(SITE, 'assets', 'img'); os.makedirs(OUT, exist_ok=True)

def crop(im, box, ratio=None):
    """box = (cx, cy, w) in fractions of the image; ratio = width/height of the result."""
    W, H = im.size; cx, cy, fw = box; w = fw * W
    h = w / ratio if ratio else H * fw
    x0 = min(max(cx * W - w / 2, 0), W - w); y0 = min(max(cy * H - h / 2, 0), H - h)
    return im.crop((round(x0), round(y0), round(x0 + w), round(y0 + h)))

def warm(im, k=1.0):
    r, g, b = im.split()
    r = r.point(lambda v: min(255, v * (1 + .025 * k))); b = b.point(lambda v: v * (1 - .03 * k))
    return Image.merge('RGB', (r, g, b))

JOBS = [  # name, source, crop box or None, ratio, widths, warmth, brightness
    ('diamond',      (U, 'D58hn80g2bQ'), None, None, [2400, 1600, 900], 1, 1.0),
    ('diamond-macro',(U, 'D58hn80g2bQ'), (.52, .46, .34), 1, [1200, 700], 1, 1.0),
    ('solitaire',    (U, 'D58hn80g2bQ'), (.53, .48, .42), .8, [900, 520], 1, 1.0),
    ('bride',        (U, 'RivJ32Q9LY4'), None, None, [1600, 900], .6, 1.0),
    ('bride-crop',   (U, 'RivJ32Q9LY4'), (.45, .62, .86), .8, [900, 520], .6, 1.0),
    ('pearls',       (U, 'Ti9LYYCT5jk'), None, None, [1800, 1000], .4, 1.02),
    ('pearl-drops',  (U, 'Ti9LYYCT5jk'), (.29, .66, .26), .8, [900, 520], .4, 1.02),
    ('stack-rings',  (U, 'Ti9LYYCT5jk'), (.15, .60, .24), .8, [900, 520], .4, 1.02),
    ('gold-pearls',  (U, '15IuQ5a0Qwg'), (.60, .40, .42), .8, [900, 520], .6, 1.0),
    ('ring-stone',   (U, 'lT2c4pxkP78'), None, None, [2000, 1200], .8, 1.0),
    ('pave-set',     (U, 'lT2c4pxkP78'), (.555, .43, .40), .8, [900, 520], .8, 1.06),
    ('halo-set',     (U, 'NydHbLFLoS8'), (.55, .42, .74), .8, [900, 520], .8, 1.08),
    ('halo',         (U, 'NydHbLFLoS8'), None, None, [1400, 800], .8, 1.04),
    ('watch-sunset', (U, 'tB4-ftQ4zyI'), None, None, [2000, 1100], .6, 1.0),
    ('ai-hero',      (A, 'hero'), None, None, [1600, 900], 0, 1.0),
    ('atelier',      (A, 'atelier'), None, None, [1600, 900], 0, 1.0),
    ('six-prong',    (A, 'ring'), None, None, [1000, 520], 0, 1.0),
    ('bands',        (A, 'bridal'), None, None, [1000, 520], 0, 1.0),
    ('dress-watch',  (A, 'watch'), None, None, [1000, 520], 0, 1.0),
    ('tennis',       (A, 'necklace'), None, None, [1000, 520], 0, 1.0),
    ('storefront',   (A, 'storefront'), None, None, [500], 0, 1.0),
]
for name, (d, f), box, ratio, widths, wk, br in JOBS:
    im = Image.open(os.path.join(d, f + '.jpg')).convert('RGB')
    if box: im = crop(im, box, ratio)
    if wk: im = warm(im, wk)
    if br != 1: im = ImageEnhance.Brightness(im).enhance(br)
    for w in widths:
        o = im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        o.save(os.path.join(OUT, f'{name}-{w}.jpg'), 'JPEG', quality=80 if w > 1000 else 78, optimize=True, progressive=True)
    print(name, im.size, widths)
