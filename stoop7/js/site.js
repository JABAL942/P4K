{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

/* ---------- the shop: change prices and hours here ---------- */
const SERVICES=[
 {n:'Haircut',p:'$30',m:'30 minutes',t:'Scissors, comb and a steady hand.'},
 {n:'Hair & beard',p:'$35',m:'45 minutes',t:'The whole head, down to the last whisker.'},
 {n:'Lineup',p:'$20',m:'',t:'Edges drawn sharp, nothing else touched.'},
 {n:'Kids’ cut',p:'$30',m:'30 minutes',t:'Bringing two? Both are done in an hour for $60.'},
 {n:'Facial',p:'$25',m:'',t:'An exfoliating facial for the skin under all that hair.'},
 {n:'Pencil finish',p:'$10',m:'added to any cut',t:'Enhancement that sharpens the line even more.'}];
const BOOK=[['Haircut','$30'],['Hair & beard','$35'],['Lineup','$20'],['Kids’ cut','$30'],['Two kids','$60'],['Exfoliating facial','$25']];
const HOURS=[null,[10,18],[10,18],[10,18],[10,22],[10,22],[10,22]];   // Sunday first
const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

/* ---------- build the lists ---------- */
$('#steps').innerHTML=SERVICES.map((s,i)=>`<li><h2>${s.n}</h2><p class="p"><b>${s.p}</b>${s.m}</p><p class="t">${s.t}</p><a href="#book" data-s="${i}">Book this</a></li>`).join('');
$('#rail').innerHTML=[1,2,3,4,5,6,7].map(i=>`<button type="button" aria-label="Go to step ${i}">${i}</button>`).join('');

/* ---------- scroll films: frames arrive coarse to fine and are decoded in a small window around the playhead ---------- */
const reel=(base,sets,onReady)=>{const R={k:'',S:null,bm:new Map,blob:[],busy:new Set,gen:0,dir:1,at:0},step=12,WIN=innerWidth<900?7:10;
 const keep=i=>i%step==0||i==R.S.n-1||Math.abs(i-R.at)<=WIN;
 const dec=i=>{if(!R.blob[i]||R.bm.has(i)||R.busy.has(i)||R.busy.size>3)return;const g=R.gen;R.busy.add(i);createImageBitmap(R.blob[i]).then(b=>{if(g!=R.gen)return b.close();R.busy.delete(i);R.bm.set(i,b);onReady(R);pump()}).catch(()=>{if(g==R.gen){R.busy.delete(i);R.blob[i]=null}})};
 const pump=()=>{for(const[i,b]of R.bm)if(!keep(i)){b.close();R.bm.delete(i)}for(let d=0;d<=WIN;d++){dec(R.at+d*R.dir);dec(R.at-d*R.dir)}for(let i=0;i<R.S.n;i+=step)dec(i);dec(R.S.n-1)};
 R.seek=f=>{const i=Math.floor(f);if(i!=R.at){R.dir=i>R.at?1:-1;R.at=i;pump()}};
 R.near=i=>{let q=-1,d=1e9;for(const k of R.bm.keys()){const e=Math.abs(k-i);if(e<d){d=e;q=k}}return q};
 R.paint=(c,f,x,y,w,h)=>{const i=Math.min(R.S.n-1,Math.floor(f)),t=ramp(.2,.8,f-i),A=R.bm.get(i),B=R.bm.get(i+1),a=A?i:R.near(f);if(a<0)return-1;c.globalAlpha=1;c.drawImage(R.bm.get(a),x,y,w,h);if(A&&B&&t>.03){c.globalAlpha=t;c.drawImage(B,x,y,w,h);c.globalAlpha=1}return a};
 R.load=k=>{if(k==R.k)return;R.k=k;R.S=sets[k];R.gen++;for(const b of R.bm.values())b.close();R.bm.clear();R.busy.clear();R.blob=[];const g=R.gen,q=[0,1,2,R.S.n-1];for(let s=16;s;s>>=1)for(let i=0;i<R.S.n;i+=s)if(!q.includes(i))q.push(i);
  let j=0;const next=async()=>{if(g!=R.gen||j>=q.length)return;const i=q[j++];for(let k2=0;k2<2;k2++)try{const r=await fetch(`film/${base}-${k}-${String(i).padStart(3,'0')}.webp`);if(r.ok){const b=await r.blob();if(g==R.gen){R.blob[i]=b;pump()}break}}catch{}next()};for(let i=0;i<6;i++)next()};
 return R};
const shape=()=>innerWidth<innerHeight?'tall':'wide';
const fit=(c,S)=>{const W=c.clientWidth,H=c.clientHeight,s=Math.max(W/S.w,H/S.h),d=Math.min(devicePixelRatio||1,Math.max(1,1/s),2),a=Math.round(W*d),b=Math.round(H*d);if(c.width!=a||c.height!=b){c.width=a;c.height=b}return{W,H,d,w:S.w*s,h:S.h*s,x:(W-S.w*s)/2,y:(H-S.h*s)/2}};

/* ---------- timeline: 0–SN the snip, then the climb ---------- */
const SN=.25,FA=.245,FB=.275,film=$('.film'),head=$('header');
const cs=$('#snip'),cm=$('#matte'),cc=$('#stairs'),xs=cs.getContext('2d',{alpha:false}),xm=cm.getContext('2d'),xc=cc.getContext('2d',{alpha:false});
const ha=$('#ha'),hb=$('#hb'),intro=$('.intro'),cue=$('.cue'),line=$('.line'),shade=$('.shade'),topo=$('.top'),seat=$('.seat'),rail=$('#rail'),lis=$$('#steps li'),btns=$$('#rail button'),veil=$('.veil');
/* the blades' closing line, in fractions of the frame, at the instant of the cut */
const CUT={wide:[1.1874,.5593,.2112,.4636],tall:[1.754,.5218,-.0017,.4608]},CP=.495;
const stop=i=>.10+.115*i;                             // where the camera reaches step i in the climb film
const scr=c=>FA+(1-FA)*c*.94;                         // climb progress -> page progress (the end holds)
let want=0,cur=0,alive=true,opened=false,mt=[];
const open=()=>{if(!opened){opened=true;veil.classList.add('off')}};setTimeout(open,8000);
const S1=reel('s',FILM.s,R=>{if(!opened){const k=Math.min(1,R.bm.size/9);$('#fill').setAttribute('y',-1000*k);if(k==1)open()}tick()}),S2=reel('c',FILM.c,()=>tick());
const mattes=()=>{const k=shape(),n=FILM.s[k].m;mt=[];for(let i=0;i<n;i++){const im=new Image;im.onload=()=>{if(k==S1.k){mt[i]=im;tick()}};im.src=`film/m-${k}-${String(i).padStart(3,'0')}.webp`}};
const show=(e,o)=>{e.style.opacity=o;e.style.visibility=o>.01?'visible':'hidden'};
const draw=()=>{const P=cur,s=clamp(P/SN),mix=ramp(FA-.02,FB,P),c=clamp((P-FA)/(1-FA)/.94);
 if(mix<1){const S=S1.S,{W,H,d,w,h,x,y}=fit(cs,S);if(!W)return;fit(cm,S);const f=s*(S.n-1);S1.seek(f);xs.setTransform(d,0,0,d,0,0);xs.imageSmoothingQuality='high';const a=S1.paint(xs,f,x,y,w,h);
  /* scissors and hair in front of the name */
  xm.setTransform(1,0,0,1,0,0);xm.clearRect(0,0,cm.width,cm.height);const mk=a>=0&&mt[a];
  if(mk){xm.setTransform(d,0,0,d,0,0);xm.drawImage(mk,x,y,w,h);const u=f-a;if(u>.2&&u<1&&mt[a+1]){xm.globalAlpha=ramp(.2,.8,u);xm.drawImage(mt[a+1],x,y,w,h);xm.globalAlpha=1}xm.setTransform(1,0,0,1,0,0);xm.globalCompositeOperation='source-in';xm.drawImage(cs,0,0);xm.globalCompositeOperation='source-over'}
  /* the name is cut on the same line as the hair, and the lower half drops */
  const q=clamp((s-CP)/(1-CP)),L=CUT[S1.k],x1=x+L[2]*w,y1=y+L[3]*h,x0=x+L[0]*w,y0=y+L[1]*h,m=(y0-y1)/(x0-x1),yl=y1-m*x1,yr=y1+m*(W-x1);
  if(q>0){ha.style.clipPath=`polygon(0 -50vh,${W}px -50vh,${W}px ${yr}px,0 ${yl}px)`;hb.style.clipPath=`polygon(0 ${yl}px,${W}px ${yr}px,${W}px ${H*1.5}px,0 ${H*1.5}px)`;hb.style.visibility='visible';
   const g=Math.min(1,q*9);hb.style.transform=`translate3d(${-W*.012*g-W*.05*q*q}px,${H*.010*g+H*1.15*Math.pow(q,1.9)}px,0) rotate(${-1.1*g-11*q*q}deg)`;ha.style.transform=`translate3d(${W*.004*g}px,${-H*.006*g-H*.10*q*q}px,0)`;const o=1-ramp(.42,.74,q);ha.style.opacity=o;hb.style.opacity=1-ramp(.6,.85,q)}
  else{ha.style.clipPath='none';ha.style.transform='none';ha.style.opacity=1;hb.style.visibility='hidden'}}
 show(cc,mix);show(cm,1-mix);
 if(mix>0&&S2.S){const S=S2.S,{W,d,w,h,x,y}=fit(cc,S);if(W){const f=c*(S.n-1);S2.seek(f);xc.setTransform(d,0,0,d,0,0);xc.imageSmoothingQuality='high';S2.paint(xc,f,x,y,w,h)}}
 show(intro,1-ramp(.015,.05,P));show(cue,1-ramp(.008,.03,P));show(line,ramp(.250,.264,P)*(1-ramp(.276,.290,P)));
 let any=0;lis.forEach((e,i)=>{const t=(c-stop(i))/.115,o=ramp(i?-.44:-.28,i?-.20:-.06,t)*(1-ramp(.26,.48,t));any=Math.max(any,o);show(e,o);if(o)e.style.transform=`translate3d(0,calc(${tall()?'0%':'-50%'} + ${(-t*9).toFixed(2)}vh),0)`});
 const st=ramp(.93,.985,c);show(seat,st);if(!tall())seat.style.transform='translateY(-50%)';else seat.style.transform='none';shade.style.opacity=Math.max(any,st*.0+(tall()?st:st*.55));
 show(rail,ramp(.04,.09,c)*(1-ramp(.75,.80,c)));topo.style.opacity=mix;const k=c<stop(5)+.06?clamp(Math.round((c-.10)/.115),0,5):6;btns.forEach((b,i)=>b.classList.toggle('on',i==k))};
const tall=()=>S1.k=='tall';
let raf=0,prev=0;
const frame=n=>{raf=0;const dt=Math.min(.05,prev?(n-prev)/1e3:.016);prev=n;cur=calm||Math.abs(want-cur)<2e-5?want:cur+(want-cur)*(1-Math.exp(-dt*6));if(S1.S)draw();if(cur!=want)tick();else prev=0};
const tick=()=>{if(alive)raf||=requestAnimationFrame(frame)};
/* rest on a whole frame, so a paused film is always sharp */
const snap=p=>{if(!S1.S)return p;if(p<FA){const n=S1.S.n-1;return Math.round(p/SN*n)/n*SN}if(p>FA&&S2.S){const n=S2.S.n-1,c=clamp((p-FA)/(1-FA)/.94);return c>=1?p:FA+Math.round(c*n)/n*(1-FA)*.94}return p};
const span=()=>film.offsetHeight-innerHeight;
const scroll=()=>{const r=span();want=snap(clamp(scrollY/r));const a=scrollY<r+innerHeight;if(a!=alive){alive=a;if(a)prev=0}head.classList.toggle('on',scrollY>r+innerHeight*.6);if(scrollY>innerHeight*.15)S2.load(shape());tick()};
addEventListener('scroll',scroll,{passive:true});
const size=()=>{const k=shape();if(k!=S1.k){S1.load(k);mattes()}if(S2.k&&S2.k!=k)S2.load(k);$('#climb').style.top=span()*scr(stop(0))+'px';scroll();tick()};
addEventListener('resize',size);
addEventListener('load',()=>{setTimeout(()=>S2.load(shape()),2500);setTimeout(()=>$$('.shots img').forEach(e=>e.loading='eager'),1200)});size();
btns.forEach((b,i)=>b.onclick=()=>scrollTo({top:span()*(i<6?scr(stop(i)):1),behavior:calm?'auto':'smooth'}));

/* ---------- Sam: each photo is cut away along the scissors' line ---------- */
{const box=$('.sam'),im=$$('.shots img'),n=im.length;let want=0,cur=-1,raf=0,prev=0;
 const paint=()=>{const W=innerWidth,H=$('.shots').clientHeight,q=Math.max(0,cur)*(n-1),sl=W*.1;im.forEach((e,i)=>{const t=clamp((q-i+1-.30)/.55),k=t*t*(3-2*t),y=H+sl-(H+2*sl)*k; // the next photo rises behind a slanted edge
   if(i){e.style.visibility=k?'visible':'hidden';e.style.clipPath=k<1?`polygon(0 ${y-sl*.5}px,100% ${y+sl*.5}px,100% 200%,0 200%)`:'none'}
   e.style.transform=`scale(${(1.16-.13*clamp((q-i+1)/2)).toFixed(4)})`})};
 const step=t=>{raf=0;const dt=Math.min(.05,prev?(t-prev)/1e3:.016);prev=t;cur=calm||cur<0||Math.abs(want-cur)<1e-4?want:cur+(want-cur)*(1-Math.exp(-dt*6));paint();if(cur!=want)raf=requestAnimationFrame(step);else prev=0};
 const go=()=>{const r=box.getBoundingClientRect();if(r.top<innerHeight*2)im.forEach(e=>e.loading='eager');if(r.top>innerHeight*1.2||r.bottom<-50)return;want=clamp(-r.top/(r.height-innerHeight));raf||=requestAnimationFrame(step)};
 addEventListener('scroll',go,{passive:true});addEventListener('resize',go);paint();go()}

/* ---------- booking ---------- */
const lex=()=>{const o=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date).map(p=>[p.type,+p.value]));return{d:new Date(Date.UTC(o.year,o.month-1,o.day)),h:o.hour+o.minute/60}};
const clock=h=>`${(Math.floor(h)+11)%12+1}${h%1?':30':''} ${h<12?'am':'pm'}`;
const radio=(name,val,html,on)=>`<label><input type="radio" name="${name}" value="${val}" required${on?' checked':''}><span>${html}</span></label>`;
const now=lex(),form=$('#form'),val=n=>form.elements[n]?.value||'';
$('#oService').innerHTML=BOOK.map((s,i)=>radio('service',`${s[0]} ${s[1]}`,`${s[0]}<b>${s[1]}</b>`,!i)).join('');
const opts=[];for(let i=0;opts.length<8;i++){const d=new Date(+now.d+i*864e5),w=d.getUTCDay(),h=HOURS[w];if(!h||(!i&&now.h>h[1]-1.6))continue;opts.push({w,i,l:`${DAYS[w]}, ${d.toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric'})}`,n:d.getUTCDate()})}
$('#oDay').innerHTML=opts.map((o,i)=>radio('day',o.l,`${o.i?DAYS[o.w].slice(0,3):'Today'}<b>${o.n}</b>`,!i)).join('');
const times=()=>{const o=opts.find(o=>o.l==val('day')),[a,b]=HOURS[o.w],was=val('time');let h=o.i?a:Math.max(a,Math.ceil((now.h+.5)*2)/2);const t=[];for(;h<=b-1;h+=.5)t.push(clock(h));$('#oTime').innerHTML=t.map((x,i)=>radio('time',x,x,t.includes(was)?x==was:!i)).join('')};
const sum=()=>{$('#sum').textContent=`${val('service').replace(/ \$.*/,'')}, ${val('day').replace(/,.*/,'')} at ${val('time')} with Sam`};
times();sum();
form.addEventListener('change',e=>{if(e.target.name=='day')times();sum()});
const pick=(n,i)=>{const r=form.elements[n][i];r.checked=true;sum()};
$$('[data-s]').forEach(a=>a.addEventListener('click',()=>{if(+a.dataset.s<5)pick('service',[0,1,2,3,5][+a.dataset.s])}));
form.addEventListener('submit',async e=>{e.preventDefault();const b=$('.send button'),err=$('#err');b.disabled=true;b.textContent='Sending…';err.hidden=true;
 try{const r=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(form))});if(!r.ok)throw 0;$('#dsum').textContent=$('#sum').textContent+'.';form.hidden=true;$('#done').hidden=false;$('#done').focus()}
 catch{err.hidden=false}b.disabled=false;b.textContent='Send the request'});

/* ---------- hours, in Lexington time ---------- */
const w=now.d.getUTCDay(),H=HOURS[w];
$('#hours').innerHTML=[1,2,3,4,5,6,0].map(i=>`<div${i==w?' class="on"':''}><dt>${DAYS[i].slice(0,3)}</dt><dd>${HOURS[i]?`${clock(HOURS[i][0])} to ${clock(HOURS[i][1])}`:'Closed'}</dd></div>`).join('');
let nx=1;while(!HOURS[(w+nx)%7])nx++;
$('#now').textContent=H&&now.h>=H[0]&&now.h<H[1]?`Open now, until ${clock(H[1])}`:H&&now.h<H[0]?`Opens today at ${clock(H[0])}`:`Closed now. Opens ${nx==1?'tomorrow':DAYS[(w+nx)%7]} at ${clock(HOURS[(w+nx)%7][0])}`;
}
