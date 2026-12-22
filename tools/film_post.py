# bloom + gentle grade, then webp into the site
import glob,os,sys,re
from PIL import Image,ImageFilter,ImageChops
import numpy as np
D='film/'
for f in sorted(glob.glob('r/*.png')):
    m=re.match(r'r/(wide|tall)(_m)?_(\d+)\.png',f);o=f"{D}{m[1]}{'m' if m[2] else ''}{int(m[3]):02d}.webp"
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(f) and 'all' not in sys.argv:continue
    try:im=Image.open(f);im.load()
    except Exception:continue
    if m[2]:
        a=im.split()[3];z=Image.new('RGBA',a.size,(0,0,0,0));z.putalpha(a);z.save(o,quality=60,alpha_quality=80,method=5);continue
    im=im.convert('RGB');a=np.asarray(im).astype(np.float32)/255
    w=im.width;br=a*np.clip((a.max(2,keepdims=True)-.42)/.5,0,1);b=Image.fromarray((br*255).astype(np.uint8))
    s=b.resize((w//4,im.height//4));bl=sum(np.asarray(s.filter(ImageFilter.GaussianBlur(r)).resize(im.size,Image.BICUBIC)).astype(np.float32)/255*k for r,k in((3*w/1600,.30),(12*w/1600,.34),(38*w/1600,.42)))
    x=1-(1-a)*(1-np.clip(bl,0,1));Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(o,quality=80,method=5)
