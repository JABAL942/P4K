import sys
argv=dict(x.split('=') for x in sys.argv[1:]);sys.argv=[sys.argv[0]]+[x for x in sys.argv[1:] if not x.startswith('name=')]
src=open('scene.py').read();exec(src[:src.index("# ---------- camera")])
name=argv['name']
def cam(pos,tgt,lens,f,foc=None):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);S.collection.objects.link(o);S.camera=o;o.location=pos;o.rotation_euler=(Vector(tgt)-Vector(pos)).to_track_quat('-Z','Y').to_euler();c.lens=lens;c.clip_start=.01;c.dof.use_dof=True;c.dof.aperture_fstop=f;c.dof.focus_distance=(Vector(foc or tgt)-Vector(pos)).length
def copyhk(dx,dy,rz=0):
    for o in list(hk):
        n=o.copy();S.collection.objects.link(n);dry.objects.link(n);n.location=o.location+Vector((dx,dy,-.345 if False else 0))
    for o in (P2,P2g):
        n=o.copy();S.collection.objects.link(n);dry.objects.link(n);n.location=o.location+Vector((dx,dy,0))
if name=='coals':      # flavours
    cam((1.02,-2.05,3.05),(.86,-.62,2.80),70,2.2,(.62,-.72,2.80))
elif name=='row':      # parties: hookahs receding over the water
    for o in moon:o.location.x-=2.2;o.location.y+=5
    for i in range(1,7):copyhk(i*.55,i*1.75)
    for o in S.objects:
        if o.name.startswith(('pl1',)):o.hide_render=True
    cam((-1.5,-4.6,1.55),(1.0,1.2,1.55),40,1.6,(.62,-.62,1.8))
elif name=='sky':      # events
    for o in hk+[P2,P2g]:o.hide_render=True
    cam((.2,-3.6,.75),(.55,0,3.15),34,4,(1.0,0,3.2))
elif name=='water':    # the night
    for o in hk+[P2,P2g]+moon:o.hide_render=True
    for o in S.objects:
        if o.name.startswith('pl1'):o.hide_render=True
    cam((3.4,-13,.55),(3.6,0,1.9),42,5,(0,0,2))
elif name=='glass':    # booking
    cam((-.55,-2.35,.62),(.36,-.62,.72),62,2.0,(.55,-.95,.62))
elif name=='drinks':   # menu
    for o in hk+[P2,P2g]:o.hide_render=True
    for o in S.objects:
        if o.name.startswith('pl1'):o.location.y-=2.2
    T=.10;Y=-3.2;par=[]
    def at(o,x,y,z=T):o.location=(x,y,z);dry.objects.link(o) if o.name not in dry.objects else None;return o
    clear=mat('clear',(1,1,1),.0,0,1,ior=1.45);ice=mat('ice',(.93,.97,1),.04,0,1,ior=1.31);bump(ice,7,.35,4,.02)
    # tumbler: outer and inner wall in one closed profile
    def glassy(n,pr,th,x,y,m=clear,flute=0,amp=0):
        inn=[(max(.001,r-th),max(z,th*1.8)) for r,z in pr][::-1];return at(lathe(n,[(0,0)]+pr+inn+[(0,th*1.8)],m,128),x,y)
    gx=.0;tum=cr([(.155,0),(.165,.02),(.172,.2),(.182,.45),(.19,.62)],6);glassy('tum',tum,.012,gx,Y)
    blue=mat('blue',(.03,.32,.95),0,0,1,ior=1.33)
    t=blue.node_tree;tc=t.nodes.new('ShaderNodeTexCoord');sp_=t.nodes.new('ShaderNodeSeparateXYZ');rp=t.nodes.new('ShaderNodeValToRGB');t.links.new(tc.outputs['Object'],sp_.inputs[0]);t.links.new(sp_.outputs[2],rp.inputs[0]);rp.color_ramp.elements[0].position=.03;rp.color_ramp.elements[0].color=(.004,.03,.55,1);rp.color_ramp.elements[1].position=.48;rp.color_ramp.elements[1].color=(.35,.85,1,1);t.links.new(rp.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']);t.links.new(rp.outputs[0],t.nodes['Principled BSDF'].inputs['Emission Color']);t.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.38
    at(lathe('bl',[(0,.028),(.150,.028),(.158,.2),(.166,.45),(.168,.5),(0,.5)],blue,96),gx,Y)
    for i,(x,y,z,r) in enumerate([(-.06,-.05,.30,.4),(.06,.0,.33,1.2),(-.02,.07,.43,.8),(.05,-.06,.47,.2),(-.07,.03,.50,2.0),(.03,.05,.54,1.5)]):
        bpy.ops.mesh.primitive_cube_add(size=.105,location=(gx+x,Y+y,T+z),rotation=(.5*r,.3*r,r));o=bpy.context.object;o.data.materials.append(ice);md=o.modifiers.new('b','BEVEL');md.width=.016;md.segments=3;dry.objects.link(o)
    leaf=mat('leaf',(.03,.22,.03),.4);bump(leaf,40,.5,3,.01)
    for k in range(9):
        L=.085+.03*random.random();vs=[];fs=[]
        for i in range(9):
            u=i/8;wd=L*.36*math.sin(math.pi*u**.8)
            for j in (-1,0,1):vs.append((u*L,j*wd,.022*abs(j)+.10*L*math.sin(u*3)))
        for i in range(8):
            for j in range(2):a_=i*3+j;fs.append((a_,a_+1,a_+4,a_+3))
        me=bpy.data.meshes.new('lf');me.from_pydata(vs,[],fs);o=add(me,leaf);o.modifiers.new('s','SUBSURF').render_levels=2;dry.objects.link(o)
        o.location=(gx+.06+random.uniform(-.02,.02),Y+.02+random.uniform(-.02,.02),T+.60+k*.006);o.rotation_euler=(random.uniform(-.4,.4),-random.uniform(.2,1.2),k*2.4)
    for _ in ():
      pass
    rind=mat('rind',(.12,.42,.02),.35);pulp=mat('pulp',(.55,.85,.18),.2,0,.5)
    st=at(lathe('straw',[(.011,.05),(.011,.86)],gold,24),gx-.02,Y+.05);st.rotation_euler=(-.05,.19,0)
    # tea glass
    tx=.62;ty=Y+.22;tp=cr([(.07,0),(.085,.015),(.098,.09),(.082,.17),(.088,.235),(.105,.285)],7);glassy('tea',tp,.007,tx,ty,clear);
    for o in S.objects:
        if o.name=='tea':o.location.z=T+.045
    tea=mat('teaq',(.85,.16,.015),0,0,1,ior=1.33);at(lathe('teal',[(0,.018),(.062,.018)]+[(r-.009,z) for r,z in tp if .02<z<.245]+[(0,.243)],tea,96),tx,ty,T+.045)
    at(lathe('rimg',[(.098,.279),(.107,.281),(.107,.289),(.098,.289)],gold,96),tx,ty,T+.045)
    at(lathe('sauc',cr([(0,.012),(.09,.012),(.15,.03),(.178,.045),(.18,.05),(.15,.04),(.09,.022),(0,.022)],5),gold,128),tx,ty)
    # coffee cup
    cx_=-.66;cy_=Y+.18;cp=cr([(.05,0),(.06,.012),(.095,.06),(.118,.13),(.125,.185)],7)
    at(lathe('cup',[(0,0)]+cp+[(r-.01,max(z,.014)) for r,z in cp][::-1]+[(0,.014)],clay,128),cx_,cy_,T+.045);at(lathe('cupr',[(.112,.183),(.128,.182),(.128,.191),(.112,.191)],gold,96),cx_,cy_,T+.045)
    cof=mat('cof',(.035,.012,.004),.12);at(lathe('cofl',[(0,.165),(.113,.165)],cof,64),cx_,cy_,T+.045)
    at(lathe('sauc2',cr([(0,.012),(.09,.012),(.16,.03),(.19,.045),(.192,.05),(.16,.04),(.09,.022),(0,.022)],5),gold,128),cx_,cy_)
    area((-1.6,-3.6,1.5),(0,Y,.4),.5,1.4,(1,.78,.55),26);area((1.7,-2.4,1.3),(0,Y,.4),.4,1.3,(.4,.6,1),34);area((0,-2.2,.9),(0,Y,.35),1.8,.4,(1,.8,.6),14)
    cam((.02,-6.6,.70),(.0,Y,.50),62,2.2,(0,Y-.15,.45))
S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(f"{out}/{name}.png");bpy.ops.render.render(write_still=True)
