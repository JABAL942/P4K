import bpy,sys,math,os
from mathutils import Vector
A=dict(x.split('=',1) for x in sys.argv[1:]);g=lambda k,d:type(d)(A.get(k,d))
W,H,SPP=g('w',800),g('h',450),g('spp',24);tall=A.get('mode')=='tall'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SPP;S.cycles.use_denoising=True;S.cycles.max_bounces=8;S.cycles.caustics_reflective=False;S.cycles.caustics_refractive=False;S.cycles.sample_clamp_indirect=4
S.render.threads_mode='FIXED';S.render.threads=g('t',2);S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=g('ev',.2)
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
stone=marble('ox',(.17,.010,.012),(.72,.44,.34),(.050,.003,.005),1.3);wall=marble('wall',(.060,.004,.006),(.20,.075,.055),(.014,.001,.002),.45,.48)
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
glow=mat('glow',(1,.56,.28),.5,em=3.2);num=mat('num',(1,.70,.42),.3,em=1.5)
for i in range(7):
    y0=i*TR;zt=(i+1)*RZ;box(0,(y0+7*TR+3.4)/2,zt-RZ/2,SW,7*TR+3.4-y0,RZ,stone,.012)
    box(0,y0-.030,zt-.032,SW+.05,.13,.064,stone,.024,sg=6)       # nosing
    box(0,y0-.012,zt-.074,SW-.02,.018,.008,glow,0)               # light line tucked under each nosing
    text(str(i+1),0,y0-.006,zt-.215,.24,num)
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
c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);S.collection.objects.link(o);S.camera=o
cam=eval(A.get('cam','(0,-4.9,.85)'));tg=Vector(eval(A.get('tgt','(0,6.6,3.0)')));o.location=cam;o.rotation_euler=(tg-Vector(cam)).to_track_quat('-Z','Y').to_euler();c.lens=g('lens',34);c.clip_start=.02;c.sensor_fit='HORIZONTAL' if not tall else 'VERTICAL'
S.render.filepath=os.path.abspath(A['out']);bpy.ops.render.render(write_still=True)
