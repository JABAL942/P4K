/* Real-time fluid smoke (stable fluids on the GPU). window.Smoke = {puff, clear} or null when unsupported. */
window.Smoke=(()=>{
const cv=document.getElementById('smoke');
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return cv.remove(),null;
const g=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
if(!g||!(g.getExtension('EXT_color_buffer_float')||g.getExtension('EXT_color_buffer_half_float')))return cv.remove(),null;
g.getExtension('OES_texture_float_linear');
const small=Math.min(innerWidth,innerHeight)<700,SIM=small?96:128,DYE=small?320:560,IT=small?12:16;
const V=`#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const H=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;uniform vec2 px;`;
const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);return x};
const prog=f=>{const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,V));g.attachShader(p,sh(g.FRAGMENT_SHADER,H+f));g.bindAttribLocation(p,0,'p');g.linkProgram(p);const L={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){const n=g.getActiveUniform(p,i).name;L[n]=g.getUniformLocation(p,n)}return{p,L}};
const P={
 adv:prog(`uniform sampler2D v,q;uniform float dt,k;uniform vec2 vs;void main(){o=texture(q,u-dt*texture(v,u).xy*vs)*k;}`),
 splat:prog(`uniform sampler2D q;uniform vec2 c;uniform vec4 a;uniform float r,asp;void main(){vec2 d=u-c;d.x*=asp;o=texture(q,u)+a*exp(-dot(d,d)/r);}`),
 curl:prog(`uniform sampler2D v;void main(){o=vec4(texture(v,u+vec2(px.x,0)).y-texture(v,u-vec2(px.x,0)).y-texture(v,u+vec2(0,px.y)).x+texture(v,u-vec2(0,px.y)).x);}`),
 vort:prog(`uniform sampler2D v,w,q;uniform float dt,t;void main(){float l=texture(w,u-vec2(px.x,0)).x,r=texture(w,u+vec2(px.x,0)).x,b=texture(w,u-vec2(0,px.y)).x,a=texture(w,u+vec2(0,px.y)).x,c=texture(w,u).x;
  vec2 f=vec2(abs(a)-abs(b),abs(l)-abs(r));f/=length(f)+1e-4;vec2 e=texture(v,u).xy+f*c*11.*dt;float d=min(texture(q,u).a*3.,1.);
  vec2 p=vec2(u.x*px.y/px.x,u.y);vec2 a1=p*7.+vec2(t*.21,-t*.55),a2=p*17.+vec2(-t*.4,-t*1.1);
  vec2 n=vec2(cos(a1.y+1.3*sin(a1.x)),sin(a1.x*1.1+1.1*cos(a1.y)))+.7*vec2(cos(a2.y+sin(a2.x*.9)),.5*sin(a2.x+cos(a2.y*1.1)));
  e+=(vec2(0,15.)+n*vec2(24.,9.))*d*dt;o=vec4(clamp(e,-260.,260.),0,1);}`),
 div:prog(`uniform sampler2D v;void main(){o=vec4(.5*(texture(v,u+vec2(px.x,0)).x-texture(v,u-vec2(px.x,0)).x+texture(v,u+vec2(0,px.y)).y-texture(v,u-vec2(0,px.y)).y));}`),
 jac:prog(`uniform sampler2D q,d;void main(){o=vec4((texture(q,u-vec2(px.x,0)).x+texture(q,u+vec2(px.x,0)).x+texture(q,u-vec2(0,px.y)).x+texture(q,u+vec2(0,px.y)).x-texture(d,u).x)*.25);}`),
 grad:prog(`uniform sampler2D q,v;void main(){o=vec4(texture(v,u).xy-.5*vec2(texture(q,u+vec2(px.x,0)).x-texture(q,u-vec2(px.x,0)).x,texture(q,u+vec2(0,px.y)).x-texture(q,u-vec2(0,px.y)).x)*1.,0,1);}`),
 show:prog(`uniform sampler2D q;void main(){vec4 c=texture(q,u);float l=texture(q,u-vec2(px.x*2.,0)).a,r=texture(q,u+vec2(px.x*2.,0)).a,b=texture(q,u-vec2(0,px.y*2.)).a;
  float s=clamp(1.+(l-r)*1.1+(c.a-b)*.7,.45,1.7);float a=1.-exp(-c.a*1.5);vec3 k=c.rgb/max(c.a,1e-3)*s;a*=.86;o=vec4(k*a,a*.72);}`)};
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
const tex=(w,h)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);for(const[a,b]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,b);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,h,0,g.RGBA,g.HALF_FLOAT,null);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);return{t,f,w,h}};
const dbl=(w,h)=>({a:tex(w,h),b:tex(w,h),swap(){[this.a,this.b]=[this.b,this.a]}});
let asp,vel,dye,prs,dv,cu;
const free=x=>x&&(x.a?[x.a,x.b]:[x]).forEach(y=>{g.deleteTexture(y.t);g.deleteFramebuffer(y.f)});
const size=()=>{const w=cv.clientWidth,h=cv.clientHeight,na=w/h;if(asp&&Math.abs(na-asp)<.12)return;asp=na;[vel,dye,prs,dv,cu].forEach(free);
 const d=n=>na>1?[Math.round(n*na),n]:[n,Math.round(n/na)];vel=dbl(...d(SIM));prs=dbl(...d(SIM));dv=tex(...d(SIM));cu=tex(...d(SIM));dye=dbl(...d(DYE));[cv.width,cv.height]=d(small?480:720)};
const run=(k,to,U)=>{const{p,L}=P[k];g.useProgram(p);let n=0;for(const x in U){const v=U[x];if(!(x in L))continue;if(v&&v.t){g.activeTexture(g.TEXTURE0+n);g.bindTexture(g.TEXTURE_2D,v.t);g.uniform1i(L[x],n++)}else if(typeof v=='number')g.uniform1f(L[x],v);else g['uniform'+v.length+'fv'](L[x],v)}
 g.bindFramebuffer(g.FRAMEBUFFER,to?to.f:null);g.viewport(0,0,to?to.w:cv.width,to?to.h:cv.height);g.drawArrays(g.TRIANGLES,0,3)};
size();addEventListener('resize',size);
let life=0,last=0,on=false,T=0;
/* x,y in 0..1 from top left; vx,vy push; c rgb 0..1; a density; r radius */
const puff=(x,y,vx,vy,c,a,r)=>{y=1-y;run('splat',vel.b,{q:vel.a,c:[x,y],a:[vx,-vy,0,0],r,asp});vel.swap();run('splat',dye.b,{q:dye.a,c:[x,y],a:[c[0]*a,c[1]*a,c[2]*a,a],r,asp});dye.swap();life=5;if(!on){on=true;last=0;requestAnimationFrame(step)}};
const step=now=>{const dt=last?Math.min(.033,(now-last)/1e3):.016;last=now;T+=dt;life-=dt;
 const px=[1/vel.a.w,1/vel.a.h];
 run('curl',cu,{v:vel.a,px});run('vort',vel.b,{v:vel.a,w:cu,q:dye.a,dt,t:T,px});vel.swap();
 run('div',dv,{v:vel.a,px});for(let i=0;i<IT;i++){run('jac',prs.b,{q:prs.a,d:dv,px});prs.swap()}
 run('grad',vel.b,{q:prs.a,v:vel.a,px});vel.swap();
 run('adv',vel.b,{v:vel.a,q:vel.a,vs:px,dt,k:Math.exp(-dt*.75)});vel.swap();
 run('adv',dye.b,{v:vel.a,q:dye.a,vs:px,dt,k:Math.exp(-dt*api.fade)});dye.swap();
 run('show',null,{q:dye.a,px:[1/dye.a.w,1/dye.a.h]});
 if(life>0)requestAnimationFrame(step);else{on=false;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)}};
const api={puff,fade:.42};return api})();
