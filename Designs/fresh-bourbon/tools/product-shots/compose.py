import sys, numpy as np, random
from PIL import Image, ImageFilter, ImageDraw, ImageChops, ImageEnhance
from scipy import ndimage
import os
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'out')+'/'
os.makedirs(OUT,exist_ok=True)
CUT=os.path.join(HERE,'..','..','source-photos','cutouts')+'/'
W,H=1080,1584  # 3:4.4

def components(path):
    im=Image.open(path).convert('RGBA'); a=np.array(im)[:,:,3]
    lab,n=ndimage.label(a>40); sizes=ndimage.sum(np.ones_like(a),lab,range(1,n+1))
    comps=[]
    for i,s in enumerate(sizes):
        if s<0.01*a.size*0.05: continue
        sl=ndimage.find_objects((lab==i+1).astype(int))[0]
        comps.append((s,i+1,sl))
    return im,lab,sorted(comps,key=lambda c:c[2][1].start)

def piece(path, which):
    """which: 'largest' or index from left among big components"""
    im,lab,comps=components(path)
    big=[c for c in comps if c[0]>0.04*max(c[0] for c in comps)]
    c=max(big,key=lambda c:c[0]) if which=='largest' else big[which]
    mask=ndimage.binary_dilation(lab==c[1],iterations=3)
    arr=np.array(im); arr[:,:,3]=(arr[:,:,3]*mask).astype(np.uint8)
    out=Image.fromarray(arr); return out.crop(out.getbbox())

def background(accent,seed=1,floor=0.79):
    rng=np.random.default_rng(seed)
    y,x=np.mgrid[0:H,0:W].astype(np.float32)
    base=np.zeros((H,W,3),np.float32)
    top=np.array([22,15,10]);bot=np.array([7,5,4])
    t=(y/H)[...,None]; base[:]=top*(1-t)+bot*t
    # fluted wall: soft vertical columns
    fl=0.5+0.5*np.cos((x/W)*np.pi*2*9)
    wall=(y<floor*H)[...,None]*(fl[...,None]*6)
    base+=wall
    # back glow
    acc=np.array(accent,np.float32)
    cx,cy=W*0.5,H*0.42
    d=np.sqrt(((x-cx)/(W*0.46))**2+((y-cy)/(H*0.36))**2)
    glow=np.clip(1-d,0,1)**2.2
    base+=glow[...,None]*acc*0.85
    core=np.clip(1-np.sqrt(((x-cx)/(W*0.22))**2+((y-cy)/(H*0.2))**2),0,1)**2
    base+=core[...,None]*np.array([255,214,160])*0.22
    # floor: polished dark stone
    fy=floor*H
    fm=(y>=fy)
    ft=np.clip((y-fy)/(H-fy),0,1)
    floorcol=np.array([16,11,8])*(1-ft[...,None])+np.array([5,4,3])*ft[...,None]
    fglow=np.clip(1-np.sqrt(((x-cx)/(W*0.42))**2+((y-fy)/(H*0.09))**2),0,1)**1.6
    floorcol=floorcol+fglow[...,None]*acc*0.55
    base=np.where(fm[...,None],floorcol,base)
    # vignette
    v=np.clip(1-0.75*(((x-W/2)/(W*0.75))**2+((y-H*0.45)/(H*0.7))**2),0.15,1)
    base*=v[...,None]
    img=Image.fromarray(np.clip(base,0,255).astype(np.uint8)).convert('RGBA')
    dr=ImageDraw.Draw(img)
    # gold horizon line
    line=Image.new('RGBA',(W,H),(0,0,0,0));ld=ImageDraw.Draw(line)
    for i in range(W):
        a=int(150*max(0,1-abs(i-W/2)/(W*0.48))**1.5)
        ld.point((i,int(fy)),(232,196,130,a))
    img.alpha_composite(line)
    return img,int(fy)

def dust(img,seed,n=70,region=None):
    rng=random.Random(seed); lay=Image.new('RGBA',img.size,(0,0,0,0)); d=ImageDraw.Draw(lay)
    for _ in range(n):
        x=rng.gauss(W/2,W*0.28); y=rng.uniform(H*0.05,H*0.75); r=rng.choice([1,1,1.5,2,2,3,5,8])
        a=rng.randint(40,150) if r<4 else rng.randint(15,45)
        d.ellipse((x-r,y-r,x+r,y+r),fill=(240,200,140,a))
    lay=lay.filter(ImageFilter.GaussianBlur(0.8))
    img.alpha_composite(lay)

def rim(obj,col=(255,210,150),strength=0.55):
    a=obj.split()[3]
    inner=a.filter(ImageFilter.MinFilter(7))
    edge=ImageChops.subtract(a,inner).filter(ImageFilter.GaussianBlur(2))
    edge=edge.point(lambda v:int(v*strength))
    layer=Image.new('RGBA',obj.size,col+(0,)); layer.putalpha(edge)
    out=obj.copy(); out.alpha_composite(layer); return out

def place(img,obj,cx,fy,h,refl=0.28,shadow=True,grade=None):
    obj=obj.resize((int(obj.width*h/obj.height),h),Image.LANCZOS)
    if grade: obj=grade(obj)
    obj=rim(obj)
    x=int(cx-obj.width/2); y=fy-obj.height+int(h*0.012)
    if shadow:
        sh=Image.new('RGBA',img.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
        sd.ellipse((x-obj.width*0.05,fy-h*0.018,x+obj.width*1.05,fy+h*0.03),fill=(0,0,0,200))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(h*0.02)))
    # reflection
    r=obj.transpose(Image.FLIP_TOP_BOTTOM)
    grad=Image.linear_gradient('L').resize(r.size)  # 0 top ->255 bottom
    grad=grad.point(lambda v:int(255*max(0,1-v/255*2.6)*refl))
    ra=ImageChops.multiply(r.split()[3],grad); r.putalpha(ra)
    r=r.filter(ImageFilter.GaussianBlur(2.5))
    img.alpha_composite(r,(x,fy+int(h*0.01)))
    img.alpha_composite(obj,(x,y))

def warm(obj):
    rgb=obj.convert('RGB'); a=obj.split()[3]
    rgb=ImageEnhance.Contrast(rgb).enhance(1.06)
    r,g,b=rgb.split(); b=b.point(lambda v:int(v*0.93)); r=r.point(lambda v:min(255,int(v*1.03)))
    o=Image.merge('RGB',(r,g,b)).convert('RGBA'); o.putalpha(a); return o

def grain(img,amt=7,seed=0):
    rng=np.random.default_rng(seed); a=np.array(img.convert('RGB')).astype(np.int16)
    a+=rng.normal(0,amt,a.shape[:2])[...,None].astype(np.int16)
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))

def finish(img,name,seed):
    dust(img,seed)
    grain(img,5,seed).save(OUT+name+'.jpg',quality=88)
    print(name)

C=CUT
bottles={
 'bourbon':(piece(C+'bourbon.png','largest'),(170,92,30)),
 'single-barrel':(piece(C+'single.png','largest'),(190,80,25)),
 'gin':(piece(C+'gin.png',0),(110,70,120)),
 'vodka':(piece(C+'vodka.png',0),(60,90,130)),
}
for i,(k,(obj,acc)) in enumerate(bottles.items()):
    img,fy=background(acc,i)
    place(img,obj,W/2,fy,int(H*0.67),grade=warm)
    finish(img,k,i)

# cocktails: glass in front, bottle behind (smaller, dimmer)
def dim(o,f=0.55):
    rgb=ImageEnhance.Brightness(o.convert('RGB')).enhance(f).convert('RGBA'); rgb.putalpha(o.split()[3]); return rgb
cock={
 'cocktail-gin':(piece(C+'gin.png',1),bottles['gin'][0],(110,70,120)),
 'cocktail-vodka':(piece(C+'vodka.png',1),bottles['vodka'][0],(60,90,130)),
}
import os
if os.path.exists(C+'bcock.png'):
    cock['cocktail-bourbon']=(piece(C+'bcock.png',0),bottles['bourbon'][0],(170,92,30))
for i,(k,(glass,bot,acc)) in enumerate(cock.items()):
    img,fy=background(acc,10+i,floor=0.8)
    place(img,bot,W*0.63,fy-int(H*0.035),int(H*0.5),refl=0.18,grade=lambda o:warm(dim(o,0.6)))
    place(img,glass,W*0.4,fy+int(H*0.03),int(H*0.4),refl=0.3,grade=warm)
    finish(img,k,10+i)
