// Silky smoke ribbons in plain WebGL. Colours can be changed live (the flavor mixer does).
const FS = `precision highp float;varying vec2 u;uniform float t,asp,on;uniform vec2 o;uniform float k;uniform vec3 a,b,c;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float s=0.,w=.55;for(int i=0;i<4;i++){s+=w*n(p);p=mat2(1.6,1.1,-1.1,1.6)*p+3.1;w*=.45;}return s;}
float rib(float v,float e){return pow(max(0.,1.-abs(v*2.-1.)),e);}
void main(){vec2 p=vec2((u.x-o.x)*asp,u.y-o.y)/k;float y=p.y;
 float lean=(n(vec2(y*.9-t*.13,3.))-.5)*1.5*smoothstep(0.,1.6,y)+.10*sin(y*2.4-t*.5)*smoothstep(.05,.7,y);
 float x=p.x-lean;float w=.045+max(y,0.)*.40;
 vec2 q=vec2(x/(.35+w),y*.85-t*.16);vec2 r=vec2(f(q*1.3+t*.05),f(q*1.3+7.7-t*.04));float v=f(q*.9+r*1.9);
 float body=smoothstep(.35,.85,v)*.34;float silk=rib(v,16.)*.9+rib(f(q*1.5+r*1.3+2.),22.)*.6;
 float env=exp(-x*x/(w*w))*smoothstep(-.02,.10,y)*smoothstep(2.6,.5,y);
 float d=(body+silk)*env*on;float m=smoothstep(.25,.75,r.x);vec3 col=mix(mix(a,b,m),c,smoothstep(.45,.8,r.y));
 col=mix(col,vec3(1.,.93,.98),.22*silk*exp(-y*1.6));gl_FragColor=vec4(col*d,d*.25);}`;
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export function smoke(canvas, still) {
  const g = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false }); if (!g) return null;
  const sh = (T, s) => { const x = g.createShader(T); g.shaderSource(x, s); g.compileShader(x); return x; };
  const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}')); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); g.useProgram(P);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'p'); const l0 = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(l0); g.vertexAttribPointer(l0, 2, g.FLOAT, false, 0, 0);
  const L = n => g.getUniformLocation(P, n), U = Object.fromEntries(['t', 'asp', 'on', 'o', 'k', 'a', 'b', 'c'].map(n => [n, L(n)]));
  const s = { x: .5, y: .1, k: .5, on: 1, to: [hex('#8a22b8'), hex('#c04ae0'), hex('#5a18a8')] }, cur = s.to.map(c => [...c]); let vis = true, raf = 0;
  const draw = ms => {
    raf = 0; const W = Math.round(canvas.clientWidth * .6), H = Math.round(canvas.clientHeight * .6); if (!W) return; if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; g.viewport(0, 0, W, H); }
    cur.forEach((c, i) => c.forEach((v, j) => c[j] += (s.to[i][j] - v) * (still ? 1 : .05)));
    g.uniform1f(U.t, still ? 9 : ms / 1000 + 9); g.uniform1f(U.asp, W / H); g.uniform1f(U.on, s.on); g.uniform2f(U.o, s.x, s.y); g.uniform1f(U.k, s.k); g.uniform3fv(U.a, cur[0]); g.uniform3fv(U.b, cur[1]); g.uniform3fv(U.c, cur[2]); g.drawArrays(g.TRIANGLES, 0, 3);
    if (vis && !still) raf = requestAnimationFrame(draw);
  };
  s.kick = () => { if (!raf) raf = requestAnimationFrame(draw); }; s.colors = cs => { s.to = cs.map(hex); s.kick(); };
  new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) s.kick(); }).observe(canvas); new ResizeObserver(s.kick).observe(canvas); s.kick(); return s;
}
