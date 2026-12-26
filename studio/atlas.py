# Lays every ingredient's photographs out as one sheet and writes the sizes the site needs. Usage: atlas.py [only-finished]
import json,glob,os,sys,math
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
C='/tmp/claude-0/s/978850542632/scratchpad/cine/sp/';P=os.environ.get('OUT','/home/user/P4K/public/')+'film/';TS=os.environ.get('TS','/home/user/P4K/src/three/sprites.ts');os.makedirs(P,exist_ok=True)
ROUND=dict(bottle=1,pom=1,lemon=.95,tomato=1,date=.8,date2=.8,pist=.8,pist2=.8,aril=.8,card=.8,cinnamon=.7)
def grade(im):
    a=np.asarray(im,np.float32)/255;c=a[...,:3];c=c+(c-.5)*.09*np.clip(1-np.abs(c-.5)*1.4,0,1);return Image.fromarray((np.clip(np.dstack([c,a[...,3:]]),0,1)*255+.5).astype('uint8'),'RGBA')
def one(n):
    m=json.load(open(f'{C}{n}.json'));f=sorted(glob.glob(f'{C}{n}/*.png'))
    if len(f)<m['n']:
        if len(sys.argv)<2: raise SystemExit('missing '+n)
        return None
    w,h=Image.open(f[0]).size;k=min(1,1000/h);w2,h2=round(w*k),round(h*k);N=m['n'];cols=min(range(1,N+1),key=lambda c:(max(c*w2,math.ceil(N/c)*h2),c));rows=math.ceil(N/cols);S=Image.new('RGBA',(cols*w2,rows*h2))
    ext=[]
    for i,p in enumerate(f):
        im=grade(Image.open(p).convert('RGBA').resize((w2,h2),3));S.paste(im,(i%cols*w2,i//cols*h2));b=im.getchannel('A').point(lambda v:255*(v>110)).getbbox() or (0,0,w2,h2);ext+=[round(b[0]/w2,3),round(b[1]/h2,3),round(b[2]/w2,3),round(b[3]/h2,3)]
    S.save(f'{P}a-{n}.webp',quality=84,alpha_quality=92,method=5);r=lambda v:round(v,4);print(n,S.size,os.path.getsize(f'{P}a-{n}.webp')//1024,'KB',flush=True)
    return f"  {n}: {{ n: {N}, cols: {cols}, rows: {rows}, full: {str(m['full']).lower()}, a0: {r(m['a0'])}, arc: {r(m['arc'])}, x0: {r(m['x0'])}, x1: {r(m['x1'])}, y0: {r(m['y0'])}, y1: {r(m['y1'])}, round: {ROUND.get(n,0)}, ext: {json.dumps(ext,separators=(',',':'))} }},"
names=sorted(os.path.basename(p)[:-5] for p in glob.glob(C+'*.json'))
with ThreadPoolExecutor(2) as x: out=[o for o in x.map(one,names) if o]
open(TS,'w').write("/* Written by studio/atlas.py: one sheet of angles per ingredient, sizes in scene units. */\nexport type Sprite = { n: number; cols: number; rows: number; full: boolean; a0: number; arc: number; x0: number; x1: number; y0: number; y1: number; round: number; /* outline of each angle, left top right bottom */ ext: number[] };\nconst all = {\n"+'\n'.join(out)+"\n};\nexport type SpriteName = keyof typeof all;\nexport const SPRITES: Record<SpriteName, Sprite> = all;\n")
def plates():
    """Backgrounds: the empty set, out of focus."""
    from PIL import ImageFilter
    for q in range(6):
        im=Image.open(f'{C}../plate/{q}.png').convert('RGB').resize((1280,720),3).filter(ImageFilter.GaussianBlur(3));a=np.asarray(im,np.float32)/255;a=a+np.random.default_rng(q).normal(0,.004,a.shape)
        Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(f'{P}plate{q}.webp',quality=90,method=5)
plates()
