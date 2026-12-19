"""Build hero-full and hero-empty images of the Single Barrel bottle on a studio background."""
import numpy as np, random
from PIL import Image, ImageFilter, ImageDraw, ImageChops, ImageEnhance
from scipy import ndimage
import os
D = os.path.dirname(os.path.abspath(__file__)) + '/'  # needs sb-cut.png here: copy source-photos/cutouts/single-barrel-hd.png
W, H = 1600, 2400
FRAC, CY = 0.69, 0.535
cut = Image.open(D + 'sb-cut.png').convert('RGBA')
bh = int(H * FRAC); s = bh / cut.height
bottle = cut.resize((int(cut.width * s), bh), Image.LANCZOS)
bx = (W - bottle.width) // 2; by = int(H * CY - bh / 2)
floor = by + bh

# --- empty version of the bottle: interior darkened to empty glass
def make_empty(b):
    a = np.asarray(b.split()[3]) > 250
    inner = ndimage.binary_erosion(a, iterations=max(6, int(b.width * 0.022)))
    rows = np.zeros_like(inner); top = int(bh * 640 / 3067); bot = int(bh * 2425 / 3067)
    rows[top:bot] = True
    region = inner & rows
    rgb = np.asarray(b.convert('RGB')).astype(np.float32)
    lum = rgb @ np.array([.299, .587, .114])
    sat = (rgb.max(2) - rgb.min(2)) / (rgb.max(2) + 1)
    spec = (lum > 205) & (sat < 0.35)        # keep glass highlights
    grey = np.stack([lum * 0.30 + 6, lum * 0.22 + 4, lum * 0.16 + 3], 2)
    m = region & ~spec
    soft = ndimage.gaussian_filter(m.astype(np.float32), 2)[..., None]
    out = rgb * (1 - soft) + grey * soft
    e = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA'); e.putalpha(b.split()[3]); return e

def background():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    base = np.zeros((H, W, 3), np.float32); base[:] = [12, 9, 6]
    cx, cy = W / 2, by + bh * 0.45
    g = np.clip(1 - np.sqrt(((x - cx) / (W * 0.48)) ** 2 + ((y - cy) / (H * 0.36)) ** 2), 0, 1) ** 2.0
    base += g[..., None] * np.array([150, 78, 26]) * 0.9
    c = np.clip(1 - np.sqrt(((x - cx) / (W * 0.2)) ** 2 + ((y - cy) / (H * 0.2)) ** 2), 0, 1) ** 2
    base += c[..., None] * np.array([255, 196, 130]) * 0.18
    fm = y >= floor
    fg = np.clip(1 - np.sqrt(((x - cx) / (W * 0.4)) ** 2 + ((y - floor) / (H * 0.07)) ** 2), 0, 1) ** 1.5
    base = np.where(fm[..., None], np.array([10, 7, 5]) + fg[..., None] * np.array([120, 66, 24]) * 0.7, base)
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert('RGBA')
    line = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(line)
    for i in range(W):
        al = int(110 * max(0, 1 - abs(i - W / 2) / (W * 0.42)) ** 1.6); d.point((i, floor), (232, 196, 130, al))
    img.alpha_composite(line); return img

def rim(o):
    a = o.split()[3]; inner = a.filter(ImageFilter.MinFilter(9))
    edge = ImageChops.subtract(a, inner).filter(ImageFilter.GaussianBlur(2.5)).point(lambda v: int(v * 0.5))
    l = Image.new('RGBA', o.size, (255, 214, 160, 0)); l.putalpha(edge); r = o.copy(); r.alpha_composite(l); return r

def place(bg, b):
    img = bg.copy()
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
    sd.ellipse((bx - b.width * .08, floor - bh * .014, bx + b.width * 1.08, floor + bh * .026), fill=(0, 0, 0, 210))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(bh * .015)))
    r = b.transpose(Image.FLIP_TOP_BOTTOM)
    grad = Image.linear_gradient('L').resize(r.size).point(lambda v: int(255 * max(0, 1 - v / 255 * 3.2) * 0.3))
    r.putalpha(ImageChops.multiply(r.split()[3], grad)); r = r.filter(ImageFilter.GaussianBlur(3))
    img.alpha_composite(r, (bx, floor + 2)); img.alpha_composite(rim(b), (bx, by)); return img

def dust(img, seed=3):
    rng = random.Random(seed); lay = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for _ in range(90):
        x = rng.gauss(W / 2, W * .3); y = rng.uniform(H * .08, H * .8); r = rng.choice([1.5, 2, 2, 3, 4, 7, 11])
        al = rng.randint(50, 150) if r < 5 else rng.randint(14, 40); d.ellipse((x - r, y - r, x + r, y + r), fill=(240, 200, 140, al))
    img.alpha_composite(lay.filter(ImageFilter.GaussianBlur(1)))

def grain(img):
    a = np.asarray(img.convert('RGB')).astype(np.int16)
    a += np.random.default_rng(0).normal(0, 3, a.shape[:2])[..., None].astype(np.int16)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

bg = background()
full = place(bg, bottle); dust(full); full = grain(full)
empty = place(bg, make_empty(bottle)); dust(empty); empty = grain(empty)
full.save(D + 'bottle-hero.jpg', quality=88, optimize=True, progressive=True)
empty.save(D + 'bottle-hero-empty.jpg', quality=88, optimize=True, progressive=True)
full_lvl = (by + bh * 600 / 3067) / H * 100
empty_lvl = (by + bh * 2425 / 3067) / H * 100
print('LIQUID_FULL=%.1f LIQUID_EMPTY=%.1f bottle x %d-%d' % (full_lvl, empty_lvl, bx, bx + bottle.width))

# silhouette mask for the glare layer (white = bottle)
sil = Image.new('L', (W, H), 0); sil.paste(bottle.split()[3], (bx, by))
sil = sil.resize((320, 480), Image.LANCZOS).point(lambda v: 255 if v > 128 else 0)
m = Image.new('LA', sil.size, (255, 0)); m.putalpha(sil)
m.save(D + 'bottle-mask.png', optimize=True)
print('shoulder %.1f  neck x %.1f-%.1f  body x %.1f-%.1f' % ((by + bh * 750 / 3067) / H * 100,
      (bx + bottle.width * .41) / W * 100, (bx + bottle.width * .63) / W * 100,
      (bx + bottle.width * .06) / W * 100, (bx + bottle.width * .94) / W * 100))

# image mask: bottle silhouette with a soft halo + its floor reflection fading out
big = Image.new('L', (W, H), 0); big.paste(bottle.split()[3], (bx, by))
halo = big.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(10))
refl = big.transpose(Image.FLIP_TOP_BOTTOM)
off = H - 2 * floor  # flip around the floor line
refl = ImageChops.offset(refl, 0, -off)
grad = Image.new('L', (W, H), 0); gd = ImageDraw.Draw(grad)
for yy in range(floor, min(H, floor + int(bh * 0.3))):
    gd.line((0, yy, W, yy), fill=int(200 * (1 - (yy - floor) / (bh * 0.3))))
refl = ImageChops.multiply(refl.filter(ImageFilter.GaussianBlur(12)), grad)
floorglow = Image.new('L', (W, H), 0); fd = ImageDraw.Draw(floorglow)
fd.ellipse((bx - bottle.width * .35, floor - bh * .02, bx + bottle.width * 1.35, floor + bh * .05), fill=150)
floorglow = floorglow.filter(ImageFilter.GaussianBlur(30))
mask = ImageChops.lighter(ImageChops.lighter(halo, refl), floorglow)
mask = ImageChops.lighter(mask, big)
mask = mask.resize((400, 600), Image.LANCZOS)
ml = Image.new('LA', mask.size, (255, 0)); ml.putalpha(mask); ml.save(D + 'img-mask.png', optimize=True)
