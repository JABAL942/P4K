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

import random
from mathutils import Matrix,noise
def ss(a,b,x):
    x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)
steel=mat('steel',(.80,.80,.80),.13,1);b=steel.node_tree.nodes['Principled BSDF'];b.inputs['Anisotropic'].default_value=.55
gold=mat('gold',(.95,.58,.24),.14,1);hairm=mat('hair',(.16,.055,.02),.32,coat=.6)
inner=mat('edge',(.92,.92,.92),.05,1)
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
rig=bpy.data.objects.new('rig',None);S.collection.objects.link(rig)
A_=blade(1,.001);B_=blade(-1,-.001);A_.parent=B_.parent=rig;A_.location.z=.001;B_.location.z=-.001
lathe([(0,.060),(.030,.060),(.034,.066),(.060,.066),(.074,.074),(.074,.084),(.066,.092),(.020,.094),(.016,.088),(0,.088)],gold,par=rig,n=96)
lathe([(0,-.092),(.06,-.092),(.07,-.08),(.07,-.05),(0,-.05)],gold,par=rig)

HS=[]
def strand(pts,r=.0085):
    cu=bpy.data.curves.new('h','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=5;sp=cu.splines.new('NURBS');sp.points.add(len(pts)-1);sp.use_endpoint_u=True;sp.order_u=4
    for i,(a,q) in enumerate(zip(sp.points,pts)):a.co=(*q,1)
    HS.append(cu);cu.materials.append(hairm);o=bpy.data.objects.new('h',cu);S.collection.objects.link(o);return o
def area(loc,tg,sx,sy,c,p_):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.color=c;l.energy=p_;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
area((.6,2.6,3.4),(.8,0,0),6.5,1.5,(1,.90,.80),150);area((.6,-3.2,2.2),(.8,0,0),6,.7,(1,.24,.12),130);area((-3.8,.8,2.6),(.6,0,0),1.0,3.5,(1,.74,.50),110);area((5.2,.5,2.6),(1,0,0),.9,3.5,(.62,.76,1),120);area((-1.4,-.5,-3.0),(0,0,0),1.4,4,(1,.56,.30),260);area((1.8,-.6,6.8),(1,0,0),2.6,.45,(1,.95,.9),50)
back=mat('back',(.030,.002,.003),.75);bk_=box(0,0,-7,40,24,.1,back,0)
l=bpy.data.lights.new('s','SPOT');l.energy=1500;l.color=(1,.16,.08);l.spot_size=1.3;l.spot_blend=1;o=bpy.data.objects.new('s',l);S.collection.objects.link(o);o.location=(-.6,-.6,-2.2);o.rotation_euler=(Vector((-.6,.6,-7))-o.location).to_track_quat('-Z','Y').to_euler()

c=bpy.data.cameras.new('c');CO=bpy.data.objects.new('c',c);S.collection.objects.link(CO);S.camera=CO
MT=g('matte',0)
if MT:S.render.film_transparent=True;S.cycles.samples=6;S.cycles.use_denoising=False;S.cycles.max_bounces=0;bpy.data.objects.remove(bk_)
def pose(p):
    for cu in HS:bpy.data.curves.remove(cu)
    HS.clear()
    # snip: slow open hang, quick close through the hair, soft release
    th=math.radians(20)*(1-ss(.08,.50,p))+math.radians(.15)
    A_.rotation_euler.z=th;B_.rotation_euler.z=-th
    XH=1.45                                   # where along the blades the hair sits
    rig.location=(XH+2.4*(1-ss(-.35,.42,p))*.55+1.9*ss(.62,1.0,p),0,0);rig.rotation_euler=(math.radians(-14),math.radians(9),math.pi+math.radians(-7+5*p))
    cut=ss(.49,.50,p);fall=max(0,(p-.50)/.5)
    def wav(y):return .045*math.sin(y*1.3+.6)+.015*math.sin(y*3.1)
    HX=0
    if fall<=0:strand([(HX+wav(y),y,.0) for y in [3-.15*i for i in range(41)]])
    else:
        rc=.10*math.exp(-6*fall)*math.sin(26*fall)+.06*fall
        strand([(HX+wav(y)+rc*(3-y)**2*.10,y+.05*min(1,4*fall)*(1-y/3),0) for y in [3-.12*i for i in range(26)]])
        # the cut length drops, turning and curling as it goes
        pts=[];x=y=0;a=-math.pi/2;curl=2.6*ss(0,.55,fall)
        for i in range(34):
            pts.append((x,y,.10*fall*math.sin(i*.25)));k=curl*(.25+1.35*(i/34));a+=k*.09+.04*math.cos(i*.4)*(1-fall);x+=.09*math.cos(a);y+=.09*math.sin(a)
        cx=sum(q[0] for q in pts)/34;cy=sum(q[1] for q in pts)/34;M_=Matrix.Rotation(-1.5*fall-.9*fall*fall,4,'Z')@Matrix.Rotation(.8*fall,4,'Y')
        dy=-.10*min(1,5*fall)-2.0*fall**1.5;dx=.22*math.sin(3.2*fall);strand([tuple(M_@Vector((q[0]-cx,q[1]-cy,q[2]))+Vector((cx+dx+wav(0),cy+dy,.35*fall))) for q in pts])
    o=CO
    z_=ss(-.1,.5,p);fz=ss(.52,1,p);cam=Vector((.35+.05*p,-1.5+.9*z_-.9*fz,8.6-3.7*z_+.5*fz));tg=Vector((1.25-.95*z_-.2*fz,.05-1.25*fz,0))
    if tall:z_=ss(-.1,.5,p);fz=ss(.52,1,p);cam=Vector((.25,-1.2+.8*z_-.9*fz,12.2-4.0*z_+.5*fz));tg=Vector((1.02-.80*z_-.1*fz,.0-1.3*fz,0))
    o.location=cam;Zc=(cam-tg).normalized();Xc=Vector((0,1,0)).cross(Zc).normalized();Yc=Zc.cross(Xc);o.rotation_euler=Matrix((Xc,Yc,Zc)).transposed().to_euler();c.lens=g('lens',50);c.dof.use_dof=True;c.dof.focus_distance=(cam-Vector((.2,0,.03))).length;c.dof.aperture_fstop=1.6;c.sensor_fit='HORIZONTAL' if not tall else 'VERTICAL'

N=g('n',2)
for f in eval(A.get('f','[0]')):
    fn=os.path.abspath(f"{A['out']}/{A.get('mode','wide')}{'m' if MT else ''}{f:03d}.png")
    if os.path.exists(fn):continue
    pose(f/(N-1));S.render.filepath=fn;bpy.ops.render.render(write_still=True);print('F',f,flush=True)
