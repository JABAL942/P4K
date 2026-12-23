{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const COAL={"wide":[[0.577,0.301,0.113],[0.577,0.301,0.113],[0.577,0.299,0.114],[0.576,0.295,0.115],[0.576,0.291,0.117],[0.576,0.286,0.119],[0.575,0.28,0.121],[0.575,0.274,0.124],[0.574,0.267,0.127],[0.573,0.259,0.13],[0.572,0.252,0.133],[0.57,0.244,0.137],[0.569,0.237,0.141],[0.567,0.231,0.145],[0.565,0.225,0.15],[0.563,0.221,0.154],[0.562,0.218,0.159],[0.56,0.216,0.165],[0.557,0.214,0.171],[0.554,0.213,0.179],[0.551,0.213,0.187],[0.548,0.213,0.196],[0.544,0.214,0.207],[0.54,0.215,0.218],[0.536,0.218,0.231],[0.532,0.221,0.245],[0.527,0.225,0.261],[0.523,0.229,0.278],[0.519,0.235,0.297],[0.515,0.24,0.318],[0.511,0.247,0.34],[0.509,0.253,0.363],[0.507,0.259,0.387],[0.506,0.264,0.413],[0.507,0.269,0.438],[0.508,0.272,0.463],[0.511,0.276,0.487],[0.512,0.28,0.51],[0.514,0.284,0.532],[0.516,0.289,0.553],[0.52,0.292,0.573],[0.526,0.294,0.592],[0.534,0.294,0.61],[0.547,0.292,0.628],[0.565,0.285,0.644],[0.588,0.275,0.66],[0.619,0.259,0.676],[0.659,0.236,0.692],[0.708,0.208,0.703],[0.766,0.174,0.709],[0.831,0.135,0.708],[0.9,0.093,0.704],[0.97,0.049,0.695],[1.041,0.003,0.684],[1.109,-0.043,0.672],[1.176,-0.09,0.661],[1.24,-0.136,0.65],[1.302,-0.184,0.642],[1.362,-0.232,0.638],[1.422,-0.283,0.638],[1.484,-0.337,0.643],[1.549,-0.398,0.656],[1.622,-0.468,0.678],[1.709,-0.558,0.712],[1.814,-0.672,0.759],[1.944,-0.817,0.822],[2.106,-1.001,0.905],[2.311,-1.237,1.013],[2.574,-1.542,1.155],[2.916,-1.942,1.341],[3.365,-2.47,1.586],[3.958,-3.168,1.908],[4.734,-4.084,2.327],[5.723,-5.252,2.855],[6.924,-6.665,3.486],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]],"tall":[[0.621,0.371,0.11],[0.621,0.371,0.11],[0.622,0.37,0.111],[0.622,0.368,0.112],[0.623,0.366,0.114],[0.624,0.364,0.116],[0.624,0.361,0.119],[0.624,0.359,0.122],[0.623,0.356,0.125],[0.622,0.353,0.128],[0.621,0.351,0.132],[0.618,0.349,0.136],[0.616,0.348,0.141],[0.612,0.347,0.146],[0.608,0.346,0.153],[0.602,0.346,0.16],[0.596,0.345,0.169],[0.589,0.345,0.18],[0.581,0.345,0.192],[0.573,0.344,0.206],[0.563,0.344,0.222],[0.553,0.344,0.239],[0.543,0.343,0.259],[0.532,0.342,0.281],[0.522,0.341,0.305],[0.512,0.339,0.331],[0.504,0.337,0.356],[0.495,0.334,0.381],[0.479,0.331,0.403],[0.457,0.33,0.424],[0.431,0.328,0.442],[0.407,0.326,0.458],[0.389,0.323,0.472],[0.384,0.319,0.484],[0.399,0.313,0.496],[0.439,0.304,0.507],[0.513,0.291,0.516],[0.62,0.275,0.519],[0.752,0.259,0.516],[0.899,0.24,0.508],[1.052,0.221,0.498],[1.204,0.201,0.487],[1.353,0.181,0.477],[1.496,0.159,0.47],[1.633,0.136,0.467],[1.766,0.111,0.469],[1.898,0.083,0.477],[2.036,0.05,0.494],[2.201,0.006,0.523],[2.408,-0.054,0.569],[2.677,-0.136,0.633],[3.034,-0.248,0.724],[3.521,-0.402,0.852],[4.202,-0.621,1.034],[5.172,-0.935,1.293],[6.557,-1.385,1.662],[8.465,-2.005,2.162],[10.846,-2.773,2.775],[13.66,-3.676,3.502],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]}; // screen position and scale of the coals in every frame
const SET={wide:{n:84,m:22,w:1600,h:900,r:[.5,.503,.40]},tall:{n:64,m:18,w:640,h:1280,r:[.5,.507,.138]}};

addEventListener('load',()=>document.body.classList.toggle('badge',!!$('script[data-account-tier=free]')));
/* header */
const head=$('header'),burger=$('.burger'),nav=$('#nav');
const menu=o=>{head.classList.toggle('open',o);burger.setAttribute('aria-expanded',o);document.body.classList.toggle('lock',o)};
burger.onclick=()=>menu(!head.classList.contains('open'));
$$('a',nav).forEach(a=>a.addEventListener('click',()=>menu(false)));
addEventListener('keydown',e=>{if(e.key=='Escape')menu(false)});

/* ---------- hero film ---------- */
const hero=$('.hero'),film=$('#film'),matte=$('#matte'),fx=film.getContext('2d'),mx=matte.getContext('2d'),h1=$('h1'),inside=$('.inside'),vid=$('.inside video'),beats=['.b0','.b1','.b2'].map(s=>$(s));
let kind,S,fr=[],mt=[],want=0,cur=0,raf=0,coal=null,heroOn=true;
const url=(k,i,m)=>`film/${k}${m?'m':''}${String(i).padStart(2,'0')}.webp`;
const veil=$('.veil'),phase=$('#phase');let got=0,opened=false;
const wax=p=>{const x=46*(1-2*p);phase.setAttribute('d',`M0,-46A46,46 0 0 0 0,46A${Math.abs(x)},46 0 0 ${x>0?1:0} 0,-46Z`)};wax(0);
const open=()=>{if(!opened){opened=true;veil.classList.add('off')}};
setTimeout(open,6000);
const load=()=>{kind=innerWidth<innerHeight?'tall':'wide';S=SET[kind];fr=[];mt=[];const k=kind,q=[[0,1],[0,0]];
 for(let s=16;s;s>>=1)for(let i=0;i<S.n;i+=s){if(!q.some(x=>x[0]==i&&!x[1]))q.push([i,0]);if(i<S.m&&!q.some(x=>x[0]==i&&x[1]))q.push([i,1])}
 let j=0;const next=()=>{if(k!=kind||j>=q.length)return;const[i,m]=q[j++],im=new Image;im.onload=()=>{if(k!=kind)return;(m?mt:fr)[i]=im;got++;if(!opened){wax(Math.min(1,got/14));if(got>=14)open()}tick();next()};im.onerror=next;im.src=url(k,i,m)};
 for(let i=0;i<8;i++)next()};
const near=(a,i)=>{for(let d=0;d<a.length;d++){if(a[i-d])return i-d;if(a[i+d])return i+d}return -1};
const starPts=(cx,cy,r)=>{const o=[];for(let k=0;k<16;k++){const t=(k*22.5-12)*Math.PI/180,q=k%2?r*.7654:r;o.push(`${(cx+q*Math.cos(t)).toFixed(1)}px ${(cy+q*Math.sin(t)).toFixed(1)}px`)}return`polygon(${o})`};
const draw=()=>{raf=0;const W=film.clientWidth,H=film.clientHeight,d=Math.min(devicePixelRatio||1,2);if(!W)return;
 for(const c of[film,matte])if(c.width!=Math.round(W*d)||c.height!=Math.round(H*d)){c.width=Math.round(W*d);c.height=Math.round(H*d)}
 cur+=(want-cur)*(calm?1:.13);if(Math.abs(want-cur)<3e-4)cur=want;
 const P=cur,f=clamp(P/.78),i=Math.round(f*(S.n-1)),s=Math.max(W/S.w,H/S.h),w=S.w*s,h=S.h*s,x=(W-w)/2,y=(H-h)/2;
 const put=(c,im)=>{c.setTransform(d,0,0,d,0,0);c.drawImage(im,x,y,w,h)};
 const a=near(fr,i);if(a>=0&&P<.99)put(fx,fr[a]);
 // only use a matte that belongs to the exact frame on screen
 mx.setTransform(1,0,0,1,0,0);mx.clearRect(0,0,matte.width,matte.height);const t=1-ramp(.06,.17,P);
 if(a>=0&&mt[a]&&t>0){put(mx,mt[a]);mx.globalCompositeOperation='source-in';put(mx,fr[a]);mx.globalCompositeOperation='source-over'}
 h1.style.opacity=t;h1.style.transform=`scale(${1+P*1.3})`;h1.style.visibility=t?'visible':'hidden';
 const c=COAL[kind][i];coal=c[2]&&P<.6?[(x+c[0]*w)/W,(y+c[1]*h)/H,c[2]*Math.max(w,h)/H]:null;
 // the star in the lattice becomes the doorway
 const go=ramp(.755,.79,P),gr=ramp(.79,.93,P);inside.style.opacity=go;inside.style.visibility=go?'visible':'hidden';
 if(go){const r0=S.r[2]*h,R=Math.hypot(W,H)*.72;inside.style.clipPath=gr>=1?'none':starPts(x+S.r[0]*w,y+S.r[1]*h,r0*Math.pow(R/r0,gr));vid.style.transform=`scale(${1.25-.25*gr})`}
 [[1-ramp(.02,.09,P)],[ramp(.30,.36,P)*(1-ramp(.50,.55,P))],[ramp(.90,.96,P)]].forEach(([o],k)=>{beats[k].style.opacity=o;beats[k].style.visibility=o>.01?'visible':'hidden'});
 if(cur!=want)tick()};
const tick=()=>{raf||=requestAnimationFrame(draw)};
const scroll=()=>{const r=hero.offsetHeight-innerHeight;want=clamp(scrollY/r);heroOn=scrollY<r+innerHeight*.5;head.classList.toggle('on',scrollY>r+innerHeight-90);
 if(want>.55&&heroOn){if(!vid.src)vid.src=vid.dataset.src;if(!calm&&vid.paused)vid.play().catch(()=>{})}else if(!vid.paused)vid.pause();tick()};
addEventListener('scroll',scroll,{passive:true});
addEventListener('resize',()=>{if((innerWidth<innerHeight?'tall':'wide')!=kind)load();scroll()});
load();scroll();

/* ---------- time in Lexington ---------- */
const N=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date).map(p=>[p.type,p.value]));
const today=`${N.year}-${N.month}-${N.day}`,DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],CLOSE=[0,25,26,26,26,28,28],wd=DAYS.findIndex(d=>d.startsWith(N.weekday)),hr=+N.hour+N.minute/60;
const clock=(h,m=0)=>`${h%12||12}${m?':'+String(m).padStart(2,'0'):''} ${h%24<12?'AM':'PM'}`;
let live=null,line='';
{const y=(wd+6)%7;if(CLOSE[y]>24&&hr<CLOSE[y]-24){live=hr+24;line=`Open now until ${clock(CLOSE[y])}`}else if(CLOSE[wd]&&hr>=16){live=hr;line=`Open now until ${clock(CLOSE[wd])}`}else for(let o=0;o<8;o++){const d=(wd+o)%7;if(CLOSE[d]&&(o||hr<16)){line=`Opens ${o?o==1?'tomorrow':DAYS[d]:'today'} at 4 PM`;break}}}
$('.status').textContent=line;$('.status').classList.toggle('live',live!==null);
$('#hours').innerHTML=[1,2,3,4,5,6,0].map(d=>`<tr class="${d==wd?'t':''}"><td>${DAYS[d]}</td><td>${CLOSE[d]?'4 PM to '+clock(CLOSE[d]):'Closed'}</td></tr>`).join('');

/* ---------- the dial: 4 PM to 4 AM is exactly one turn ---------- */
const STOPS=[[16,'day','Doors at four. Coffee, hot tea and a seat under the patio roof.'],[18.5,'wings','Sun down. Wings on the table, the game on the screens.'],[21,'blue','The room goes blue. Hookah on the table and a long bench to sink into.'],[23.5,'violet','Midnight at Midnight. Music up, lights down.'],[25,'smoke','Monday has gone home. The rest of the week stays until two.'],[26,'neon','Friday and Saturday only. The DJ plays until four, and cover is $20 from here.'],[28,'patio','Lights up, last coals out. We open again at 4 PM, except Sundays.']];
const dial=$('#dial'),hour=$('#hour'),port=$('.port'),pol=(r,h)=>{const a=(h-16)*Math.PI/6+Math.PI*2/3-Math.PI/2;return[r*Math.cos(a),r*Math.sin(a)]};
port.innerHTML=STOPS.map(s=>`<img src="img/${s[1]}.webp" alt="" loading="lazy">`).join('');
{let o='';for(let q=0;q<48;q++){const h=16+q/4,m=q%4==0,[a,b]=pol(m?236:241,h),[c,d]=pol(249,h);o+=`<line class="${m?'h':''}" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;if(m){const[x,y]=pol(300,h);o+=`<text x="${x}" y="${y}">${h%12||12}</text>`}}$('#ticks').innerHTML=o}
$('#week').innerHTML=[1,2,3,4,5,6].map(d=>`<li data-c="${CLOSE[d]}">${DAYS[d]}</li>`).join('');
const setHour=h=>{h=clamp(h,16,28);hour.value=h;const H=Math.floor(h),m=Math.round((h-H)*60),t=h==28?'4 AM':clock(H,m);$('#when').textContent=t;hour.setAttribute('aria-valuetext',t);
 let k=0;STOPS.forEach((s,i)=>{if(h>=s[0])k=i});$('#say').textContent=STOPS[k][2];$$('img',port).forEach((im,i)=>im.classList.toggle('on',i==k));
 $$('#week li').forEach(l=>l.classList.toggle('on',h<+l.dataset.c));
 const[a,b]=pol(264,16),[c,d]=pol(264,Math.min(h,27.98));$('#arc').setAttribute('d',`M${a},${b}A264,264 0 ${h-16>6?1:0} 1 ${c},${d}`);$('#hand').setAttribute('transform',`translate(${pol(264,h)})`)};
hour.oninput=()=>setHour(+hour.value);
{let hold=false,prev;const at=e=>{const r=dial.getBoundingClientRect(),a=Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2);let h=(((a+Math.PI/2-Math.PI*2/3)*6/Math.PI)%12+12)%12;if(prev!=null&&hold=='drag'){if(prev>9&&h<3)h=12;else if(prev<3&&h>9)h=0}prev=h;setHour(16+Math.round(h*2)/2)};
 dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);hold=true;prev=null;at(e);hold='drag'};dial.onpointermove=e=>hold&&at(e);dial.onpointerup=dial.onpointercancel=()=>hold=false}
setHour(live===null?24:Math.floor(live));

/* ---------- flavors ---------- */
const FL={'Cane Mint':'#2fe0b4','Double Apple':'#f0384a','Love 66':'#ff6a86','Grape Mint':'#9a5cff','Blue Mist':'#4a90ff','Watermelon Mint':'#ff5570','Lemon Mint':'#dcea48','Lady Killer':'#f04fb0','Peach':'#ffa077','Blueberry':'#6c78ff','Mango':'#ffae35','Strawberry':'#ff4560','Pineapple':'#ffd545','Pink Lemonade':'#ff93bf','White Gummi Bear':'#f5ead6'};
const names=$('#names'),mix=['Blue Mist','Peach'];let hot=null;
names.innerHTML=Object.entries(FL).map(([n,c])=>`<button type="button" style="--c:${c}">${n}</button>`).join('');
const showMix=()=>{const s=mix.join(' + ');$$('button',names).forEach(b=>b.setAttribute('aria-pressed',mix.includes(b.textContent)));names.classList.toggle('full',mix.length>2);$('#mixname').textContent=s||'Nothing on the coals yet';$('#mixgo').hidden=$('#mixclear').hidden=!s;$('#mixgo').style.display=s?'':'none';$('#mixclear').style.display=s?'':'none';$('#f-mix').value=s;$('#c-mix').textContent=s};
names.onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=b.textContent,i=mix.indexOf(n);if(i>=0)mix.splice(i,1);else{if(mix.length>2)mix.shift();mix.push(n);const r=b.getBoundingClientRect();if(window.Smoke)for(let k=0;k<7;k++)Smoke.puff((r.left+r.width*(k+.5)/7)/innerWidth,(r.top+r.height*.6)/innerHeight,(Math.random()-.5)*40,-20-Math.random()*30,hex(FL[n]),.5,.0016)}showMix()};
names.onpointerover=e=>{const b=e.target.closest('button');hot=b?b.textContent:null};names.onpointerleave=()=>hot=null;
$('#mixclear').onclick=()=>{mix.length=0;showMix()};showMix();

/* ---------- smoke director ---------- */
if(window.Smoke){const fl=$('#flavors'),PALE=[.80,.84,1],mouse={x:0,y:0,t:0};let t0=0,last=0;
 const solid=['#menu','#events'].map(s=>$(s));
 addEventListener('pointermove',e=>{const x=e.clientX/innerWidth,y=e.clientY/innerHeight,n=performance.now(),dx=(x-mouse.x)*innerWidth,dy=(y-mouse.y)*innerHeight,sp=Math.hypot(dx,dy);
  if(n-mouse.t<120&&sp>2){const over=solid.some(s=>{const r=s.getBoundingClientRect();return r.top<e.clientY&&r.bottom>e.clientY});if(!over){const inF=fl.getBoundingClientRect(),f=inF.top<e.clientY&&inF.bottom>e.clientY;const c=f?hex(FL[hot||mix[Math.floor(n/900)%(mix.length||1)]]||'#c8d2ff'):PALE;Smoke.puff(x,y,clamp(dx*1.6,-70,70),clamp(dy*1.6,-70,70),c,f?.16:.05,.0005)}}
  mouse.x=x;mouse.y=y;mouse.t=n},{passive:true});
 const dir=n=>{requestAnimationFrame(dir);if(n-last<30||document.hidden)return;last=n;t0+=.03;
  if(heroOn&&coal&&opened){const[x,y,k]=coal,q=.6+.4*Math.sin(t0*.9)*Math.sin(t0*.37+1);if(x>-.1&&x<1.1&&y>-.05)for(const o of[-.5,.5])Smoke.puff(x+o*k*.045+Math.sin(t0*1.3+o)*.002,y-.01,Math.sin(t0*1.7+o*3)*3,-5-k*8,PALE,.17*q+.05,.00007+k*k*.0009)}
  const r=fl.getBoundingClientRect();if(!heroOn&&r.top<innerHeight*.55&&r.bottom>innerHeight*.5){const cs=mix.length?mix:[];cs.forEach((c,i)=>{const w=(i+1)/(cs.length+1);for(const o of[-.13,0,.11]){const g=.55+.45*Math.sin(t0*.8+i*2+o*30);Smoke.puff(w+o+Math.sin(t0*.45+i*2+o*9)*.035,.97,Math.sin(t0*1.4+o*20)*4,-15,hex(FL[c]),.2*g+.04,.00042)}})}};
 requestAnimationFrame(dir)}

/* ---------- menu, events ---------- */
const md=today.slice(5);if(md>='12-01'&&md<='12-26')$('#mtitle').textContent='Christmas menu';
const EV=[['2026-12-25','Christmas'],['2026-12-31',"New Year's Eve"],['2027-01-18','Martin Luther King Day'],['2027-02-09','Mardi Gras'],['2027-02-14',"Valentine's Day"],['2027-03-08',"International Women's Day"],['2027-03-17',"St. Patrick's Day"]].filter(e=>e[0]>=today).slice(0,5);
const fmt=(d,o)=>new Date(d+'T12:00').toLocaleDateString('en-US',o);
$('#evs').innerHTML=EV.map(([d,n])=>`<li><a href="#book" data-occ="Event night" data-on="${d}"><time datetime="${d}">${fmt(d,{weekday:'short',month:'short',day:'numeric'})}</time><b>${n}</b><span>Reserve</span></a></li>`).join('');if(!EV.length)$('#events').hidden=true;

/* ---------- invitation ---------- */
const form=$('form'),F=i=>$('#f-'+i),card=$('#card');
F('date').min=today;
const times=()=>{const v=F('time').value||'21:00',d=F('date').value&&new Date(F('date').value+'T12:00').getDay(),end=CLOSE[d]||26;let o='';for(let h=16;h<end;h+=.5){const H=Math.floor(h),m=h%1?30:0,k=`${String(H%24).padStart(2,'0')}:${m?'30':'00'}`;o+=`<option value="${k}"${k==v?' selected':''}>${clock(H,m)}</option>`}F('time').innerHTML=o};
const paint=()=>{const d=F('date').value,w=d&&new Date(d+'T12:00').getDay(),g=F('guests').value||'?',occ=F('occ').value;
 $('#c-name').textContent=F('name').value.trim()||'Your name';$('#c-what').textContent=(occ=='Table'?'Table for ':occ+' for ')+g;
 $('#c-when').textContent=d?`${fmt(d,{weekday:'long',month:'long',day:'numeric'})}, ${F('time').selectedOptions[0].text}`:'Pick a night';
 F('date').setCustomValidity(w===0&&!EV.some(e=>e[0]==d)?'We are closed on Sundays. Pick another night.':'');
 const c=$('#cover');c.hidden=!(w>=4);c.textContent=w==4?'Cover charge that night: $10.':'Cover charge that night: $10 before 2 AM, $20 after.'};
form.oninput=e=>{if(e.target==F('date'))times();paint()};times();paint();
$$('[data-occ]').forEach(a=>a.addEventListener('click',()=>{F('occ').value=a.dataset.occ;if(a.dataset.on)F('date').value=a.dataset.on;times();paint()}));
if(!calm)$('.book').onpointermove=e=>{const x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.5;card.style.setProperty('--ry',x*22+'deg');card.style.setProperty('--rx',-y*14+'deg');card.style.backgroundPosition=50+x*90+'% 0'};
form.onsubmit=async e=>{e.preventDefault();const m=$('#msg'),b=$('[type=submit]',form);b.disabled=true;m.textContent='Sending…';
 try{const r=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(form))});if(!r.ok)throw 0;m.textContent='Request received. Your table is confirmed once we reply.';b.hidden=true;form.reset();times();showMix();m.scrollIntoView({block:'center'})}
 catch{m.innerHTML='That did not go through. Call us at <a href="tel:+15022493070">(502) 249-3070</a>.';b.disabled=false}};
}
