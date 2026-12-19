"""Build the single-file preview: python3 build-preview.py <siteDir> <out.html>
Inlines CSS, fonts, scripts and images so the page opens anywhere (and from Netlify Drop)."""
import base64, io, re, sys
from PIL import Image
d = sys.argv[1].rstrip('/') + '/'; out = sys.argv[2]
h = open(d + 'index.html').read()
css = open(d + 'assets/styles.css').read()
css = re.sub(r'url\((\.\./fonts/[^)]+)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode(open(d + m.group(1)[3:], 'rb').read()).decode() + ')', css)
h = h.replace('<link rel="stylesheet" href="assets/styles.css">', '<style>' + css + '</style>')
h = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>' + open(d + m.group(1)).read().replace('</script', '<\\/script') + '</script>', h)
cache = {}
def img(m):
    p = m.group(1)
    if p not in cache:
        im = Image.open(d + p).convert('RGB'); w = 520
        if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'JPEG', quality=76, optimize=True, progressive=True)
        cache[p] = 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
    return 'src="' + cache[p] + '"'
# watch.jpg is used twice: keep one copy and point the second <img> at it with JS
h = h.replace('<div class="atelier-img reveal"><img src="assets/img/watch.jpg"', '<div class="atelier-img reveal"><img data-same="watch"')
h = re.sub(r'src="(assets/img/[^"]+\.jpg)"', img, h)
h = h.replace('</body>', '<script>document.querySelectorAll("img[data-same]").forEach(i=>i.src=document.querySelector(\'img[alt^="Two-tone"]\').src)</script></body>')
open(out, 'w').write(h)
print(round(len(h.encode()) / 1024), 'KB')
