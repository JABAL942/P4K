const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
await p.goto('file:///home/user/P4K/Designs/fresh-bourbon/deliverables/fresh-bourbon-preview.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{document.querySelectorAll('.gate,.loader').forEach(e=>e.remove());document.documentElement.style.overflow='auto';document.body.style.overflow='auto'});
const el=await p.$('#collection');await el.scrollIntoViewIfNeeded();
for(let i=0;i<8;i++){await p.mouse.wheel(0,250);await p.waitForTimeout(250)}
await el.evaluate(e=>e.scrollIntoView());await p.waitForTimeout(2500);
await el.screenshot({path:'/home/user/P4K/Designs/fresh-bourbon/site/preview/collection.jpg',type:'jpeg',quality:82});await b.close()})();
