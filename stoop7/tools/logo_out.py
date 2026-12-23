import json,os
from logo import *
R='/home/user/P4K/stoop7/';os.makedirs(R+'logo',exist_ok=True)
st=stairs();a=st.bounds;H=a[3]-a[1];sv=AF.scale(AF.translate(st,-a[0],-a[1]),1000/H,1000/H,origin=(0,0));W=sv.bounds[2]
sm=sv.simplify(.4);P7=path(sm,1);box7=f'0 -1000 {W:.0f} 1000'
cap=glyph('S')[0].bounds;k=1000/(glyph('7')[0].bounds[3]);wd=AF.scale(unary_union(word('Stoop')[0]),k,k,origin=(0,0)).simplify(.4);wb=wd.bounds
adv=wb[2]+210;lock=f'<path d="{path(wd,1)}"/><path transform="translate({adv:.0f} 0)" d="{P7}"/>';LW=adv+W;desc=-wb[1]
def svg(vb,body,col,bg=''):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{bg}<g fill="{col}">{body}</g></svg>'
ox,bo,ink='#420709','#f3dcc6','#120203';import cairosvg
for n,c in(('bone',bo),('oxblood',ox),('black','#000')):
    for nm,vb,b in(('mark',box7,f'<path d="{P7}"/>'),('horizontal',f'{wb[0]:.0f} -1020 {LW-wb[0]:.0f} {1040+desc:.0f}',lock)):
        s=svg(vb,b,c);open(f'{R}logo/stoop7-{nm}-{n}.svg','w').write(s);cairosvg.svg2png(bytestring=s.encode(),write_to=f'{R}logo/stoop7-{nm}-{n}.png',output_width=2400 if nm!='mark' else 1500)
ws=.30;ww=(wb[2]-wb[0])*ws
stack=f'<path transform="translate({(1000-W)/2:.0f} 0)" d="{P7}"/><path transform="translate({500-ww/2-wb[0]*ws:.0f} 420) scale({ws})" d="{path(wd,1)}"/>'
for n,c in(('bone',bo),('oxblood',ox)):s=svg('0 -1000 1000 1520',stack,c);open(f'{R}logo/stoop7-stacked-{n}.svg','w').write(s);cairosvg.svg2png(bytestring=s.encode(),write_to=f'{R}logo/stoop7-stacked-{n}.png',output_width=1500)
ic=svg('0 0 1000 1000',f'<path transform="translate({500-W*.33:.0f} 830) scale(.66)" d="{P7}"/>',bo,f'<rect width="1000" height="1000" fill="{ox}"/>');open(R+'logo/stoop7-icon.svg','w').write(ic);cairosvg.svg2png(bytestring=ic.encode(),write_to=R+'logo/stoop7-icon.png',output_width=1024)
json.dump(dict(p7=P7,W=W,rings7=[list(sm.exterior.coords)],word=[[list(r.coords) for r in[p.exterior,*p.interiors]] for p in(wd.geoms)]),open('logo/shape.json','w'));print(W,wb)
