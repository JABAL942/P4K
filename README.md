# Midnight Hookah Lounge

Static site, no build step. Serve the folder (`python3 -m http.server`) or deploy it as is.

- `index.html`, `css/site.css`, `js/site.js`: the page. Hours, flavors, events and dial copy are arrays in `site.js`; the menu is in `index.html`.
- `js/smoke.js`: GPU fluid simulation behind the hero coals, the flavor mixer and the cursor.
- `film/`: two scroll films. `wideNNN`/`tallNNN` are the opening, `widemNNN`/`tallmNNN` the mattes that let the title pass behind the moon, `fly-*` the flight between the hookahs.
- `tools/`: the 3D scenes (`pip install bpy==5.1.2 shapely pillow numpy`). Run them from inside `tools/`; `render_queue_1.sh` and `render_queue_2.sh` list the exact commands (edit the `P=` python path).
  `scene.py` is the shared scene, `scene_hq.py` the opening, `flight.py` the flight, `stills.py` the section backdrops, `mojito_scene.py` and `hot_drinks_scene.py` the drinks (the queues call them `mojito.py`; hot drinks: `kind=tea|turkish|nescafe w=960 h=1280 spp=28`). `post_films.py` adds bloom and writes WebP, `steam.py` adds steam to the hot drinks, `grade.py` grades the venue photos.

## Where things stand

Live: https://midnight-hookah-lounge.netlify.app. This folder is what is deployed.

- A sharper opening (1920x1080, 120 frames; phone 800x1600, 84 frames) replaces the current one when its render finishes: put the frames and mattes in `film/` and swap the `COAL` and `SET` lines in `js/site.js` for those in `tools/hq_opening.js`.
- Confirmed by the owner: the menu and its prices, five mojito flavors at $6.99.
- To check before launch: that bookings reach Netlify Forms (an early test did not appear among verified submissions), the custom domain, the `noindex` tag, the Netlify badge on the free plan.

The booking form is a Netlify form named `booking`. It only delivers when the site is hosted on Netlify.
The page is `noindex` until launch.
