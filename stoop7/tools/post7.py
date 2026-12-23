"""PNG frames -> the page's webp frames + film/set.js.  python post7.py <snip dir> <climb dir> <film out> <post2.py>"""
import sys,glob,os,json
from concurrent.futures import ThreadPoolExecutor
sd,cd,out,p2=sys.argv[1:5];src=open(p2).read().split("def fresh")[0];exec(src)
from PIL import Image
os.makedirs(out,exist_ok=True);S={'s':{},'c':{}};J=[]
def one(a):
    f,o,m=a
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime(f):return
    im=Image.open(f)
    if m:al=im.convert('RGBA').getchannel('A');z=Image.new('RGBA',im.size,(255,255,255,0));z.putalpha(al);z.save(o,quality=60,method=4)
    else:bloom(im.convert('RGB'),.38).save(o,quality=82,method=5)
for key,d in(('s',sd),('c',cd)):
    for k in('wide','tall'):
        F=sorted(x for x in glob.glob(f'{d}/{k}[0-9]*.png'));im=Image.open(F[0]);S[key][k]=dict(n=len(F),w=im.width,h=im.height)
        J+=[(f,f'{out}/{key}-{k}-{i:03d}.webp',0) for i,f in enumerate(F)]
        if key=='s':M=sorted(glob.glob(f'{d}/{k}m[0-9]*.png'));S[key][k]['m']=len(M);J+=[(f,f'{out}/m-{k}-{i:03d}.webp',1) for i,f in enumerate(M)]
with ThreadPoolExecutor(2) as e:list(e.map(one,J))
open(f'{out}/set.js','w').write('const FILM='+json.dumps(S)+';\n');print(S)
