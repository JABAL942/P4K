# Fresh Bourbon: concept website

A luxury 3D concept site for Fresh Bourbon Distilling Co. (Lexington, KY), made as a pitch/portfolio piece.
**This is not the official website.** Get the client's approval before you show it publicly.

## How to open it
Double-click `index.html`. It works offline: every library and font is in the folder.

## What's in it
- Hero bottle: the studio photo `assets/bottle-hero.jpg`, moved between sections by the Three.js rig (which also draws the gold dust and backlight). Replace that file to change the bottle. `assets/bottle-hero-empty.jpg` is the same photo with the bourbon removed; the intro reveals the full photo from the bottom up so the bottle fills.
- The full 3D bottle is still in `src/scene.js`; delete the `.hero-bottle` element in index.html to bring it back
- The bottle moves between sections as you scroll (GSAP ScrollTrigger)
- Loader, age gate (21+), smooth scrolling (Lenis), custom cursor, magnetic buttons, 3D tilt cards
- Horizontal "Craft" section with line drawings that draw themselves, counters, a booking form (front end only)

## Adding product photos (The Collection section)
Product photos from the brand's own store are already in `assets/products/`. To replace them, save new photos in `assets/products/` with these exact names. They show up on their own, with no code changes:
- `bourbon.jpg`: Fresh Bourbon
- `single-barrel.jpg`: Single Barrel
- `gin.jpg`: Fresh Gin
- `vodka.jpg`: Fresh Vodka

Best size is 3:4.4 portrait (for example 1200×1760) on a dark background. Until a photo is added, a gold line drawing shows in its place.

## Files
- `index.html`, `assets/styles.css`, `assets/main.js`: page, styling, animations
- `src/scene.js`: the 3D scene source. After editing it, rebuild with:
  `npx esbuild src/scene.js --bundle --format=iife --minify --outfile=assets/scene.js` (needs `npm i three`)
- `preview/`: screenshots

## Before you deliver it
- Replace the 3D bottle and label with the client's real bottle and logo, and add professional photos
- Confirm opening hours, prices and booking link with the client (the form is not connected yet)
- Facts come from public sources (2020–2022) and may be out of date. Example: the planned 34,000 sq ft distillery is not mentioned on the site

## Product and cocktail images
`assets/products/*.jpg` and `assets/cocktails/*.jpg` are the brand's own photos. Each bottle and glass was cut out with rembg (isnet-general-use) and placed on a generated studio background: fluted wall, coloured back glow, polished floor with reflection, gold rim light and dust. The script is `compose.py` in the session scratchpad; it is not committed.
Cocktail 01 (Fresh Five) is the brand's own published recipe from freshbourbon.com/cocktails. Cocktails 02 (gin) and 03 (vodka) are suggested serves written for this concept.
