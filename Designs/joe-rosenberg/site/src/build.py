"""Build the site pages: python3 site/src/build.py
Each file in src/pages starts with <!--{"title":..., "desc":..., "nav":..., "body":...}--> and holds that page's <main>.
This wraps every page in the shared head, header, menus and footer, and writes site/<name>.html."""
import json, os, re, glob
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
SITE_URL = 'https://www.joerosenberg.com'

def img(name, widths, alt, cls='', sizes='100vw', lazy=True, ratio=None):
    """<img> with srcset from assets/img/<name>-<w>.jpg."""
    ws = sorted(widths)
    srcset = ', '.join(f'assets/img/{name}-{w}.jpg {w}w' for w in ws)
    a = f' class="{cls}"' if cls else ''
    l = ' loading="lazy" decoding="async"' if lazy else ' fetchpriority="high"'
    return f'<img{a} src="assets/img/{name}-{ws[-1]}.jpg" srcset="{srcset}" sizes="{sizes}" alt="{alt}"{l}>'

SCHEMA = {
    "@context": "https://schema.org", "@type": "JewelryStore", "name": "Joe Rosenberg Jewelers",
    "foundingDate": "1896", "url": SITE_URL, "telephone": "+1-859-255-6877",
    "image": SITE_URL + "/assets/img/diamond-1600.jpg", "logo": SITE_URL + "/assets/logo-dark.png",
    "address": {"@type": "PostalAddress", "streetAddress": "163 E Main St, Suite 100", "addressLocality": "Lexington",
                "addressRegion": "KY", "postalCode": "40507", "addressCountry": "US"},
    "geo": {"@type": "GeoCoordinates", "latitude": 38.0464, "longitude": -84.4970},
    "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "opens": "10:00", "closes": "17:00"}],
    "founder": "The Rosenberg family", "employee": {"@type": "Person", "name": "Jim Triantafilou", "jobTitle": "Owner, Certified Master Horologist"},
    "sameAs": ["https://www.facebook.com/JoeRosenbergJewelers"],
    "memberOf": ["Jewelers of America", "Commerce Lexington", "Better Business Bureau"],
}

NAV = [('engagement', 'Engagement'), ('collections', 'Collections'), ('watch-atelier', 'Watch Atelier'),
       ('services', 'Services'), ('heritage', 'Heritage')]

def layout(meta, main, slug):
    title = meta['title']; desc = meta['desc']
    href = 'index.html' if slug == 'index' else f'{slug}.html'
    cur = lambda s: ' aria-current="page"' if meta.get('nav') == s else ''
    links = lambda items: ''.join(f'<a href="{s}.html"{cur(s)}>{t}</a>' for s, t in items)
    schema = json.dumps(SCHEMA, separators=(',', ':')) if slug == 'index' else ''
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>document.documentElement.className="has-js"</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{SITE_URL}/{'' if slug == 'index' else href}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Joe Rosenberg Jewelers">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE_URL}/assets/img/{meta.get('og', 'diamond')}-1600.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f4efe7">
<link rel="icon" href="assets/logo-dark.png">
<link rel="preload" href="fonts/cormorant-garamond-latin-300-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/manrope-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/styles.css">
{f'<script type="application/ld+json">{schema}</script>' if schema else ''}
</head>
<body class="loading page-{slug} {meta.get('body', '')}" data-page="{slug}">
<a class="skip" href="#main">Skip to content</a>
<div class="curtain" aria-hidden="true"><img src="assets/logo-light.png" alt=""><span class="curtain-line"><i></i></span><span class="curtain-text">Lexington · Since 1896</span></div>
<div class="cursor" aria-hidden="true"><span></span><em></em></div>
<div class="grain" aria-hidden="true"></div>

<div class="announce"><p>Celebrating <b>130 years</b> on Main Street <span class="dot">·</span> 1896 to 2026</p><a href="appointment.html" class="announce-link">Book a private appointment</a></div>
<header class="nav" id="nav">
  <nav class="nav-l" aria-label="Main">{links(NAV[:3])}</nav>
  <a class="nav-logo" href="index.html" aria-label="Joe Rosenberg Jewelers, home"><img src="assets/logo-dark.png" alt="Joe Rosenberg Jewelers" width="240" height="206"></a>
  <div class="nav-r">
    <nav aria-label="Secondary">{links(NAV[3:])}</nav>
    <button class="vl-btn" type="button" aria-label="Your viewing list" data-open-vl><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.8c0 5.7-7.5 10.3-7.5 10.3z"/></svg><span class="vl-count" hidden>0</span></button>
    <a class="nav-book" href="appointment.html"{cur('appointment')}>Book an Appointment</a>
  </div>
  <button class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span></button>
</header>
<div class="drawer" id="drawer" aria-hidden="true">
  <nav aria-label="Mobile">{links(NAV)}<a href="sell-to-us.html"{cur('sell-to-us')}>Sell to Us</a></nav>
  <div class="drawer-foot">
    <a class="btn btn-dark" href="appointment.html">Book an Appointment</a>
    <button class="link-u" type="button" data-open-vl>Viewing list (<span class="vl-count-txt">0</span>)</button>
    <a class="drawer-tel" href="tel:+18592556877">(859) 255-6877</a>
    <p>163 East Main Street · Mon to Fri, 10 to 5</p>
  </div>
</div>

<aside class="vl-panel" id="vlPanel" aria-hidden="true" aria-labelledby="vlTitle">
  <div class="vl-scrim" data-close-vl></div>
  <div class="vl-sheet" role="dialog" aria-modal="true">
    <header><p class="kicker">Your private viewing</p><h2 id="vlTitle" class="h-serif">Pieces to see in store</h2><button class="x" type="button" aria-label="Close" data-close-vl></button></header>
    <ul class="vl-list"></ul>
    <div class="vl-empty"><p>Save pieces with the heart and we will have them ready on a tray when you arrive.</p><a class="link-u" href="collections.html">Browse the collections</a></div>
    <footer><a class="btn btn-dark btn-block" href="appointment.html?from=viewing">Book a viewing of these pieces</a></footer>
  </div>
</aside>

<main id="main">
{main}
</main>

<footer class="footer">
  <div class="foot-top">
    <div class="foot-cta">
      <p class="kicker light">Private appointments</p>
      <h2 class="h-display">An hour on Main Street, <em>reserved for you.</em></h2>
      <a class="btn btn-light" href="appointment.html">Book an Appointment</a>
    </div>
    <form class="foot-news" data-demo-form novalidate>
      <label for="news">The private client letter</label>
      <p>New arrivals, trunk shows and the occasional story from the counter. A few letters a year.</p>
      <div class="news-row"><input id="news" type="email" name="email" placeholder="Your email" autocomplete="email" required><button type="submit" aria-label="Join">Join</button></div>
      <p class="form-note" role="status" aria-live="polite"></p>
    </form>
  </div>
  <div class="foot-cols">
    <div><h3>Visit</h3><p>Barrister Hall<br>163 East Main Street, Suite 100<br>Lexington, Kentucky</p><a class="link-u" href="https://maps.google.com/?q=163+E+Main+St+Lexington+KY+40507" target="_blank" rel="noopener">Directions</a></div>
    <div><h3>Hours</h3><dl class="foot-hours"><div><dt>Monday to Friday</dt><dd>10 to 5</dd></div><div><dt>Saturday &amp; Sunday</dt><dd>Closed</dd></div></dl><a class="link-u" href="tel:+18592556877">(859) 255-6877</a></div>
    <div><h3>Explore</h3><a href="engagement.html">Engagement</a><a href="collections.html">Collections</a><a href="watch-atelier.html">Watch Atelier</a><a href="heritage.html">Heritage</a></div>
    <div><h3>Services</h3><a href="services.html#repair">Jewelry Repair</a><a href="services.html#appraisals">Appraisals</a><a href="services.html#custom">Custom Design</a><a href="sell-to-us.html">Sell to Us</a></div>
  </div>
  <div class="foot-word" aria-hidden="true"><span>Joe</span> <em>Rosenberg</em></div>
  <div class="foot-base">
    <img src="assets/logo-light.png" alt="Joe Rosenberg Jewelers" class="foot-logo" width="240" height="206">
    <p>Jewelers of America · Commerce Lexington · Better Business Bureau</p>
    <a class="link-u" href="https://www.facebook.com/JoeRosenbergJewelers" target="_blank" rel="noopener">Facebook</a>
  </div>
  <p class="foot-small">© 2026 Joe Rosenberg Jewelers, Lexington, Kentucky. Concept design by Vito Design Studio.</p>
</footer>

<script src="vendor/gsap.min.js" defer></script>
<script src="vendor/ScrollTrigger.min.js" defer></script>
<script src="vendor/SplitText.min.js" defer></script>
<script src="vendor/lenis.min.js" defer></script>
<script src="assets/data.js" defer></script>
<script src="assets/main.js" defer></script>
</body>
</html>
'''

def expand(html):
    """{{img name w1,w2 | alt | class | sizes | eager}} shortcodes."""
    def rep(m):
        parts = [p.strip() for p in m.group(1).split('|')]
        name, ws = parts[0].split()
        widths = [int(w) for w in ws.split(',')]
        alt = parts[1] if len(parts) > 1 else ''
        cls = parts[2] if len(parts) > 2 else ''
        sizes = parts[3] if len(parts) > 3 and parts[3] else '100vw'
        lazy = not (len(parts) > 4 and parts[4] == 'eager')
        return img(name, widths, alt, cls, sizes, lazy)
    return re.sub(r'\{\{img (.+?)\}\}', rep, html)

pages = []
for path in sorted(glob.glob(os.path.join(HERE, 'pages', '*.html'))):
    slug = os.path.basename(path)[:-5]
    raw = open(path).read()
    m = re.match(r'<!--(\{.*?\})-->\n', raw, re.S)
    meta = json.loads(m.group(1)); main = expand(raw[m.end():])
    open(os.path.join(SITE, slug + '.html'), 'w').write(layout(meta, main, slug))
    pages.append(slug); print(slug + '.html')

# sitemap (kept for the real launch; robots.txt blocks indexing while this is a concept)
urls = ''.join(f'<url><loc>{SITE_URL}/{"" if s == "index" else s + ".html"}</loc></url>' for s in pages if s != '404')
open(os.path.join(SITE, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
open(os.path.join(SITE, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')
