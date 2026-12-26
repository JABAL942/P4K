import bpy,math,random,time,os
from mathutils import Vector,Matrix,Euler
S='/tmp/claude-0/s/978850542632/scratchpad/';R=S+'ph/'   # 1 unit = 10 cm
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mat(name,**k):
    m=bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for a,v in k.items():
        s=b.inputs[a.replace('_',' ')]; s.default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 and s.type=='RGBA' else v
    m['b']=b.name; return m
def N(m,t,**k):
    n=m.node_tree.nodes.new(t)
    for a,v in k.items():
        if a in n.inputs: n.inputs[a].default_value=v
        else: setattr(n,a,v)
    return n
def L(m,a,b): m.node_tree.links.new(a,b)
def B(m): return m.node_tree.nodes[m['b']]
def img(p,data=False):
    i=bpy.data.images.load(p,check_existing=True)
    if data: i.colorspace_settings.name='Non-Color'
    return i
def surf(name,tex,scale=1,rough=1.,disp=0,tint=None,bump=.6,rot=0):
    m=mat(name);c=N(m,'ShaderNodeTexCoord');mp=N(m,'ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;mp.inputs['Rotation'].default_value[2]=rot;L(m,c.outputs['Object'],mp.inputs[0])
    def T(k,d):
        t=N(m,'ShaderNodeTexImage',image=img(f'{R}tex/{tex}_{k}.jpg',d));t.projection='BOX';t.projection_blend=.2;L(m,mp.outputs[0],t.inputs[0]);return t
    d=T('diff',False);o=d.outputs[0]
    if tint:
        x=N(m,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY');x.inputs[0].default_value=1;L(m,o,x.inputs[6]);x.inputs[7].default_value=(*tint,1);o=x.outputs[2]
    L(m,o,B(m).inputs['Base Color'])
    r=T('rough',True);mr=N(m,'ShaderNodeMath',operation='MULTIPLY');L(m,r.outputs[0],mr.inputs[0]);mr.inputs[1].default_value=rough;L(m,mr.outputs[0],B(m).inputs['Roughness'])
    h=T('disp',True);bp=N(m,'ShaderNodeBump',Strength=bump,Distance=.03);L(m,h.outputs[0],bp.inputs['Height']);L(m,bp.outputs[0],B(m).inputs['Normal']);return m
def mesh(name,v,f,m=None,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    if smooth: me.shade_smooth()
    o=link(bpy.data.objects.new(name,me))
    if m: me.materials.append(m)
    return o
def lathe(name,prof,m,n=128,closed=False):
    v=[];f=[];k=len(prof)
    for r,z in prof:
        for i in range(n): a=i/n*math.tau; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(k if closed else k-1):
        q=(j+1)%k
        for i in range(n): i2=(i+1)%n; f.append((j*n+i,j*n+i2,q*n+i2,q*n+i))
    return mesh(name,v,f,m)
def curve(pts,n=8):  # Catmull-Rom profile smoothing
    o=[]
    for i in range(len(pts)-1):
        p=[Vector(pts[max(0,min(len(pts)-1,i+d))]) for d in(-1,0,1,2)]
        for s in range(n):
            t=s/n;o.append(tuple(.5*((2*p[1])+(p[2]-p[0])*t+(2*p[0]-5*p[1]+4*p[2]-p[3])*t*t+(3*p[1]-p[0]-3*p[2]+p[3])*t**3)))
    return o+[tuple(pts[-1])]
def scan(n,only=None):
    b=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{R}{n}/{n}.gltf');new=[o for o in bpy.data.objects if o not in b];out=[]
    for o in new:
        if o.type=='MESH' and (only is None or any(o.name.startswith(x) for x in only)): 
            mw=o.matrix_world.copy();o.parent=None;o.data.transform(Matrix.Scale(10,4)@mw);o.matrix_world=Matrix();out.append(o)
    for o in new:
        if o not in out: bpy.data.objects.remove(o)
    return out
def put(o,loc,rot=(0,0,0),s=1):
    o.location=loc;o.rotation_euler=Euler([math.radians(x) for x in rot]);o.scale=(s,)*3;return o
def area(loc,to,size,power,col=(1,1,1),sy=None):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=size;l.size_y=sy or size;l.energy=power;l.color=col;o=link(bpy.data.objects.new('a',l));o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def world(h,st=1,rot=0):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w
    if not w.node_tree: w.use_nodes=True
    t=w.node_tree;n=t.nodes;n.clear();e=n.new('ShaderNodeTexEnvironment');e.image=img(R+f'hdr/{h}.hdr');m=n.new('ShaderNodeMapping');m.inputs['Rotation'].default_value[2]=math.radians(rot);c=n.new('ShaderNodeTexCoord');b=n.new('ShaderNodeBackground');b.inputs[1].default_value=st;o=n.new('ShaderNodeOutputWorld')
    for a,z in((c.outputs['Generated'],m.inputs[0]),(m.outputs[0],e.inputs[0]),(e.outputs[0],b.inputs[0]),(b.outputs[0],o.inputs[0])): t.links.new(a,z)
def camera(loc,to,lens=70,f=2.8,focus=None):
    c=bpy.data.cameras.new('c');c.lens=lens;o=link(bpy.data.objects.new('c',c));o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();c.dof.use_dof=True;c.dof.aperture_fstop=f/10;c.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length;bpy.context.scene.camera=o;return o
def render(path,w,h,spp=96,exp=0,look='AgX - Medium High Contrast'):
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.02;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=10;c.transmission_bounces=10;c.transparent_max_bounces=12;c.sample_clamp_indirect=6;c.blur_glossy=.6;c.caustics_refractive=True
    s.render.resolution_x=w;s.render.resolution_y=h;s.view_settings.view_transform='AgX';s.view_settings.look=look;s.view_settings.exposure=exp;s.render.use_persistent_data=True;s.render.filepath=path;t=time.time();bpy.ops.render.render(write_still=True);print('RENDER',path,round(time.time()-t,1),flush=True)
def bottle():
    """Thick glass, oil that slightly overlaps the glass so light bends correctly, cork and paper label."""
    out=curve([(.30,0),(.355,.03),(.365,.12),(.365,1.5),(.355,1.62),(.28,1.80),(.17,1.95),(.135,2.1),(.13,2.45)],10);inn=curve([(.13-.032,2.5),(.13-.035,2.1),(.135,1.94),(.245,1.78),(.318,1.61),(.327,1.5),(.327,.2),(.30,.13),(.16,.15)],10)
    lip=[(.158,2.455),(.166,2.475),(.166,2.55),(.155,2.572),(.12,2.575),(.099,2.56)]
    g=mat('glass',Base_Color=(.96,1,.95),Roughness=.0,IOR=1.5,Transmission_Weight=1.)
    glass=lathe('glass',[(.0001,.045),(.2,.035)]+out+lip+inn+[(.0001,.165)],g,160)
    fill=[p for p in inn if p[1]<1.86][::-1];o=mat('oil',Base_Color=(1,1,1),Roughness=0.,IOR=1.47,Transmission_Weight=1.)
    v=N(o,'ShaderNodeVolumeAbsorption',Density=1.7);v.inputs[0].default_value=(.95,.69,.02,1);L(o,v.outputs[0],next(n for n in o.node_tree.nodes if n.type=='OUTPUT_MATERIAL').inputs['Volume'])
    top=fill[-1];oil=lathe('oil',[(.0001,.163)]+[(r+.004,z-.002) for r,z in fill]+[(top[0]*.93,top[1]-.012),(.0001,top[1]-.014)],o,160)
    ck=mat('cork',Roughness=.9);nz=N(ck,'ShaderNodeTexNoise',Scale=46,Detail=10);cr=N(ck,'ShaderNodeValToRGB');e=cr.color_ramp.elements;e[0].position=.30;e[0].color=(.16,.08,.035,1);e[1].position=.47;e[1].color=(.52,.32,.16,1);tc=N(ck,'ShaderNodeTexCoord');L(ck,tc.outputs['Object'],nz.inputs[0]);L(ck,nz.outputs[0],cr.inputs[0]);L(ck,cr.outputs[0],B(ck).inputs['Base Color']);bp=N(ck,'ShaderNodeBump',Strength=.6,Distance=.01);L(ck,nz.outputs[0],bp.inputs['Height']);L(ck,bp.outputs[0],B(ck).inputs['Normal'])
    cork=lathe('cork',[(.0001,2.3),(.09,2.3),(.0965,2.36),(.0985,2.58),(.118,2.60),(.122,2.63),(.122,2.76),(.113,2.785),(.0001,2.79)],ck,64)
    # label: curved sheet with real thickness and a slightly lifted edge
    lm=mat('label',Roughness=.72);t=N(lm,'ShaderNodeTexImage',image=img(S+'cine/label.png'));L(lm,t.outputs[0],B(lm).inputs['Base Color']);fz=N(lm,'ShaderNodeTexNoise',Scale=140,Detail=6);b2=N(lm,'ShaderNodeBump',Strength=.25,Distance=.003);tc=N(lm,'ShaderNodeTexCoord');L(lm,tc.outputs['Object'],fz.inputs[0]);L(lm,fz.outputs[0],b2.inputs['Height']);L(lm,b2.outputs[0],B(lm).inputs['Normal'])
    W,H=64,20;hgt=.98;ang=hgt*900/1100/.367;V=[];F=[]
    for j in range(H+1):
        for i in range(W+1):
            u=i/W;a=-math.pi/2+(u-.5)*ang;r=.3668+.004*max(0,abs(u-.5)*2-.94)/.06;V.append((r*math.cos(a),r*math.sin(a),.33+hgt*j/H))
    for j in range(H):
        for i in range(W): k=j*(W+1)+i;F.append((k,k+1,k+W+2,k+W+1))
    lab=mesh('label',V,F,lm);uv=lab.data.uv_layers.new()
    for p in lab.data.polygons:
        for li in p.loop_indices: vi=lab.data.loops[li].vertex_index;uv.data[li].uv=((vi%(W+1))/W,(vi//(W+1))/H)
    so=lab.modifiers.new('t','SOLIDIFY');so.thickness=.0035;so.offset=1
    tw=mat('twine',Base_Color=(.42,.28,.13),Roughness=.95);root=link(bpy.data.objects.new('bottle',None))
    V=[];F=[];n=520;m2=8
    for i in range(n):
        t=i/n;a=t*math.tau*4;tz=2.02+.085*t;rr=.158-.10*(tz-2.02);w=a*22
        for q in range(m2):
            b=q/m2*math.tau;rad=.0125*(1+.22*math.cos(2*b+w));V.append(((rr+rad*math.cos(b))*math.cos(a),(rr+rad*math.cos(b))*math.sin(a),tz+rad*math.sin(b)))
    for i in range(n-1):
        for q in range(m2): F.append((i*m2+q,i*m2+(q+1)%m2,(i+1)*m2+(q+1)%m2,(i+1)*m2+q))
    twn=mesh('twine',V,F,tw)
    for x in(glass,oil,cork,lab,twn): x.parent=root
    return root
