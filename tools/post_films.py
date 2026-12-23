# bloom, light sharpening, WebP for films (r2 -> film/, fl -> film/fly-) and stills
import glob,os,re
from PIL import Image,ImageFilter
import numpy as np
D='/home/user/P4K/film/';I='/home/user/P4K/img/'
def bloom(im,k=1):
    a=np.asarray(im.convert('RGB')).astype(np.float32)/255;w=max(im.size);br=a*np.clip((a.max(2,keepdims=True)-.42)/.5,0,1);s=Image.fromarray((br*255).astype(np.uint8)).resize((im.width//4,im.height//4))
    b=sum(np.asarray(s.filter(ImageFilter.GaussianBlur(r*w/1600)).resize(im.size,Image.BICUBIC)).astype(np.float32)/255*q for r,q in((3,.28),(12,.32),(38,.40)))*k
    return Image.fromarray((np.clip(1-(1-a)*(1-np.clip(b,0,1)),0,1)*255+.5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.1,55,2))
def fresh(f,o):return not(os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(f))
def go(f,o,fn):
    if not fresh(f,o):return
    try:im=Image.open(f);im.load()
    except Exception:return
    fn(im,o)
def m(im,o):a=im.split()[3];z=Image.new('RGBA',a.size,(0,0,0,0));z.putalpha(a);z.save(o,quality=60,alpha_quality=85,method=5)
for f in sorted(glob.glob('r2/*.png')):
    k,mm,i=re.match(r'r2/(wide|tall)(_m)?_(\d+)',f).groups();go(f,f"{D}{k}{'m' if mm else ''}{i}.webp",m if mm else lambda im,o:bloom(im).save(o,quality=84,method=5))
for f in sorted(glob.glob('fl/*.png')):
    k,i=re.match(r'fl/(wide|tall)_(\d+)',f).groups();go(f,f'{D}fly-{k}{i}.webp',lambda im,o:bloom(im,.9).save(o,quality=80,method=5))
for f in glob.glob('st/F/*.png'):
    n=os.path.basename(f)[:-4];o=I+(n.replace('m_','mojito-') if n[:2]=='m_' else n)+'.webp'
    go(f,o,lambda im,o:(bloom(im,.8).transpose(Image.FLIP_LEFT_RIGHT) if n=='coals' else bloom(im,.8)).save(o,quality=86,method=6))
