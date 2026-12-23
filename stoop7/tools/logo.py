import numpy as np,math
from shapely.geometry import Polygon,Point,LineString
from shapely.ops import unary_union
from shapely import affinity as AF
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
F=TTFont('gloock.ttf');GS=F.getGlyphSet();CM=F.getBestCmap()
def glyph(ch):
    pen=DecomposingRecordingPen(GS);GS[CM[ord(ch)]].draw(pen);C=[];c=[]
    for op,a in pen.value:
        if op=='moveTo':c=[a[0]]
        elif op=='lineTo':c.append(a[0])
        elif op=='curveTo':
            p0=np.array(c[-1]);p=[np.array(q) for q in a]
            for t in np.linspace(0,1,25)[1:]:c.append(tuple((1-t)**3*p0+3*(1-t)**2*t*p[0]+3*(1-t)*t*t*p[1]+t**3*p[2]))
        elif op=='qCurveTo':
            pts=[np.array(q) for q in a];p0=np.array(c[-1])
            for i in range(len(pts)-1):
                q=pts[i];e=pts[i+1] if i==len(pts)-2 else (pts[i]+pts[i+1])/2
                for t in np.linspace(0,1,17)[1:]:c.append(tuple((1-t)**2*p0+2*(1-t)*t*q+t*t*e))
                p0=e
        elif op=='closePath':C.append(c)
    g=None
    for k in sorted((Polygon(k).buffer(0) for k in C if len(k)>2),key=lambda p:-p.area):g=k if g is None else g.symmetric_difference(k)
    return g,GS[CM[ord(ch)]].width
def word(s,track=0):
    x=0;o=[]
    for ch in s:
        if ch==' ':x+=GS[CM[32]].width+track;continue
        g,w=glyph(ch);o.append(AF.translate(g,x,0));x+=w+track
    return o,x-track
def path(g,dec=2):
    ps=list(g.geoms) if hasattr(g,'geoms') else [g];d=''
    for p in ps:
        if p.geom_type!='Polygon':continue
        for r in[p.exterior,*p.interiors]:d+='M'+'L'.join(f'{x:.{dec}f},{-y:.{dec}f}' for x,y in list(r.coords)[:-1])+'Z'
    return d
def bez(p,n=80):
    p=[np.array(q,float) for q in p];t=np.linspace(0,1,n)[:,None];return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def stroke(C,wl,wr):
    d=np.gradient(C,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];n=np.stack([-d[:,1],d[:,0]],1);return Polygon(np.concatenate([C+n*wl[:,None],(C-n*wr[:,None])[::-1]])).buffer(0)
def ring(cx,cy,a,b,rot,w1,w2):   # a ring that swells on one side, like a pen stroke
    o=AF.rotate(AF.scale(Point(0,0).buffer(1,128),a,b),rot,origin=(0,0));i=AF.translate(AF.rotate(AF.scale(Point(0,0).buffer(1,128),a-(w1+w2)/2,b-(w1+w2)/2),rot,origin=(0,0)),(w1-w2)/2*math.cos(math.radians(rot+90)),(w1-w2)/2*math.sin(math.radians(rot+90)))
    return AF.translate(o,cx,cy),AF.translate(i,cx,cy)
# --- 1. the scissors seven
def scissors():
    t=np.linspace(0,1,80)
    A=bez([(-5.1,.16),(-3.4,.02),(-1.6,.0),(0,0)]);wa=.05+.66*t**.55                       # top bar, point to the left
    top=stroke(A,wa*.86,wa*1.06)
    B=bez([(-3.35,-7.3),(-3.0,-5.0),(-1.55,-2.4),(0,0)]);wb=.05+.80*t**.62                   # stem, point at the foot
    stem=stroke(B,wb*1.05,wb*.90)
    s=t;h1=stroke(bez([(0,0),(.9,.02),(1.35,-.35),(1.95,-.62)]),.50-.27*s**.8,.50-.27*s**.8)
    h2=stroke(bez([(0,0),(.55,.85),(.55,1.45),(.72,2.0)]),.55-.31*s**.8,.55-.31*s**.8)
    o1,i1=ring(2.72,-.92,.92,.74,-22,.17,.27);o2,i2=ring(1.02,2.80,.92,.74,70,.27,.17)
    X=unary_union([top,h1,o1]).difference(i1);Y=unary_union([stem,h2,o2]).difference(i2)
    X=X.buffer(.05).buffer(-.05);Y=Y.buffer(.05).buffer(-.05)
    gap=.095;hub=Point(0,0).buffer(.7,64)
    Y=Y.difference(X.buffer(gap,join_style=1));return unary_union([X,Y]).difference(Point(0,0).buffer(.235,64)).union(Point(0,0).buffer(.12,48))
# --- 2. the seven-step seven: the stem climbs in seven steps to the landing
def stairs(n=7):
    """Gloock's own flag and bar; the back of the stem climbs in seven steps, the front is one long blade"""
    top=1.0;foot=-6.3;xr=2.75;run=[.62,.57,.52,.47,.42,.37];bar=.10       # treads grow toward the landing
    H=(bar-foot)/n
    R=[(xr,top),(xr,bar-H*.0)]
    x,y=xr,bar
    R=[(xr,top)];y=top-(top-bar)
    ys=np.linspace(bar,foot,n);x=xr;R.append((x,ys[0]))
    for k in range(n-1):x-=run[k];R+=[(x,ys[k]),(x,ys[k+1])]
    fx=x-1.02
    L=[tuple(p) for p in bez([(fx,foot),(fx+.16,foot+2.5),(fx+1.15,foot+4.6),(1.05,bar)],90)]
    u=[tuple(p) for p in bez([(1.05,bar),(.2,bar+.02),(-1.0,bar+.02),(-1.9,bar+.02)],20)][1:]+[tuple(p) for p in bez([(-1.9,bar+.02),(-2.5,bar+.02),(-2.62,-.18),(-2.70,-.86)],40)][1:]
    return Polygon(R+[(fx,foot)][:0]+L+u+[(-2.80,-.86),(-2.55,top)]).buffer(0)
# --- 3. the cut seven, on the line the scissors cut in the opening
def cut(g,ang=-5.7,at=.50,gap=26,dx=-34):
    x0,y0,x1,y1=g.bounds;cx=(x0+x1)/2;cy=y0+(y1-y0)*at;m=math.tan(math.radians(ang));L=9999
    up=Polygon([(cx-L,cy-m*L),(cx+L,cy+m*L),(cx+L,cy+L*2),(cx-L,cy+L*2)]);dn=Polygon([(cx-L,cy-m*L),(cx+L,cy+m*L),(cx+L,cy-L*2),(cx-L,cy-L*2)])
    return AF.translate(g.intersection(up),-dx*.35,gap*.5),AF.rotate(AF.translate(g.intersection(dn),dx,-gap*.5),-1.6)
def place(g,x,y,h):
    a=g.bounds;k=h/(a[3]-a[1]);g=AF.translate(g,-(a[0]+a[2])/2,-(a[1]+a[3])/2);g=AF.scale(g,k,k,origin=(0,0));return f'<path transform="translate({x} {y})" d="{path(g)}"/>',(a[2]-a[0])*k
if __name__=='__main__':
    import cairosvg
    sc=scissors();st=stairs();c7=unary_union(cut(glyph('7')[0]))
    w,_=word('Stoop');wd=unary_union(w);b='#f3dcc6'
    o='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2100 900"><rect width="700" height="900" fill="#420709"/><rect x="700" width="700" height="900" fill="#120203"/><rect x="1400" width="700" height="900" fill="#eebf98"/>'
    for i,(g,c) in enumerate(((st,b),(sc,b),(c7,'#420709'))):
        o+=f'<g fill="{c}">{place(g,350+700*i,360,470)[0]}{place(wd,350+700*i,730,92)[0]}</g>'
    o+='</svg>';open('logo/sheet.svg','w').write(o);cairosvg.svg2png(bytestring=o.encode(),write_to='logo/sheet.png',output_width=1800)
