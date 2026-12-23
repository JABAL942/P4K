# one look for the real photos: deep blue shadows, warm highlights, contrast, vignette, light grain
from PIL import Image,ImageFilter
import numpy as np,glob,sys
P='/home/user/P4K/img/';src='src/sp/'
g=lambda p:glob.glob(src+p+'*.jpg')[0]
rng=np.random.default_rng(1)
def grade(inp,out,ex=1,size=None,sat=1.0,q=84):
    im=Image.open(inp).convert('RGB')
    if size:im=im.resize((size,round(im.height*size/im.width)),Image.LANCZOS)
    a=(np.asarray(im).astype(np.float32)/255*ex).clip(0,1);l=a@np.array([.3,.59,.11],np.float32);l=l[...,None]
    a=l+(a-l)*sat;a=a*a*(3-2*a)*.75+a*.25
    sh=np.clip(1-l*2.4,0,1);hi=np.clip((l-.45)*1.8,0,1)
    a=a*(1-sh*np.array([.42,.30,.0]))+sh*np.array([.004,.010,.045]);a=a*(1-hi*np.array([0,.05,.19]))
    h,w=l.shape[:2];Y,X=np.mgrid[0:h,0:w];r=np.hypot((X/w-.5)*1.1,(Y/h-.5));a*=(1-np.clip(r-.28,0,1)**1.4*1.5)[...,None]
    b=Image.fromarray((np.clip((a-.6)*2,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w/70));a=1-(1-a.clip(0,1))*(1-np.asarray(b)/255*.35)
    a+=rng.normal(0,.011,(h,w,1));Image.fromarray((a.clip(0,1)*255).astype(np.uint8)).save(P+out,quality=q,method=5)
grade(g('da2c'),'c-day.webp',.62,1000,.8);grade(g('141a'),'c-blue.webp',1.15,1000);grade(g('3d71'),'c-violet.webp',1.1,1000,.9);grade(g('47de'),'c-light.webp',1.1,1000);grade(g('6bbc'),'c-neon.webp',1,1000,.9)
grade('src/img/wings.webp','c-wings.webp',.72,1000,.85);grade('src/img/patio.webp','c-patio.webp',1.4,1000)
