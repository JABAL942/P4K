# Midnight Hookah Lounge

Static site, no build step. Serve the folder (`python3 -m http.server`) or deploy it as is.

- `index.html`, `css/site.css`, `js/site.js`: the page. Hours, flavors, events and dial copy are arrays in `site.js`; the menu is in `index.html`.
- `js/smoke.js`: GPU fluid simulation behind the hero coals, the flavor mixer and the cursor.
- `film/`: the scroll film. `wideNN` and `tallNN` are frames; `widemNN` and `tallmNN` are mattes that let the title pass behind the moon.
- `tools/`: the 3D scene (`pip install bpy==5.1.2 shapely pillow`) and the bloom and WebP step.
  Render: `python tools/moon_scene.py mode=wide w=1600 h=900 spp=12 n=84 "f=range(84)" out=r`
  (tall: `mode=tall w=640 h=1280 n=64`; mattes: add `matte=1`), then `python tools/film_post.py`.

The booking form is a Netlify form named `booking`. It only delivers when the site is hosted on Netlify.
The page is `noindex` until launch.
