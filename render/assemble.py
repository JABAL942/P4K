"""Turn rendered frames into the site's scroll film. usage: assemble.py FRAMES_DIR"""
import sys, glob, json, os
from PIL import Image
d = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '..', 'site', 'film'); os.makedirs(out, exist_ok=True); track = {}
for f in glob.glob(out + '/*.webp'): os.remove(f)
for m in ('wide', 'tall'):
    fs = sorted(glob.glob(f'{d}/{m}*.jpg')); track[m] = [json.load(open(f[:-3] + 'json')) for f in fs]
    for i, f in enumerate(fs): Image.open(f).save(f'{out}/{m}{i:02d}.webp', quality=80, method=5)
n = min(map(len, track.values())); track = {k: v[:n] for k, v in track.items()}
json.dump(track, open(os.path.join(os.path.dirname(__file__), '..', 'src', 'track.json'), 'w')); print({k: len(v) for k, v in track.items()})
