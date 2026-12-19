const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/user/P4K/Designs/fresh-bourbon/site/index.html');
  await p.waitForTimeout(3800); await p.click('[data-gate="yes"]'); await p.mouse.move(720, 450);
  // freeze time-based checks by sampling state.fill
  for (const [i, ms] of [[1, 1500], [2, 1000], [3, 1000], [4, 2500]]) {
    await p.waitForTimeout(ms);
    const f = await p.evaluate(() => window.__bottle.fill.toFixed(2));
    await p.screenshot({ timeout: 90000, path: `out3/pour${i}.png`, clip: { x: 720, y: 160, width: 520, height: 700 } });
    console.log('frame', i, 'fill', f);
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
