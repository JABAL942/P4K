{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const COAL={"wide":[[0.577,0.301,0.113],[0.577,0.301,0.113],[0.577,0.3,0.114],[0.577,0.298,0.114],[0.577,0.296,0.115],[0.576,0.293,0.116],[0.576,0.29,0.117],[0.576,0.287,0.119],[0.576,0.283,0.12],[0.575,0.278,0.122],[0.575,0.274,0.124],[0.574,0.269,0.126],[0.574,0.264,0.128],[0.573,0.259,0.13],[0.572,0.253,0.133],[0.571,0.248,0.135],[0.57,0.243,0.138],[0.569,0.238,0.141],[0.568,0.233,0.143],[0.566,0.229,0.146],[0.565,0.225,0.15],[0.564,0.222,0.153],[0.563,0.22,0.156],[0.562,0.218,0.159],[0.56,0.216,0.163],[0.559,0.215,0.168],[0.557,0.214,0.172],[0.555,0.213,0.177],[0.553,0.213,0.183],[0.551,0.213,0.189],[0.548,0.213,0.196],[0.546,0.213,0.203],[0.543,0.214,0.21],[0.54,0.215,0.218],[0.537,0.217,0.227],[0.534,0.219,0.237],[0.531,0.221,0.247],[0.528,0.224,0.258],[0.525,0.227,0.27],[0.522,0.23,0.282],[0.519,0.234,0.295],[0.516,0.238,0.309],[0.514,0.242,0.324],[0.511,0.246,0.339],[0.509,0.251,0.355],[0.508,0.255,0.372],[0.507,0.259,0.389],[0.506,0.263,0.407],[0.506,0.267,0.425],[0.507,0.27,0.442],[0.508,0.272,0.46],[0.51,0.274,0.477],[0.511,0.277,0.493],[0.512,0.28,0.509],[0.513,0.283,0.525],[0.515,0.286,0.54],[0.517,0.289,0.555],[0.519,0.291,0.569],[0.522,0.293,0.582],[0.527,0.294,0.595],[0.533,0.294,0.608],[0.54,0.293,0.62],[0.551,0.29,0.632],[0.563,0.286,0.643],[0.579,0.279,0.654],[0.598,0.27,0.665],[0.62,0.258,0.676],[0.647,0.243,0.688],[0.679,0.225,0.698],[0.715,0.204,0.704],[0.755,0.18,0.708],[0.799,0.154,0.709],[0.846,0.126,0.708],[0.894,0.097,0.704],[0.943,0.066,0.699],[0.992,0.035,0.692],[1.041,0.003,0.684],[1.089,-0.029,0.676],[1.137,-0.062,0.668],[1.183,-0.094,0.66],[1.227,-0.127,0.652],[1.271,-0.16,0.646],[1.314,-0.193,0.641],[1.356,-0.227,0.638],[1.397,-0.262,0.637],[1.44,-0.298,0.639],[1.483,-0.336,0.643],[1.528,-0.378,0.651],[1.575,-0.423,0.663],[1.628,-0.474,0.68],[1.687,-0.536,0.703],[1.756,-0.609,0.732],[1.834,-0.694,0.768],[1.925,-0.796,0.813],[2.031,-0.915,0.866],[2.155,-1.057,0.931],[2.301,-1.226,1.008],[2.476,-1.428,1.102],[2.685,-1.671,1.215],[2.936,-1.966,1.352],[3.24,-2.323,1.518],[3.609,-2.757,1.719],[4.057,-3.285,1.962],[4.596,-3.922,2.253],[5.238,-4.68,2.597],[5.987,-5.564,2.995],[6.837,-6.563,3.441],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]],"tall":[[0.621,0.371,0.11],[0.621,0.371,0.11],[0.621,0.37,0.111],[0.622,0.369,0.111],[0.622,0.368,0.112],[0.623,0.367,0.114],[0.623,0.365,0.115],[0.624,0.363,0.117],[0.624,0.361,0.119],[0.624,0.359,0.121],[0.624,0.357,0.124],[0.623,0.355,0.126],[0.622,0.353,0.129],[0.621,0.351,0.132],[0.619,0.35,0.135],[0.617,0.349,0.138],[0.615,0.348,0.141],[0.612,0.347,0.146],[0.609,0.347,0.15],[0.605,0.346,0.156],[0.601,0.346,0.162],[0.597,0.345,0.169],[0.591,0.345,0.177],[0.586,0.345,0.185],[0.58,0.345,0.195],[0.573,0.344,0.205],[0.566,0.344,0.217],[0.559,0.344,0.23],[0.551,0.344,0.244],[0.543,0.343,0.26],[0.535,0.343,0.276],[0.527,0.342,0.294],[0.519,0.341,0.313],[0.512,0.339,0.332],[0.505,0.337,0.351],[0.499,0.335,0.37],[0.49,0.333,0.388],[0.477,0.331,0.405],[0.46,0.33,0.421],[0.441,0.329,0.435],[0.422,0.327,0.448],[0.405,0.326,0.46],[0.391,0.324,0.471],[0.384,0.321,0.48],[0.387,0.317,0.489],[0.403,0.312,0.497],[0.435,0.304,0.506],[0.485,0.295,0.514],[0.555,0.284,0.518],[0.644,0.272,0.519],[0.745,0.259,0.516],[0.855,0.246,0.51],[0.97,0.232,0.503],[1.087,0.217,0.495],[1.203,0.202,0.487],[1.316,0.186,0.48],[1.426,0.17,0.474],[1.532,0.153,0.469],[1.636,0.136,0.467],[1.737,0.117,0.468],[1.837,0.097,0.472],[1.938,0.074,0.481],[2.045,0.048,0.495],[2.168,0.015,0.517],[2.314,-0.027,0.547],[2.491,-0.079,0.588],[2.707,-0.145,0.641],[2.976,-0.229,0.709],[3.314,-0.336,0.798],[3.748,-0.475,0.913],[4.311,-0.657,1.063],[5.049,-0.896,1.26],[6.017,-1.21,1.519],[7.272,-1.618,1.85],[8.839,-2.126,2.259],[10.661,-2.714,2.728],[12.718,-3.374,3.257],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]}; // screen position and scale of the coals in every frame
const SET={wide:{n:120,m:31,w:1920,h:1080,r:[.5,.503,.40]},tall:{n:84,m:24,w:800,h:1600,r:[.5,.507,.138]}};
const FLY={wide:{n:60,w:1600,h:900},tall:{n:40,w:720,h:1440}};
addEventListener('load',()=>document.body.classList.toggle('badge',!!$('script[data-account-tier=free]')));

/* header */
const head=$('header'),burger=$('.burger'),nav=$('#nav');
const menu=o=>{head.classList.toggle('open',o);burger.setAttribute('aria-expanded',o);document.body.classList.toggle('lock',o)};
burger.onclick=()=>menu(!head.classList.contains('open'));
$$('a',nav).forEach(a=>a.addEventListener('click',()=>menu(false)));
addEventListener('keydown',e=>{if(e.key=='Escape')menu(false)});

/* ---------- scroll films ----------
   Frames are downloaded as compressed files, coarse to fine, and decoded off the main thread
   in a small window around the playhead, so scrolling never waits for a decode. */
const reel=(base,sets,onReady)=>{const R={k:'',S:null,bm:new Map,blob:[],busy:new Set,gen:0,dir:1,at:0},step=12,WIN=innerWidth<900?6:9;
 const keep=i=>i%step==0||i==R.S.n-1||Math.abs(i-R.at)<=WIN;
 const dec=i=>{if(!R.blob[i]||R.bm.has(i)||R.busy.has(i)||R.busy.size>3)return;const g=R.gen;R.busy.add(i);createImageBitmap(R.blob[i]).then(b=>{if(g!=R.gen)return b.close();R.busy.delete(i);R.bm.set(i,b);onReady(R);pump()}).catch(()=>{R.busy.delete(i);R.blob[i]=null})};
 const pump=()=>{for(const[i,b]of R.bm)if(!keep(i)){b.close();R.bm.delete(i)}for(let d=0;d<=WIN;d++){dec(R.at+d*R.dir);dec(R.at-d*R.dir)}for(let i=0;i<R.S.n;i+=step)dec(i);dec(R.S.n-1)};
 R.seek=f=>{const i=Math.floor(f);if(i!=R.at){R.dir=i>R.at?1:-1;R.at=i}pump()};
 R.near=i=>{let q=-1,d=1e9;for(const k of R.bm.keys()){const e=Math.abs(k-i);if(e<d){d=e;q=k}}return q};
 /* paint fractional frame f, cross-dissolving neighbours; returns the base frame */
 R.paint=(c,f,x,y,w,h)=>{const i=Math.min(R.S.n-1,Math.floor(f)),t=ramp(.2,.8,f-i),A=R.bm.get(i),B=R.bm.get(i+1),a=A?i:R.near(f);if(a<0)return-1;c.globalAlpha=1;c.drawImage(R.bm.get(a),x,y,w,h);if(A&&B&&t>.03){c.globalAlpha=t;c.drawImage(B,x,y,w,h);c.globalAlpha=1}return a};
 R.load=k=>{if(k==R.k)return;R.k=k;R.S=sets[k];R.gen++;for(const b of R.bm.values())b.close();R.bm.clear();R.busy.clear();R.blob=[];const g=R.gen,q=[0,1,2,R.S.n-1];for(let s=16;s;s>>=1)for(let i=0;i<R.S.n;i+=s)if(!q.includes(i))q.push(i);
  let j=0;const next=async()=>{if(g!=R.gen||j>=q.length)return;const i=q[j++];try{const r=await fetch(`film/${base}${k}${String(i).padStart(3,'0')}.webp`);if(r.ok){const b=await r.blob();if(g==R.gen){R.blob[i]=b;pump()}}}catch{}next()};for(let i=0;i<6;i++)next()};
 return R};
const shape=()=>innerWidth<innerHeight?'tall':'wide';
const fit=(c,S)=>{const W=c.clientWidth,H=c.clientHeight,s=Math.max(W/S.w,H/S.h),d=Math.min(devicePixelRatio||1,Math.max(1,1/s),2),a=Math.round(W*d),b=Math.round(H*d);if(c.width!=a||c.height!=b){c.width=a;c.height=b}return{W,H,d,w:S.w*s,h:S.h*s,x:(W-S.w*s)/2,y:(H-S.h*s)/2}};
const ease=(cur,want,dt)=>calm||Math.abs(want-cur)<2e-4?want:cur+(want-cur)*(1-Math.exp(-dt*7));

/* rest on a whole frame, so a paused film is never a double exposure */
const snap=(p,R,e)=>p<e&&R.S?Math.round(p/e*(R.S.n-1))/(R.S.n-1)*e:p;

const hero=$('.hero'),film=$('#film'),matte=$('#matte'),fx=film.getContext('2d',{alpha:false}),mx=matte.getContext('2d'),h1=$('h1'),inside=$('.inside'),vid=$('.inside video'),beats=['.b0','.b1','.b2'].map(s=>$(s));
let mt=[],want=0,cur=0,coal=null,heroOn=true,opened=false;
const veil=$('.veil'),phase=$('#phase');
const wax=p=>{const x=46*(1-2*p);phase.setAttribute('d',`M0,-46A46,46 0 0 0 0,46A${Math.abs(x)},46 0 0 ${x>0?1:0} 0,-46Z`)};wax(0);
const open=()=>{if(!opened){opened=true;veil.classList.add('off')}};setTimeout(open,7000);
const H0=reel('',SET,R=>{if(!opened){wax(Math.min(1,R.bm.size/9));if(R.bm.size>=9&&mt[0])open()}tick()});
const mattes=()=>{const k=shape();mt=[];for(let i=0;i<SET[k].m;i++){const im=new Image;im.onload=()=>{if(k==H0.k){mt[i]=im;tick()}};im.src=`film/${k}m${String(i).padStart(3,'0')}.webp`}};
const starPts=(cx,cy,r)=>{const o=[];for(let k=0;k<16;k++){const t=(k*22.5-12)*Math.PI/180,q=k%2?r*.7654:r;o.push(`${(cx+q*Math.cos(t)).toFixed(1)}px ${(cy+q*Math.sin(t)).toFixed(1)}px`)}return`polygon(${o})`};
const show=(e,o)=>{e.style.opacity=o;e.style.visibility=o>.01?'visible':'hidden'};
const drawHero=()=>{const S=H0.S,{W,H,d,w,h,x,y}=fit(film,S);if(!W)return;fit(matte,S);
 const P=cur,f=clamp(P/.78)*(S.n-1),i=Math.round(f);H0.seek(f);fx.setTransform(d,0,0,d,0,0);fx.imageSmoothingQuality='high';
 const a=P<.99?H0.paint(fx,f,x,y,w,h):-1,t=1-ramp(.06,.17,P);
 mx.setTransform(1,0,0,1,0,0);mx.clearRect(0,0,matte.width,matte.height);
 if(a>=0&&t>0&&mt[a]){mx.setTransform(d,0,0,d,0,0);mx.drawImage(mt[a],x,y,w,h);const u=f-a;if(u>0&&u<1&&mt[a+1]){mx.globalAlpha=u;mx.drawImage(mt[a+1],x,y,w,h);mx.globalAlpha=1}mx.setTransform(1,0,0,1,0,0);mx.globalCompositeOperation='source-in';mx.drawImage(film,0,0);mx.globalCompositeOperation='source-over'}
 h1.style.opacity=t;h1.style.transform=`scale(${1+P*1.3})`;h1.style.visibility=t?'visible':'hidden';
 const c=COAL[H0.k][i];coal=c[2]&&P<.6?[(x+c[0]*w)/W,(y+c[1]*h)/H,c[2]*Math.max(w,h)/H]:null; // plume origin
 const go=ramp(.755,.79,P),gr=ramp(.79,.93,P);inside.style.opacity=go;inside.style.visibility=go?'visible':'hidden'; // the star becomes the doorway
 if(go){const r0=S.r[2]*h,R=Math.hypot(W,H)*.72;inside.style.clipPath=gr>=1?'none':starPts(x+S.r[0]*w,y+S.r[1]*h,r0*Math.pow(R/r0,gr));vid.style.transform=`scale(${1.25-.25*gr})`}
 show(beats[0],1-ramp(.02,.09,P));show(beats[1],ramp(.30,.36,P)*(1-ramp(.50,.55,P)));show(beats[2],ramp(.90,.96,P))};

/* second film: the flight between the hookahs */
const fl=$('.flight'),fly=$('#fly'),lx=fly.getContext('2d',{alpha:false}),F1=reel('fly-',FLY,()=>tick());let fw=0,fc=0,flyOn=false;
const drawFly=()=>{if(!F1.S)return;const{W,d,w,h,x,y}=fit(fly,F1.S);if(!W)return;const f=clamp(fc)*(F1.S.n-1);F1.seek(f);lx.setTransform(d,0,0,d,0,0);lx.imageSmoothingQuality='high';F1.paint(lx,f,x,y,w,h);
 show($('.f0'),ramp(.02,.09,fc)*(1-ramp(.42,.52,fc)));show($('.f1'),ramp(.76,.86,fc))};

/* one loop drives both films; it sleeps when nothing moves */
let raf=0,prev=0;
const frame=n=>{raf=0;const dt=Math.min(.05,prev?(n-prev)/1e3:.016);prev=n;let go=false;
 if(heroOn){cur=ease(cur,want,dt);drawHero();go=cur!=want}
 if(flyOn){fc=ease(fc,fw,dt);drawFly();go=go||fc!=fw}
 if(go)tick();else prev=0};
const tick=()=>{raf||=requestAnimationFrame(frame)};
const bgs=$$('.bg');
const scroll=()=>{const V=innerHeight,r=hero.offsetHeight-V;want=snap(clamp(scrollY/r),H0,.78);heroOn=scrollY<r+V;head.classList.toggle('on',scrollY>r+V-90);
 if(want>.55&&scrollY<r+V*.8){if(!vid.src)vid.src=vid.dataset.src;if(!calm&&vid.paused)vid.play().catch(()=>{})}else if(!vid.paused)vid.pause();
 const q=fl.getBoundingClientRect();if(q.top<V*4)F1.load(shape());flyOn=q.top<V*1.1&&q.bottom>-50;fw=F1.S?snap(clamp(-q.top/(q.height-V)),F1,1):0;
 if(!calm)for(const b of bgs){const p=b.parentElement.getBoundingClientRect();if(p.bottom>-80&&p.top<V+80)b.style.transform=`translate3d(0,${(clamp((p.top+p.height/2)/V-.5,-1,1)*-7).toFixed(2)}%,0)`}
 tick()};
addEventListener('scroll',scroll,{passive:true});
const size=()=>{if(shape()!=H0.k){H0.load(shape());mattes()}if(F1.k&&shape()!=F1.k)F1.load(shape());scroll()};
addEventListener('resize',size);size();

/* ---------- 21 and over ---------- */
{const g=$('#gate'),ok=()=>{try{return localStorage.getItem('midnight21')=='yes'}catch{return false}};
 if(!ok()){g.showModal();document.body.classList.add('lock');g.addEventListener('cancel',e=>e.preventDefault());g.addEventListener('keydown',e=>{if(e.key=='Escape')e.preventDefault()});
  $('#gyes').onclick=()=>{try{localStorage.setItem('midnight21','yes')}catch{}g.close();document.body.classList.remove('lock')};
  $('#gno').onclick=()=>{$('#gask').hidden=true;$('#gsorry').hidden=false}}}

/* ---------- mojitos ---------- */
{const sl=$$('.slat'),pick=b=>sl.forEach(s=>{s.classList.toggle('on',s==b);s.setAttribute('aria-pressed',s==b)});sl.forEach(s=>{s.onclick=()=>pick(s);s.onfocus=()=>s.matches(':focus-visible')&&pick(s)});
 if(matchMedia('(hover:hover) and (min-width:801px)').matches)sl.forEach(s=>{let t;s.onmouseenter=()=>t=setTimeout(()=>pick(s),140);s.onmouseleave=()=>clearTimeout(t)})}

/* ---------- time in Lexington ---------- */
const N=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date).map(p=>[p.type,p.value]));
const today=`${N.year}-${N.month}-${N.day}`,DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],CLOSE=[0,25,26,26,26,28,28],wd=DAYS.findIndex(d=>d.startsWith(N.weekday)),hr=+N.hour+N.minute/60;
const clock=(h,m=0)=>`${h%12||12}${m?':'+String(m).padStart(2,'0'):''} ${h%24<12?'AM':'PM'}`;
let live=null,line='';
{const y=(wd+6)%7;if(CLOSE[y]>24&&hr<CLOSE[y]-24){live=hr+24;line=`Open now until ${clock(CLOSE[y])}`}else if(CLOSE[wd]&&hr>=16){live=hr;line=`Open now until ${clock(CLOSE[wd])}`}else for(let o=0;o<8;o++){const d=(wd+o)%7;if(CLOSE[d]&&(o||hr<16)){line=`Opens ${o?o==1?'tomorrow':DAYS[d]:'today'} at 4 PM`;break}}}
$('.status').textContent=line;$('.status').classList.toggle('live',live!==null);
$('#hours').innerHTML=[1,2,3,4,5,6,0].map(d=>`<tr class="${d==wd?'t':''}"><td>${DAYS[d]}</td><td>${CLOSE[d]?'4 PM to '+clock(CLOSE[d]):'Closed'}</td></tr>`).join('');

/* ---------- the dial: 4 PM to 4 AM is exactly one turn ---------- */
const STOPS=[[16,'day','Coffee on the patio.'],[18.5,'wings','Wings on, game on.'],[21,'blue','The room goes blue.'],[23.5,'violet','Music up, lights down.'],[25,'light',"Monday sleeps. The rest of us don't."],[26,'neon','Friday and Saturday only. Cover is $20 from here.'],[28,'patio','Lights up. Back at four.']];
const dial=$('#dial'),hour=$('#hour'),port=$('.port'),pol=(r,h)=>{const a=(h-16)*Math.PI/6+Math.PI*2/3-Math.PI/2;return[r*Math.cos(a),r*Math.sin(a)]};
port.innerHTML=STOPS.map(s=>`<img src="img/c-${s[1]}.webp" alt="" loading="lazy">`).join('');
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
if(window.Smoke){const fv=$('#flavors'),PALE=[.80,.84,1],mouse={x:0,y:0,t:0};let t0=0,last=0;
 const solid=['#menu','#mojitos'].map(s=>$(s));
 if(!calm)addEventListener('pointermove',e=>{const x=e.clientX/innerWidth,y=e.clientY/innerHeight,n=performance.now(),dx=(x-mouse.x)*innerWidth,dy=(y-mouse.y)*innerHeight,sp=Math.hypot(dx,dy);
  if(n-mouse.t<120&&sp>2){const over=solid.some(s=>{const r=s.getBoundingClientRect();return r.top<e.clientY&&r.bottom>e.clientY});if(!over){const inF=fv.getBoundingClientRect(),f=inF.top<e.clientY&&inF.bottom>e.clientY;const c=f?hex(FL[hot||mix[Math.floor(n/900)%(mix.length||1)]]||'#c8d2ff'):PALE;Smoke.puff(x,y,clamp(dx*1.6,-70,70),clamp(dy*1.6,-70,70),c,f?.16:.05,.0005)}}
  mouse.x=x;mouse.y=y;mouse.t=n},{passive:true});
 const dir=n=>{requestAnimationFrame(dir);if(n-last<30||document.hidden)return;last=n;t0+=.03;
  if(heroOn&&coal&&opened){const[x,y,k]=coal,q=.6+.4*Math.sin(t0*.9)*Math.sin(t0*.37+1);if(x>-.1&&x<1.1&&y>-.05)for(const o of[-.5,.5])Smoke.puff(x+o*k*.045+Math.sin(t0*1.3+o)*.002,y-.01,Math.sin(t0*1.7+o*3)*3,-5-k*8,PALE,.17*q+.05,.00007+k*k*.0009)}
  const r=fv.getBoundingClientRect();if(!heroOn&&r.top<innerHeight*.55&&r.bottom>innerHeight*.5){const cs=mix.length?mix:[];cs.forEach((c,i)=>{const w=(i+1)/(cs.length+1);for(const o of[-.13,0,.11]){const g=.55+.45*Math.sin(t0*.8+i*2+o*30);Smoke.puff(w+o+Math.sin(t0*.45+i*2+o*9)*.035,.97,Math.sin(t0*1.4+o*20)*4,-15,hex(FL[c]),.2*g+.04,.00042)}})}};
 requestAnimationFrame(dir)}

/* ---------- menu, events ---------- */
const EV=[['2026-12-25','Christmas'],['2026-12-31',"New Year's Eve"],['2027-01-18','Martin Luther King Day'],['2027-02-09','Mardi Gras'],['2027-02-14',"Valentine's Day"],['2027-03-08',"International Women's Day"],['2027-03-17',"St. Patrick's Day"]].filter(e=>e[0]>=today).slice(0,4);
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
