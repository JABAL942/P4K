import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from props import *
D=5.5;CAM=[ # position and target relative to each set, lens, f-stop, focus point
 ((-.25,-8.9,2.6),(-.76,0,1.36),58,2.8,(.0,-.1,.9)),
 ((.10,-7.9,2.1),(-.62,0,1.38),58,2.2,(.05,-.2,.9)),
 ((-.1,-5.6,3.3),(-.52,0,.28),58,3.0,(.05,-.25,.35)),
 ((.1,-6.4,2.5),(-.62,0,.62),58,2.9,(.0,-.35,.5)),
 ((-.2,-5.8,2.6),(-.50,0,.48),58,2.7,(.1,-.2,.5)),
 ((.0,-9.2,2.9),(-.82,0,1.28),58,3.6,(.0,-.2,.8))]
def build():
    reset();world('studio_small_03',.16,40);r=random.Random(8);X=lambda i:i*D
    mesh('t',[(-12,-7,0),(40,-7,0),(40,3.4,0),(-12,3.4,0)],[(0,1,2,3)],surf('table','wood_table_001',.16,.8,tint=(.46,.31,.21),bump=.22))
    mesh('w',[(-14,3.4,-1),(42,3.4,-1),(42,3.4,9),(-14,3.4,9)],[(0,1,2,3)],surf('wall','clay_plaster',.14,1,tint=(.055,.20,.135),bump=.5))
    for i,(kc,kp,fc,wc,wp) in enumerate([((1,.76,.50),190,(1,.92,.84),(.55,1,.72),42),((1,.78,.45),210,(1,.9,.75),(1,.80,.40),40),((1,.68,.38),170,(1,.84,.68),(1,.52,.25),36),((1,.92,.78),260,(1,.98,.93),(.70,1,.62),85),((1,.72,.46),175,(1,.9,.8),(.6,1,.75),34),((1,.76,.50),230,(1,.92,.84),(.6,1,.72),52)]):
        x=X(i);area((x-2.7,2.3,2.9),(x+.1,0,.5),1.8,kp,kc,2.6);area((x+2.5,1.6,2.0),(x,0,.7),.8,kp*.24,(1,.86,.68),2.4);area((x-1.6,-4.2,3.6),(x+.1,0,.4),2.0,kp*.24,fc);area((x+.3,2.2,.4),(x+.6,3.4,1.7),1.6,wp,wc)
    og,ob=olive('green'),olive('black');cin=cinnamon();an=anise();cd=cardamom();th=threads();pi=pistachio();dt=dates();cr=walnut_crumb();ml=mintleaf()
    pom=lib_only(scan('food_pomegranate_01')[0]);half,ar=pomhalf(pom);H=[o for o in half.children]
    def one(n,**k): return [lib_only(o) for o in scan(n,**k)]
    lem=one('lemon')[0];bright(lem,1.75,1.12);lime=one('food_lime_01')[0];on=one('yellow_onion')[0];b1=one('wooden_bowl_01')[0];b2=one('wooden_bowl_02')[0];plate=one('carved_wooden_plate')[0];board=one('wooden_cutting_board')[0];spoon=one('wooden_spoon')[0];bask=one('wicker_basket_01')[0];gob=one('brass_goblets')
    def zmin(o): return min(v.co.z for v in o.data.vertices)
    def ctr(o): bb=[Vector(c) for c in o.bound_box];return (bb[0]+bb[6])/2
    def sit(o,x,y,z=0,rz=0,s=1): c=ctr(o);v=Matrix.Rotation(rz,3,'Z')@Vector((c.x,c.y,0))*s;return inst(o,(x-v.x,y-v.y,z-zmin(o)*s),(0,0,rz),s)
    def roll(o,x,y,rx,rz,s=1,z=0):   # lay on its side, resting on the surface
        R=Euler((rx,0,rz)).to_matrix();vs=[R@v.co*s for v in o.data.vertices];c=R@ctr(o)*s;return inst(o,(x-c.x,y-c.y,z-min(v.z for v in vs)),(rx,0,rz),s)
    def halfat(x,y,z,rx,rz,s=1):
        e=link(bpy.data.objects.new('h',None));e.location=(x,y,z);e.rotation_euler=(rx,0,rz);e.scale=(s,)*3
        for o in H: inst(o,o.location,o.rotation_euler,o.scale,e)
        return e
    def bottleat(x,y,rz,s=1): b=bottle();b.location=(x,y,0);b.rotation_euler[2]=rz;b.scale=(s,)*3;return b
    def pile(objs,x,y,z,rad,n,s=1,h=0,flat=None):   # a bowl of small things, simple dome packing
        P=[]
        for _ in range(n*30):
            a=r.random()*6.28;q=rad*math.sqrt(r.random());zz=z+h*(1-(q/rad)**2)*r.random()**.5
            p=Vector((q*math.cos(a),q*math.sin(a),zz))
            if all((p-w).length>.165*s for w in P): P.append(p)
            if len(P)>=n: break
        for p in P: inst(r.choice(objs),(x+p.x,y+p.y,p.z),flat or rr(r),s*(.9+.18*r.random()))
    def arils(x,y,rad,n):
        for _ in range(n): a=r.random()*6.28;q=rad*math.sqrt(r.random());inst(r.choice(ar),(x+q*math.cos(a),y+q*math.sin(a),.028),(1.57,r.random()*6,r.random()*6),1)
    def saf(x,y,rad,n,z=0):
        for _ in range(n): inst(r.choice(th),(x+r.gauss(0,rad),y+r.gauss(0,rad),z+.01+abs(r.gauss(0,rad*.4))),(0,(r.random()-.5)*.8,r.random()*6.28))
    def sticks(x,y,rz,n=3):
        for i in range(n): inst(cin[i],(x+.0*i,y+(i%2)*.24+(.12 if i==2 else 0),.085+(.15 if i==2 else 0)),(1.57,0,rz+(i-1)*.09))
    def scatter_(o,pts,z,rx=1.57):
        for x,y in pts: inst(r.choice(o) if isinstance(o,list) else o,(x,y,z),(rx,0,r.random()*6.28))
    def sweets(x,y,s=1):
        sit(plate,x,y,0,.3,.62*s);pz=.10*s
        for i,(dx,dy,dz,rz) in enumerate([(-.30,.05,0,.12),(.30,.10,0,-.10),(.0,-.02,.335,.42)]): b=baklava(cr,i);b.location=(x+dx*s,y+dy*s,pz+dz*s);b.rotation_euler[2]=rz;b.scale=(s,)*3
    # 0 hero
    x=X(0);cloth('linenA',x+.1,-.1,3.1,1.7,.12,3,(1.5,1.18,.80));bottleat(x+.02,.32,-.12);sit(pom,x+.76,.50,.05,.5,.86);halfat(x+.62,-.36,.35,-.50,-.14,.82);sit(b2,x-.68,-.05,.05,.6,.84);pile([og,og,ob],x-.68,-.05,.42,.36,19,1,.18)
    branch([(x-1.5,.75,.30),(x-.9,.6,.55),(x-.45,.75,.85),(x-.25,.95,1.25)],3,26,og);branch([(x+.95,.85,.45),(x+1.25,.75,.75),(x+1.55,.8,1.2),(x+1.75,.95,1.75)],6,26,ob);arils(x+.25,-.85,.26,17);inst(an[0],(x-.12,-.78,.06),(0,0,.4));inst(an[1],(x+1.15,-.62,.08),(.2,.1,1));sticks(x+1.42,.02,1.0,2);scatter_(cd,[(x-.05,-.55),(x+.95,-.95),(x-1.15,-.62)],.055)
    # 1 olive oil
    x=X(1);bottleat(x+.02,.12,-.20,1.);sit(b2,x+.74,-.05,0,2.2,.92);pile([og,ob,og],x+.74,-.05,.42,.40,23,1,.22);branch([(x-1.0,-.30,.10),(x-.55,-.52,.16),(x-.05,-.62,.20),(x+.42,-.80,.14)],9,26,og);branch([(x+.55,.75,.30),(x+.95,.7,.7),(x+1.2,.8,1.2),(x+1.25,.95,1.8)],12,28,og);sit(b1,x-.78,.72,0,.4,.42);scatter_([og,ob],[(x+.35,-.55),(x+.95,-.68),(x-.42,-.12),(x+1.32,-.3)],.09)
    # 2 spices
    x=X(2);T=[('turm',[(.3,(.42,.17,.008)),(.6,(.68,.31,.015)),(.8,(.8,.42,.04))]),('papr',[(.3,(.22,.016,.006)),(.6,(.42,.04,.012)),(.8,(.58,.09,.02))]),('cumi',[(.3,(.13,.06,.02)),(.6,(.27,.14,.05)),(.8,(.42,.25,.10))])]
    for (n,c),(px,py,s) in zip(T,[(-.02,-.12,.80),(.80,.42,.78),(-.62,.66,.78)]): sit(b2,x+px,py,0,px*3+1,s);h=heap(n,c,.47*s/.8,.26);h.location=(x+px,py,.50*s)
    saf(x+.72,-.62,.13,230);sticks(x-.72,-.42,1.15,3);inst(an[0],(x+.16,-.92,.055),(0,0,.3));inst(an[1],(x+1.22,-.28,.07),(.25,.15,1));inst(an[2],(x-.16,-.78,.07),(.2,-.3,2));scatter_(cd,[(x+.36+.13*(i%3)+r.random()*.05,-1.05+.12*(i//3)) for i in range(5)]+[(x-1.02,.12),(x+.42,.28),(x+1.32,.02)],.04)
    # 3 produce
    x=X(3);sit(bask,x+.62,.62,0,.10,.40);
    for px,py,z,s in[(.30,.62,.16,1),(.62,.80,.18,1.02),(.95,.60,.16,.95),(.62,.52,.48,1)]: sit(pom,x+px,py,z,px*7,s*.80)
    halfat(x+.10,-.32,.37,-.42,.10,.92);roll(lem,x-.62,-.15,1.4,.7,1.05);sit(lem,x-.42,.42,0,1,1.05);roll(lem,x+1.08,-.38,1.5,2.4,1.);sit(lime,x+.72,-.42,0,2,1.);roll(lime,x-.92,.45,1.2,.5,1);sit(on,x-.85,1.05,0,1,1.05);mint(ml,(x-.34,-.86,0),.95,2);mint(ml,(x+1.42,.30,.05),1.05,5);arils(x+.50,-.98,.24,16)
    # 4 sweets and tea
    x=X(4);cloth('linenB',x+.15,.1,3.2,1.9,-.1,8,(.62,.17,.10));sweets(x-.10,.02,.98);t=teaglass();t.location=(x+.98,.10,.11);t.scale=(.95,)*3
    for i,(px,py) in enumerate([(.62,-.72),(.88,-.60),(.40,-.92),(.74,-.98)]): inst(dt[i],(x+px,py,.16),(1.57,0,.5+i*1.1))
    for i,(px,py) in enumerate([(-.72,-.78),(-.52,-.92),(-.30,-.80),(-.92,-.56),(.12,-.98),(1.28,-.62),(1.12,-.90)]): inst(pi[i%3],(x+px,py,.125),(.75,0,r.random()*1.6-.8))
    # 5 the whole table
    x=X(5);cloth('linenC',x+.1,-.2,3.6,1.9,.08,14,(1.5,1.18,.80));bottleat(x+.05,.75,-.05);sweets(x-.05,-.38,.70);t=teaglass();t.location=(x+.88,-.35,.12);t.scale=(.85,)*3;sit(pom,x+.70,.62,.05,2,.84);halfat(x-.86,-.30,.34,-.45,.2,.8);sit(pom,x-.72,.60,.05,4,.84);sit(b2,x+1.42,.32,.02,1,.8);pile([og,ob,og],x+1.42,.32,.38,.34,16,1,.18);roll(lem,x-1.25,.25,1.4,.5);roll(lem,x+1.45,-.45,1.4,2)
    branch([(x-1.6,.9,.35),(x-1.1,.8,.75),(x-.75,.9,1.2),(x-.6,1.05,1.7)],21,28,og);branch([(x+.8,1.,.6),(x+1.1,.95,1.),(x+1.45,1.,1.5),(x+1.6,1.1,2.)],24,28,ob);sticks(x-.75,-1.0,1.35,2);inst(an[0],(x-.12,-1.12,.07),(0,0,1));inst(an[1],(x+.62,-1.08,.08),(.2,0,2));saf(x+.25,-1.1,.07,60,.03)
    for i,(px,py) in enumerate([(1.05,-.95),(1.3,-.85)]): inst(dt[i],(x+px,py,.14),(1.57,0,.5+i))
    for i,(px,py) in enumerate([(.36,-1.0),(-1.2,-.62),(.9,-1.15)]): inst(pi[i%3],(x+px,py,.12),(.75,0,i-.8))
def smooth(t): return t*t*t*(t*(t*6-15)+10)
def cam_at(p):
    i=min(int(p),4);f=smooth(p-i);A,Bb=CAM[i],CAM[i+1];g=math.sin(math.pi*f);m=lambda a,b:a+(b-a)*f
    v=lambda k:Vector([m(a+(i*D if n==0 else 0),b+((i+1)*D if n==0 else 0)) for n,(a,b) in enumerate(zip(A[k],Bb[k]))])
    loc,to,fo=v(0),v(1),v(4);loc.y-=.55*g;loc.z+=.35*g;return loc,to,m(A[2],Bb[2]),m(A[3],Bb[3]),fo
def aim(o,p):
    loc,to,lens,f,fo=cam_at(p);o.location=loc;q=(to-loc).to_track_quat('-Z','Y');o.rotation_euler=q.to_euler();o.data.lens=lens;o.data.dof.aperture_fstop=f/10;o.data.dof.focus_distance=(fo-loc).dot((to-loc).normalized())
