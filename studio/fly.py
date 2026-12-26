import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
import inspect,film
from film import *
PRE=inspect.getsource(film.build).split('    # 0 hero')[0].replace('def build():','def _setup():')
FL=[]
# Pull each camera back and to the right, so floating things have air around them: (distance, right, up)
for q,(k,dx,dz) in enumerate([(1.03,.06,.03),(1.09,.20,.02),(1.24,.10,.16),(1.40,.26,.20),(1.34,.16,.16),(1.05,.22,.05)]):
    (px,py,pz),(tx,ty,tz),lens,fs,fo=film.CAM[q];film.CAM[q]=((tx+(px-tx)*k+dx,ty+(py-ty)*k,tz+(pz-tz)*k+dz),(tx+dx,ty,tz+dz),lens,fs*1.15,fo)
def corners(o):
    out=[o.matrix_world@Vector(c) for c in o.bound_box] if o.type=='MESH' else []
    for k in o.children: out+=corners(k)
    return out
def fly(fn,at,tilt=(0,0,0),spin=0,sway=(0,0,0),bob=.05,ph=0.,orbit=None,s=1):
    """Lift whatever fn builds to a point in the air and give it a seamless loop of movement."""
    was=set(bpy.data.objects);fn();new=[o for o in bpy.data.objects if o not in was and o.parent is None and o.users_collection];bpy.context.view_layer.update()
    P=[p for o in new for p in corners(o)];c=Vector([(min(p[i] for p in P)+max(p[i] for p in P))/2 for i in range(3)]);e=link(bpy.data.objects.new('fly',None));e.scale=(s,)*3
    for o in new: o.parent=e;o.location=o.location-c
    FL.append((e,Vector(at),tilt,spin,sway,bob,ph,orbit));return e
def pose(t):   # t runs 0..1 and closes on itself
    w=math.tau*t
    for e,at,tilt,spin,sway,bob,ph,orb in FL:
        p=at.copy()
        if orb: cx,cy,r,a,k=orb;g=a+w/3;p=Vector((cx+r*math.cos(g),cy+r*.75*math.sin(g),at.z))
        p.z+=bob*math.sin(w+ph);p.x+=bob*.45*math.sin(w+ph*1.7+1);e.location=p
        R=Euler([tilt[i]+sway[i]*math.sin(w+ph+i*1.3) for i in range(3)]).to_matrix()@Matrix.Rotation(w*spin,3,'Z');e.rotation_euler=R.to_euler()
HIDE='''
    for o in [half]+H:
        for q in list(o.users_collection): q.objects.unlink(o)
'''
SC=['''
    x=X(0);C=x+.44
    fly(lambda:bottleat(x,0,0),(C,.25,1.56),(.0,.13,-.12),0,(.02,.045,.30),.07,0,s=.86)
    fly(lambda:sit(pom,x,0,0,.5,.9),(C+1.02,.45,1.28),(.35,.3,0),1,(.1,.1,0),.10,1.9)
    fly(lambda:halfat(x,0,0,-.50,-.14,.86),(C-.88,-.35,1.02),(0,-.12,0),0,(.12,.10,.30),.09,3.6)
    fly(lambda:branch([(x-.7,0,0),(x-.25,.1,.22),(x+.25,.1,.5),(x+.6,.1,.95)],6,24,ob),(C+.98,.75,2.25),(.1,.1,.2),0,(.10,.12,.22),.08,2.6)
    fly(lambda:branch([(x-.6,0,0),(x-.2,.05,.12),(x+.25,.05,.2),(x+.6,.1,.22)],3,20,og),(C-.72,.65,2.12),(.0,.5,.1),0,(.12,.12,.2),.08,.7)
    fly(lambda:sticks(x,0,1.2,2),(C+.95,-.35,.58),(.25,-.35,0),0,(.15,.15,.35),.07,4.4)
    for k in range(3):
        a0=k*math.tau/3
        for j,(rad,z,da) in enumerate([(1.12,.40,.2),(.98,1.84,.95),(1.22,.50,1.45),(1.05,2.12,1.9)]): fly(lambda:inst([og,ob,og,og][j],(x,0,0),(1+j,j,0)),(0,0,z),(j,j*2,0),1,(.2,.2,0),.06,j*1.3,(C,.2,rad,a0+da,3))
        for j in range(5): fly(lambda:inst(ar[j%len(ar)],(x,0,0),(1.57,j,j),1.1),(0,0,[.42,.52,1.78,1.98,2.2][j]),(j,j,0),1,(.3,.3,0),.05,j*1.1,(C,.0,.78+.13*(j%4),a0+.5+j*1.21,3))
        fly(lambda:inst(cd,(x,0,0)),(0,0,.55),(1,.4,0),1,(.2,.2,0),.05,2,(C,.1,1.3,a0+1.1,3))
    fly(lambda:inst(an[0],(x,0,0)),(C-.42,-.75,.52),(1.0,.2,.3),0,(.25,.25,.5),.06,5.1);fly(lambda:inst(an[1],(x,0,0)),(C+.55,-.7,.98),(1.2,-.3,1),0,(.25,.2,.5),.07,2.2)
''','''
    x=X(1);C=x+.50
    fly(lambda:bottleat(x,0,0),(C-.05,.2,1.56),(0,-.10,.10),0,(.02,.05,.32),.07,1.,s=.88)
    fly(lambda:(sit(b2,x,0,0,2.2,.80),pile([og,ob,og],x,0,.40,.36,21,1,.20)),(C+.92,.1,.62),(.16,-.14,0),0,(.05,.05,.35),.07,3.)
    fly(lambda:branch([(x-.7,0,0),(x-.25,.1,.2),(x+.25,.1,.45),(x+.6,.1,.9)],12,28,og),(C+.92,.7,1.95),(.1,.1,.2),0,(.10,.12,.22),.08,2.)
    fly(lambda:branch([(x-.7,0,0),(x-.2,.05,.10),(x+.25,.05,.16),(x+.7,.1,.14)],9,24,og),(C-.86,.3,1.55),(.1,.45,.2),0,(.12,.14,.2),.08,.4)
    fly(lambda:branch([(x-.5,0,0),(x-.1,.05,.08),(x+.4,.05,.1)],5,14,ob),(C-.70,-.3,.62),(.2,-.2,.4),0,(.14,.14,.25),.07,4.)
    for k in range(3):
        a0=k*math.tau/3
        for j,(rad,z,da) in enumerate([(1.05,.36,.2),(.95,1.80,.75),(1.15,2.05,1.2),(.90,2.25,1.75),(1.2,.46,1.6)]): fly(lambda:inst([og,ob][j%2],(x,0,0),(1+j,j,0),1.05),(0,0,z),(j,j*2,0),1,(.2,.2,0),.06,j*1.3,(C,.2,rad,a0+da,3))
''','''
    x=X(2);C=x+.18;T=[('turm',[(.3,(.42,.17,.008)),(.6,(.68,.31,.015)),(.8,(.8,.42,.04))]),('papr',[(.3,(.22,.016,.006)),(.6,(.42,.04,.012)),(.8,(.58,.09,.02))]),('cumi',[(.3,(.13,.06,.02)),(.6,(.27,.14,.05)),(.8,(.42,.25,.10))])]
    def bowl(n,cc,s):
        sit(b2,x,0,0,1.4,s);h=heap(n,cc,.47*s/.8,.26);h.location=(x,0,.50*s)
    for (n,cc),at,ti,ph in zip(T,[(C-.10,-.30,.62),(C+.76,.25,.92),(C-.66,.45,1.02)],[(.16,.10,0),(.12,-.16,0),(.12,.18,0)],[0,2.1,4.2]): fly(lambda:bowl(n,cc,.66),at,ti,0,(.05,.06,.45),.07,ph)
    fly(lambda:sticks(x,0,1.2,3),(C+.62,-.75,.42),(.25,-.30,.2),0,(.14,.14,.35),.06,1.2,s=.8)
    fly(lambda:saf(x,0,.15,240,.0),(C-.62,-.80,.50),(.5,.1,0),0,(.12,.12,.4),.05,3.3)
    for k in range(3):
        a0=k*math.tau/3
        fly(lambda:inst(an[0],(x,0,0)),(0,0,.50),(1.0,.3,.2),1,(.2,.2,0),.06,.5,(C,-.05,1.12,a0+.3,3));fly(lambda:inst(an[1],(x,0,0),(0,0,0),.85),(0,0,1.32),(.8,-.3,.2),1,(.2,.2,0),.06,2.5,(C,.1,.95,a0+1.2,3))
        for j in range(5): fly(lambda:inst(cd,(x,0,0)),(0,0,[.28,.55,1.2,1.42,.9][j]),(j,1.2+j,0),1,(.3,.3,0),.05,j*1.1,(C,0,[.75,1.25,.8,1.15,1.3][j],a0+j*.43,3))
''','''
    x=X(3);C=x+.42
    fly(lambda:sit(pom,x,0,0,.5,.92),(C+.18,.35,1.32),(.3,.25,0),1,(.1,.1,0),.09,0)
    fly(lambda:halfat(x,0,0,-.42,.10,.92),(C-.12,-.45,.62),(0,.1,0),0,(.12,.10,.35),.08,1.5)
    fly(lambda:sit(lem,x,0,0,1,1.1),(C-.86,.0,1.12),(.5,.7,0),1,(.1,.1,0),.09,2.6)
    fly(lambda:sit(lem,x,0,0,2,1.05),(C+.92,-.25,.62),(1.2,-.4,0),1,(.1,.1,0),.08,4.4)
    fly(lambda:sit(lime,x,0,0,2,1.05),(C+.98,.1,1.36),(.4,-.6,0),1,(.1,.1,0),.08,3.3)
    fly(lambda:sit(on,x,0,0,1,.95),(C-.60,.6,1.72),(.3,.4,0),0,(.12,.12,.4),.08,5.2)
    fly(lambda:sit(lime,x,0,0,5,.9),(C-.92,-.2,.42),(1.4,.2,0),1,(.1,.1,0),.07,.9)
    for j,(at,ti) in enumerate([((C+.50,-.75,.30),(.9,.2,0)),((C-.42,.1,1.98),(.5,.4,1)),((C+.75,.5,1.90),(.3,-.4,2)),((C-1.18,.2,.80),(.7,.6,3))]): fly(lambda:mint(ml,(x,0,0),.8,2+j),at,ti,0,(.2,.2,.5),.08,j*1.7)
    for k in range(3):
        a0=k*math.tau/3
        for j in range(6): fly(lambda:inst(ar[j%len(ar)],(x,0,0),(1.57,j,j),1.15),(0,0,[.30,1.95,1.0,.55,1.6,2.1][j]),(j,j,0),1,(.3,.3,0),.05,j*1.1,(C,.1,[1.0,.8,1.25,1.3,1.2,1.05][j],a0+j*.36,3))
''','''
    x=X(4);C=x+.24
    def bk(i): b=baklava(cr,i);b.location=(x,0,0)
    fly(lambda:sit(plate,x,0,0,.3,.52),(C-.18,.1,.30),(.10,.06,0),1,(.04,.04,0),.05,0)
    for i,(at,ti) in enumerate([((C-.52,.0,.74),(.25,.16,.2)),((C+.10,.15,.92),(.22,-.20,-.3)),((C-.30,.2,1.36),(.30,.24,.6))]): fly(lambda:bk(i),at,ti,0,(.09,.09,.45),.07,i*2.1)
    fly(lambda:teaglass(),(C+.86,-.05,.86),(.05,-.09,0),0,(.03,.045,.3),.07,1.3,s=.95)
    for i,(at) in enumerate([(C+.50,-.65,.36),(C-.92,-.2,.50),(C+.62,.4,1.52),(C-.96,.3,1.28)]): fly(lambda:inst(dt[i],(x,0,0),(1.57,0,.5+i)),at,(.4*i,.5,0),1,(.2,.2,0),.07,i*1.6)
    for k in range(3):
        a0=k*math.tau/3
        for j in range(6): fly(lambda:inst(pi[j%3],(x,0,0),(.75,0,j),1.05),(0,0,[.26,.50,1.12,1.62,1.36,.20][j]),(j,j*.7,0),1,(.3,.3,0),.05,j*1.1,(C,.05,[1.0,1.22,1.25,.85,1.1,.8][j],a0+j*.37,3))
''','''
    x=X(5);C=x+.50
    def bk(i): b=baklava(cr,i);b.location=(x,0,0)
    fly(lambda:bottleat(x,0,0),(C,.45,1.62),(0,.08,-.05),0,(.02,.045,.3),.07,0,s=.86)
    fly(lambda:sit(pom,x,0,0,.5,.86),(C+1.08,.5,1.72),(.35,.3,0),1,(.1,.1,0),.09,1.9)
    fly(lambda:halfat(x,0,0,-.45,.2,.80),(C-.90,-.1,.86),(0,-.1,0),0,(.12,.1,.3),.08,3.6)
    fly(lambda:teaglass(),(C+.86,-.35,.82),(.05,-.10,0),0,(.03,.045,.3),.07,2.4,s=.85)
    fly(lambda:bk(0),(C-.22,-.70,.40),(.25,.16,.3),0,(.09,.09,.4),.06,1.,s=.85);fly(lambda:bk(1),(C+.42,-.75,.36),(.25,-.18,-.3),0,(.09,.09,.4),.06,4.,s=.85)
    fly(lambda:sit(lem,x,0,0,1,1.),(C-1.05,.4,1.72),(.5,.7,0),1,(.1,.1,0),.08,2.6);fly(lambda:sit(lem,x,0,0,3,.95),(C+1.50,-.2,1.02),(1.2,-.4,0),1,(.1,.1,0),.08,4.4)
    fly(lambda:branch([(x-.7,0,0),(x-.25,.1,.22),(x+.25,.1,.5),(x+.6,.1,.95)],24,24,ob),(C+.72,.9,2.42),(.1,.2,.2),0,(.1,.12,.22),.08,2.6)
    fly(lambda:branch([(x-.6,0,0),(x-.2,.05,.12),(x+.25,.05,.2),(x+.6,.1,.22)],21,20,og),(C-.66,.7,2.40),(0,.5,.1),0,(.12,.12,.2),.08,.7)
    fly(lambda:sticks(x,0,1.2,2),(C+1.32,-.5,.45),(.25,-.35,0),0,(.15,.15,.35),.07,4.4,s=.85);fly(lambda:inst(an[0],(x,0,0)),(C-.86,-.8,.36),(1.,.2,.3),0,(.25,.25,.5),.06,5.1)
    for k in range(3):
        a0=k*math.tau/3
        for j,(rad,z,da) in enumerate([(1.15,2.05,.2),(1.05,.62,.9),(1.3,2.3,1.5)]): fly(lambda:inst([og,ob,og][j],(x,0,0),(1+j,j,0)),(0,0,z),(j,j*2,0),1,(.2,.2,0),.06,j*1.3,(C,.2,rad,a0+da,3))
        for j in range(4): fly(lambda:inst(ar[j%len(ar)] if j%2 else pi[j%3],(x,0,0),(1.57,j,j),1.1),(0,0,[.5,1.95,.65,2.2][j]),(j,j,0),1,(.3,.3,0),.05,j*1.1,(C,.0,[1.3,.85,1.45,1.2][j],a0+j*.5,3))
''']
from bpy_extras.object_utils import world_to_camera_view as W2C
W,H=1280,720
def labels(): return [o for o in bpy.data.objects if o.type=='MESH' and o.users_collection and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('label')]
def flip(labs):
    for me in {o.data for o in labs}:
        for u in me.uv_layers[0].data: u.uv=(1-u.uv[0],u.uv[1])
def patch(p,labs,c,spp):
    """Same frame again, only around the label, with the label mirrored: right-to-left pages mirror the picture."""
    if os.path.exists(p[:-4]+'.txt'): return
    s=bpy.context.scene;bpy.context.view_layer.update();X=[];Y=[]
    for o in labs:
        for k in (0,16,32,48,64,20*65,20*65+32,20*65+64):
            q=W2C(s,c,o.matrix_world@o.data.vertices[k].co)
            if q.z>0 and -.3<q.x<1.3: X.append(q.x);Y.append(q.y)
    if not X or max(X)<0 or min(X)>1: return
    r=s.render;b=(max(0,min(X)-.04),min(1,max(X)+.04),max(0,min(Y)-.04),min(1,max(Y)+.04));r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b;r.use_border=True;r.use_crop_to_border=False
    flip(labs);render(p,W,H,spp,.6);flip(labs);r.use_border=False;open(p[:-4]+'.txt','w').write(f'{b[0]} {1-b[3]} {b[1]} {1-b[2]}')
if __name__=='__main__':
    mode=sys.argv[1];s=None
    if mode=='depth':   # how far away everything is, for the pointer parallax
        exec(compile(PRE+HIDE+''.join(SC),'fly','exec'));_setup();c=camera((0,-5,1),(0,0,0));s=bpy.context.scene;pose(0)
        m=bpy.data.materials.new('z');m.use_nodes=True;t=m.node_tree;t.nodes.clear();cd_=t.nodes.new('ShaderNodeCameraData');mr=t.nodes.new('ShaderNodeMapRange')
        for k,v in ((1,4),(2,13),(3,1),(4,0)): mr.inputs[k].default_value=v
        em=t.nodes.new('ShaderNodeEmission');o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(cd_.outputs['View Z Depth'],mr.inputs[0]);t.links.new(mr.outputs[0],em.inputs[0]);t.links.new(em.outputs[0],o.inputs[0]);bpy.context.view_layer.material_override=m
        s.render.engine='CYCLES';s.cycles.samples=4;s.cycles.max_bounces=0;s.render.resolution_x=200;s.render.resolution_y=112;s.view_settings.view_transform='Raw';s.render.use_persistent_data=True;os.makedirs(S+'cine/depth2',exist_ok=True)
        for f in range(81): aim(c,f/16);c.data.dof.use_dof=False;s.render.filepath=f'{S}cine/depth2/{f:02d}.png';bpy.ops.render.render(write_still=True)
        print('DEPTH ok',flush=True);sys.exit()
    if mode=='move':
        exec(compile(PRE+HIDE+''.join(SC),'fly','exec'));_setup();c=camera((0,-5,1),(0,0,0));s=bpy.context.scene;pose(0);labs=labels()
        for f in range(-1,82):
            aim(c,min(5,max(0,f/16)))
            for o,k in((c,'location'),(c,'rotation_euler'),(c.data,'lens'),(c.data.dof,'focus_distance'),(c.data.dof,'aperture_fstop')): o.keyframe_insert(k,frame=f+10)
        s.render.use_motion_blur=True;s.render.motion_blur_shutter=.45;d=f'{S}cine/move';os.makedirs(d,exist_ok=True);os.makedirs(d+'r',exist_ok=True)
        for f in range(81):
            if f%16==0: continue
            s.frame_set(f+10);u=min(f%16,16-f%16);n={1:28,2:24}.get(u,18);p=f'{d}/{f:02d}.png'
            if not os.path.exists(p): render(p,W,H,n,.6)
            if u<=4 and round(f/16) in (0,1,5): patch(f'{d}r/{f:02d}.png',labs,c,n)
        print('MOVEDONE',flush=True);sys.exit()
    for q in [int(v) for v in sys.argv[2].split(',')]:
        FL.clear();exec(compile(PRE+HIDE+SC[q],'fly','exec'));_setup();c=camera((0,-5,1),(0,0,0));aim(c,q);labs=labels()
        if mode=='still': pose(.12);render(f'{S}cine/ft{q}.png',800,450,20,.6);continue
        d=f'{S}cine/fly{q}';os.makedirs(d,exist_ok=True);os.makedirs(d+'r',exist_ok=True)
        for f in range(48):
            p=f'{d}/{f:02d}.png';pose(f/48)
            if not os.path.exists(p): render(p,W,H,24,.6)
            if q in (0,1,5): patch(f'{d}r/{f:02d}.png',labs,c,24)
        print('SCENE done',q,flush=True)
    print('FLYDONE',flush=True)
