import sys
A=dict(x.split('=') for x in sys.argv[1:]);kind=A['kind'];sys.argv=[sys.argv[0]]+[x for x in sys.argv[1:] if not x.startswith('kind=')]
src=open('scene.py').read();exec(src[:src.index("# ---------- camera")])
random.seed(11)
for o in hk+[P2,P2g]:o.hide_render=True
for o in S.objects:
    if o.name.startswith('pl1'):o.location.y-=2.2
T=.10;Y=-3.2;wet=bpy.data.collections.new('wet')
def W_(o,x=0,y=0,z=0):o.location=(x,Y+y,T+z);wet.objects.link(o);return o
from mathutils import Matrix,Euler
clear=mat('clear',(1,1,1),0,0,1,ior=1.45)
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

def tube(pts,r,m,res=10):
    cu=bpy.data.curves.new('tb','CURVE');cu.dimensions='3D';cu.bevel_depth=1;cu.bevel_resolution=res;cu.resolution_u=10;sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for p,q in zip(sp.bezier_points,pts):p.co=q[:3];p.radius=q[3] if len(q)>3 else r;p.handle_left_type=p.handle_right_type='AUTO'
    cu.materials.append(m);o=bpy.data.objects.new('tb',cu);S.collection.objects.link(o);return o
def surf(name,cols,sc=7,dist=2.2,rough=.35,ring=None,bmp=.25,bs=60):
    m=mat(name,(1,1,1),rough,coat=.25);t=m.node_tree;b=t.nodes['Principled BSDF'];L=t.links.new;tc=t.nodes.new('ShaderNodeTexCoord');nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=sc;nz.inputs['Detail'].default_value=7;nz.inputs['Distortion'].default_value=dist;L(tc.outputs['Object'],nz.inputs['Vector']);rp=t.nodes.new('ShaderNodeValToRGB');e=rp.color_ramp.elements
    src=nz.outputs[0]
    if ring:
        vl=t.nodes.new('ShaderNodeVectorMath');vl.operation='LENGTH';L(tc.outputs['Object'],vl.inputs[0]);mm=t.nodes.new('ShaderNodeMath');mm.operation='MULTIPLY_ADD';mm.inputs[1].default_value=ring;L(vl.outputs['Value'],mm.inputs[0]);L(src,mm.inputs[2]);src=mm.outputs[0]
    L(src,rp.inputs[0]);e[0].position=cols[0][0];e[0].color=(*cols[0][1],1);e[1].position=cols[-1][0];e[1].color=(*cols[-1][1],1)
    for p,c_ in cols[1:-1]:x=e.new(p);x.color=(*c_,1)
    L(rp.outputs[0],b.inputs['Base Color']);bump(m,bs,bmp,3,.004);return m
def liquid(lo,hi,z0,z1,em):
    m=mat('lq',(1,1,1),0,0,1,ior=1.33);t=m.node_tree;b=t.nodes['Principled BSDF'];L=t.links.new;tc=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=z0;mr.inputs[2].default_value=z1;rp=t.nodes.new('ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].color=(*lo,1);e[1].color=(*hi,1)
    L(tc.outputs['Object'],sp.inputs[0]);L(sp.outputs[2],mr.inputs[0]);L(mr.outputs[0],rp.inputs[0]);L(rp.outputs[0],b.inputs['Base Color']);L(rp.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=em;return m
def grow(p,d):return [(max(0,r-d),z) for r,z in p]
lap=mat('lapg',(.006,.028,.24),.10,coat=1);bean=mat('bean',(.055,.018,.006),.34,coat=.35);bump(bean,30,.3,3,.004)
sug=mat('sug',(.93,.90,.84),.55);bump(sug,120,.9,3,.004);brown=mat('brs',(.45,.17,.03),.4,0,.25);bump(brown,110,.9,3,.004)
def saucer(R,z=0,m=gold,rim=None):
    W_(lathe('sc',cr([(0,.012),(R*.42,.012),(R*.55,.018),(R*.8,.036),(R,.058)],7)+cr([(R+.004,.055),(R*.8,.026),(R*.55,.004),(R*.45,0),(0,0)],7),m,160),0,0,z)
    if rim:W_(lathe('sr',[(R-.004,.0535),(R+.006,.056),(R+.004,.063),(R-.006,.0605)],rim,160),0,0,z)
def sugar(x,y,z,s,r,m=sug):
    bpy.ops.mesh.primitive_cube_add(size=s);o=bpy.context.object;o.data.materials.append(m);md=o.modifiers.new('b','BEVEL');md.width=s*.09;md.segments=3;W_(o,x,y,z+s/2);o.rotation_euler=r
def beans(n,cx,cy,sx,sy,sd):
    rnd=random.Random(sd);bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=1);b0=bpy.context.object;b0.data.materials.append(bean)
    for v in b0.data.vertices:
        x,y,z=v.co
        if z>0:z=z*.42-.34*math.exp(-((y+.09*math.sin(x*3))/.13)**2)*(1-x*x*.75)
        v.co=(x,y*.74,z*.62)
    b0.data.polygons.foreach_set('use_smooth',[True]*len(b0.data.polygons));b0.location=(0,0,-9);put=[]
    for i in range(n*30):
        if len(put)>=n:break
        x=cx+rnd.gauss(0,sx);y=cy+rnd.gauss(0,sy)
        if min([math.hypot(x-p[0],y-p[1]) for p in put]+[9])<.047 or math.hypot(x,y)<.36:continue
        put.append((x,y));o=b0.copy();S.collection.objects.link(o);W_(o,x,y,.020);o.scale=(.032,)*3;up=rnd.random()<.6;o.rotation_euler=(rnd.uniform(-.35,.35)+(0 if up else math.pi),rnd.uniform(-.3,.3),rnd.uniform(0,6.3))
def spoon(x,y,z,rot,s=1):
    o1=tube([(0,0,.004,.004*s),(.10*s,0,.012,.0045*s),(.26*s,0,.006,.006*s),(.33*s,0,.004,.009*s)],1,gold);bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,radius=.05*s);o2=bpy.context.object;o2.data.materials.append(gold);o2.data.transform(Matrix.Diagonal((1,.66,.22,1)));o2.data.transform(Matrix.Translation((-.045*s,0,.004)));o2.data.polygons.foreach_set('use_smooth',[True]*len(o2.data.polygons))
    for o in(o1,o2):W_(o,x,y,z);o.rotation_euler=rot
fz=.45;cam=(.05,-5.25,.98);tgt=(0,Y,.36);lens=52
if kind=='tea':
    saucer(.27,0,gold)
    pr=cr([(.112,0),(.122,.015),(.150,.10),(.148,.19),(.116,.30),(.112,.36),(.134,.46),(.146,.50)],9);RR=lambda z:float(np.interp(z,[p[1] for p in pr],[p[0] for p in pr]))
    W_(lathe('gl',[(0,0)]+pr+[(r-.009,max(z,.030)) for r,z in pr][::-1]+[(0,.030)],clear,160),0,0,.016)
    lq=liquid((.52,.050,.0),(1,.27,.012),.03,.42,.16);W_(lathe('tq',[(0,.032)]+[(RR(z)-.0102,z) for z in np.linspace(.032,.435,26)]+[(0,.435)],lq,144),0,0,.016)
    W_(lathe('gr',[(RR(.485)+.0004,.484),(RR(.5)+.0016,.5),(RR(.5)-.004,.505),(RR(.5)-.010,.5),(RR(.485)-.0094,.484)],gold,160),0,0,.016)
    W_(lathe('gb',[(RR(.17)+.0003,.165),(RR(.17)+.0018,.17),(RR(.18)+.0018,.18),(RR(.18)+.0003,.185)],gold,160),0,0,.016)
    for k in range(9):
        ti=k//4;o=W_(leafm(random.uniform(.08,.115)),.03+random.uniform(-.01,.01),random.uniform(-.01,.01),.455+.02*ti);o.rotation_euler=(random.uniform(-.2,.2),-(.10+.35*ti),k*2.4)
    for k in range(9):
        ti=k//4;o=W_(leafm(random.uniform(.11,.15)),-.40+random.uniform(-.015,.015),-.08+random.uniform(-.01,.01),.02+.02*ti);o.rotation_euler=(random.uniform(-.2,.2),-(.10+.35*ti),k*2.4)
    sugar(.38,-.06,0,.085,(0,0,.3));sugar(.47,.03,0,.085,(0,0,1.0));sugar(.41,-.01,.085,.085,(0,0,.75),brown);spoon(.10,-.225,.055,(0,.02,-.25),.8)
if kind=='turkish':
    cam=(.05,-5.2,1.12);tgt=(.02,Y,.31);fz=.34
    saucer(.31,0,lap,gold)
    pr=cr([(.085,0),(.092,.012),(.105,.03),(.150,.10),(.172,.19),(.176,.27)],9);iw=[(r-.011,max(z,.02)) for r,z in pr][::-1]
    W_(lathe('cp',[(0,0)]+pr+[(.171,.276)]+iw+[(0,.02)],lap,160),0,0,.014)
    RR=lambda z:float(np.interp(z,[p[1] for p in pr],[p[0] for p in pr]))
    for z0,z1 in((.262,.2765),(.205,.211),(.075,.081),(.0,.012)):W_(lathe('gb',[(RR(z0)+.0002,z0-.002),(RR(z0)+.0022,z0),(RR(z1)+.0022,z1),(RR(z1)-.004,z1+.003),(RR(z1)-.004,z0)],gold,160),0,0,.014)
    for k in range(16):   # gold studs between the bands
        a_=k*2*math.pi/16;bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=.0105);o=bpy.context.object;o.data.materials.append(gold);W_(o,(RR(.145)+.001)*math.cos(a_),(RR(.145)+.001)*math.sin(a_),.159);o.scale=(1,1,1.7)
    W_(tube([(.160,0,.232,.013),(.235,0,.245,.014),(.265,0,.18,.0135),(.215,0,.105,.013),(.145,0,.10,.012)],1,gold),0,0,.014).rotation_euler=(0,0,-.35)
    cf=surf('crema',[(.50,(.016,.004,.001)),(.64,(.065,.020,.004)),(.80,(.22,.080,.018)),(.94,(.46,.21,.06))],9,3.2,.30,ring=1.5,bmp=.35,bs=130);n=RR(.238)-.0112
    W_(lathe('cf',[(0,0),(n*.93,.0),(n,.003),(n,-.02),(0,-.02)],cf,144),0,0,.252)
    # cezve
    cz=cr([(.120,0),(.152,.012),(.165,.07),(.150,.17),(.112,.26),(.104,.30),(.128,.35),(.142,.37)],9);ham=mat('ham',(1,.52,.20),.20,1);bump(ham,26,.35,0,.02)
    ps=(-.42,.42);W_(lathe('cz',[(0,0)]+cz+[(r-.007,z) for r,z in cz][::-1],ham,160),*ps)
    h_=W_(tube([(.10,0,.31,.014),(.20,0,.36,.012),(.42,0,.52,.015),(.60,0,.66,.018)],1,ham),*ps);h_.rotation_euler=(0,0,2.5)
    W_(lathe('cc',[(0,.335),(.112,.335),(.112,.32),(0,.32)],cf,96),*ps)
    beans(46,.40,-.10,.15,.10,3);beans(9,-.36,-.16,.07,.05,8)
if kind=='nescafe':
    cam=(.05,-5.25,1.02);tgt=(.03,Y,.36);fz=.44
    saucer(.30,0,gold)
    pr=cr([(.135,0),(.150,.014),(.164,.08),(.170,.22),(.171,.42)],9);RR=lambda z:float(np.interp(z,[p[1] for p in pr],[p[0] for p in pr]))
    mg_=W_(lathe('mg',[(0,0)]+pr+[(.166,.427),(.160,.42)]+[(r-.012,max(z,.03)) for r,z in pr][::-1][1:]+[(0,.03)],clear,160),0,0,.016)
    W_(tube([(.158,0,.34,.016),(.25,0,.345,.017),(.285,0,.24,.017),(.245,0,.125,.016),(.152,0,.115,.016)],1,clear),0,0,.016).rotation_euler=(0,0,-.35)
    mk=surf('milk',[(.30,(.17,.062,.018)),(.55,(.34,.155,.055)),(.80,(.60,.36,.17))],5,2.0,.22,bmp=0,bs=10);t=mk.node_tree  # layered: dark below, cream above
    b=t.nodes['Principled BSDF'];L=t.links.new;tc=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=7;nz.inputs['Distortion'].default_value=1.8;ad=t.nodes.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.16;rp=t.nodes.new('ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].position=.14;e[0].color=(.055,.016,.004,1);e[1].position=.42;e[1].color=(.50,.27,.115,1);L(tc.outputs['Object'],sp.inputs[0]);L(tc.outputs['Object'],nz.inputs['Vector']);L(nz.outputs[0],ad.inputs[0]);L(sp.outputs[2],ad.inputs[2]);L(ad.outputs[0],rp.inputs[0]);L(rp.outputs[0],b.inputs['Base Color'])
    W_(lathe('mi',[(0,.032)]+[(RR(z)-.0122,z) for z in np.linspace(.032,.325,20)]+[(0,.325)],mk,144),0,0,.016)
    fo=surf('foam',[(.42,(.30,.115,.03)),(.52,(.72,.46,.24)),(.62,(.90,.76,.57)),(.9,(.95,.86,.72))],6,3.6,.6,bmp=.5,bs=170)
    W_(lathe('fo',[(0,.326)]+[(RR(z)-.0122,z) for z in np.linspace(.326,.405,8)]+cr([(.156,.415),(.135,.434),(.08,.442),(0,.444)],7),fo,144),0,0,.016)
    beans(26,.43,-.10,.11,.08,5);sugar(-.40,-.06,0,.085,(0,0,.4),brown);sugar(-.49,.03,0,.085,(0,0,1.1));spoon(-.06,-.245,.058,(0,.02,.12),.85)
n0={o.name for o in S.objects if o.type=='LIGHT'}
area((-1.3,-3.9,1.1),(0,Y,.4),.35,1.5,(1,.80,.58),20);area((1.25,-3.5,1.0),(0,Y,.4),.3,1.4,(.45,.66,1),24);area((.2,-2.3,1.2),(0,Y,.4),.9,.7,(1,.9,.78),26)
for o in S.objects:
    if o.type=='LIGHT' and o.name not in n0:o.light_linking.receiver_collection=wet

wm=[q for q in S.objects if q.type=='LIGHT' and q.name not in n0]
area((-.2,-2.5,1.5),(0,Y,.3),.5,.5,(1,.86,.68),13)
for o in S.objects:
    if o.type=='LIGHT' and o.name not in n0 and o.data.size>.45:o.visible_glossy=False
if kind=='nescafe':mg_.visible_shadow=False
pc=bpy.data.collections.new('nopl')
for o in S.objects:
    if o.type=='MESH' and o.name.startswith('pl'):pc.objects.link(o);print('EXCL',o.name)
for q in pc.collection_objects:q.light_linking.link_state='EXCLUDE'
for o in S.objects:
    if o.type=='LIGHT' and o.name in n0:o.light_linking.receiver_collection=pc
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=cam;tg=Vector(tgt)+Vector((0,0,.09));co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler();c.lens=lens;c.dof.use_dof=True;c.dof.aperture_fstop=2.4;c.dof.focus_distance=(Vector((0,Y-.12,fz))-co.location).length;c.clip_start=.01
S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(f"{out}/h_{kind}.png");bpy.ops.render.render(write_still=True)
