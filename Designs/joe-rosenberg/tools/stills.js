// Render the collection images from the 3D scene: node stills.js [names...]
const {chromium}=require('playwright');const path=require('path');
const site=path.resolve(__dirname,'../site');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const names=process.argv.slice(2).length?process.argv.slice(2):['ring','band','pendant','watch'];
for(const n of names){const p=await b.newPage({viewport:{width:900,height:1100}});
 p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('console',m.text()));
 await p.goto('file://'+site+'/src/still.html?still='+n);await p.waitForFunction('window.__ready',{timeout:120000});
 await p.screenshot({path:site+'/assets/img/'+n+'.png'});console.log('ok',n);await p.close();}
await b.close();})();
