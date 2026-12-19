"""Build the single-file preview: python3 build-preview.py <siteDir> <out.html>
Inlines CSS, fonts, scripts and images (each image stored once) so it opens anywhere."""
import base64, io, re, sys, json
from PIL import Image
d = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]
h = open(d + 'index.html').read()
css = open(d + 'assets/styles.css').read()
css = re.sub(r'url\((\.\./fonts/[^)]+)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode(open(d + m.group(1)[3:], 'rb').read()).decode() + ')', css)
h = h.replace('<link rel="stylesheet" href="assets/styles.css">', '<style>' + css + '</style>')
h = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>' + open(d + m.group(1)).read().replace('</script', '<\\/script') + '</script>', h)
SIZES = {'hero': (1280, 70), 'atelier': (1000, 66)}
store = {}
def enc(p):
    if p.endswith('.png'):
        return 'data:image/png;base64,' + base64.b64encode(open(d + p, 'rb').read()).decode()
    name = p.rsplit('/', 1)[-1].split('.')[0]
    w, q = SIZES.get(name, (560, 70))
    im = Image.open(d + p).convert('RGB')
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def img(m):
    p = m.group(1)
    if p not in store: store[p] = enc(p)
    return 'data-img="' + str(list(store).index(p)) + '"'
h = re.sub(r'src="(assets/[^"]+\.(?:jpg|png))"', img, h)
js = '<script>{const I=' + json.dumps(list(store.values())) + ';document.querySelectorAll("img[data-img]").forEach(e=>e.src=I[+e.dataset.img])}</script>'
# images must exist before main.js measures the page
h = h.replace('<script>', js + '<script>', 1)
open(out, 'w').write(h)
print(round(len(h.encode()) / 1024), 'KB', len(store), 'images')
