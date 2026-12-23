import sys
A=dict(x.split('=') for x in sys.argv[1:]);kind=A['kind'];sys.argv=[sys.argv[0]]+[x for x in sys.argv[1:] if not x.startswith('kind=')]
src=open('scene.py').read();exec(src[:src.index("# ---------- camera")])
random.seed(11)
for o in hk+[P2,P2g]:o.hide_render=True
for o in S.objects:
    if o.name.startswith('pl1'):o.location.y-=2.2
T=.10;Y=-3.2;wet=bpy.data.collections.new('wet')
def W_(o,x=0,y=0,z=0):o.location=(x,Y+y,T+z);wet.objects.link(o);return o
# bottom, top colour, glow
CO={'blue':((.0,.02,.55),(.06,.55,1),.30),'classic':((.30,.62,.02),(.78,1,.36),.24),'strawberry':((.62,.0,.02),(1,.16,.14),.26),'passion':((.95,.22,.0),(1,.62,.06),.30),'mint':((.0,.22,.07),(.28,.88,.42),.20)}[kind]
clear=mat('clear',(1,1,1),0,0,1,ior=1.45);ice=mat('ice',(.96,.98,1),.05,0,1,ior=1.31);bump(ice,9,.5,5,.02)
drop=mat('drop',(1,1,1),0,0,1,ior=1.33)
wall=cr([(.150,0),(.163,.018),(.170,.2),(.180,.46),(.189,.66)],7);RR=lambda z:float(np.interp(z,[p[1] for p in wall],[p[0] for p in wall]))
W_(lathe('tum',[(0,0)]+wall+[(r-.012,max(z,.034)) for r,z in wall][::-1]+[(0,.034)],clear,160))
liq=mat('liq2',(1,1,1),0,0,1,ior=1.33);t=liq.node_tree;b=t.nodes['Principled BSDF'];tc=t.nodes.new('ShaderNodeTexCoord');sp_=t.nodes.new('ShaderNodeSeparateXYZ');nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=5;nz.inputs['Detail'].default_value=6;nz.inputs['Distortion'].default_value=1.5
ad=t.nodes.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.28;rp=t.nodes.new('ShaderNodeValToRGB');L_=t.links.new
L_(tc.outputs['Object'],sp_.inputs[0]);L_(tc.outputs['Object'],nz.inputs['Vector']);L_(nz.outputs[0],ad.inputs[0]);L_(sp_.outputs[2],ad.inputs[2]);L_(ad.outputs[0],rp.inputs[0])
e=rp.color_ramp.elements;e[0].position=.16;e[0].color=(*CO[0],1);e[1].position=.60;e[1].color=(*CO[1],1)
L_(rp.outputs[0],b.inputs['Base Color']);L_(rp.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=CO[2]
W_(lathe('lq',[(0,.036)]+[(RR(z)-.0135,z) for z in np.linspace(.036,.55,14)]+[(0,.55)],liq,128))
def cube(x,y,z,s,r):
    bpy.ops.mesh.primitive_cube_add(size=s,rotation=(r*1.3,r*.7,r*2.1));o=bpy.context.object;o.data.materials.append(ice);md=o.modifiers.new('b','BEVEL');md.width=s*.16;md.segments=4;W_(o,x,y,z)
for i in range(17):
    z=.24+.40*(i/16);a_=i*2.4;q=.085 if i%4 else .02;cube(q*math.cos(a_),q*math.sin(a_),z,random.uniform(.07,.10),i*1.1)
leaf=mat('leaf',(.025,.23,.025),.38,coat=.3);bump(leaf,34,.7,3,.012)
def leafm(L):
    vs=[];fs=[];n=14;m=6
    for i in range(n+1):
        u=i/n;wd=L*.33*math.sin(math.pi*u**.78)*(1+.09*(i%2))
        for j in range(-m//2,m//2+1):
            v=j/(m/2);vs.append((u*L,v*wd,.10*L*math.sin(u*3)+.12*L*abs(v)-.05*L*(abs(j)%2)*math.sin(math.pi*u)))
    for i in range(n):
        for j in range(m):a_=i*(m+1)+j;fs.append((a_,a_+1,a_+m+2,a_+m+1))
    me=bpy.data.meshes.new('lf');me.from_pydata(vs,[],fs);o=add(me,leaf);o.modifiers.new('s','SUBSURF').render_levels=2;return o
for k in range(20 if kind=='mint' else 13):
    ti=k//5;o=W_(leafm(random.uniform(.09,.135)),.055+random.uniform(-.012,.012),.0+random.uniform(-.012,.012),.625+.028*ti);o.rotation_euler=(random.uniform(-.3,.3),-(.15+.38*ti+random.uniform(-.1,.1)),k*2.4+random.uniform(-.2,.2))
for k in range(6 if kind in('classic','mint') else 3):
    a_=k*2.1+.4;z=.16+.06*k;o=W_(leafm(.07),.075*math.cos(a_)-.03,-.085-.02*math.sin(a_)**2,z);o.rotation_euler=(1.4,a_,.1)
def wheel(r,x,y,z,rot,sk,pu):
    rind=mat('rind',sk,.35);pith=mat('pith',(.9,.92,.72),.6);pl=mat('pulp',pu,.12,0,.25);bump(pl,60,.5,3,.006);os=[]
    os.append(lathe('ri',[(r*.93,-.007),(r,-.004),(r,.004),(r*.93,.007)],rind,72));os.append(lathe('pi',[(0,-.0055),(r*.94,-.0055),(r*.94,.0055),(0,.0055)],pith,72))
    for k in range(9):
        a0=k*2*math.pi/9+.05;a1=a0+2*math.pi/9-.10;pt=[(r*.10*math.cos((a0+a1)/2),r*.10*math.sin((a0+a1)/2))]+[(r*.85*math.cos(a0+(a1-a0)*i/8),r*.85*math.sin(a0+(a1-a0)*i/8)) for i in range(9)]
        n=len(pt);me=bpy.data.meshes.new('sg');me.from_pydata([(*p,.0085) for p in pt]+[(*p,-.0085) for p in pt],[],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]);o=add(me,pl,False);os.append(o)
    for o in os:W_(o,x,y,z);o.rotation_euler=rot
G=((.10,.38,.015),(.50,.78,.10))
if kind in('classic','blue','mint'):wheel(.092,-.165,-.03,.655,(1.32,.12,.42),*G)
if kind in('classic','mint'):pass
if kind=='strawberry':
    be=mat('berry',(.62,.006,.012),.22,coat=.6);seed=mat('seed',(.85,.55,.12),.4)
    def berry(x,y,z,rot,s=1):
        pr=cr([(0,-.075),(.022,-.066),(.046,-.03),(.056,.008),(.046,.038),(.02,.05),(0,.05)],6);os=[lathe('be',pr,be,48)]
        for i in range(70):
            zz=-.066+.108*i/70;rr=float(np.interp(zz,[p[1] for p in pr],[p[0] for p in pr]));a_=i*2.4
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=.0028);o=bpy.context.object;o.data.materials.append(seed);o.data.transform(__import__('mathutils').Matrix.Translation((rr*math.cos(a_),rr*math.sin(a_),zz)));os.append(o)
        for k in range(6):
            o=leafm(.05);o.data.transform(__import__('mathutils').Euler((0,.15,k*1.05)).to_matrix().to_4x4());o.data.transform(__import__('mathutils').Matrix.Translation((0,0,.05)));os.append(o)
        for o in os:W_(o,x,y,z);o.rotation_euler=rot;o.scale=(s,)*3
    berry(-.17,-.05,.66,(.25,.5,0),1.15);berry(.36,-.10,.057,(1.5,.2,.9),1.2);berry(.47,.05,.057,(1.45,-.3,2.6),1.05);berry(-.03,-.105,.36,(.2,.3,0),.85)
if kind=='passion':
    sh_=mat('shell',(.10,.008,.03),.4);wh=mat('wh',(.85,.72,.5),.5);pu=mat('pu',(1,.42,.01),.05,0,.5);sd=mat('sd',(.008,.006,.006),.15)
    def fruit(x,y,z,rot,s=1):
        os=[lathe('fs',cr([(0,-.075),(.045,-.062),(.074,-.02),(.078,0)],6),sh_,64),lathe('fw',[(.078,0),(.066,.002),(.058,-.012)],wh,64),lathe('fp',cr([(.062,-.01),(.04,.002),(0,.006)],5),pu,64)]
        for i in range(24):
            r_=.052*math.sqrt(i/24);a_=i*2.4;bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0075);o=bpy.context.object;o.data.materials.append(sd);o.data.transform(__import__('mathutils').Matrix.Translation((r_*math.cos(a_),r_*math.sin(a_),.006)));os.append(o)
        for o in os:W_(o,x,y,z);o.rotation_euler=rot;o.scale=(s,)*3
    fruit(-.165,-.05,.67,(1.15,.0,.25),1.1);fruit(.37,-.08,.085,(.95,.1,.35),1.15);fruit(-.40,.06,.085,(.8,-.2,-.5),1.05)
if kind=='blue':wheel(.09,.36,-.06,.012,(.0,.0,.3),*G)
if kind=='classic':wheel(.09,.37,-.06,.012,(0,0,.3),*G);wheel(.09,.45,-.02,.03,(.16,-.12,1.3),*G)
if kind=='mint':
    for k in range(7):o=W_(leafm(.11),.36+.02*math.cos(k),-.05+.02*math.sin(k),.012+.006*k);o.rotation_euler=(0,-.2-.05*k,k*2.4)
for dx,rx in((-.03,.17),(-.075,.14)):
    s_=W_(lathe('straw',[(.0095,.05),(.0095,.90)],gold,24),dx,.05);s_.rotation_euler=(-.07,rx,0)
# condensation
bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1);d0=bpy.context.object;d0.data.materials.append(drop);d0.data.polygons.foreach_set('use_smooth',[True]*len(d0.data.polygons));d0.location=(0,0,-9)
for i in range(420):
    z=random.uniform(.03,.60);a_=random.uniform(math.pi*1.02,math.pi*1.98);s=random.choice([.0018,.0024,.003,.0045])*random.uniform(.7,1.2);o=d0.copy();S.collection.objects.link(o);r=RR(z);W_(o,r*math.cos(a_),r*math.sin(a_),z);o.scale=(s,s*1.0,s*random.uniform(1,1.7))
def ar(loc,sx,sy,col,p):
    area(loc,(0,Y,.42),sx,sy,col,p);S.objects[-1] if 0 else None
    o=[q for q in S.objects if q.type=='LIGHT'][-1]
    return o
n0={o.name for o in S.objects if o.type=='LIGHT'}
area((-1.3,-3.9,1.1),(0,Y,.4),.35,1.5,(1,.80,.58),20);area((1.25,-3.5,1.0),(0,Y,.4),.3,1.4,(.45,.66,1),24);area((.2,-2.3,1.2),(0,Y,.4),.9,.7,(1,.9,.78),26)
for o in S.objects:
    if o.type=='LIGHT' and o.name not in n0:o.light_linking.receiver_collection=wet
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=(.05,-5.35,.62);tg=Vector((.0,Y,.45));co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler();c.lens=50;c.dof.use_dof=True;c.dof.aperture_fstop=1.8;c.dof.focus_distance=(Vector((0,Y-.17,.47))-co.location).length;c.clip_start=.01
S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(f"{out}/m_{kind}.png");bpy.ops.render.render(write_still=True)
