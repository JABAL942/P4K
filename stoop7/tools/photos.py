"""Cinematic grade for the shop's own photos: green walls to oxblood, warm split tone, halation, falloff. Faces are only lit, never reshaped."""
import sys,numpy as np
from PIL import Image,ImageOps,ImageFilter
U,R=sys.argv[1:3];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
blur=lambda m,r:np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
M=np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]])/np.array([[.9505],[1],[1.089]])
def lab(a):
    l=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)@M.T;f=np.where(l>.008856,np.cbrt(l),7.787*l+16/116);return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
def rgb(L):
    y=(L[...,0]+16)/116;f=np.stack([y+L[...,1]/500,y,y-L[...,2]/200],-1);l=np.where(f**3>.008856,f**3,(f-16/116)/7.787)@np.linalg.inv(M).T;l=np.clip(l,0,1);return np.where(l<=.0031308,12.92*l,1.055*l**(1/2.4)-.055)
# file, name, light centre x,y and reach (fractions), exposure
for f,n,cx,cy,rx,ry,ex,lo,hi in(('440a3ac4-image.jpg','sam-razor',.56,.36,.62,.86,1.16,3.2,6.5),('f5c260ca-image.jpg','sam-fade',.47,.44,.44,.62,1.04,1.5,7),('e4a5d455-image.jpg','sam-portrait',.56,.42,.50,.74,.99,1.5,7)):
    im=ImageOps.exif_transpose(Image.open(U+'/'+f)).convert('RGB');a=np.asarray(im);ys=np.where(np.percentile(a.max(2),97,axis=1)>24)[0];im=im.crop((0,ys[0]+4,im.width,ys[-1]-3))
    im=im.resize((im.width*2,im.height*2),Image.LANCZOS);a=np.asarray(im).astype(np.float32)/255;H,W=a.shape[:2];q=lab(a);A,B=q[...,1].copy(),q[...,2].copy();Lm=q[...,0]
    keep=ss(.70,.95,np.asarray(im.convert('L')).astype(np.float32)/255)
    g=ss(lo,hi,-A)*(1-ss(16,30,B))
    if n=='sam-razor':X=np.linspace(0,1,W)[None];Y=np.linspace(0,1,H)[:,None];gate=np.clip((X<.228)+(X>.66)*(Y<.4),0,1);green=g*(1-gate);g=g*gate;q[...,1]=A=A*(1-green)+2*green;q[...,2]=B=B*(1-green)+3*green
    g=blur(g,5)                     # the green walls
    lime=blur(ss(14,30,B)*ss(2,12,-A),3)                         # neck strip
    k=q[...,0]/100
    q[...,1]=A*(1-g)+g*(9+30*np.sqrt(k)*(1-ss(.45,.85,k)));q[...,2]=B*(1-g)+g*(5+17*np.sqrt(k)*(1-ss(.5,.9,k)));q[...,0]=Lm*(1-g*.50*(1-ss(.62,.9,k)))
    q[...,1]=q[...,1]*(1-lime)+4*lime;q[...,2]=q[...,2]*(1-lime)+16*lime
    cool=blur(ss(1,9,-B),4)*(1-g);q[...,2]=q[...,2]*(1-.80*cool)+2.5*cool;q[...,1]+=2.0*cool   # navy cloth, daylight -> warm neutral
    a=rgb(q)
    yy,xx=np.mgrid[0:H,0:W];d=np.sqrt(((xx/W-cx)/rx)**2+((yy/H-cy)/ry)**2);v=1-ss(.55,1.75,d);v=v+(1-v)*.75*keep;a=a*(.20+.80*v)[...,None]*ex
    hot=a*ss(.62,.98,a.max(2))[...,None];a=a*(1-.22*ss(.80,1,a.max(2))[...,None]*(1-ss(.0,.9,1-d*.7))[...,None])
    s=Image.fromarray((np.clip(hot,0,1)*255).astype(np.uint8)).resize((W//4,H//4));gl=sum(np.asarray(s.filter(ImageFilter.GaussianBlur(r)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255*w for r,w in((6,.16),(28,.30),(80,.34)))*np.array([1.0,.52,.34])
    a=1-(1-np.clip(a,0,1))*(1-np.clip(gl,0,1))
    a=np.clip(a,0,1);a=a*.35+(a*a*(3-2*a))*.65;l=(a@np.array([.3,.59,.11]))[...,None]   # contrast, then split tone
    a=a+(1-ss(0,.38,l))*np.array([.040,.003,.007]);a=a*(1-.22*ss(.35,.95,l))+ .22*ss(.35,.95,l)*l*np.array([1.09,.98,.86])
    a+=np.random.default_rng(4).normal(0,.009,(H,W,1))*(1-l*.6)
    Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.6,60,3)).save(f'{R}/{n}.webp',quality=84,method=5)
