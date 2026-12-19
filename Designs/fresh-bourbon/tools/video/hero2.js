const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('file:///home/user/P4K/Designs/fresh-bourbon/deliverables/fresh-bourbon-preview.html');
  await p.waitForTimeout(3700); await p.click('[data-gate="yes"]'); await p.mouse.move(1270, 710);
  await p.waitForTimeout(5500); await p.screenshot({ path: 'after-hero.jpg', quality: 90 });
  // re-record only the split card
  const fs = require('fs'); fs.rmSync('rec/split', { recursive: true, force: true });
  const t0 = Date.now();
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'rec/split', size: { width: 1280, height: 720 } } });
  const q = await c.newPage(); await q.goto('file://' + process.cwd() + '/card.html#split');
  await q.waitForTimeout(150); const s = Date.now(); await q.waitForTimeout(4600); const e = Date.now();
  await c.close();
  const meta = JSON.parse(fs.readFileSync('rec/meta.json'));
  meta.split = { file: 'rec/split/' + fs.readdirSync('rec/split')[0], start: (s - t0) / 1000, end: (e - t0) / 1000 };
  fs.writeFileSync('rec/meta.json', JSON.stringify(meta, null, 1));
  await b.close();
})();
