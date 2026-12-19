const { chromium } = require('playwright');
const fs = require('fs');
const SCROLL = (to, ms) => `new Promise(r=>{const s=scrollY,t0=performance.now(),e=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;(function f(n){const k=Math.min(1,(n-t0)/${ms});scrollTo(0,s+(${to}-s)*e(k));k<1?requestAnimationFrame(f):r()})(t0)})`;
(async () => {
  const b = await chromium.launch();
  const meta = {};
  async function seg(name, url, run) {
    const t0 = Date.now();
    const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'rec/' + name, size: { width: 1280, height: 720 } } });
    const p = await c.newPage();
    await p.goto(url, { waitUntil: 'load', timeout: 60000 });
    const start = await run(p);
    const end = (Date.now() - t0) / 1000;
    await c.close();
    const f = fs.readdirSync('rec/' + name)[0];
    meta[name] = { file: 'rec/' + name + '/' + f, start: (start - t0) / 1000, end };
    console.log(name, meta[name]);
  }
  const card = 'file://' + process.cwd() + '/card.html#';
  for (const [n, dur] of [['intro', 4200], ['before', 2600], ['after', 2800], ['split', 4600], ['end', 4600]]) {
    await seg(n, card + n, async p => { await p.waitForTimeout(150); const s = Date.now(); await p.waitForTimeout(dur); return s; });
  }
  await seg('site_before', 'https://freshdistillingcompany.com/', async p => {
    await p.waitForTimeout(3500); const s = Date.now();
    await p.waitForTimeout(1500);
    await p.evaluate(SCROLL('document.documentElement.scrollHeight-innerHeight', 5500));
    await p.waitForTimeout(1200);
    return s;
  });
  await seg('site_after', 'file:///home/user/P4K/Designs/fresh-bourbon/deliverables/fresh-bourbon-preview.html', async p => {
    await p.waitForTimeout(3700); const s = Date.now();
    await p.waitForTimeout(1000);
    await p.mouse.move(560, 400, { steps: 12 }); await p.mouse.click(560, 400).catch(()=>{});
    await p.click('[data-gate="yes"]').catch(()=>{});
    await p.mouse.move(900, 380, { steps: 20 });
    await p.waitForTimeout(5200);
    const y = await p.evaluate(() => document.querySelector('.collection__grid').getBoundingClientRect().top + scrollY + 260);
    await p.evaluate(SCROLL(y, 14000));
    await p.waitForTimeout(1500);
    return s;
  });
  fs.writeFileSync('rec/meta.json', JSON.stringify(meta, null, 1));
  await b.close();
})();
