const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs=[];
  for (const f of ['fresh-bourbon-proposal','fresh-bourbon-proposal-ar']) {
    for (const [w,h,tag] of [[1280,800,'d'],[390,844,'m']]) {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      p.on('pageerror', e => errs.push(f+': '+e.message));
      await p.goto('file:///home/user/P4K/proposals/' + f + '.html'); await p.waitForTimeout(1500);
      const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (ow > 0) errs.push(f + ' overflow ' + tag + ' ' + ow);
      await p.screenshot({ path: `/home/user/P4K/Designs/fresh-bourbon/tools/${f}-${tag}.jpg`, fullPage: true, quality: 60 });
      await p.close();
    }
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
