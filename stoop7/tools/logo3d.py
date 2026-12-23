import json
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
def area(loc,tg,sx,sy,c,p):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.color=c;l.energy=p;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tg)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
from mathutils import Matrix
D=json.load(open('logo/shape.json'))
bp=mat('brass2',(.86,.52,.22),.22,1);t=bp.node_tree;n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.2;mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(3,160,3);tc=t.nodes.new('ShaderNodeTexCoord');bu=t.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.12;bu.inputs['Distance'].default_value=.004;t.links.new(tc.outputs['Object'],mp.inputs[0]);t.links.new(mp.outputs[0],n.inputs['Vector']);t.links.new(n.outputs[0],bu.inputs['Height']);t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
edge=mat('edge',(.95,.66,.34),.08,1)
def solid(rings,k,ox_,oy,dep,bv):
    cu=bpy.data.curves.new('L','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=dep;cu.bevel_depth=bv;cu.bevel_resolution=4
    for r in rings:
        r=r[:-1];sp=cu.splines.new('POLY');sp.points.add(len(r)-1);sp.use_cyclic_u=True
        for a_,q in zip(sp.points,r):a_.co=((q[0]*k+ox_),(q[1]*k+oy),0,1)
    cu.materials.append(bp);o=bpy.data.objects.new('L',cu);S.collection.objects.link(o);o.location.z=dep+bv;return o
k=.0030;solid(D['rings7'],k,-D['W']*k/2,-.95,.11,.018)
bw=mat('bw',(.95,.62,.30),.42,1);kw=.00086;xs=[q[0] for p in D['word'] for q in p[0]];mid=(min(xs)+max(xs))/2
for p in D['word']:solid(p,kw,-mid*kw,-2.12,.05,.010).data.materials[0]=bw
stone.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.55;stone.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=0
for n_ in stone.node_tree.nodes:
    if n_.type=='VALTORGB' and len(n_.color_ramp.elements)==2:n_.color_ramp.elements[0].color=(.010,.0008,.001,1);n_.color_ramp.elements[1].color=(.040,.0022,.003,1)
    if n_.type=='MIX_RGB':n_.inputs[2].default_value=(.21,.075,.045,1)
bpy.ops.mesh.primitive_plane_add(size=24);bpy.context.object.data.materials.append(stone)
area((-3.4,3.6,4.2),(0,.3,0),2.2,3.4,(1,.86,.70),300);area((-.6,-4.2,3.2),(0,-1.9,.1),3,1,(1,.84,.66),130);area((4.2,.4,2.0),(0,.2,0),.7,4,(1,.55,.32),130);area((0,-4.6,2.4),(0,0,0),5,.6,(.78,.86,1),50);area((.3,2.4,8),(0,.2,0),4.5,.5,(1,.95,.9),130)
c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);S.collection.objects.link(o);S.camera=o;o.location=(.8,-2.8,12.6);tg=Vector((0,-.14,.1));Zc=(o.location-tg).normalized();Xc=Vector((0,1,0)).cross(Zc).normalized();Yc=Zc.cross(Xc);o.rotation_euler=Matrix((Xc,Yc,Zc)).transposed().to_euler();c.lens=50 if W>H else 62;c.dof.use_dof=True;c.dof.focus_distance=12.7;c.dof.aperture_fstop=2
S.render.filepath=os.path.abspath(A['out']);bpy.ops.render.render(write_still=True);print('OK')
