# rising steam laid over a still: h_*.png -> repo img/hot-*.webp
import sys,numpy as np
from PIL import Image,ImageFilter
exec(open('post_films.py').read().split("def fresh")[0])
def noise(h,w,cy,cx,rng):
    g=rng.random((cy+3,cx+3)).astype(np.float32);return np.asarray(Image.fromarray(g).resize((int(w*(cx+3)/cx),int(h*(cy+3)/cy)),Image.BICUBIC))[:h,:w]
P={'tea':(.50,.405,.06,4),'turkish':(.485,.515,.09,5),'nescafe':(.475,.445,.09,12)}
def steam(im,k,a=.46):
    cx,y0,wd,sd=P[k];w,h=im.size;r=np.random.default_rng(sd);Y,X=np.mgrid[0:h,0:w].astype(np.float32);u=(y0-Y/h)/y0;x=X/w-cx
    up=np.clip(u,0,1);dx=(noise(h,w,3,2,r)-.5)*.34*up+(noise(h,w,7,4,r)-.5)*.10*up;xx=(x+dx)
    env=np.exp(-(xx/(wd*(1+1.3*up)))**2)*np.clip(up/.07,0,1)*np.clip((1-up)/.75,0,1)**1.2
    f=np.zeros((h,w),np.float32)
    for n,q in((10,.6),(19,.4)):
        g=r.random((5,n*3)).astype(np.float32);t=np.asarray(Image.fromarray(g).resize((w*3,h),Image.BICUBIC));xi=np.clip(((xx/(1+.9*up))+1.5)*w,0,3*w-1).astype(int);v=t[Y.astype(int),xi];f+=q*(1-np.abs(2*v-1))**5*1.6
    s=np.clip(env*(f*.95+.10),0,1)*a;s=np.asarray(Image.fromarray((s*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w/420))).astype(np.float32)[...,None]/255
    b=np.asarray(im.convert('RGB')).astype(np.float32)/255;return Image.fromarray(((1-(1-b)*(1-s*np.array([1,.93,.84])))*255+.5).astype(np.uint8))
if __name__=='__main__':
    src,dst=sys.argv[1:3]
    for k in P:steam(bloom(Image.open(f'{src}/h_{k}.png'),.8),k).save(f'{dst}/hot-{k}.webp',quality=87,method=6)
