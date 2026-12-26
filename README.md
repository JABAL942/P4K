# P4K: Parisa International Supermarket

Website proposal by VITO Design Studio for Parisa International Supermarket, 2626 Richmond Rd, Lexington, KY 40509.
English, Arabic, Persian and Turkish. Next.js, React Three Fiber, GSAP, Lenis, Motion and Tailwind.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm test               # hours, offers, search, lists, translations
npm run typecheck
npm run build && npm start
npm run preview:build  # static private review copy in dist-preview/
```

The dashboard demo is at `/dashboard` and is not linked from the public site. It saves in the current browser only.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/content/site.ts` | Brand configuration: address, phone, hours, links |
| `src/content/catalog.ts` | Departments, products and countries, in four languages |
| `src/content/recipes.ts`, `offers.ts`, `ui.ts` | Recipes, demo campaigns, interface text |
| `src/three/` | Live scroll journey (`Live.tsx` engine, `cast.ts` arrangements), product turntables, globe |
| `public/film/`, `public/img/` | Rendered ingredients: one sheet of angles each (`a-*`), empty backgrounds (`plate*`), resting pictures for devices without WebGL; product photographs and turntables |
| `studio/` | Blender and photo-grading scripts that made those pictures. Kept for reference: the paths inside point to the original work folder |
| `src/screens/`, `src/ui/` | Pages and shared interface |
| `src/dashboard/` | Dashboard demo |
| `src/lib/` | Pure logic, saved state, SEO |
| `app/` | Next.js routes, sitemap, robots, reviews API |
| `preview/` | Entry for the private static review copy |

## Before launch

The store needs to confirm or supply:

1. Opening hours. Public listings disagree, mostly about Sunday. Edit `hours` in `src/content/site.ts`.
2. Departments and products it really carries. All of them are proposals now.
3. Halal documentation. The site makes no certification claim.
4. Logo and authorised photographs of the store. The olive-branch mark is a proposed identity, and food pictures are illustrative: studio renders made with Blender and Poly Haven scans (CC0), and graded Pexels photographs (Pexels licence). None shows the store or its stock, and the olive-oil label is invented.
5. Real offers. Everything in `offers.ts` is marked as a demo.
6. A native speaker's check of the Arabic, Persian and Turkish text.

## Deploy

Any Node.js 20.9+ host that runs Next.js works. Copy `.env.example` and set:

- `NEXT_PUBLIC_SITE_URL`: the final domain
- `NEXT_PUBLIC_LIVE=true`: only after the store approves. It allows search engines, removes the proposal note and turns off the dashboard demo. Rebuild after changing it.
- `GOOGLE_PLACES_API_KEY` and `GOOGLE_PLACE_ID`: optional, shows the real Google rating. Without them no rating is shown.

## Still to build when the store wants it

- A real dashboard: database, sign-in, roles and permission checks on the server. The demo has none of these.
- Pickup orders and online payment. There is no checkout, and no prices or stock levels are shown.
- Visitor analytics. The current counters stay in each visitor's browser.
