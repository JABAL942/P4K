const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await p.goto('file:///home/user/P4K/Designs/fresh-bourbon/deliverables/fresh-bourbon-preview.html');
  await p.waitForTimeout(3700); await p.click('[data-gate="yes"]'); await p.mouse.move(1430, 890);
  await p.waitForTimeout(5500); await p.screenshot({ path: '/home/user/P4K/Designs/fresh-bourbon/site/preview/hero.jpg', quality: 90 });
  await b.close();
})();
