"""Builds the proposal pages: inlines screenshots from ../site/preview as data URIs.
Run from anywhere:  python3 Designs/fresh-bourbon/proposal/build.py"""
import os, io, base64
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
PREV = os.path.join(HERE, '..', 'site', 'preview')
def uri(name, w):
    im = Image.open(os.path.join(PREV, name + '.jpg')).convert('RGB'); im.thumbnail((w, w * 2))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=72, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def webp(path):
    return 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(HERE, '..', '..', '..', 'brand', path), 'rb').read()).decode()
imgs = {'%%MARK%%': webp('vito-mark-web.webp'), '%%LOGO%%': webp('vito-logo-web.webp'), '%%HERO%%': uri('hero', 1400), '%%COLL%%': uri('collection', 900), '%%COCK%%': uri('cocktails', 900)}
for src in ['fresh-bourbon-proposal.src.html', 'fresh-bourbon-proposal-ar.src.html']:
    s = open(os.path.join(HERE, src)).read()
    for k, v in imgs.items(): s = s.replace(k, v)
    out = os.path.join(HERE, src.replace('.src', ''))
    open(out, 'w').write(s); print(os.path.basename(out), len(s) // 1024, 'KB')
