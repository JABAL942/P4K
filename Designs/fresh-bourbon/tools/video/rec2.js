const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const meta = JSON.parse(fs.readFileSync('rec/meta.json'));
  for (const [n, dur] of [['intro', 4600], ['end', 4600], ['studio', 4200]]) {
    fs.rmSync('rec/' + n, { recursive: true, force: true });
    const t0 = Date.now();
    const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'rec/' + n, size: { width: 1280, height: 720 } } });
    const p = await c.newPage(); await p.goto('file://' + process.cwd() + '/card.html#' + n);
    await p.waitForTimeout(150); const s = Date.now(); await p.waitForTimeout(dur); const e = Date.now();
    await c.close();
    meta[n] = { file: 'rec/' + n + '/' + fs.readdirSync('rec/' + n)[0], start: (s - t0) / 1000, end: (e - t0) / 1000 };
  }
  fs.writeFileSync('rec/meta.json', JSON.stringify(meta, null, 1)); await b.close();
})();
