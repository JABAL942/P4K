import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from pack import grade
from PIL import Image,ImageOps
import glob,os
S='/tmp/claude-0/s/978850542632/scratchpad/';O=S+'orig/public/img/';P='/home/user/P4K/public/img/'
for i,n,c in((17176613,'tomato',(.5,.5)),(6275189,'falafel',(.52,.5)),(30145999,'coffee',(.42,.5))): ImageOps.fit(Image.open(f'{S}px/L{i}.jpg').convert('RGB'),(800,1000),3,centering=c).save(f'{S}px/{n}.png')
MINE='oil olives pomegranate sumac baklava'.split()
for p in glob.glob(O+'*.webp'):
    n=os.path.basename(p)[:-5]
    if n.startswith(('m-','scene')): 
        if os.path.exists(P+n+'.webp'): os.remove(P+n+'.webp')
        continue
    if n in MINE and os.path.exists(f'{S}cine/prod/{n}.ok'): continue
    s=f'{S}px/{n}.png';grade(s if os.path.exists(s) else p,P+n+'.webp')
grade(f'{S}px/tomato.png',P+'tomato.webp',.2)
