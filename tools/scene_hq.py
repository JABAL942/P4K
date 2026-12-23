import bpy,sys,math,random,os,numpy as np
from mathutils import Vector
from shapely.geometry import Point,Polygon,LineString,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
a=dict(x.split('=') for x in sys.argv[1:])
W,H,SPP=int(a.get('w',800)),int(a.get('h',450)),int(a.get('spp',24))
mode=a.get('mode','wide');out=a.get('out','t');matte='matte' in a
N=int(a.get('n',100));frames=eval(a.get('f','[0]'))
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles
C.samples=SPP;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.adaptive_threshold=.03
C.max_bounces=9;C.transmission_bounces=8;C.glossy_bounces=5;C.diffuse_bounces=2;C.caustics_reflective=C.caustics_refractive=False;C.sample_clamp_indirect=6
S.render.use_persistent_data=True;S.render.threads_mode='FIXED';S.render.threads=int(a.get('t',4))
S.render.resolution_x,S.render.resolution_y=W,H
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Punchy'
S.view_settings.exposure=.3
random.seed(7)
def mat(n,col=(0,0,0),rough=.3,metal=0,trans=0,em=None,es=0,ior=1.45,coat=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    I=b.inputs;I['Base Color'].default_value=(*col,1);I['Roughness'].default_value=rough;I['Metallic'].default_value=metal
    I['Transmission Weight'].default_value=trans;I['IOR'].default_value=ior;I['Coat Weight'].default_value=coat
    if em:I['Emission Color'].default_value=(*em,1);I['Emission Strength'].default_value=es
    return m
def bump(m,scale,st,detail=4,dist=.02,stretch=None):
    t=m.node_tree;n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.noise_dimensions='4D'
    c=t.nodes.new('ShaderNodeTexCoord');mp=t.nodes.new('ShaderNodeMapping');t.links.new(c.outputs['Object'],mp.inputs[0]);t.links.new(mp.outputs[0],n.inputs['Vector'])
    if stretch:mp.inputs['Scale'].default_value=stretch
    b=t.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=st;b.inputs['Distance'].default_value=dist
    t.links.new(n.outputs[0],b.inputs['Height']);t.links.new(b.outputs[0],t.nodes['Principled BSDF'].inputs['Normal']);return n
gold=mat('gold',(.86,.52,.22),.2,1);bump(gold,9,.12,6,.02)
goldr=mat('goldr',(.8,.47,.2),.34,1);bump(goldr,60,.25,3,.004)
black=mat('black',(.006,.007,.011),.08,0,coat=1)
glass=mat('glass',(.10,.22,.95),.02,0,1,ior=1.5)
clay=mat('clay',(.012,.03,.16),.12,0,coat=1)
hose=mat('hose',(.01,.018,.07),.5);bump(hose,120,.6,2,.01)
def add(me,m,smooth=True):
    o=bpy.data.objects.new(me.name,me);S.collection.objects.link(o)
    if m:me.materials.append(m)
    if smooth and hasattr(me,'polygons'):me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def lathe(name,prof,m,seg=96,flute=0,amp=0,rng=None,sub=0):
    # smooth sample profile
    v=[];f=[];n=len(prof)
    for i,(r,z) in enumerate(prof):
        for j in range(seg):
            t=2*math.pi*j/seg;rr=r
            if flute and (rng is None or rng[0]<z<rng[1]):
                w=math.sin(math.pi*(z-rng[0])/(rng[1]-rng[0]))**.5 if rng else 1
                rr=r*(1-amp*w*abs(math.sin(flute*t/2+ (z*3 if flute>12 else 0))))
            v.append((rr*math.cos(t),rr*math.sin(t),z))
    for i in range(n-1):
        for j in range(seg):f.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();return add(me,m)
def cr(pts,k=8):
    p=[pts[0]]+pts+[pts[-1]];o=[]
    for i in range(1,len(p)-2):
        for s in range(k):
            t=s/k;o.append(tuple(.5*(2*p[i][d]+(p[i+1][d]-p[i-1][d])*t+(2*p[i-1][d]-5*p[i][d]+4*p[i+1][d]-p[i+2][d])*t*t+(3*p[i][d]-p[i-1][d]-3*p[i+1][d]+p[i+2][d])*t**3) for d in range(len(p[0]))))
    return o+[tuple(pts[-1])]
def flat(name,geom,m,ext,bev,y,parent=None):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=ext;cu.bevel_depth=bev;cu.bevel_resolution=1
    gs=geom.geoms if hasattr(geom,'geoms') else [geom]
    for g in gs:
        if g.geom_type!='Polygon' or g.area<2e-4:continue
        for ring in [g.exterior,*g.interiors]:
            c=list(ring.coords)[:-1]
            if len(c)<3:continue
            sp=cu.splines.new('POLY');sp.points.add(len(c)-1);sp.use_cyclic_u=True
            for i,(x,z) in enumerate(c):sp.points[i].co=(x,z,0,1)
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(m);o.rotation_euler=(math.pi/2,0,0);o.location=(0,y,MZ);return o
# ---------- moon
MZ=2.32;R=2.0
crescent=Point(0,0).buffer(R,96).difference(Point(.62,.26).buffer(1.56,96))
crescent=max(crescent.geoms,key=lambda g:g.area) if hasattr(crescent,'geoms') else crescent
rim=crescent.difference(crescent.buffer(-.055,24))
rim2=crescent.buffer(-.085,24).difference(crescent.buffer(-.1,24))
g=.34;w=.0125;L=[]
sq=lambda r,t:Polygon([(r*math.cos(t+k*math.pi/2),r*math.sin(t+k*math.pi/2)) for k in range(4)])
for i in range(-7,8):
    for j in range(-7,8):
        c=(i*g,j*g)
        st=unary_union([sq(g/2,0),sq(g/2,math.pi/4)]);L.append(affinity.translate(st.boundary.buffer(w,join_style=2),*c))
        inn=unary_union([sq(g*.24,0),sq(g*.24,math.pi/4)]);L.append(affinity.translate(inn.boundary.buffer(w*.7,join_style=2),*c))
        for k in range(8):
            t=k*math.pi/4;L.append(affinity.translate(LineString([(g*.24*math.cos(t),g*.24*math.sin(t)),(g*.5*math.cos(t),g*.5*math.sin(t))]).buffer(w*.6),*c))
        d=(c[0]+g/2,c[1]+g/2);L.append(affinity.translate(unary_union([sq(g*.17,0),sq(g*.17,math.pi/4)]).boundary.buffer(w*.8,join_style=2),*d))
lat=affinity.rotate(unary_union(L),12,origin=(0,0)).intersection(crescent.buffer(-.045,24)).simplify(.0008)
moon=[flat('rim',rim,gold,.17,.014,0),flat('rim2',rim2,gold,.02,.006,-.13),flat('lat',lat,gold,.018,.0045,-.12),flat('latb',affinity.rotate(lat,0),goldr,.012,.003,.13)]
glow=mat('glow',(0,0,0),1);t=glow.node_tree;nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=3.2;nz.inputs['Detail'].default_value=9;nz.inputs['Distortion'].default_value=1.4
rp=t.nodes.new('ShaderNodeValToRGB');rp.color_ramp.elements[0].color=(.62,.10,.008,1);rp.color_ramp.elements[1].color=(1,.40,.075,1);rp.color_ramp.elements[0].position=.32;rp.color_ramp.elements[1].position=.68
tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],nz.inputs['Vector']);t.links.new(nz.outputs[0],rp.inputs[0]);bs=t.nodes['Principled BSDF'];t.links.new(rp.outputs[0],bs.inputs['Emission Color']);mx=t.nodes.new('ShaderNodeMath');mx.operation='MULTIPLY_ADD';sp_=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(tc.outputs['Object'],sp_.inputs[0]);mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1.7;mr.inputs[2].default_value=1.9;mr.inputs[3].default_value=1.5;mr.inputs[4].default_value=.16
t.links.new(sp_.outputs[1],mr.inputs[0]);t.links.new(mr.outputs[0],bs.inputs['Emission Strength'])
moon.append(flat('plate',crescent.buffer(-.03),glow,.004,0,.02))
# star
s4=Polygon([(( .30 if k%2==0 else .042)*math.cos(k*math.pi/4)*(1 if k%4 else .62),(.30 if k%2==0 else .042)*math.sin(k*math.pi/4)*(1 if True else 1)) for k in range(8)])
moon.append(flat('star',affinity.translate(s4,1.08,.98),gold,.02,.012,0))
# ---------- plinth
HX=.62
lathe('pl1',cr([(0,.10),(2.35,.10),(2.42,.08),(2.42,-.3)],1),black,160);lathe('pl1g',[(2.424,.086),(2.436,.08),(2.436,.05),(2.424,.044)],gold,160)
P2=lathe('pl2',[(0,.34),(.62,.34),(.65,.32),(.65,.1)],black,128);P2g=lathe('pl2g',[(.652,.328),(.664,.322),(.664,.29),(.652,.284)],gold,128)
# ---------- hookah
hk=[]
base=cr([(0,.0),(.30,.0),(.36,.03),(.41,.12),(.415,.24),(.35,.42),(.22,.60),(.135,.74),(.115,.88),(.13,.94)],8)
hk.append(lathe('base',base,glass,240,20,.075,(.05,.72)))
inner=[(max(0,r-.03),z+.025) for r,z in base];hk.append(lathe('liq',[(r*.98,z) for r,z in inner if z<.36]+[(0,.36)],mat('liq',(.05,.12,.8),.0,0,1,ior=1.33),96))
hk.append(lathe('ring0',cr([(.31,-.005),(.37,.0),(.385,.02),(.37,.045),(.33,.04)],4),gold))
stem=cr([(.13,.90),(.16,.92),(.165,.97),(.12,1.0),(.075,1.04),(.07,1.08),(.12,1.14),(.145,1.22),(.12,1.30),(.06,1.36),(.052,1.42),(.085,1.45),(.085,1.47),(.05,1.5),(.042,1.6),(.05,1.68),(.09,1.74),(.10,1.80),(.075,1.87),(.045,1.92),(.042,2.0),(.07,2.03),(.07,2.05),(.045,2.08),(.045,2.16)],7)
hk.append(lathe('stem',stem,gold,128,12,.10,(1.08,1.36)))
hk.append(lathe('tray',cr([(.05,2.13),(.18,2.125),(.29,2.14),(.33,2.17),(.337,2.175),(.33,2.18),(.28,2.155),(.18,2.14),(.05,2.15)],5),gold,128))
hk.append(lathe('bowl',cr([(.05,2.15),(.065,2.2),(.06,2.24),(.10,2.29),(.155,2.35),(.165,2.41),(.155,2.425),(.14,2.41),(.0,2.40)],6),clay,128,16,.05,(2.25,2.42)))
hk.append(lathe('bowlg',[(.168,2.405),(.176,2.413),(.17,2.427),(.158,2.43)],gold))
coal=mat('coal',(.02,.015,.014),.95);t=coal.node_tree;nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=24;nz.inputs['Detail'].default_value=9;nz.inputs['Roughness'].default_value=.7
rp=t.nodes.new('ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].position=.49;e[0].color=(0.02,0.002,0,1);e[1].position=.74;e[1].color=(1,.22,.02,1);x=e.new(.6);x.color=(.9,.03,.002,1)
tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],nz.inputs['Vector']);t.links.new(nz.outputs[0],rp.inputs[0]);b=t.nodes['Principled BSDF'];t.links.new(rp.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=1.5
ash=t.nodes.new('ShaderNodeValToRGB');ash.color_ramp.elements[0].position=.42;ash.color_ramp.elements[0].color=(.16,.15,.145,1);ash.color_ramp.elements[1].position=.52;ash.color_ramp.elements[1].color=(.02,.015,.013,1);t.links.new(nz.outputs[0],ash.inputs[0]);t.links.new(ash.outputs[0],b.inputs['Base Color'])
bm=t.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.7;bm.inputs['Distance'].default_value=.02;t.links.new(nz.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs[0],b.inputs['Normal'])
for (x,y,z,r) in [(-.065,-.03,2.455,.3),(.06,-.05,2.455,1.1),(.01,.07,2.455,.7),(.0,-.01,2.53,1.9)]:
    bpy.ops.mesh.primitive_cube_add(size=.092,location=(x,y,z),rotation=(random.uniform(-.12,.12),random.uniform(-.12,.12),r));o=bpy.context.object
    o.data.materials.append(coal);md=o.modifiers.new('b','BEVEL');md.width=.012;md.segments=3;hk.append(o)
# hose + port
def tube(name,pts,r,m,rad=None):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=6;q=cr(pts,14);sp=cu.splines.new('POLY');sp.points.add(len(q)-1)
    for i,p in enumerate(q):
        sp.points[i].co=(*p,1)
        if rad:sp.points[i].radius=rad(i/len(q))
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(m);hk.append(o);return o
tube('port',[(.10,-.02,1.22),(.2,-.05,1.27),(.27,-.07,1.32)],.026,gold)
tube('hose',[(.27,-.07,1.32),(.42,-.13,1.40),(.62,-.25,1.22),(.70,-.38,.75),(.66,-.55,.12),(.60,-.8,-.19),(.35,-1.05,-.205),(-.1,-1.15,-.205),(-.55,-1.08,-.205)],.024,hose)
tube('mouth',[(-.55,-1.08,-.205),(-.75,-1.02,-.20),(-1.0,-.92,-.19)],.021,gold,lambda t:1.5-.8*t+.5*math.sin(t*9)**2*(1-t))
for o in hk:o.location=Vector(o.location)+Vector((HX,-.62,.345))
for o in (P2,P2g):o.location=(HX,-.62,0)
# ---------- water
bpy.ops.mesh.primitive_plane_add(size=300);wat=bpy.context.object
wm=mat('water',(.001,.002,.006),.035);wn=bump(wm,1.5,.13,3,.06,(1,1.7,1));wat.data.materials.append(wm)
# ---------- lanterns
lg=mat('lg',(0,0,0),1,em=(1,.30,.05),es=9);lan=[]
for i in range(70):
    y=6+44*random.random()**.7;x=random.uniform(-1,1)*(3+y*.75)
    if i>200:y=random.uniform(-4.2,-2);x=random.choice([-1,1])*random.uniform(2.7,4.2)
    s=random.uniform(.5,.8)
    for prof,m in (([(0,.05),(.05,.05),(.062,.09),(.06,.2),(.045,.23)],lg),([(.0,.0),(.075,.0),(.08,.03),(.06,.05)],gold),([(.066,.225),(.05,.25),(.012,.29),(0,.31)],gold)):
        o=lathe('ln',prof,m,20);o.location=(x,y,0);o.scale=(s,s,s);lan.append(o)
# ---------- light
Wd=bpy.data.worlds.new('w');S.world=Wd;Wd.use_nodes=True;t=Wd.node_tree;bg=t.nodes['Background'];tc=t.nodes.new('ShaderNodeTexCoord');sx=t.nodes.new('ShaderNodeSeparateXYZ');rp=t.nodes.new('ShaderNodeValToRGB')
t.links.new(tc.outputs['Generated'],sx.inputs[0]);t.links.new(sx.outputs[2],rp.inputs[0]);t.links.new(rp.outputs[0],bg.inputs[0]);e=rp.color_ramp.elements
e[0].position=0;e[0].color=(.006,.017,.085,1);e[1].position=.55;e[1].color=(.0004,.0005,.002,1);x=e.new(.16);x.color=(.0016,.004,.022,1)
dry=bpy.data.collections.new('dry')
for o in S.collection.objects:
    if o!=wat:dry.objects.link(o)
def area(loc,tgt,sx_,sy,col,p,link=True):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size,l.size_y=sx_,sy;l.color=col;l.energy=p;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False
    if link:o.light_linking.receiver_collection=dry
area((-4.5,-5,5),(0,0,2),1.2,5,(1,.80,.6),330)
area((5,-2.5,3.2),(0,0,2),.8,5,(.32,.48,1),420)
area((0,3,7),(0,0,2),5,.8,(.45,.6,1),320)
area((2.2,-6,1.2),(.4,0,1.6),.5,2.5,(1,.72,.45),70)
# ---------- camera
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;cam.sensor_fit='AUTO';cam.dof.use_dof=True;cam.clip_start=.01
# t, pos, target, lens, fstop
K={'wide':[(0,(-1.1,-11.2,1.15),(-.0,0,1.95),44,1.2),(.18,(.9,-8.4,1.0),(.15,0,1.95),44,1.1),(.42,(1.9,-3.1,2.75),(.60,-.62,2.62),46,1.0),(.56,(1.15,-2.35,2.95),(.35,-.5,2.66),44,1.0),(.74,(-.55,-2.7,2.3),(-1.2,0,2.0),40,1.2),(.90,(-1.22,-1.0,1.74),(-1.26,0,1.705),38,1.6),(1,(-1.26,-.44,1.705),(-1.26,0,1.705),36,2.5)],
 'tall':[(0,(-1.0,-13.6,1.2),(.12,0,1.75),52,1.2),(.18,(.9,-11,1.0),(.15,0,1.85),52,1.1),(.42,(1.9,-4.2,2.75),(.62,-.62,2.45),50,1.0),(.56,(1.15,-3.1,2.95),(.66,-.6,2.5),46,1.0),(.74,(-.55,-3.4,2.3),(-1.0,0,1.9),44,1.2),(.90,(-1.22,-1.15,1.74),(-1.26,0,1.705),40,1.6),(1,(-1.26,-.62,1.705),(-1.26,0,1.705),36,2.5)]}[mode]
def lerpk(u):
    ts=[k[0] for k in K];rows=np.array([[*k[1],*k[2],k[3],k[4]] for k in K]);n=len(ts);i=max(0,min(n-2,np.searchsorted(ts,u,'right')-1));h=ts[i+1]-ts[i];s=(u-ts[i])/h
    m=lambda j:np.zeros(8) if j in(0,) else ((rows[j]-rows[j-1])/(ts[j]-ts[j-1]) if j==n-1 else .5*((rows[j]-rows[j-1])/(ts[j]-ts[j-1])+(rows[j+1]-rows[j])/(ts[j+1]-ts[j])))
    return (2*s**3-3*s*s+1)*rows[i]+(s**3-2*s*s+s)*h*m(i)+(-2*s**3+3*s*s)*rows[i+1]+(s**3-s*s)*h*m(i+1)
if matte:
    S.render.film_transparent=True;wat.hide_render=True
    for o in lan:o.hide_render=True
    ho=mat('ho',(0,0,0),1);S.view_layers[0].material_override=ho;C.samples=12;C.use_denoising=False
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
else:
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB'
for f in frames:
    fn=f"{out}/{mode}{'_m' if matte else ''}_{f:03d}.png"
    if os.path.exists(fn):continue
    u=f/(N-1);v=lerpk(u);co.location=v[:3];co.rotation_euler=(Vector(v[3:6])-Vector(v[:3])).to_track_quat('-Z','Y').to_euler();cam.lens=v[6]
    cam.dof.aperture_fstop=max(.4,v[7]);foc=Vector((HX,-.62,2.6)) if .25<u<.66 else Vector((HX*.6,-.3,2));d0=(Vector((.4,-.4,2))-Vector(v[:3])).length;d1=(Vector((HX,-.62,2.6))-Vector(v[:3])).length;d2=max(.2,abs(v[1])-.13)
    sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
    q=sm(.15,.4,u);r=sm(.56,.74,u);cam.dof.focus_distance=(d0*(1-q)+d1*q)*(1-r)+d2*r
    wn.inputs['W'].default_value=u*3
    if 'hq' in a and not matte:C.samples=20 if u<.34 else 12
    S.render.filepath=os.path.abspath(fn);bpy.ops.render.render(write_still=True)
