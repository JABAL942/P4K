from lib import *
from mathutils import noise
def fb(p,o=4): return noise.fractal(Vector(p),1.,2.,o)
def noisy(name,cols,scale=6,detail=8,bump=.3,dist=.02,stretch=(1,1,1),coord='Object',**k):
    """Material whose colour and relief both follow fine natural noise."""
    m=mat(name,**k);c=N(m,'ShaderNodeTexCoord');mp=N(m,'ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(m,c.outputs[coord],mp.inputs[0]);n=N(m,'ShaderNodeTexNoise',Scale=scale,Detail=detail);L(m,mp.outputs[0],n.inputs[0])
    r=N(m,'ShaderNodeValToRGB');e=r.color_ramp.elements
    while len(e)<len(cols): e.new(.5)
    for i,(p,col) in enumerate(cols): e[i].position=p;e[i].color=(*col,1)
    L(m,n.outputs[0],r.inputs[0]);L(m,r.outputs[0],B(m).inputs['Base Color'])
    if bump: b=N(m,'ShaderNodeBump',Strength=bump,Distance=dist);L(m,n.outputs[0],b.inputs['Height']);L(m,b.outputs[0],B(m).inputs['Normal'])
    m['ramp']=r.name;return m
def vary(m,amt=.12):
    """Every copy gets its own small shift in hue and brightness."""
    b=B(m).inputs['Base Color'];src=b.links[0].from_socket if b.links else None
    i=N(m,'ShaderNodeObjectInfo');h=N(m,'ShaderNodeHueSaturation');a=N(m,'ShaderNodeMapRange');a.inputs[3].default_value=1-amt*2.2;a.inputs[4].default_value=1+amt*1.6;L(m,i.outputs['Random'],a.inputs[0]);L(m,a.outputs[0],h.inputs['Value'])
    a2=N(m,'ShaderNodeMapRange');a2.inputs[3].default_value=.5-amt*.12;a2.inputs[4].default_value=.5+amt*.12;L(m,i.outputs['Random'],a2.inputs[0]);L(m,a2.outputs[0],h.inputs['Hue'])
    if src: L(m,src,h.inputs['Color'])
    else: h.inputs['Color'].default_value=b.default_value
    L(m,h.outputs[0],b);return m
def ball(name,fn,m,u=64,w=40):
    V=[];F=[]
    for j in range(w+1):
        t=j/w*math.pi
        for i in range(u): a=i/u*math.tau;V.append(tuple(fn(Vector((math.sin(t)*math.cos(a),math.sin(t)*math.sin(a),math.cos(t))),a,t)))
    for j in range(w):
        for i in range(u): F.append((j*u+i,(j+1)*u+i,(j+1)*u+(i+1)%u,j*u+(i+1)%u))
    o=mesh(name,V,F,m);return o
def lib_only(o): bpy.context.scene.collection.objects.unlink(o);return o
def inst(o,loc,rot=(0,0,0),s=1,parent=None):
    q=link(bpy.data.objects.new(o.name,o.data));q.location=loc;q.rotation_euler=Euler(rot);q.scale=(s,)*3 if not hasattr(s,'__len__') else s
    for md in o.modifiers:
        if md.type=='SOLIDIFY': x=q.modifiers.new('s','SOLIDIFY');x.thickness=md.thickness;x.offset=md.offset
    q.parent=parent;return q
def rr(r): return (r.random()*6.28,r.random()*6.28,r.random()*6.28)
# --- olives and branch (real sizes, 1 unit = 10 cm)
def olive(kind):
    c={'green':[(.30,(.13,.15,.02)),(.55,(.30,.32,.05)),(.8,(.42,.42,.10))],'black':[(.3,(.012,.006,.008)),(.6,(.03,.012,.016)),(.85,(.09,.03,.035))]}[kind]
    m=vary(noisy('olive_'+kind,c,3.2,9,.05,.004,Roughness=.24,Subsurface_Weight=.12,Subsurface_Scale=.03,Coat_Weight=.35,Coat_Roughness=.12),.16)
    return lib_only(ball('olive_'+kind,lambda p,a,t:Vector((p.x*.092,p.y*.092,p.z*.122))*(1+.025*fb(p*1.3))-Vector((0,0,.012*math.exp(-t*t*30))),m,40,28))
def leafmesh(name,l,w,m,curl=.12,fold=.25,wave=0,seed=0,n=18,k=8):
    V=[];F=[]
    for i in range(n+1):
        t=i/n;hw=w*max(.02,math.sin(math.pi*min(1,t**.85)))**.8
        for j in range(k+1):
            s=j/k*2-1;V.append((t*l,s*hw,-curl*l*t*t+abs(s)*hw*fold+wave*math.sin(t*19+s*3+seed)*abs(s)))
    for i in range(n):
        for j in range(k): q=i*(k+1)+j;F.append((q+k+1,q+k+2,q+1,q))
    o=mesh(name,V,F,m);uv=o.data.uv_layers.new()
    for lp in o.data.loops: uv.data[lp.index].uv=((lp.vertex_index//(k+1))/n,(lp.vertex_index%(k+1))/k)
    return lib_only(o)
def leafmat(name,top,under,vein,rough=.42,side=8.):
    m=mat(name,Roughness=rough,Subsurface_Weight=0.);u=N(m,'ShaderNodeUVMap');sp=N(m,'ShaderNodeSeparateXYZ');L(m,u.outputs[0],sp.inputs[0])
    def M(op,a,b): 
        x=N(m,'ShaderNodeMath',operation=op)
        for i,z in enumerate((a,b)):
            if hasattr(z,'links'): L(m,z,x.inputs[i])
            elif z is not None: x.inputs[i].default_value=z
        return x.outputs[0]
    v=M('ABSOLUTE',M('SUBTRACT',sp.outputs[1],.5),None);mid=M('LESS_THAN',v,.022);sv=M('LESS_THAN',M('FRACT',M('SUBTRACT',M('MULTIPLY',sp.outputs[0],side),M('MULTIPLY',v,3.)),None),.09);vv=M('MAXIMUM',mid,M('MULTIPLY',sv,.45))
    no=N(m,'ShaderNodeTexNoise',Scale=9,Detail=6);
    def MX(f,a,b):
        x=N(m,'ShaderNodeMix',data_type='RGBA')
        for s,z in((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if hasattr(z,'links'): L(m,z,s)
            else: s.default_value=(*z,1)
        return x.outputs[2]
    dk=tuple(x*.55 for x in top);c=MX(vv,MX(no.outputs[0],dk,tuple(min(1,x*1.35) for x in top)),vein);g=N(m,'ShaderNodeNewGeometry');c=MX(g.outputs['Backfacing'],c,under);L(m,c,B(m).inputs['Base Color']);vary(m,.13)
    bp=N(m,'ShaderNodeBump',Strength=.35,Distance=.004,invert=True);L(m,vv,bp.inputs['Height']);L(m,bp.outputs[0],B(m).inputs['Normal'])
    tr=N(m,'ShaderNodeBsdfTranslucent');L(m,B(m).inputs['Base Color'].links[0].from_socket,tr.inputs[0]);mx=N(m,'ShaderNodeMixShader');mx.inputs[0].default_value=.28;o=next(n for n in m.node_tree.nodes if n.type=='OUTPUT_MATERIAL');L(m,B(m).outputs[0],mx.inputs[1]);L(m,tr.outputs[0],mx.inputs[2]);L(m,mx.outputs[0],o.inputs['Surface']);return m
def tube(name,pts,rad,m,k=8,kn=.0):
    P=[Vector(p) for p in curve(pts,10)];V=[];F=[]
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();a=d.orthogonal().normalized();b=d.cross(a);t=i/(len(P)-1);r=rad*(1-.65*t)*(1+kn*fb((i*.7,0,0)))
        for j in range(k): w=j/k*math.tau;V.append(tuple(p+(a*math.cos(w)+b*math.sin(w))*r))
    for i in range(len(P)-1):
        for j in range(k): F.append((i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j))
    return mesh(name,V,F,m),P
def branch(pts,seed=1,n=26,fruit=None,every=5,size=1):
    r=random.Random(seed);root=link(bpy.data.objects.new('branch',None))
    if 'oleaf' not in bpy.data.materials: leafmat('oleaf',(.075,.12,.03),(.36,.40,.28),(.30,.34,.16),.36)
    lm=bpy.data.materials['oleaf'];ls=[leafmesh(f'ol{seed}{i}',.62,.062,lm,.05+.12*i,.35,.004,i) for i in range(4)]
    bk=noisy('twig',[(.3,(.10,.07,.04)),(.7,(.30,.24,.15))],18,8,.6,.01,Roughness=.85)
    o,P=tube('twig',pts,.026,bk,8,.25);o.parent=root
    for i in range(n):
        t=.06+.94*i/(n-1);k=int(t*(len(P)-1));d=(P[min(k+1,len(P)-1)]-P[max(0,k-1)]).normalized();s=1 if i%2 else -1
        sd=d.cross(Vector((0,0,1))).normalized();q=(d*(.75+.35*r.random()+(.8 if i>n-3 else 0))+sd*s*(.85-.45*t)+Vector((0,0,.55*(r.random()-.15)))).normalized();e=q.to_track_quat('X','Z').to_euler();e.rotate_axis('X',(r.random()-.5)*1.4)
        inst(ls[i%4],P[k],e,size*(.72+.45*r.random())*(1-.3*t),root)
        if fruit and i%every==2: g=P[k]+Vector((sd.x*s*.09,sd.y*s*.09,-.10));inst(fruit,g,(r.random()*.8,r.random()*.8,0),.92+.15*r.random(),root)
    return root
# --- spices
def cinnamon():
    m=noisy('cinn',[(.3,(.06,.02,.008)),(.5,(.22,.08,.026)),(.7,(.42,.19,.075))],7,14,.9,.016,(6,6,.55),Roughness=.78);objs=[]
    for k in range(4):
        r=random.Random(k+3);V=[];F=[];nu,nv=130,60;turn=2.3+.3*r.random();R0=.075+.012*r.random();Ln=1.15+.18*r.random()
        for j in range(nv+1):
            v=j/nv
            for i in range(nu+1):
                u=i/nu*2-1;s=1 if u>0 else -1;t=abs(u);a=t*math.pi*turn;q=(R0*(1-.72*t))*(1+.10*fb((v*2+k,t*3,s)));V.append((s*R0*.88-s*q*math.cos(a)+.012*fb((v*2,k,3)),q*math.sin(a)-.0+.014*fb((v*1.7,k,9)),(v-.5)*Ln+.018*fb((u*4,k,j>nv/2))*(1 if j in(0,nv) else 0)))
        for j in range(nv):
            for i in range(nu): q=j*(nu+1)+i;F.append((q,q+1,q+nu+2,q+nu+1))
        o=mesh('cinn',V,F,m);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.0095;x.offset=0;objs.append(lib_only(o))
    return objs
def anise():
    m=noisy('anise',[(.3,(.055,.018,.008)),(.55,(.17,.062,.024)),(.8,(.33,.15,.065))],14,10,.6,.006,Roughness=.62);sm=mat('aseed',Base_Color=(.20,.075,.018),Roughness=.12,Coat_Weight=.8);out=[]
    for k in range(3):
        r=random.Random(k);root=[]
        for i in range(8):
            a=i/8*math.tau+(r.random()-.5)*.13;l=.155*(.82+.3*r.random());op=.5+.5*r.random();V=[];F=[];n,w=26,18
            for j in range(n+1):
                t=j/n;h=math.sin(math.pi*min(1,t**.7*.97+.03))**.75
                for q in range(w+1):
                    b=(q/w-.5)*2*(math.pi-.42*op*math.sin(math.pi*t)**.6);x=.02+t*l;V.append((x,math.sin(b)*.026*h*(1+.25*op),-math.cos(b)*.036*h+.022*t**3+.004*fb((t*7,b*2,i+k*9))))
            for j in range(n):
                for q in range(w): z=j*(w+1)+q;F.append((z,z+1,z+w+2,z+w+1))
            o=mesh('pod',V,F,m);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.006;x.offset=-1;o.rotation_euler[2]=a;root.append(o)
            if r.random()<.85: s=ball('aseed',lambda p,_a,_t:Vector((p.x*.029,p.y*.0135,p.z*.017)),sm,20,14);s.location=(math.cos(a)*l*.52,math.sin(a)*l*.52,.010);s.rotation_euler[2]=a;root.append(s)
        h=ball('hub',lambda p,_a,_t:p*.026,m,16,12);root.append(h);out.append(join(root,'anise'))
    return out
def join(objs,name):
    """Bake modifiers and merge into one library mesh."""
    dg=bpy.context.evaluated_depsgraph_get();import bmesh;bm=bmesh.new();mats=[]
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world if o.parent else Matrix.LocRotScale(o.location,o.rotation_euler,o.scale));base=len(mats);mp=[]
        for z in me.materials:
            if z not in mats: mats.append(z)
            mp.append(mats.index(z))
        for p in me.polygons: p.material_index=mp[p.material_index] if mp else 0
        bm.from_mesh(me)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();me.shade_smooth()
    for z in mats: me.materials.append(z)
    for o in objs: bpy.data.objects.remove(o)
    return lib_only(link(bpy.data.objects.new(name,me)))
def cardamom():
    m=vary(noisy('card',[(.3,(.17,.21,.055)),(.6,(.36,.40,.14)),(.85,(.55,.55,.27))],7,8,.25,.004,(6,6,.6),Roughness=.62),.14)
    return lib_only(ball('card',lambda p,a,t:Vector((p.x*.036*(1+.10*math.cos(3*a)),p.y*.036*(1+.10*math.cos(3*a)),p.z*.078))*(1+.028*math.cos(a*21)*math.sin(t))+Vector((0,0,.018*max(0,p.z)**12)),m,126,36))
def threads(k=5):
    m=vary(mat('saff',Base_Color=(.40,.018,.004),Roughness=.45,Coat_Weight=.15),.35);o=[]
    for i in range(k):
        r=random.Random(i);l=.17+.06*r.random();p=[(0,0,0)]
        for j in range(4): q=p[-1];p.append((q[0]+l/4,q[1]+(r.random()-.5)*.05,q[2]+(r.random()-.5)*.035))
        t,P=tube('saff',p[::-1],.0062,m,6,.3)
        o.append(lib_only(t))
    return o
def heap(name,cols,rad,h,m=None,seed=0,rough=1.,grain=9000,gs=.0055):
    """Ground spice: displaced mound with thousands of loose grains."""
    r=random.Random(seed);m=noisy(name,cols,26,12,.9,.02,Roughness=rough,Subsurface_Weight=.05,Subsurface_Scale=.01)
    def H(x,y):
        d=math.hypot(x,y)/rad;return h*max(0,1-d)**1.15*(1+.16*fb((x*3/rad,y*3/rad,seed)))+.022*rad*fb((x*11/rad,y*11/rad,seed+4),5)*(1-d*d)
    V=[(0,0,H(0,0))];F=[];A,Q=180,110
    for j in range(1,Q+1):
        q=j/Q*rad
        for i in range(A): a=i/A*math.tau;x,y=q*math.cos(a),q*math.sin(a);V.append((x,y,H(x,y)-(.02 if j==Q else 0)))
    for i in range(A): F.append((0,1+i,1+(i+1)%A))
    for j in range(Q-1):
        for i in range(A): b=1+j*A;F.append((b+i,b+A+i,b+A+(i+1)%A,b+(i+1)%A))
    o=mesh(name,V,F,m);V=[];F=[]
    for g in range(grain):
        q=rad*math.sqrt(r.random())*.995;a=r.random()*6.283;x,y=q*math.cos(a),q*math.sin(a);z=H(x,y);s=gs*(.4+r.random()**3*1.8);b=len(V);V+=[(x+(r.random()-.5)*s*2,y+(r.random()-.5)*s*2,z+(r.random()-.2)*s*2) for _ in range(5)];F+=[(b,b+1,b+2),(b,b+2,b+3),(b+1,b+3,b+4),(b,b+3,b+4)]
    mesh(name+'g',V,F,m,False).parent=o;return o
# --- nuts, dates, sweets, tea
def pistachio():
    sh=noisy('shell',[(.3,(.42,.27,.13)),(.6,(.66,.49,.29)),(.85,(.78,.63,.42))],9,8,.2,.004,(1,1,.5),Roughness=.42);nut=noisy('nut',[(.34,(.13,.03,.05)),(.45,(.26,.20,.05)),(.6,(.34,.42,.06))],8,9,.4,.005,Roughness=.55);o=[]
    for k in range(3):
        op=(.09,.14,.2)[k];hs=[]
        for s in(1,-1):
            V=[];F=[];U,W=40,24
            for j in range(W+1):
                t=j/W*math.pi
                for i in range(U+1): a=i/U*math.pi;V.append((math.sin(t)*math.cos(a)*.056,s*math.sin(t)*math.sin(a)*.052,math.cos(t)*.092*(1+.06*(math.cos(t)>0)*math.sin(t))))
            for j in range(W):
                for i in range(U): q=j*(U+1)+i;F.append((q,q+1,q+U+2,q+U+1) if s<0 else (q+U+1,q+U+2,q+1,q))
            h=mesh('sh',V,F,sh);x=h.modifiers.new('s','SOLIDIFY');x.thickness=.0065;x.offset=0;h.location=(0,0,-.088);c=Matrix.Translation((0,0,-.088));h.data.transform(Matrix.Translation((0,0,.088)));h.rotation_euler=(-s*op,0,0);hs.append(h)
        hs.append(ball('nut',lambda p,a,t:Vector((p.x*.042,p.y*.044,p.z*.076))*(1+.09*fb(p*2.6+Vector((k,0,0)))),nut,36,24));o.append(join(hs,'pist'))
    return o
def dates(n=4):
    m=vary(noisy('date',[(.28,(.022,.006,.003)),(.5,(.085,.024,.008)),(.75,(.20,.068,.018))],5,10,.35,.012,Roughness=.30,Subsurface_Weight=.15,Subsurface_Scale=.05,Coat_Weight=.45,Coat_Roughness=.22),.14);cp=mat('cap',Base_Color=(.42,.27,.12),Roughness=.85);o=[]
    for k in range(n):
        def f(p,a,t):
            w=0
            for z in(0,1,2): w-=.075*max(0,1-abs(fb((math.cos(a)*1.5+k*7+z*3,math.sin(a)*1.5,p.z*.75+z),2))*7)
            return Vector((p.x*.125,p.y*.118,p.z*.205))*(1+(w+.05*fb(p*2.2+Vector((k,1,1))))*math.sin(t)**.6)
        b=ball('date',f,m,150,90);c=lathe('cap',[(.0001,.198),(.03,.203),(.038,.194),(.034,.186)],cp,18);o.append(join([b,c],'date'))
    return o
def walnut_crumb(name='crumb',cols=None,n=5):
    m=vary(noisy(name,cols or [(.3,(.07,.085,.018)),(.6,(.17,.20,.045)),(.85,(.33,.31,.11))],22,8,.4,.004,Roughness=.7),.2);o=[]
    for k in range(n):
        o.append(lib_only(ball(name,lambda p,a,t:Vector((p.x*.03,p.y*.022,p.z*.018))*(1+.75*fb(p*1.7+Vector((k*5,0,0)),2)),m,12,8)))
    return o
def baklava(crumb,seed=0):
    """Forty thin separate sheets, a nut layer, syrup on top."""
    r=random.Random(seed);ph=vary(noisy('phyllo',[(.25,(.24,.075,.010)),(.5,(.50,.20,.032)),(.8,(.72,.38,.09))],5,9,.3,.008,Roughness=.42,Coat_Weight=.22,Coat_Roughness=.3,Subsurface_Weight=.12,Subsurface_Scale=.03),.09)
    root=link(bpy.data.objects.new('bak',None));z=0;S0=.27
    def sheet(z,amp,sz):
        V=[];F=[];n=26;sd=r.random()*99
        for i in range(n+1):
            for j in range(n+1):
                x,y=(i/n*2-1)*sz,(j/n*2-1)*sz;e=max(abs(x),abs(y))/sz;V.append((x*(1+.022*fb((y*9,sd,0))),y*(1+.022*fb((x*9,sd,5))),z+amp*fb((x*7,y*7,sd))+(.006*fb((x*22,y*22,sd)) if e>.93 else 0)-.008*max(0,e-.85)/.15))
        for i in range(n):
            for j in range(n): q=i*(n+1)+j;F.append((q,q+n+1,q+n+2,q+1))
        o=mesh('ph',V,F,ph);x=o.modifiers.new('s','SOLIDIFY');x.thickness=.0035;o.parent=root
    for i in range(16): sheet(z,.003,S0*(1-.015*r.random()));z+=.0082
    for i in range(520):
        e=r.random()<.55;a,b=(r.random()*2-1)*S0*.99,(r.choice((-1,1))*S0*(.95+.045*r.random()) if e else (r.random()*2-1)*S0);p=(a,b) if r.random()<.5 else (b,a);inst(crumb[i%len(crumb)],(*p,z+.008+r.random()*.062),rr(r),.62+.5*r.random(),root)
    z+=.082
    for i in range(20): sheet(z,.0042+.0006*i,S0*(1-.02*r.random()));z+=.0082
    for i in range(330):
        q=.17*r.random()**.6;a=r.random()*6.28;inst(crumb[i%len(crumb)],(q*math.cos(a),q*math.sin(a),z+.006+(1-q/.17)*.035*r.random()),rr(r),.35+.45*r.random(),root)
    return root
def teaglass():
    g=mat('tglass',Base_Color=(1,1,1),Roughness=0.,IOR=1.5,Transmission_Weight=1.);out=curve([(.215,0),(.255,.03),(.262,.10),(.245,.24),(.198,.46),(.192,.60),(.225,.78),(.268,.93)],10);inn=curve([(.256,.93),(.213,.78),(.180,.60),(.186,.46),(.229,.25),(.238,.13),(.20,.09)],10);root=link(bpy.data.objects.new('tea',None))
    a=lathe('tg',[(.0001,.02),(.19,.012)]+out+[(.264,.937)]+inn+[(.0001,.085)],g,140);t=mat('tea',Base_Color=(1,1,1),Roughness=0.,IOR=1.34,Transmission_Weight=1.);v=N(t,'ShaderNodeVolumeAbsorption',Density=7.);v.inputs[0].default_value=(.90,.27,.012,1);L(t,v.outputs[0],next(n for n in t.node_tree.nodes if n.type=='OUTPUT_MATERIAL').inputs['Volume'])
    f=[p for p in inn if p[1]<.80][::-1];b=lathe('tl',[(.0001,.083)]+[(r+.003,z-.001) for r,z in f]+[(f[-1][0]*.95,f[-1][1]-.01),(.0001,f[-1][1]-.011)],t,140)
    gd=mat('gold',Base_Color=(.83,.52,.16),Metallic=1.,Roughness=.2);rim=lathe('rim',[(.2635,.895),(.2668,.905),(.2705,.93),(.2685,.930),(.262,.90)],gd,140)
    po=mat('porc',Base_Color=(.80,.76,.68),Roughness=.18,Coat_Weight=.6);s=lathe('sauc',curve([(.0001,-.045),(.28,-.04),(.30,-.07),(.33,-.07),(.36,-.035),(.52,.0),(.58,.035)],8)+[(.584,.042),(.576,.046)]+curve([(.52,.018),(.36,-.012),(.30,-.022),(.0001,-.012)],8),po,140);r2=lathe('srim',[(.56,.0365),(.586,.041),(.583,.0485),(.555,.0405)],gd,140)
    for o in(a,b,rim,s,r2): o.parent=root
    return root

def pomhalf(src):
    """Cut a scanned pomegranate open and fill it with packed seeds."""
    import bmesh
    rnd=random.Random(5);bm=bmesh.new();bm.from_mesh(src.data);bb=[v.co for v in bm.verts];c=sum(bb,Vector())/len(bb);bmesh.ops.translate(bm,verts=bm.verts,vec=-c)
    g=bm.verts[:]+bm.edges[:]+bm.faces[:];bmesh.ops.bisect_plane(bm,geom=g,plane_co=(0,0,0),plane_no=(0,-1,0),clear_outer=True)
    edge=[v.co.copy() for v in bm.verts if abs(v.co.y)<1e-5];me=bpy.data.meshes.new('ph');bm.to_mesh(me);me.shade_smooth()
    for z in src.data.materials: me.materials.append(z)
    root=link(bpy.data.objects.new('half',None));o=link(bpy.data.objects.new('ph',me));o.parent=root
    # outline radius by angle
    A=96;rad=[0]*A
    for v in edge: k=int((math.atan2(v.z,v.x)%math.tau)/math.tau*A)%A;rad[k]=max(rad[k],v.xz.length)
    lim=sorted(x for x in rad if x)[len([x for x in rad if x])//2]
    rad=[min(x or lim,lim*1.12) for x in rad];Rf=lambda a:rad[int((a%math.tau)/math.tau*A)%A]
    pith=noisy('pith',[(.3,(.62,.40,.17)),(.6,(.84,.68,.40)),(.85,(.92,.82,.60))],14,8,.5,.01,Roughness=.7,Subsurface_Weight=.3,Subsurface_Scale=.05)
    V=[(0,.05,0)];F=[];Q=14
    for j in range(1,Q+1):
        for i in range(A): q=j/Q;a=i/A*math.tau;d=Rf(a)*q*.995;V.append((d*math.cos(a),(.05*(1-max(0,q-.80)/.20) if q>.8 else .05)+.004*fb((q*9,i*.3,0)),d*math.sin(a)))
    for i in range(A): F.append((0,1+(i+1)%A,1+i))
    for j in range(Q-1):
        for i in range(A): b=1+j*A;F.append((b+i,b+(i+1)%A,b+A+(i+1)%A,b+A+i))
    mesh('pith',V,F,pith).parent=root
    ar=vary(mat('aril',Base_Color=(.60,.004,.018),Roughness=.07,IOR=1.38,Transmission_Weight=.32,Subsurface_Weight=.55,Subsurface_Scale=.05,Coat_Weight=.6,Coat_Roughness=.05),.07);B(ar).inputs['Subsurface Radius'].default_value=(1,.12,.1)
    ob=[lib_only(ball('aril',lambda p,a,t,k=k:Vector((p.x*.031*(1+.18*math.cos(3*a+k)),p.y*.029,p.z*.046*(1-.18*p.z)))*(1+.12*fb(p*1.2+Vector((k*3,0,0)),2)),ar,20,14)) for k in range(5)]
    pts=[]
    for _ in range(16000):
        a=rnd.random()*math.tau;q=math.sqrt(rnd.random());d=Rf(a)*.855*q
        if d<.05: continue
        sec=((a+.25)/math.tau*6)%1;wall=min(sec,1-sec)*math.tau/6*d
        if wall<.022: continue
        p=Vector((d*math.cos(a),d*math.sin(a)))
        if all((p-z).length> .0395 for z in pts): pts.append(p)
    for p in pts:
        out=Vector((p.x,-.35-.3*rnd.random(),p.y)).normalized();e=out.to_track_quat('Z','Y').to_euler();inst(rnd.choice(ob),(p.x,.012+.018*rnd.random(),p.y),e,.9+.25*rnd.random(),root)
    root['aril']=ob[0].name;return root,ob
def cloth(name,cx,cy,w,h,rot,seed,tint):
    m=surf(name,'rough_linen',.55,1,tint=tint,bump=.5);V=[];F=[];n,k=150,110;c,s=math.cos(rot),math.sin(rot)
    for j in range(k+1):
        for i in range(n+1):
            x,y=(i/n-.5)*w,(j/k-.5)*h;f=fb((x*.9+y*.5+seed,y*.35,seed),3);g=abs(math.sin(2.1*x+1.3*y+3*f+seed))**3;e=min(1,min(i,n-i)/9,min(j,k-j)/9);z=.012+.09*g*e+.05*max(0,f)*e+.012*fb((x*5,y*5,seed));X,Y=x+.05*fb((y*2,seed,1)),y+.05*fb((x*2,seed,7));V.append((cx+X*c-Y*s,cy+X*s+Y*c,max(.004,z)))
    for j in range(k):
        for i in range(n): q=j*(n+1)+i;F.append((q,q+1,q+n+2,q+n+1))
    return mesh(name,V,F,m)
def mintleaf():
    m=leafmat('mint',(.05,.17,.03),(.22,.34,.14),(.16,.32,.09),.5,7.)
    return [leafmesh(f'm{i}',.40,.135,m,.1+.12*i,.22,.014,i,34,14) for i in range(4)]
def mint(ls,loc,s=1,seed=0,n=5):
    r=random.Random(seed);root=link(bpy.data.objects.new('mint',None));st=bpy.data.materials.get('mstem') or mat('mstem',Base_Color=(.12,.25,.05),Roughness=.6)
    for b in range(n):
        a=b/n*6.28+r.random();P=[(0,0,.03),(math.cos(a)*.25,math.sin(a)*.25,.12+.1*r.random()),(math.cos(a)*.5,math.sin(a)*.5,.16+.25*r.random())];o,C=tube('st',P,.014,st);o.parent=root
        for k in range(5):
            p=C[min(len(C)-1,3+k*len(C)//5)]
            for q in(1,-1): d=Vector((math.cos(a+q*(1.35-.2*k)),math.sin(a+q*(1.35-.2*k)),.25+.12*k*r.random()));inst(r.choice(ls),p,d.to_track_quat('X','Z').to_euler(),(.95-.13*k)*(.8+.3*r.random()),root)
    root.location=loc;root.scale=(s,)*3;return root

def bright(o,v,sat=1):
    for m in o.data.materials:
        b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');i=b.inputs['Base Color'];src=i.links[0].from_socket;h=N(m,'ShaderNodeHueSaturation');h.inputs['Value'].default_value=v;h.inputs['Saturation'].default_value=sat;L(m,src,h.inputs['Color']);L(m,h.outputs[0],i)
