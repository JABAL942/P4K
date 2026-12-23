import bpy,sys,math,os
from mathutils import Vector
A=dict(x.split('=',1) for x in sys.argv[1:]);g=lambda k,d:type(d)(A.get(k,d))
W,H,SPP=g('w',800),g('h',450),g('spp',24);tall=A.get('mode')=='tall'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SPP;S.cycles.use_denoising=True;S.cycles.max_bounces=8;S.cycles.caustics_reflective=False;S.cycles.caustics_refractive=False;S.cycles.sample_clamp_indirect=4
S.render.threads_mode='FIXED';S.render.threads=g('t',2);S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=g('ev',.2)+.15
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.010,.003,.003,1);w.node_tree.nodes['Background'].inputs[1].default_value=1
def mat(n,c,r=.4,m=0,tr=0,em=0,coat=0,ior=1.5):
    M=bpy.data.materials.new(n);M.use_nodes=True;b=M.node_tree.nodes['Principled BSDF'];i=b.inputs
    i['Base Color'].default_value=(*c,1);i['Roughness'].default_value=r;i['Metallic'].default_value=m;i['Transmission Weight'].default_value=tr;i['IOR'].default_value=ior;i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.04
    if em:i['Emission Color'].default_value=(*c,1);i['Emission Strength'].default_value=em
    return M
def marble(n,base,vein,deep,sc=1.1,r=.12):
    M=mat(n,base,r,coat=.6);t=M.node_tree;L=t.links.new;N=t.nodes.new;tc=N('ShaderNodeTexCoord');b=t.nodes['Principled BSDF']
    a=N('ShaderNodeTexNoise');a.inputs['Scale'].default_value=sc;a.inputs['Detail'].default_value=9;a.inputs['Distortion'].default_value=2.6;L(tc.outputs['Object'],a.inputs['Vector'])
    rp=N('ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].position=.40;e[0].color=(*deep,1);e[1].position=.62;e[1].color=(*base,1);L(a.outputs[0],rp.inputs[0])
    v=N('ShaderNodeTexNoise');v.inputs['Scale'].default_value=sc*.42;v.inputs['Detail'].default_value=7;v.inputs['Distortion'].default_value=1.3;v.inputs['Roughness'].default_value=.52;mp=N('ShaderNodeMapping');mp.inputs['Location'].default_value=(4,2,7);L(tc.outputs['Object'],mp.inputs[0]);L(mp.outputs[0],v.inputs['Vector'])
    r2=N('ShaderNodeValToRGB');q=r2.color_ramp.elements;q[0].position=.4925;q[0].color=(0,0,0,1);q[1].position=.5075;q[1].color=(0,0,0,1);x=q.new(.5);x.color=(1,1,1,1);L(v.outputs[0],r2.inputs[0])
    fd=N('ShaderNodeMath');fd.operation='MULTIPLY';fd.use_clamp=True;ms=N('ShaderNodeMapRange');ms.inputs[1].default_value=.42;ms.inputs[2].default_value=.66;L(a.outputs[0],ms.inputs[0]);L(ms.outputs[0],fd.inputs[1]);mx=N('ShaderNodeMixRGB');mx.inputs[2].default_value=(*vein,1);L(r2.outputs[0],fd.inputs[0]);L(fd.outputs[0],mx.inputs[0]);L(rp.outputs[0],mx.inputs[1]);L(mx.outputs[0],b.inputs['Base Color']);return M
stone=marble('ox',(.105,.0055,.0075),(.62,.36,.26),(.026,.0015,.003),1.3);wall=marble('wall',(.060,.004,.006),(.20,.075,.055),(.014,.001,.002),.45,.48)
chrome=mat('ch',(.86,.85,.84),.09,1);brass=mat('br',(.92,.62,.30),.16,1);glass=mat('gl',(1,1,1),0,0,1,ior=1.46);bone=mat('bone',(.80,.70,.57),.36,coat=.25);lea=mat('lea',(.16,.007,.010),.32,coat=.35);black=mat('bk',(.01,.01,.011),.3,coat=.4)
def bump(M,sc,st,d=.01):
    t=M.node_tree;n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=4;b=t.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=st;b.inputs['Distance'].default_value=d;tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],n.inputs['Vector']);t.links.new(n.outputs[0],b.inputs['Height']);t.links.new(b.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
bump(lea,55,.25,.006);bump(bone,55,.2,.006)
def fin(o,m,b=0,sg=4,par=None):
    o.data.materials.append(m)
    if b:md=o.modifiers.new('b','BEVEL');md.width=b;md.segments=sg;md.limit_method='ANGLE'
    if o.type=='MESH':
        o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));md=o.modifiers.new('n','WEIGHTED_NORMAL') if b else None
    if par:o.parent=par
    return o
def box(x,y,z,sx,sy,sz,m,b=.01,rot=(0,0,0),par=None,sg=4):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=(sx,sy,sz);bpy.ops.object.transform_apply(location=False,rotation=False);o.location=(x,y,z);o.rotation_euler=rot;return fin(o,m,b,sg,par)
def lathe(pr,m,x=0,y=0,z=0,n=96,par=None):
    vs=[(r*math.cos(2*math.pi*k/n),r*math.sin(2*math.pi*k/n),h) for r,h in pr for k in range(n)];fs=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(len(pr)-1) for k in range(n)]
    me=bpy.data.meshes.new('l');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('l',me);S.collection.objects.link(o);o.location=(x,y,z);o=fin(o,m,0,0,par);md=o.modifiers.new('e','EDGE_SPLIT');md.split_angle=.6;return o
def tube(p,r,m,par=None,cyc=False):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=8;sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(p)-1);sp.use_cyclic_u=cyc
    for a,q in zip(sp.bezier_points,p):a.co=q;a.handle_left_type=a.handle_right_type='AUTO'
    cu.materials.append(m);o=bpy.data.objects.new('t',cu);S.collection.objects.link(o)
    if par:o.parent=par
    return o
RZ,TR,SW=.36,.92,7.4   # riser, tread, width
font=bpy.data.fonts.load(os.path.abspath(A.get('font','num.ttf')))
def text(s,x,y,z,size,m,ext=.012,rot=(math.pi/2,0,0)):
    c=bpy.data.curves.new('n','FONT');c.body=s;c.font=font;c.size=size;c.extrude=ext;c.bevel_depth=.004;c.bevel_resolution=2;c.align_x='CENTER';c.align_y='CENTER';c.materials.append(m);o=bpy.data.objects.new('n',c);S.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=rot;return o
glow=mat('glow',(1,.56,.28),.5,em=3.2);num=mat('num',(1,.60,.30),.3,em=1.25)
for i in range(7):
    y0=i*TR;zt=(i+1)*RZ;box(0,(y0+7*TR+3.4)/2,zt-RZ/2,SW,7*TR+3.4-y0,RZ,stone,.012)
    box(0,y0-.030,zt-.032,SW+.05,.13,.064,stone,.024,sg=6)       # nosing
    box(0,y0-.012,zt-.074,SW-.02,.018,.008,glow,0)               # light line tucked under each nosing
    None
YT=7*TR;ZT=7*RZ
# floor and wall with an arched doorway
floor=mat('fl',(.012,.003,.0035),.07,coat=1);box(0,-6,-.05,60,20,.1,floor,0)
def arch(hw,h,n=48):return [(-hw,0),(-hw,h)]+[(-hw*math.cos(math.pi*k/n),h+hw*math.sin(math.pi*k/n)) for k in range(1,n)]+[(hw,h),(hw,0)]
def extr(pts,hole,y,d,m):
    cu=bpy.data.curves.new('w','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=d/2
    for ps in [pts]+([hole] if hole else []):
        sp=cu.splines.new('POLY');sp.points.add(len(ps)-1);sp.use_cyclic_u=True
        for a,(x,z) in zip(sp.points,ps):a.co=(x,z,0,1)
    cu.materials.append(m);o=bpy.data.objects.new('w',cu);S.collection.objects.link(o);o.rotation_euler=(math.pi/2,0,0);o.location=(0,y,ZT);return o
D=arch(1.55,2.55);extr([(-15,-4),(-15,12),(15,12),(15,-4)],D,YT+2.7,.5,wall)
for k,(a,dy,m_) in enumerate(((.0,.27,brass),(.17,.24,stone),(.40,.20,stone),(.62,.16,brass))):
    hw=1.55+a;extr(arch(hw+(.05 if m_ is brass else .20),2.55),arch(hw,2.55),YT+2.7-dy,.16,m_)
lite=mat('door',(1,.40,.13),.9,em=2.6);lite.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.01,.004,.002,1);lite.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0;t=lite.node_tree;sx=t.nodes.new('ShaderNodeSeparateXYZ');tc=t.nodes.new('ShaderNodeTexCoord');mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=0;mr.inputs[2].default_value=3.9;mr.inputs[3].default_value=1.9;mr.inputs[4].default_value=.04;t.links.new(tc.outputs['Object'],sx.inputs[0]);t.links.new(sx.outputs[1],mr.inputs[0]);t.links.new(mr.outputs[0],t.nodes['Principled BSDF'].inputs['Emission Strength']);extr(arch(1.6,2.6),None,YT+3.5,.02,lite)
# barber poles
def pole(x,y,z,h=2.5,r=.20):
    lathe([(0,0),(r*1.9,0),(r*1.9,.05),(r*1.55,.09),(r*1.5,.16),(r*1.2,.20),(r*1.2,.26),(r*1.4,.30),(r*1.4,.36),(r*1.08,.40),(0,.40)],chrome,x,y,z)
    lathe([(0,.40+h),(r*1.08,.40+h),(r*1.4,.44+h),(r*1.4,.50+h),(r*1.2,.54+h),(r*1.05,.62+h),(r*.7,.72+h),(r*.25,.78+h),(0,.79+h)],chrome,x,y,z)
    M=mat('pole',(1,1,1),.35,em=1);t=M.node_tree;L=t.links.new;N=t.nodes.new;tc=N('ShaderNodeTexCoord');sp=N('ShaderNodeSeparateXYZ');L(tc.outputs['Object'],sp.inputs[0]);at=N('ShaderNodeMath');at.operation='ARCTAN2';L(sp.outputs[1],at.inputs[0]);L(sp.outputs[0],at.inputs[1])
    a1=N('ShaderNodeMath');a1.operation='MULTIPLY';a1.inputs[1].default_value=1/(2*math.pi);L(at.outputs[0],a1.inputs[0]);a2=N('ShaderNodeMath');a2.operation='MULTIPLY_ADD';a2.inputs[1].default_value=.95;L(sp.outputs[2],a2.inputs[0]);L(a1.outputs[0],a2.inputs[2]);fr=N('ShaderNodeMath');fr.operation='FRACT';fr2=N('ShaderNodeMath');fr2.operation='MULTIPLY';fr2.inputs[1].default_value=1;L(a2.outputs[0],fr2.inputs[0]);L(fr2.outputs[0],fr.inputs[0])
    rp=N('ShaderNodeValToRGB');rp.color_ramp.interpolation='CONSTANT';e=rp.color_ramp.elements;e[0].position=0;e[0].color=(.42,.004,.008,1);e[1].position=.28;e[1].color=(1,.86,.70,1)
    for p,c_ in((.5,(.012,.035,.16)),(.78,(1,.86,.70))):q=e.new(p);q.color=(*c_,1)
    L(fr.outputs[0],rp.inputs[0]);b=t.nodes['Principled BSDF'];L(rp.outputs[0],b.inputs['Base Color']);L(rp.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.85
    lathe([(r*.80,.40),(r*.80,.40+h)],M,x,y,z);lathe([(r,.40),(r,.40+h),(r*.95,.40+h),(r*.95,.40)],glass,x,y,z).visible_shadow=False
import random
from mathutils import Matrix,Euler
for sx_ in(-1,1):pole(sx_*2.75,YT+1.5,ZT)
# barber chair
ch=bpy.data.objects.new('chair',None);S.collection.objects.link(ch);ch.location=(0,YT+1.15,ZT);ch.rotation_euler=(0,0,math.radians(g('turn',-24)));ch.scale=(1.18,)*3;P=dict(par=ch)
lathe([(0,0),(.40,0),(.40,.025),(.36,.05),(.20,.085),(.12,.13),(.10,.20),(.10,.40),(.13,.42),(.13,.46),(0,.46)],chrome,**P)
for k in range(3):lathe([(.103,.22+.05*k),(.112,.225+.05*k),(.112,.24+.05*k),(.103,.245+.05*k)],brass,**P)
box(0,0,.485,.50,.50,.05,chrome,.02,**P);box(0,-.02,.585,.58,.60,.15,lea,.062,sg=8,**P);box(0,-.02,.513,.60,.62,.02,brass,.008,**P)
bk=bpy.data.objects.new('bk',None);S.collection.objects.link(bk);bk.parent=ch;bk.location=(0,.27,.62);bk.rotation_euler=(math.radians(-14),0,0);Q=dict(par=bk)
box(0,.055,.36,.60,.05,.74,chrome,.022,**Q);box(0,0,.36,.55,.12,.70,lea,.055,sg=8,**Q)
for k in range(4):box(-.195+.13*k,-.052,.36,.112,.05,.62,lea,.024,sg=6,**Q)       # channel tufting
for k in range(4):box(-.195+.13*k,-.26,.645,.112,.5,.05,lea,.024,sg=6,**P) if 0 else None
for s_ in(-.11,.11):tube([(s_,.03,.70),(s_,.03,.92)],.012,chrome,**Q)
box(0,-.01,.90,.34,.11,.16,lea,.05,sg=8,**Q);box(0,.05,.90,.30,.02,.12,chrome,.01,**Q)
for s_ in(-1,1):
    x=s_*.355;box(x,-.02,.83,.085,.50,.06,lea,.028,sg=8,**P);box(x,-.02,.795,.075,.52,.02,chrome,.009,**P)
    tube([(x,-.24,.79),(x,-.27,.66),(x,-.16,.54),(s_*.27,-.06,.50)],.020,chrome,**P);tube([(x,.20,.79),(x,.24,.68),(s_*.30,.20,.56)],.018,chrome,**P);lathe([(0,0),(.045,0),(.045,.012),(.02,.02),(0,.02)],brass,x,-.27,.80,48,ch).rotation_euler=(math.pi/2,0,0)
for s_ in(-.17,.17):tube([(s_,-.24,.50),(s_,-.40,.42),(s_,-.52,.20),(s_,-.66,.15)],.018,chrome,**P)
box(0,-.66,.155,.46,.20,.03,chrome,.012,rot=(math.radians(18),0,0),**P)
for k in range(5):box(0,-.72+.032*k,.153+.0104*k+.018,.40,.012,.01,black,.004,rot=(math.radians(18),0,0),**P)
tube([(.10,.0,.44),(.34,.06,.40),(.50,.10,.44)],.013,chrome,**P);lathe([(0,-.03),(.024,-.03),(.03,0),(.024,.03),(0,.03)],black,.51,.10,.445,32,ch)
def area(loc,tg,sx,sy,c,p):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.color=c;l.energy=p;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
area((-5.5,YT-3.0,ZT+4.5),(0,YT+1,ZT+.7),1.2,3.5,(1,.80,.62),420);area((5.5,YT-1.5,ZT+3.2),(0,YT+1.1,ZT+.8),.8,3,(.70,.80,1),190);area((0,YT-2.2,ZT+7),(0,YT-1.2,0),5,1.6,(1,.74,.55),330)
area((-7,-5,5),(0,2,1),2,5,(1,.62,.45),260)
wc=bpy.data.collections.new('nw')
for q in S.objects:
    if q.type=='CURVE' and q.data.materials and q.data.materials[0]==wall:wc.objects.link(q)
for q in wc.collection_objects:q.light_linking.link_state='EXCLUDE'
for q in S.objects:
    if q.type=='LIGHT':q.light_linking.receiver_collection=wc
def spot(loc,tg,c,p,a):
    l=bpy.data.lights.new('s','SPOT');l.energy=p;l.color=c;l.spot_size=math.radians(a);l.spot_blend=1;l.shadow_soft_size=.25;q=bpy.data.objects.new('s',l);S.collection.objects.link(q);q.location=loc;q.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
for x in(-4.6,4.6):spot((x,YT+1.5,ZT+.05),(x*1.02,YT+2.6,ZT+7),(1,.58,.34),520,70)
spot((0,YT+3.2,ZT+3.6),(0,YT-.5,ZT-.2),(1,.62,.34),900,95)

def ss(a,b,x):
    x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)
# ---- one small still life per step
steel=mat('steel',(.86,.86,.86),.24,1);gold=brass
horn=mat('horn',(.10,.030,.012),.18,coat=.8);bump(horn,7,.1);bris=mat('bris',(.74,.62,.46),.6);towel=mat('towel',(.80,.74,.66),.95);bump(towel,150,1,.02);amber=mat('amber',(1,.40,.08),.02,0,1,ior=1.46);hairm=mat('hair',(.16,.055,.02),.35)
def grp(i,x,y,rz=0,sc=1):
    e=bpy.data.objects.new('g',None);S.collection.objects.link(e);e.location=(x*1.08+.06,(i-1)*TR+y,i*RZ);e.rotation_euler=(0,0,math.radians(rz));e.scale=(sc*1.32,)*3;return e
def put(o,par,loc=(0,0,0),rot=(0,0,0)):o.parent=par;o.location=loc;o.rotation_euler=rot;return o
def bx(par,x,y,z,a,b_,c_,m,bv=.004,rot=(0,0,0)):return box(x,y,z,a,b_,c_,m,bv,rot,par)
# 1 comb, scissors and the cut hair
E_=.022
def blade(sg,z0):
    """tip at +x, cutting edge near y=0, pivot at the origin; sg mirrors the pair"""
    root=bpy.data.objects.new('B',None);S.collection.objects.link(root);vs=[];fs=[];n=70;L_=2.35
    for i in range(n+1):
        u=i/n;x=-.16+u*(L_+.16);w_=(.215*(1-u)**.62+.012)*(1-.10*math.sin(u*3.14))*(.40+.60*ss(0,.24,u));ed=-E_+.004*u;th=.050*(1-u)**.55+.006
        k=.34   # hollow-ground bevel meets the flat here
        vs+=[(x,ed,0),(x,ed+w_,0),(x,ed+w_*.985,th*.62),(x,ed+w_*.80,th),(x,ed+w_*k,th*.93),(x,ed+w_*k*.92,th*.80)]
    m_=6
    for i in range(n):
        for j in range(m_):a=i*m_+j;c_=i*m_+(j+1)%m_;fs.append((a,c_,c_+m_,a+m_))
    fs+=[tuple(range(m_)),tuple(range(n*m_+m_-1,n*m_-1,-1))];me=bpy.data.meshes.new('b');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('b',me);S.collection.objects.link(o);o.data.materials.append(steel);o.parent=root;o.data.polygons.foreach_set('use_smooth',[True]*len(fs));md=o.modifiers.new('v','BEVEL');md.width=.0035;md.segments=2;md.limit_method='ANGLE';md.angle_limit=.35;o.modifiers.new('n','WEIGHTED_NORMAL')
    def sweep(pts,m):  # x,y,half-width,half-thickness,z
        P=[]
        for i in range(len(pts)-1):
            q=[pts[max(0,i-1)],pts[i],pts[i+1],pts[min(len(pts)-1,i+2)]]
            for k in range(12):
                t=k/12;P.append([.5*((2*b_)+(c_-a_)*t+(2*a_-5*b_+4*c_-d_)*t*t+(3*b_-a_-3*c_+d_)*t**3) for a_,b_,c_,d_ in zip(*q)])
        P.append(list(pts[-1]));N=28;v=[];f=[]
        for i,a in enumerate(P):
            n_=P[min(i+1,len(P)-1)];q=P[max(i-1,0)];d=Vector((n_[0]-q[0],n_[1]-q[1],0)).normalized();s_=Vector((-d.y,d.x,0))
            for k in range(N):
                t=2*math.pi*k/N;c1,s1=math.cos(t),math.sin(t);e=.62;v.append((a[0]+s_.x*a[2]*math.copysign(abs(c1)**e,c1),a[1]+s_.y*a[2]*math.copysign(abs(c1)**e,c1),a[4]+a[3]*math.copysign(abs(s1)**.85,s1)))
        for i in range(len(P)-1):
            for k in range(N):f.append((i*N+k,i*N+(k+1)%N,(i+1)*N+(k+1)%N,(i+1)*N+k))
        f+=[tuple(range(N))[::-1],tuple(range((len(P)-1)*N,len(P)*N))]
        me=bpy.data.meshes.new('s');me.from_pydata(v,[],f);o=bpy.data.objects.new('s',me);S.collection.objects.link(o);o.data.materials.append(m);o.data.polygons.foreach_set('use_smooth',[True]*len(f));o.parent=root;return o
    sweep([(.10,.075,.098,.027,.027),(-.05,.055,.105,.028,.028),(-.22,-.02,.088,.032,.030),(-.55,-.115,.056,.036,.030),(-1.0,-.20,.046,.036,.028),(-1.32,-.245,.045,.034,.028)],steel)
    bpy.ops.mesh.primitive_torus_add(major_radius=.235,minor_radius=.044,major_segments=96,minor_segments=24);o=bpy.context.object;o.data.materials.append(steel);o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));o.location=(-1.55,-.335,.028);o.scale=(1.12,.95,.85);o.parent=root
    bpy.ops.mesh.primitive_torus_add(major_radius=.200,minor_radius=.020,major_segments=96,minor_segments=16);o=bpy.context.object;o.data.materials.append(gold);o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));o.location=(-1.55,-.335,.028);o.scale=(1.12,.95,1.5);o.parent=root
    if sg<0:sweep([(-1.78,-.40,.040,.028,.028),(-1.92,-.47,.030,.022,.028),(-2.06,-.47,.026,.018,.028),(-2.18,-.40,.024,.017,.028)],steel)
    root.scale=(1,sg,1 if z0>0 else -1);return root

e=grp(1,.30,.24,14,.16);h_=bpy.data.objects.new('h',None);S.collection.objects.link(h_);h_.parent=e;h_.location=(0,0,.12);h_.rotation_euler=(0,0,math.pi)
A_=blade(1,.001);B_=blade(-1,-.001);A_.parent=B_.parent=h_;A_.rotation_euler.z=.16;B_.rotation_euler.z=-.16;lathe([(0,.060),(.034,.066),(.060,.066),(.074,.074),(.074,.084),(.066,.092),(0,.090)],brass,par=h_)
e=grp(1,.62,.42,-24);bx(e,0,0,.012,.40,.026,.016,horn);[bx(e,-.19+.0095*k,-.034,.010,.0036 if k<20 else .0056,.055,.008,horn,.001) for k in range(0,41)]
def hr(e,pts,r=.0022):
    o=tube([Vector(q) for q in pts],r,hairm,e);return o
e=grp(1,-.16,.20,30);hr(e,[(.11*(1-.09*k)*math.cos(k*.62),.11*(1-.09*k)*math.sin(k*.62),.004+.012*abs(math.sin(k*.9))) for k in range(10)])
# 2 brush and bowl
e=grp(2,.20,.34);lathe(  [(0,0),(.075,0),(.082,.008),(.05,.022),(.055,.03),(.115,.07),(.140,.125),(.143,.135),(.132,.135),(.105,.078),(0,.055)],chrome,par=e)
foam=mat('foam',(.95,.92,.88),.7);bump(foam,16,1,.05);lathe([(.128,.112),(.10,.142),(.05,.165),(0,.172)],foam,par=e)
e=grp(2,.52,.28);lathe([(0,0),(.043,0),(.048,.01),(.036,.035),(.030,.07),(.040,.105),(.043,.12),(.040,.126),(0,.126)],horn,par=e);lathe([(.041,.118),(.045,.122),(.045,.132),(.039,.136)],brass,par=e)
rnd=random.Random(3);bv=[]
for k in range(240):
    a=k*2.4;r=.036*math.sqrt(k/240);hr(e,[(r*math.cos(a),r*math.sin(a),.128),(r*1.25*math.cos(a),r*1.25*math.sin(a),.185),(r*1.75*math.cos(a),r*1.75*math.sin(a),.245-2.2*r*r*6)],.0016).data.materials[0]=bris
# 3 open razor
e=grp(3,.34,.24,10);b_=bpy.data.objects.new('b',None);S.collection.objects.link(b_);b_.parent=e;b_.location=(-.02,0,.038);b_.rotation_euler=(math.radians(-82),0,math.radians(10))
def plate(par,ps,th,m,bv=.003):
    n=len(ps);me=bpy.data.meshes.new('p');me.from_pydata([(x,y,-th/2) for x,y in ps]+[(x,y,th/2) for x,y in ps],[],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]);o=bpy.data.objects.new('p',me);S.collection.objects.link(o);return fin(o,m,bv,3,par)
plate(b_,[(-.36,-.035),(-.10,-.035),(-.085,-.018),(-.02,-.012),(.03,-.010),(.03,.010),(-.02,.014),(-.08,.034),(-.34,.036),(-.365,.02)],.012,steel)
for z_ in(-.011,.011):plate(b_,[(-.01,-.018),(.10,-.055),(.24,-.105),(.36,-.165),(.375,-.145),(.27,-.075),(.13,-.018),(.01,.018),(-.012,.012)],.008,bone)
lathe([(0,-.019),(.008,-.019),(.008,.019),(0,.019)],brass,.012,0,0,24,b_)
# 4 lollipops for the kids
for k,(x,y,m,l) in enumerate(((.20,.30,(.60,.01,.02),.20),(.33,.40,(1,.62,.10),.26),(.45,.26,(.03,.10,.42),.17))):
    e=grp(4,x,y);lathe([(0,0),(.030,0),(.030,.05),(.026,.055),(0,.055)],brass,par=e);lathe([(.0055,.05),(.0055,.05+l)],bone,par=e);cd=mat('cd%d'%k,m,.03,0,.72,coat=1);bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=.056);o=bpy.context.object;fin(o,cd);put(o,e,(0,0,.09+l));cr_=[(.057*math.cos(a)*(1.0),.012*math.sin(3*a),.09+l+.057*math.sin(a)) for a in [2*math.pi*j/24 for j in range(24)]];tube([Vector(q) for q in cr_],.0035,bone,e,True)
# 5 hot towels and a bottle
def roll(par,x,y,z,r=.058,l=.24):
    pts=[]
    for k in range(80):
        a=k*.32;q=.010+r*k/80;pts.append((q*math.cos(a),q*math.sin(a)))
    cu=bpy.data.curves.new('r','CURVE');cu.dimensions='2D';cu.extrude=l/2;cu.bevel_depth=.0052;cu.bevel_resolution=2;sp=cu.splines.new('POLY');sp.points.add(79)
    for a,q in zip(sp.points,pts):a.co=(*q,0,1)
    cu.materials.append(towel);o=bpy.data.objects.new('r',cu);S.collection.objects.link(o);put(o,par,(x,y,z),(math.pi/2,0,math.radians(-18)))
e=grp(5,.18,.30);roll(e,0,0,.064);roll(e,.135,.01,.064);roll(e,.068,.005,.172)
e=grp(5,.52,.34);lathe([(0,0),(.056,0),(.060,.006),(.060,.17),(.054,.19),(.024,.205),(.022,.235),(0,.235)],amber,par=e).visible_shadow=False;lathe([(0,.006),(.053,.006),(.053,.13),(0,.13)],mat('oil',(.75,.22,.03),.02,0,1,ior=1.4),par=e);lathe([(.026,.225),(.026,.27),(.012,.275),(.012,.31),(0,.31)],brass,par=e);tube([Vector((0,0,.30)),Vector((-.02,-.03,.312)),Vector((-.03,-.07,.300))],.007,brass,e)
# 6 clippers
e=grp(6,.36,.30,-26);b_=bpy.data.objects.new('b',None);S.collection.objects.link(b_);b_.parent=e;b_.location=(0,0,.045);bx(b_,0,0,0,.30,.085,.062,black,.026);bx(b_,.02,0,.030,.20,.062,.012,brass,.005);bx(b_,-.172,0,-.004,.05,.080,.040,chrome,.008);bx(b_,-.204,0,-.018,.030,.092,.007,steel,.002);bx(b_,-.200,0,-.009,.026,.080,.006,steel,.002)
for k in range(22):bx(b_,-.224,-.043+.0041*k,-.018,.016,.0022,.005,steel,.0005)
bx(b_,-.06,.050,.004,.09,.008,.014,chrome,.004);lathe([(0,0),(.012,0),(.012,.006),(0,.006)],mat('led',(1,.1,.03),.3,em=6),.09,0,.036,24,b_)
tube([Vector((.15,0,0)),Vector((.28,.03,-.02)),Vector((.40,.14,-.038)),Vector((.62,.12,-.038)),Vector((.9,.30,-.038))],.007,black,b_)
# ---- the climb
def key(i,s=1):
    y=(i-1)*TR;z=i*RZ;return (.06+.12*s,y-1.50,z+.66),((-.13,y+.17,z-.03) if not tall else (.17,y+.16,z-.30)),(36 if not tall else 34),(Vector((.30,y+.24,z+.03)))
K=[(0,(0,-4.9,.85) if not tall else (0,-7.4,1.15),(0,6.6,3.0) if not tall else (0,6.6,2.3),34 if not tall else 36,Vector((0,YT+1,ZT)))]
for i in range(1,7):a=key(i,1 if i%2 else -1);K.append((.10+.115*(i-1),)+a)
K+=[(.77,(-.95,YT-2.9,ZT+1.12) if not tall else (-.6,YT-4.3,ZT+1.35),(-.62,YT+1.15,ZT+.86) if not tall else (0,YT+1.15,ZT+.45),36,Vector((0,YT+1.0,ZT+.8))),(1,(-.55,YT-2.35,ZT+.98) if not tall else (-.25,YT-3.1,ZT+1.15),(-.70,YT+1.15,ZT+.80) if not tall else (0,YT+1.15,ZT+.42),36,Vector((0,YT+.9,ZT+.8)))]
def swing(p):   # the chair turns to face you
    x=max(0,min(1,(p-.72)/.24));return math.radians(-20+184*(1-x*x*x*(x*(6*x-15)+10)))
def at(p):
    k=max(j for j in range(len(K)) if K[j][0]<=p+1e-9);k=min(k,len(K)-2);a,b=K[k],K[k+1];t=(p-a[0])/(b[0]-a[0])
    def v(j):
        q=K[max(0,min(len(K)-1,j))];return [*q[1],*q[2],q[3],*q[4]],q[0]
    (p0,t0),(p1,t1),(p2,t2),(p3,t3)=v(k-1),v(k),v(k+1),v(k+2);h=t2-t1;o=[]
    for a_,b_,c_,d_ in zip(p0,p1,p2,p3):
        m1=(c_-a_)/(t2-t0)*h if t2>t0 else 0;m2=(d_-b_)/(t3-t1)*h if t3>t1 else 0
        if k==0:m1=0
        o.append((2*t**3-3*t*t+1)*b_+(t**3-2*t*t+t)*m1*.55+(-2*t**3+3*t*t)*c_+(t**3-t*t)*m2*.55)
    return o
for q in S.objects:
    if q.type=='LIGHT' and q.data.type=='AREA':q.visible_glossy=False;q.data.energy*=.55
spot((-1.6,YT-1.2,ZT+3.6),(.2,YT/2,ZT/2),(1,.80,.62),70,120)
kl=bpy.data.lights.new('k','SPOT');kl.spot_size=.62;kl.spot_blend=1;kl.shadow_soft_size=.16;kl.energy=150;kl.color=(1,.84,.68);ko=bpy.data.objects.new('k',kl);S.collection.objects.link(ko);ko.visible_camera=False
r2=bpy.data.lights.new('k','AREA');r2.size=.35;r2.energy=7;r2.color=(.66,.78,1);r2o=bpy.data.objects.new('k',r2);S.collection.objects.link(r2o);r2o.visible_camera=False
c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);S.collection.objects.link(o);S.camera=o;c.clip_start=.02;c.sensor_fit='HORIZONTAL' if not tall else 'VERTICAL';c.dof.use_dof=True
N=g('n',2)
for f in eval(A.get('f','[0]')):
    fn=os.path.abspath(f"{A['out']}/{A.get('mode','wide')}{f:03d}.png")
    if os.path.exists(fn):continue
    q=at(f/(N-1));ch.rotation_euler.z=swing(f/(N-1));cam=Vector(q[:3]);tg=Vector(q[3:6]);foc=Vector(q[7:10]);o.location=cam;o.rotation_euler=(tg-cam).to_track_quat('-Z','Y').to_euler();c.lens=q[6];c.dof.focus_distance=max(.4,(cam-foc).length);c.dof.aperture_fstop=5.6
    m=Vector((foc.x,foc.y,foc.z));ko.location=m+Vector((-.75,.15,1.5));ko.rotation_euler=(m-ko.location).to_track_quat('-Z','Y').to_euler();r2o.location=m+Vector((1.3,.2,.7));r2o.rotation_euler=(m-r2o.location).to_track_quat('-Z','Y').to_euler()
    S.render.filepath=fn;bpy.ops.render.render(write_still=True);print('F',f,flush=True)
