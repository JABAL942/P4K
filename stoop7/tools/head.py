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

def area(loc,tg,sx,sy,c,p_):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.color=c;l.energy=p_;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
back=mat('back',(.030,.002,.003),.75);bk_=box(0,0,-7,40,24,.1,back,0)
l=bpy.data.lights.new('s','SPOT');l.energy=1500;l.color=(1,.16,.08);l.spot_size=1.3;l.spot_blend=1;o=bpy.data.objects.new('s',l);S.collection.objects.link(o);o.location=(-.6,-.6,-2.2);o.rotation_euler=(Vector((-.6,.6,-7))-o.location).to_track_quat('-Z','Y').to_euler()


import numpy as np
RG=np.random.default_rng(7)
C=np.array([-.45,-3.55,-.75]);AX=np.array([2.42,3.05,2.95])
skin=mat('skin',(.34,.150,.080),.46);bump(skin,38,.12,.02)
b=skin.node_tree.nodes['Principled BSDF'];b.inputs['Subsurface Weight'].default_value=.12;b.inputs['Subsurface Radius'].default_value=(.3,.1,.05)
def scalp(th,ph):
    x=np.sin(th)*np.cos(ph);y=np.cos(th);z=np.sin(th)*np.sin(ph);k=1-.16*np.clip(-y-.05,0,1)**1.2;bk=1+.05*np.clip(z,0,1)*np.exp(-((y-.05)/.45)**2)
    return np.stack([C[0]+AX[0]*x*k,C[1]+AX[1]*y,C[2]+AX[2]*z*k*bk],-1)
def grid(P,m):
    nu,nv=P.shape[:2];f=[(i*nv+j,i*nv+(j+1)%nv,(i+1)*nv+(j+1)%nv,(i+1)*nv+j) for i in range(nu-1) for j in range(nv)]
    me=bpy.data.meshes.new('g');me.from_pydata([tuple(q) for q in P.reshape(-1,3)],[],f);o=bpy.data.objects.new('g',me);S.collection.objects.link(o);me.materials.append(m);me.polygons.foreach_set('use_smooth',[True]*len(f));return o
def UV(a,b_,nu,nv):return np.meshgrid(np.linspace(a,b_,nu),np.linspace(0,2*math.pi,nv,endpoint=False),indexing='ij')
u,v=UV(1e-3,math.pi*.93,90,140);HD=grid(scalp(u,v),skin)
u,v=UV(0,1,50,100);r=1.42+.10*(1-u)**2+np.clip(u-.55,0,1)**1.6;grid(np.stack([C[0]+r*np.cos(v)*1.02,C[1]-1.35-3.3*u,C[2]+.25+r*np.sin(v)*.98],-1),skin)
cape=mat('cape',(.020,.004,.005),.42,coat=.25);strip=mat('strip',(.78,.72,.64),.8)
u,v=UV(0,1,10,100);r=1.60+.05*np.sin(u*math.pi);grid(np.stack([C[0]+r*np.cos(v),C[1]-3.42-.34*u,C[2]+.25+r*np.sin(v)*.98],-1),strip)
u,v=UV(0,1,80,360);r=1.58+5.6*u**.92+.10*u*np.sin(v*17+3*u)+.06*u*np.sin(v*29);grid(np.stack([C[0]+r*np.cos(v)*1.12,C[1]-3.60-2.1*u**1.55-3.2*np.clip(u-.62,0,1)**1.3,C[2]+.25+r*np.sin(v)*.62],-1),cape)
for s_ in(-1,1):
    e=bpy.data.objects.new('ear',None);S.collection.objects.link(e);e.location=(C[0]+s_*2.40,C[1]-.30,C[2]+.10);e.rotation_euler=(math.radians(-8),math.radians(s_*28),math.radians(-s_*9))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1);o=bpy.context.object;o.data.materials.append(skin);o.scale=(.13,.74,.42);o.location=(s_*.10,0,0);o.parent=e;o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
    tube([Vector((s_*.02,-.72,.02)),Vector((s_*.16,-.45,.28)),Vector((s_*.26,.10,.44)),Vector((s_*.27,.55,.30)),Vector((s_*.18,.78,.0)),Vector((s_*.06,.62,-.26))],.085,skin,e)
hm=bpy.data.materials.new('hairp');hm.use_nodes=True;t=hm.node_tree;t.nodes.clear();ou=t.nodes.new('ShaderNodeOutputMaterial');h=t.nodes.new('ShaderNodeBsdfHairPrincipled');h.parametrization='MELANIN'
for q in h.inputs:
    d_={'Melanin':.74,'Melanin Redness':.62,'Roughness':.26,'Radial Roughness':.42,'Random Color':.35,'Random Roughness':.2}
    if q.name in d_:q.default_value=d_[q.name]
t.links.new(h.outputs[0],ou.inputs[0])
S.cycles_curves.shape='RIBBONS'
def curves(P,r0,taper=.45):
    n,k,_=P.shape;cu=bpy.data.hair_curves.new('H');cu.add_curves([k]*n);cu.points.foreach_set('position',P.astype(np.float32).ravel());cu.points.foreach_set('radius',np.tile(r0*np.linspace(1,taper,k),n).astype(np.float32));cu.materials.append(hm);o=bpy.data.objects.new('H',cu);S.collection.objects.link(o);return cu
def nrm(v):return v/np.linalg.norm(v,axis=-1,keepdims=True)
def sm(a,b,x):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
NH=g('nh',230000);u=RG.random(NH);th_=np.arccos(1-u*1.42);ph=RG.random(NH)*2*math.pi;R0=scalp(th_,ph);yy=(R0[:,1]-C[1])/AX[1]
keep=(yy>-.36+.10*np.cos(ph*2))&~((np.abs(R0[:,0]-C[0])>2.05)&(yy<-.02)&(R0[:,2]<C[2]+.7));R0,yy=R0[keep],yy[keep];n=len(R0);nn=nrm((R0-C)/AX**2)
L=(.040+.30*sm(-.10,.45,yy)+.55*sm(.42,.86,yy))*RG.uniform(.80,1.06,n);w_=sm(.35,.85,yy)[:,None]
flow=np.stack([.55*np.tanh((R0[:,0]-C[0]-.35)*1.2),-1.0*np.ones(n),.55*np.ones(n)],-1)+RG.normal(0,.045,(n,3));flow=flow-nn*(flow*nn).sum(1,keepdims=True);cl=np.stack([np.sin(R0[:,0]*5+R0[:,2]*3),np.zeros(n),np.cos(R0[:,2]*6+R0[:,0]*2)],-1)*.09
P=np.zeros((n,7,3));P[:,0]=R0-nn*.01;d=nrm(nn*(.75-.30*sm(-.1,.4,yy)[:,None])+flow*sm(-.1,.35,yy)[:,None]*.8+RG.normal(0,.05,(n,3)))
for k in range(1,7):
    P[:,k]=P[:,k-1]+d*(L/6)[:,None];d=nrm(d+(.42*w_+.12)*(flow+cl*w_-nn*.10));q=(P[:,k]-C)/AX;l=np.linalg.norm(q,axis=1);bad=l<1.004;P[bad,k]=C+q[bad]/l[bad,None]*1.004*AX
curves(P,.0040)
# the section held up by the comb
X0,X1,NS,KS,CY=-1.42,.42,g('ns',22000),12,.40
sx=RG.uniform(X0,X1,NS);sz=-.44+.46*RG.random(NS);q=1-((sx-C[0])/AX[0])**2-((sz-C[2])/AX[2])**2;sy=C[1]+AX[1]*np.sqrt(q)-.02
tip=1.36+.08*np.sin(sx*2.6+1)+RG.normal(0,.06,NS);ck=((sx-X0)/(X1-X0)*40).astype(int)*3+RG.integers(0,3,NS);cj=RG.normal(0,1,(130,4))[ck];x_=(sx-(X0+X1)/2)/((X1-X0)/2);sz=sz-.10*x_**2;rx=RG.normal(0,1,NS)
def sect(V,loose=0):
    y=sy[:,None]+(tip-sy)[:,None]*V;h_=y-sy[:,None];x=sx[:,None]+(.030*np.sin(y*2.6+cj[:,0:1]*2)+.018*cj[:,1:2]+.014*rx[:,None])*h_;z=sz[:,None]*(1-.42*np.clip(h_/1.4,0,1))+.022*np.sin(y*3+cj[:,2:3])*h_
    x=x+loose*(.10*cj[:,1:2]+.06*rx[:,None])*h_**2;z=z+loose*(.16+.10*cj[:,3:4])*h_**2;y=y-loose*.10*h_**2;return np.stack([x,y,z],-1)
vv=np.linspace(0,1,KS)[None]
# scissors path and the moment each strand meets the crossing point of the blades
PX=1.12
def th_at(p):return math.radians(17)*(1-ss(.10,.52,p))+math.radians(.15)
ps=np.linspace(0,.56,600);reach=np.array([E_/math.tan(th_at(p)) for p in ps]);reach[0]=0
tc=np.interp(np.clip(PX-sx,.05,3),np.maximum.accumulate(reach),ps)+RG.normal(0,.0015,NS)
vc=np.clip((CY+(sx-PX)*0+RG.normal(0,.008,NS)-sy)/(tip-sy),0,1)[:,None]
comb=bpy.data.objects.new('comb',None);S.collection.objects.link(comb);horn=mat('horn',(.10,.028,.010),.16,coat=.9);bump(horn,7,.1)
box(0,.02,-.42,3.3,.17,.20,horn,.05,(0,0,0),comb)
for k in range(66):box(-1.56+.048*k,.0,.12,.017 if k>24 else .012,.085,.95,horn,.005,(0,0,0),comb,2)
area((-.6,4.2,2.6),(-.5,-.6,-.4),5.5,1.6,(1,.88,.76),260);area((-5.0,.6,-2.4),(-.6,-.8,-.5),1.4,4,(1,.42,.20),520);area((4.6,1.4,-2.6),(-.3,-.8,-.5),1.4,4,(.70,.82,1),420);area((-3.4,.4,4.4),(-.4,-.6,0),1.4,2.6,(1,.78,.58),120);area((1.8,-.2,6.8),(.6,.3,0),2.8,.5,(1,.95,.9),70)
c=bpy.data.cameras.new('c');CO=bpy.data.objects.new('c',c);S.collection.objects.link(CO);S.camera=CO;dyn=[]
rk=RG.normal(0,1,(NS,4));lk=RG.random(130)[ck];held=(lk>.30)&(RG.random(NS)>.05);spin=.9*cj[:,0]+.5*rk[:,0]
def pose(p):
    for q in dyn:bpy.data.hair_curves.remove(q)
    dyn.clear()
    th=th_at(p);op=math.radians(9)*ss(.60,.78,p);A_.rotation_euler.z=th+op;B_.rotation_euler.z=-th-op
    rig.location=(PX+1.5*(1-ss(-.35,.16,p))+2.8*ss(.66,1.0,p),CY+.25*ss(.66,1,p),.10*0);rig.rotation_euler=(math.radians(-8),math.radians(4),math.pi)
    up=ss(.60,.95,p);comb.location=(-.5-.5*up,.98+2.3*up,-.18-.3*up);comb.rotation_euler=(math.radians(-6-18*up),0,math.radians(1.5+7*up))
    cut=p>=tc
    if (~cut).any():dyn.append(curves(sect(vv*np.ones((NS,1)))[~cut],.0042))
    if cut.any():
        lo=float(ss(.50,.80,p));dyn.append(curves(sect(vv*vc,lo)[cut],.0042,.8))
        G=sect(vc+(1-vc)*vv);hm_=cut&held;cut=cut&~held
        if hm_.any():
            R3=np.array(Matrix.Rotation(math.radians(5.5*up),3,'Z')@Matrix.Rotation(math.radians(-18*up),3,'X'));o0=np.array([-.5,.98,-.18]);H=(G[hm_]-o0)@R3.T+np.array(comb.location);dyn.append(curves(H,.0042,.8))
        if not cut.any():cut[np.argmin(tc)]=True
        F=G[cut];ctr=F.mean(1,keepdims=True);t_=np.clip((p-np.maximum(tc[cut],.0)-.035-.05*np.abs(cj[cut,3])),0,1)[:,None]
        R=F-ctr;a=(spin[cut][:,None]*3.6*t_+.35*np.sign(cj[cut,0:1])*np.minimum(1,t_*6));ca,sa=np.cos(a),np.sin(a);x=R[...,0]*ca-R[...,1]*sa;y=R[...,0]*sa+R[...,1]*ca;b_=1.6*cj[cut,1:2]*t_;z=R[...,2]+y*np.sin(b_);y=y*np.cos(b_)
        bend=(np.linspace(-1,1,KS)[None]**2)*.35*np.minimum(1,4*t_)*np.sign(cj[cut,2:3]);x=x+bend*np.cos(a)*.5
        dx=(.75*cj[cut,0:1]+.35*rk[cut,1:2])*t_+.10*np.sin(9*t_+cj[cut,2:3]*3)*np.minimum(1,t_*5);dz=.9*np.minimum(1,t_*5)+(1.2+.55*cj[cut,3:4]+.25*rk[cut,2:3])*t_*1.6;dy=-13.5*t_**1.75*(1+.13*cj[cut,3:4]+.05*rk[cut,3:4])
        dyn.append(curves(np.stack([x+ctr[...,0]+dx,y+ctr[...,1]+dy,z+ctr[...,2]+dz],-1),.0042,.8))
    z_=ss(-.1,.5,p);fz=ss(.54,1,p)
    cam=Vector((-.1+.25*z_,.95-.25*z_-.2*fz,8.4-2.3*z_+2.6*fz));tg=Vector((.10-.35*z_,-.32+.30*z_-1.15*fz,-.2))
    if tall:cam=Vector((-.35,1.1-.3*z_-.2*fz,11.6-2.7*z_+2.0*fz));tg=Vector((-.15-.22*z_,-.75+.35*z_-.8*fz,-.2))
    CO.location=cam;Zc=(cam-tg).normalized();Xc=Vector((0,1,0)).cross(Zc).normalized();Yc=Zc.cross(Xc);CO.rotation_euler=Matrix((Xc,Yc,Zc)).transposed().to_euler();c.lens=50;c.dof.use_dof=True;c.dof.focus_distance=(cam-Vector((-.4,.4,0))).length;c.dof.aperture_fstop=2.4;c.sensor_fit='HORIZONTAL' if not tall else 'VERTICAL'
N=g('n',2)
if __name__=='__main__':
  for f in eval(A.get('f','[0]')):
    fn=os.path.abspath(f"{A['out']}/{A.get('mode','wide')}{f:03d}.png")
    if os.path.exists(fn):continue
    pose(f/(N-1));S.render.filepath=fn;bpy.ops.render.render(write_still=True);print('F',f,flush=True)
