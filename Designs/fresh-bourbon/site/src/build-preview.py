"""Build the single-file preview (Designs/fresh-bourbon/deliverables/fresh-bourbon-preview.html).
Uses the light scene (no Three.js) and smaller images so it stays under ~1 MB,
which the Claude mobile app opens as a page instead of showing the code."""
import base64, io, re, sys
from PIL import Image

d = sys.argv[1].rstrip('/') + '/'
out = sys.argv[2]
h = open(d + 'index.html').read()
css = open(d + 'assets/styles.css').read()
css = re.sub(r'url\((\.\./fonts/[^)]+)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode(open(d + m.group(1)[3:], 'rb').read()).decode() + ')', css)
css = css.replace('url(../assets/logo.png)', 'url(data:image/png;base64,' + base64.b64encode(open(d + 'assets/logo.png', 'rb').read()).decode() + ')')
h = h.replace('<link rel="stylesheet" href="assets/styles.css">', '<style>' + css + '</style>')

def script(m):
    src = m.group(1)
    if src == 'assets/scene.js':
        src = 'src/scene-lite.js'
    return '<script>' + open(d + src).read().replace('</script', '<\\/script') + '</script>'
h = re.sub(r'<script src="([^"]+)"></script>', script, h)

def img(m):
    p = m.group(1)
    im = Image.open(d + p).convert('RGB')
    w = 860 if 'bottle-hero' in p else 520
    if im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=74, optimize=True, progressive=True)
    return 'src="data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode() + '"'
h = re.sub(r'src="(assets/[^"]+\.jpg)"', img, h)
logo = 'data:image/png;base64,' + base64.b64encode(open(d + 'assets/logo.png', 'rb').read()).decode()
# one copy of the logo, shared by every <img> that shows it
h = h.replace('src="assets/logo.png"', 'data-logo')
h = h.replace('</body>', '<script>{const L="' + logo + '";document.querySelectorAll("img[data-logo]").forEach(i=>i.src=L)}</script></body>')
open(out, 'w').write(h)
print(round(len(h.encode()) / 1024), 'KB')
