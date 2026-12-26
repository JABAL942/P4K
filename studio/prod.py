import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from props import *
r=random.Random(4);Z={}
def zmin(o): return min(v.co.z for v in o.data.vertices)
def ctr(o): bb=[Vector(c) for c in o.bound_box];return (bb[0]+bb[6])/2
def sit(o,x,y,z=0,rz=0,s=1,p=None): c=ctr(o);v=Matrix.Rotation(rz,3,'Z')@Vector((c.x,c.y,0))*s;return inst(o,(x-v.x,y-v.y,z-zmin(o)*s),(0,0,rz),s,p)
def roll(o,x,y,rx,rz,s=1,z=0,p=None):
    R=Euler((rx,0,rz)).to_matrix();vs=[R@v.co*s for v in o.data.vertices];c=R@ctr(o)*s;return inst(o,(x-c.x,y-c.y,z-min(v.z for v in vs)),(rx,0,rz),s,p)
def one(n): 
    if n not in Z: Z[n]=lib_only(scan(n)[0])
    return Z[n]
def stage(wash=(.55,1,.72),pw=1.):
    reset();Z.clear();world('studio_small_03',.18,40)
    mesh('t',[(-9,-7,0),(9,-7,0),(9,3.4,0),(-9,3.4,0)],[(0,1,2,3)],surf('table','wood_table_001',.16,.85,tint=(.46,.31,.21),bump=.22));mesh('w',[(-9,3.4,-1),(9,3.4,-1),(9,3.4,9),(-9,3.4,9)],[(0,1,2,3)],surf('wall','clay_plaster',.14,1,tint=(.055,.20,.135),bump=.5))
    area((-2.7,2.0,2.9),(.1,0,.4),1.8,200*pw,(1,.78,.52),2.6);area((2.5,1.4,1.8),(0,0,.4),.8,50*pw,(1,.86,.68),2.4);area((-1.6,-4.2,3.6),(.1,0,.3),2.,55*pw,(1,.92,.84));area((.3,2.2,.4),(.6,3.4,1.5),1.6,44,wash)
    return link(bpy.data.objects.new('root',None))
def bowl(P,s=1.15,rz=.4): sit(one('wooden_bowl_02'),0,0,0,rz,s,P);return s
def grains(objs,rad,z0,h,n,s,P,base=None,flat=None):
    """Fill a bowl: dark filler dome plus a dense visible layer."""
    f=lambda q:z0+h*(1-(q/rad)**2)
    if base: V=[(0,0,f(0)-.02)];F=[];A=48
    if base:
        for j in range(1,11):
            for i in range(A): q=j/10*rad;a=i/A*math.tau;V.append((q*math.cos(a),q*math.sin(a),f(q)-.02))
        F=[(0,1+i,1+(i+1)%A) for i in range(A)]+[(1+j*A+i,1+(j+1)*A+i,1+(j+1)*A+(i+1)%A,1+j*A+(i+1)%A) for j in range(9) for i in range(A)];mesh('fill',V,F,base).parent=P
    for _ in range(n): q=rad*math.sqrt(r.random());a=r.random()*6.283;inst(r.choice(objs),(q*math.cos(a),q*math.sin(a),f(q)+(r.random()-.35)*.03),flat(a) if flat else rr(r),s*(.85+.3*r.random()),P)
def seed(name,cols,a,b,c,sh=0,**k): m=vary(noisy(name,cols,9,7,.15,.003,**k),.13);return [lib_only(ball(name,lambda p,_a,t,i=i:Vector((p.x*a,p.y*b,p.z*c))*(1+sh*fb(p*1.6+Vector((i*4,0,0)),2)),m,18,12)) for i in range(3)]
def loose(objs,n,z,P,x0=(-.9,.9),y0=(-1.15,-.72),s=1):
    for _ in range(n): inst(r.choice(objs),(r.uniform(*x0),r.uniform(*y0),z),(1.57*(r.random()<.5),r.random()*3,r.random()*6),s*(.9+.2*r.random()),P)
C=dict(pos=(.0,-4.3,2.5),to=(0,-.05,.42),lens=62,f=3.4)
def oil(P): b=bottle();b.parent=P;return dict(pos=(0,-7.4,1.9),to=(0,0,1.38),lens=72)
def anise_(P):
    A=anise()
    for i,(x,y,t) in enumerate([(-.10,-.10,.0),(.28,.12,.15),(-.30,.22,.1),(.12,-.42,.05),(-.42,-.28,.1),(.48,-.22,0)]): inst(A[i%3],(x,y,.05+.02*(i%2)),(t,t,i*1.1),1.25,P)
    return dict(pos=(0,-2.9,2.2),to=(0,-.06,.04),lens=68,f=4)
def cardamom_(P): s=bowl(P,.95);c=cardamom();grains([c],.43,.40,.16,240,1,P,mat('b',Base_Color=(.06,.07,.02)),lambda a:(1.57+r.gauss(0,.3),0,r.random()*6.28));loose([c],9,.04,P,(-.7,.7),(-.95,-.62));return dict(pos=(0,-3.5,2.3),to=(0,-.12,.34),lens=66,f=3.6)
def cinnamon_(P):
    c=cinnamon()
    for i,(y,z,a) in enumerate([(-.18,.09,1.4),(.06,.09,1.52),(.28,.09,1.6),(-.05,.25,1.46),(.16,.25,1.62)]): inst(c[i%4],(0,y,z),(1.57,0,a),1,P)
    A=anise();inst(A[0],(-.35,-.55,.05),(0,0,.4),1,P);return dict(pos=(-.5,-3.5,2.0),to=(0,-.08,.12),lens=66,f=3.6)
def lemon_(P):
    l=one('lemon');bright(l,1.75,1.12);roll(l,-.36,-.10,1.4,.7,1,0,P);roll(l,.38,-.22,1.45,2.5,1,0,P);sit(l,.05,.42,0,1,1,P);ml=mintleaf();mint(ml,(-.05,-.62,0),.6,3).parent=P;return dict(pos=(0,-4.6,2.2),to=(0,0,.36),lens=66,f=3.6)
def pome(P):
    p=one('food_pomegranate_01');h,ar=pomhalf(p);h.parent=P;h.location=(.22,-.38,.37);h.rotation_euler=(-.48,0,-.12);h.scale=(.92,)*3;sit(p,-.42,.30,0,.6,.95,P)
    for _ in range(18): a=r.random()*6.28;q=.24*r.random()**.5;inst(r.choice(ar),(-.38+q*math.cos(a),-.72+q*math.sin(a),.028),(1.57,r.random()*6,r.random()*6),1,P)
    return dict(pos=(0,-4.9,2.2),to=(0,-.05,.42),lens=66,f=3.6)
def heapbowl(cols,name): 
    def f(P): s=bowl(P,1.1);h=heap(name,cols,.53,.30,grain=16000);h.location=(0,0,.60);h.parent=P;return C
    return f
sumac=heapbowl([(.3,(.10,.008,.010)),(.6,(.24,.022,.022)),(.8,(.38,.05,.045))],'sum')
def zaatar(P):
    s=bowl(P,1.1);h=heap('zat',[(.3,(.06,.06,.018)),(.55,(.15,.16,.045)),(.8,(.27,.26,.09))],.53,.24,grain=6000);h.location=(0,0,.60);h.parent=P
    se=seed('ses',[(.3,(.58,.40,.20)),(.7,(.80,.66,.42))],.011,.007,.017,Roughness=.5);lf=walnut_crumb('zl',[(.3,(.05,.065,.015)),(.6,(.13,.16,.04)),(.85,(.22,.25,.08))]);red=walnut_crumb('zr',[(.3,(.14,.015,.012)),(.8,(.32,.05,.04))])
    f=lambda q:.60+.24*max(0,1-q/.53)**1.15
    for o,n,sc in((se,520,1),(lf,1500,.55),(red,380,.42)):
        for _ in range(n): q=.51*math.sqrt(r.random());a=r.random()*6.28;inst(r.choice(o),(q*math.cos(a),q*math.sin(a),f(q)+.012*r.random()),rr(r),sc*(.6+.7*r.random()),P)
    og=olive('green');inst(og,(.55,-.72,.09),(1.57,0,.4),1,P);branch([(-.9,-.55,.06),(-.5,-.72,.10),(-.1,-.80,.08)],4,16,None,size=.8).parent=P;return C
def limes(P):
    m=vary(noisy('lim',[(.3,(.028,.014,.007)),(.55,(.10,.052,.024)),(.8,(.24,.145,.075))],5,12,.6,.02,Roughness=.72),.2)
    o=[lib_only(ball('lim',lambda p,a,t,k=k:Vector((p.x*.17,p.y*.17,p.z*.19))*(1+.10*fb(p*1.5+Vector((k*5,0,0)),3)-.05*abs(fb(p*3+Vector((k,2,0)),2)))-Vector((0,0,.03*math.exp(-t*t*40))),m,110,70)) for k in range(4)]
    for i,(x,y,z) in enumerate([(-.38,-.12,.17),(.02,-.30,.17),(.40,-.05,.17),(-.16,.24,.17),(.26,.32,.17),(.02,.0,.44),(-.55,-.52,.17)]): inst(o[i%4],(x,y,z),(1.2+i,i*.7,i*1.9),1,P)
    return dict(pos=(0,-4.0,2.2),to=(0,-.06,.24),lens=66,f=3.6)
def lentils(P):
    s=bowl(P,1.1);l=seed('len',[(.3,(.22,.12,.035)),(.6,(.36,.24,.075)),(.85,(.46,.36,.14))],.031,.031,.0125,0,Roughness=.45);b=mat('b',Base_Color=(.12,.07,.02));fl=lambda a:(r.gauss(0,.5),r.gauss(0,.5),0);grains(l,.52,.57,.15,3400,1,P,b,fl);loose(l,60,.014,P,(-.75,.85),(-1.05,-.62));return C
def pinenuts(P):
    s=bowl(P,1.1);m=vary(noisy('pn',[(.3,(.70,.50,.27)),(.7,(.88,.74,.50))],7,6,.08,.002,Roughness=.42,Subsurface_Weight=.35,Subsurface_Scale=.03),.08);n=[lib_only(ball('pn',lambda p,a,t:Vector((p.x*.024*(1-.42*p.z),p.y*.022*(1-.42*p.z),p.z*.058)),m,24,18))];grains(n,.52,.56,.16,1300,1,P,mat('b',Base_Color=(.35,.22,.09)),lambda a:(1.57+r.gauss(0,.4),0,r.random()*6.28));loose(n,32,.024,P,(-.75,.85),(-1.05,-.62));return C
def jameed(P):
    m=vary(noisy('jam',[(.3,(.66,.60,.48)),(.7,(.86,.82,.72))],6,12,.8,.02,Roughness=.95,Subsurface_Weight=.15,Subsurface_Scale=.04),.05)
    o=[lib_only(ball('jam',lambda p,a,t,k=k:Vector((p.x*.27,p.y*.26,p.z*.25))*(1+.13*fb(p*1.3+Vector((k*7,0,0)),4)+.03*fb(p*6+Vector((k,0,0)),4)),m,140,90)) for k in range(3)]
    sit(one('carved_wooden_plate'),0,0,0,.2,.62,P)
    for i,(x,y,z) in enumerate([(-.28,-.10,.30),(.28,-.14,.31),(.02,.32,.31),(.02,.02,.66)]): inst(o[i%3],(x,y,z),(i,i*2,i*1.3),1,P)
    return dict(pos=(0,-4.7,2.7),to=(0,0,.40),lens=64,f=3.6)
def molasses(P):
    po=mat('por',Base_Color=(.80,.76,.68),Roughness=.2,Coat_Weight=.5);lathe('dish',curve([(.0001,.0),(.30,.0),(.33,.04),(.55,.16),(.66,.30)],8)+[(.675,.315),(.655,.32)]+curve([(.53,.20),(.32,.075),(.0001,.055)],8),po,160).parent=P
    mo=mat('mol',Base_Color=(.030,.0025,.002),Roughness=.03,Coat_Weight=1.,Coat_Roughness=.0,Subsurface_Weight=.25,Subsurface_Scale=.02);V=[(0,0,.215)];F=[];A,Q=128,40
    for j in range(1,Q+1):
        for i in range(A): q=j/Q*.575;a=i/A*6.283;V.append((q*math.cos(a),q*math.sin(a),.215+.010*math.sin(q*30-a)*math.exp(-q*6)+(.010*((j/Q)**14))))
    F=[(0,1+i,1+(i+1)%A) for i in range(A)]+[(1+j*A+i,1+(j+1)*A+i,1+(j+1)*A+(i+1)%A,1+j*A+(i+1)%A) for j in range(Q-1) for i in range(A)];mesh('mol',V,F,mo).parent=P
    p=one('food_pomegranate_01');h,ar=pomhalf(p);h.parent=P;h.location=(.52,.72,.36);h.rotation_euler=(-.35,0,-.3);h.scale=(.86,)*3;sit(p,-.42,.95,0,2,.9,P)
    for _ in range(22): inst(r.choice(ar),(r.uniform(-.8,.8),r.uniform(-1.0,-.76),.028),(1.57,r.random()*6,r.random()*6),1,P)
    return dict(pos=(0,-4.6,2.7),to=(0,.0,.30),lens=60,f=4)
def phyllo(P):
    m=vary(noisy('phy',[(.3,(.76,.62,.40)),(.7,(.90,.80,.60))],3,8,.12,.004,Roughness=.62),.04);t=N(m,'ShaderNodeBsdfTranslucent');t.inputs[0].default_value=(.85,.70,.45,1);x=N(m,'ShaderNodeMixShader');x.inputs[0].default_value=.35;o=next(n for n in m.node_tree.nodes if n.type=='OUTPUT_MATERIAL');L(m,B(m).outputs[0],x.inputs[1]);L(m,t.outputs[0],x.inputs[2]);L(m,x.outputs[0],o.inputs[0])
    sit(one('wooden_cutting_board'),0,.05,0,.06,.52,P);top=max(v.co.z for v in one('wooden_cutting_board').data.vertices)*.52-zmin(one('wooden_cutting_board'))*.52
    for k in range(34):
        n=54;V=[];F=[];sd=k*3.7;w,h=.86+.02*r.random(),.60+.02*r.random();lift=1 if k>27 else 0
        for i in range(n+1):
            for j in range(n+1):
                x,y=(i/n*2-1)*w,(j/n*2-1)*h;u=max(0,(x+y*.55-.42-.035*(33-k)))*lift;V.append((x-u*.42+.012*fb((y*4,sd,0)),y-u*.20+.012*fb((x*4,sd,3)),top+.004+k*.0052+.004*fb((x*3,y*3,sd))+(.55*u*u*1.3+.035*u*fb((x*5,y*5,sd))) ))
        for i in range(n):
            for j in range(n): q=i*(n+1)+j;F.append((q,q+n+1,q+n+2,q+1))
        mesh('phy',V,F,m).parent=P
    return dict(pos=(-.3,-4.4,2.4),to=(0,0,.18),lens=60,f=4)
def musakhan(P):
    pl=sit(one('carved_wooden_plate'),0,0,0,.2,1.0,P);bz=.27
    bm=noisy('bread',[(.30,(.16,.055,.016)),(.44,(.46,.22,.075)),(.62,(.62,.36,.14)),(.85,(.78,.54,.28))],3.4,12,.6,.03,Roughness=.72,Subsurface_Weight=.12,Subsurface_Scale=.05);V=[(0,0,bz+.09)];F=[];A,Q=180,70
    H=lambda x,y:bz+.07+.05*fb((x*2.1,y*2.1,2))-.045*max(0,fb((x*5,y*5,7)))+.012*fb((x*14,y*14,1))
    for j in range(1,Q+1):
        for i in range(A): a=i/A*6.283;R0=1.02*(1+.035*fb((math.cos(a)*2,math.sin(a)*2,5)));q=j/Q*R0;x,y=q*math.cos(a),q*math.sin(a);V.append((x,y,H(x,y)+.03*(j/Q)**8-(.09 if j==Q else 0)))
    F=[(0,1+i,1+(i+1)%A) for i in range(A)]+[(1+j*A+i,1+(j+1)*A+i,1+(j+1)*A+(i+1)%A,1+j*A+(i+1)%A) for j in range(Q-1) for i in range(A)];mesh('bread',V,F,bm).parent=P
    on=vary(mat('onion',Base_Color=(.33,.085,.055),Roughness=.25,Subsurface_Weight=.4,Subsurface_Scale=.05,Coat_Weight=.5,Coat_Roughness=.1),.28);rib=[]
    for k in range(6):
        V=[];F=[];n=26;c=1.5+.35*k
        for i in range(n+1):
            t=i/n;a=t*c;R1=.10+.014*k
            for j in range(4): V.append((R1*math.sin(a),R1*math.cos(a)+(j-1.5)*.006,.017*(j-1.5)*(1.2+.5*math.sin(t*3.1))+.016*math.sin(t*7+k)))
        for i in range(n):
            for j in range(3): q=i*4+j;F.append((q,q+4,q+5,q+1))
        o=mesh('rib',V,F,on);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.010;rib.append(lib_only(o))
    for _ in range(230): q=.74*r.random()**.7;a=r.random()*6.28;x,y=q*math.cos(a),q*math.sin(a);inst(r.choice(rib),(x,y,H(x,y)+.03+.09*r.random()*(1-q)),(r.gauss(0,.5),r.gauss(0,.5),r.random()*6.28),.8+.4*r.random(),P)
    sk=noisy('skin',[(.28,(.075,.020,.006)),(.45,(.27,.085,.018)),(.62,(.50,.20,.045)),(.85,(.64,.33,.10))],3.6,12,.5,.02,Roughness=.46,Coat_Weight=.25,Coat_Roughness=.3,Subsurface_Weight=.15,Subsurface_Scale=.05)
    def leg(k):   # drumstick with thigh, wrinkled roast skin
        def f(p,a,t): z=p.z;w=.235*(1-.60*max(0,z)**.8)*(1+.10*math.cos(a+k))*(1+.09*fb(p*2+Vector((k*4,0,0)))+.045*fb(p*6+Vector((k,3,0)),3));return Vector((p.x*w,p.y*w*.80,z*.43))
        b=ball('leg',f,sk,130,90);bo=mat('bone',Base_Color=(.62,.50,.34),Roughness=.5);kb=ball('kn',lambda p,a,t:Vector((p.x*.052*(1+.3*abs(p.x)),p.y*.045,p.z*.055)),bo,24,16);kb.location=(0,0,.53);st=lathe('st',[(.0001,.38),(.036,.38),(.028,.50),(.0001,.52)],bo,20);return join([b,kb,st],'leg')
    for i,(x,y,rz) in enumerate([(-.36,.06,2.3),(.34,.18,-2.2),(.02,-.36,.25)]): inst(leg(i),(x,y,bz+.27),(1.45,.2*i,rz),1.08,P)
    pn=vary(noisy('pn',[(.3,(.48,.25,.07)),(.7,(.76,.52,.24))],7,6,.08,.002,Roughness=.4),.12);nu=lib_only(ball('pn',lambda p,a,t:Vector((p.x*.024*(1-.42*p.z),p.y*.022*(1-.42*p.z),p.z*.055)),pn,20,14));su=walnut_crumb('zr',[(.3,(.14,.012,.012)),(.8,(.33,.04,.035))]);ml=[leafmesh(f'pl{i}',.12,.05,leafmat('pars',(.06,.18,.03),(.2,.3,.1),(.14,.3,.08)) if not i else bpy.data.materials['pars'],.2,.3,.012,i) for i in range(3)]
    dg=bpy.context.evaluated_depsgraph_get();dg.update()
    def drop(x,y): h=bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector((x,y,3)),Vector((0,0,-1)));return h[1].z if h[0] else bz
    for o,n,s,q0 in(([nu],80,1,.8),(su,1300,.32,.92),(ml,34,1,.8)):
        for _ in range(n): q=q0*math.sqrt(r.random());a=r.random()*6.28;x,y=q*math.cos(a),q*math.sin(a);inst(r.choice(o),(x,y,drop(x,y)+.012),(1.57*(o==[nu]),r.gauss(0,.3),r.random()*6.28),s*(.7+.6*r.random()),P)
    return dict(pos=(0,-4.9,3.9),to=(0,-.02,.18),lens=66,f=5)
def tea_(P): t=teaglass();t.parent=P;t.location=(0,0,.07);return dict(pos=(0,-4.6,1.9),to=(0,0,.46),lens=74,f=3)
def baklava_(P):
    c=walnut_crumb();sit(one('carved_wooden_plate'),0,0,0,.3,.60,P)
    for i,(x,y,z,a) in enumerate([(-.30,.05,.1,.12),(.30,.10,.1,-.10),(0,-.02,.435,.42)]): b=baklava(c,i);b.location=(x,y,z);b.rotation_euler[2]=a;b.parent=P
    return dict(pos=(0,-4.6,2.4),to=(0,0,.42),lens=64,f=3.6)
def dates_(P):
    d=dates();sit(one('wooden_bowl_01'),0,0,0,.5,.44,P)
    for i,(x,y,z) in enumerate([(-.30,-.10,.27),(.0,-.26,.27),(.30,-.08,.27),(-.14,.18,.27),(.18,.22,.27),(-.10,-.04,.46),(.14,.02,.46)]): inst(d[i%4],(x,y,z),(1.5,0,.4+i*.9),1,P)
    return dict(pos=(0,-4.0,2.3),to=(0,-.04,.26),lens=66,f=3.6)
def olives_(P):
    s=bowl(P,1.15);og,ob=olive('green'),olive('black');P2=[]
    for _ in range(3000):
        a=r.random()*6.28;q=.50*math.sqrt(r.random());p=Vector((q*math.cos(a),q*math.sin(a),.55+.24*(1-(q/.5)**2)*r.random()**.5))
        if all((p-w).length>.165 for w in P2): P2.append(p)
    for p in P2: inst(r.choice((og,og,ob)),p,rr(r),.95+.1*r.random(),P)
    branch([(-1.0,-.50,.07),(-.5,-.75,.12),(.05,-.82,.10),(.5,-.95,.08)],4,22,og).parent=P;return C
ALL=dict(oil=oil,anise=anise_,cardamom=cardamom_,cinnamon=cinnamon_,lemon=lemon_,pomegranate=pome,sumac=sumac,zaatar=zaatar,limes=limes,lentils=lentils,pinenuts=pinenuts,jameed=jameed,molasses=molasses,phyllo=phyllo,musakhan=musakhan,tea=tea_,baklava=baklava_,dates=dates_,olives=olives_)
if __name__=='__main__':
    mode,w,h,spp=sys.argv[1],*map(int,sys.argv[2:5])
    for n in sys.argv[5:]:
        try:
            P=stage();c=ALL[n](P);camera(c['pos'],c['to'],c['lens'],c.get('f',2.8),(c['to'][0],c['to'][1]-.3,c['to'][2]))
            if mode=='still' and os.path.exists(f'{S}cine/prod/{n}.ok'): continue
            if mode=='still': render(f'{S}cine/prod/{n}.png',w,h,spp,.6);open(f'{S}cine/prod/{n}.ok','w').close()
            else:
                for k in range(36):
                    p=f'{S}cine/spin/{n}-{k:02d}.png'
                    if os.path.exists(p): continue
                    P.rotation_euler[2]=-k/36*math.tau;render(p,w,h,spp,.6)
        except Exception as e:
            import traceback;traceback.print_exc();print('FAIL',n,flush=True)
