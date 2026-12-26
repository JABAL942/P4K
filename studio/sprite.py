# Photographs every ingredient on its own, turning, with a transparent background. Usage: sprite.py still|all [names]
import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
import inspect,film,json
from film import *
from bpy_extras.object_utils import world_to_camera_view as W2C
PRE=inspect.getsource(film.build).split('    # 0 hero')[0].replace('def build():','def _setup():').replace("    for i,(kc,kp,fc,wc,wp) in enumerate([","    for i,(kc,kp,fc,wc,wp) in enumerate([][:0] and [")
FULL=lambda n:[k/n*math.tau for k in range(n)]
ARC=lambda a,b,n:[a+(b-a)*k/(n-1) for k in range(n)]
# name: (what to build, size in scene units, pixels of the long side, forward tilt, turning angles, key light colour)
ITEMS='''
    def olivebunch():
        rn=random.Random(4);P=[]
        while len(P)<8:
            p=Vector((rn.gauss(0,.13),rn.gauss(0,.13),rn.gauss(0,.11)))
            if all((p-w).length>.155 for w in P): P.append(p)
        for k,p in enumerate(P): inst([og,ob,og][k%3],p,rr(rn),1+.1*rn.random())
        if 'oleaf' not in bpy.data.materials: leafmat('oleaf',(.075,.12,.03),(.36,.40,.28),(.30,.34,.16),.36)
        for k in range(5): inst(leafmesh(f'ox{k}',.42,.06,bpy.data.materials['oleaf'],.1+.1*k,.35,.004,k),(0,0,.05),(k*1.3,k*.8-1.2,k*1.26))
    def bundle():
        for k,(a,b) in enumerate([(0,0),(.19,.02),(.09,.165)]): inst(cin[k],(a,-b,0),(0,.05*(k-1),k*2.),1)
        tw=noisy('twine2',[(.3,(.30,.20,.09)),(.7,(.58,.44,.24))],40,6,.5,.004,Roughness=.95)
        for z in (-.05,-.025,0,.025): tube('tw',[(-.115+.0,-.02,z),(-.05,-.22,z+.004),(.10,-.285,z),(.25,-.20,z-.004),(.305,.0,z),(.24,.115,z),(.09,.125,z),(-.07,.10,z),(-.115,-.02,z)],.014,tw,8,.1)
    def spice(n,c,s=.8): sit(b2,0,0,0,1.4,s);h=heap(n,c,.47*s/.8,.26);h.location=(0,0,.50*s)
    def tomato():
        m=mat('tom',Base_Color=(.62,.022,.010),Roughness=.16,Coat_Weight=.55,Coat_Roughness=.06,Subsurface_Weight=.30,Subsurface_Scale=.06);nz=N(m,'ShaderNodeTexNoise',Scale=2.2,Detail=6);cr=N(m,'ShaderNodeValToRGB');e=cr.color_ramp.elements;e[0].position=.32;e[0].color=(.50,.010,.006,1);e[1].position=.72;e[1].color=(.78,.065,.016,1);L(m,nz.outputs[0],cr.inputs[0]);L(m,cr.outputs[0],B(m).inputs['Base Color'])
        n2=N(m,'ShaderNodeTexNoise',Scale=60,Detail=4);bp=N(m,'ShaderNodeBump',Strength=.05,Distance=.004);L(m,n2.outputs[0],bp.inputs['Height']);L(m,bp.outputs[0],B(m).inputs['Normal'])
        def f(p,a,t):
            lob=1+.035*math.cos(5*a+.6)*math.sin(t)**.7+.02*math.cos(3*a+2);r=.38*lob*(1+.02*fb(p*1.3));d=.13*math.exp(-(t/.34)**2)+.05*math.exp(-((math.pi-t)/.3)**2);return Vector((p.x*r,p.y*r,p.z*.31-(d if p.z>0 else -d)))
        ball('tom',f,m,120,80);lm=leafmat('calyx',(.07,.16,.03),(.16,.26,.09),(.13,.24,.07),.6,7.)
        for k in range(6): l=leafmesh(f'cx{k}',.27+.03*(k%2),.035,lm,-.35-.12*(k%3),.3,.010,k,20,8);inst(l,(0,0,.205),(0,-.42,k*1.047+.2*(k%2)))
        tube('stem',[(0,0,.19),(.01,.0,.25),(.035,.01,.31),(.05,.0,.35)],.022,noisy('stem',[(.3,(.06,.13,.03)),(.7,(.16,.24,.08))],16,6,.4,.006,Roughness=.7),10,.2)
    def sweetplate():
        sit(plate,0,0,0,.3,.60)
        for i,(dx,dy,dz,rz) in enumerate([(-.30,.05,0,.12),(.30,.10,0,-.10),(.0,-.02,.335,.42)]): b=baklava(cr,i);b.location=(dx,dy,.10+dz);b.rotation_euler[2]=rz
    TC=[('turm',[(.3,(.42,.17,.008)),(.6,(.68,.31,.015)),(.8,(.8,.42,.04))]),('papr',[(.3,(.22,.016,.006)),(.6,(.42,.04,.012)),(.8,(.58,.09,.02))]),('cumi',[(.3,(.13,.06,.02)),(.6,(.27,.14,.05)),(.8,(.42,.25,.10))])]
    IT={
    'bottle':(lambda:bottleat(0,0,0),3.3,1100,.04,FULL(40)),
    'pom':(lambda:sit(pom,0,0),2.0,400,.18,FULL(40)),
    'half':(lambda:halfat(0,0,0,0,0),1.85,620,.12,ARC(-.75,.75,14)),
    'brancha':(lambda:branch([(-.62,0,0),(-.22,.05,.08),(.20,.05,.20),(.60,.05,.42)],6,26,og,4,.92),2.8,720,.55,ARC(-.5,.5,11)),
    'branchb':(lambda:branch([(.62,0,0),(.22,.05,.10),(-.20,.05,.16),(-.60,.05,.30)],3,26,ob,4,.92),2.8,720,.95,ARC(-.5,.5,11)),
    'olives':(olivebunch,2.0,420,.2,FULL(36)),
    'tea':(teaglass,2.35,700,.24,[0]),
    'date':(lambda:inst(dt[0],(0,0,0),(0,.35,0)),1.8,340,.5,FULL(36)),
    'date2':(lambda:inst(dt[2],(0,0,0),(0,-.5,0)),1.8,340,.8,FULL(36)),
    'mint':(lambda:mint(ml,(0,0,0),1,2),2.0,420,.6,FULL(36)),
    'cinnamon':(bundle,2.1,440,.35,FULL(36)),
    'anise':(lambda:inst(an[0],(0,0,0),(1.25,0,0)),1.6,380,.35,FULL(36)),
    'bowl':(lambda:spice(*TC[0]),1.9,620,.42,ARC(-.2,1.1,14)),
    'bowlp':(lambda:spice(*TC[1]),1.9,420,.42,ARC(-.6,.6,11)),
    'bowlc':(lambda:spice(*TC[2]),1.9,420,.42,ARC(-.6,.6,11)),
    'saffron':(lambda:saf(0,0,.15,240,0),1.9,420,.5,FULL(36)),
    'pist':(lambda:inst(pi[0],(0,0,0),(.3,.5,0)),1.75,220,.3,FULL(36)),
    'pist2':(lambda:inst(pi[1],(0,0,0),(1.2,.3,0)),1.75,220,.4,FULL(36)),
    'lemon':(lambda:inst(lem,-ctr(lem),(0,0,0)),2.0,440,.15,FULL(40)),
    'tomato':(tomato,2.0,440,.45,FULL(40)),
    'baklava':(sweetplate,2.5,700,.42,ARC(-.3,1.0,14)),
    'aril':(lambda:inst(ar[0],(0,0,0),(1.2,.3,0)),2.,96,.3,FULL(16)),
    'card':(lambda:inst(cd,(0,0,0),(.9,.4,0)),2.,120,.3,FULL(16)),
    'thread':(lambda:inst(th[0],(0,0,0),(0,.5,0)),2.,120,.5,FULL(12)),
    'thread2':(lambda:inst(th[2],(0,0,0),(0,-.4,0)),2.,120,.8,FULL(12)),
    }
'''
exec(compile(PRE.replace('def _setup():','def _setup(N_):')+ITEMS+'    for o in [half]+H:\n        for q in list(o.users_collection): q.objects.unlink(o)\n    return IT[N_][0](),IT[N_][1:],IT.keys()\n','sp','exec'))
def verts(o,out):
    if o.type=='MESH': st=max(1,len(o.data.vertices)//400);out+=[o.matrix_world@v.co for v in list(o.data.vertices)[::st]]
    for c in o.children: verts(c,out)
    return out
def shot(name,mode):
    was=set();_,(size,px,tilt,angs),keys=_setup(name);s=bpy.context.scene;bpy.context.view_layer.update()
    objs=[o for o in s.collection.objects if o.type in('MESH','EMPTY') and o.name not in('t','w')];roots=[o for o in objs if o.parent is None];P=[]
    for o in roots: verts(o,P)
    lo=[min(p[i] for p in P) for i in range(3)];hi=[max(p[i] for p in P) for i in range(3)];c=Vector([(a+b)/2 for a,b in zip(lo,hi)]);ext=max(hi[i]-lo[i] for i in range(3));k=ext/size   # blender units per scene unit
    e=link(bpy.data.objects.new('turn',None))
    for o in roots: o.parent=e;o.location=o.location-c
    for n in('t','w'):
        o=bpy.data.objects.get(n)
        if o: bpy.data.objects.remove(o)
    # studio: warm key from behind left, cool bounce, soft front, dark green room that only reflections see
    q=k*.95;A=lambda l,t,sz,p,col,sy=None:area([v*q for v in l],[v*q for v in t],sz*q,p*q*q,col,(sy or sz)*q)
    A((-3.0,2.4,3.2),(0,0,.1),2.2,300,(1,.80,.56),2.8);A((3.0,1.8,1.8),(0,0,0),1.0,95,(1,.84,.62),2.6);A((-1.6,-4.6,3.2),(0,0,0),2.4,105,(1,.93,.86));A((0,-3.,-3.2),(0,0,0),3.,16,(1,.62,.36))
    r=16*k;w=mesh('room',[(-r,5*k,-r),(r,5*k,-r),(r,5*k,r),(-r,5*k,r)],[(0,1,2,3)],surf('wall','clay_plaster',.14/k,1,tint=(.055,.20,.135),bump=.2));w.visible_camera=False;w.visible_shadow=False;area((1.5*k,3.4*k,-.6*k),(1.2*k,5*k,1.0*k),2*k,62*k*k,(.6,1,.75)).visible_camera=False
    f=mesh('floor',[(-r,-r,-3.2*k),(r,-r,-3.2*k),(r,5*k,-3.2*k),(-r,5*k,-3.2*k)],[(0,1,2,3)],mat('fl',Base_Color=(.07,.030,.014),Roughness=.4));f.visible_camera=False;f.visible_shadow=False
    H=2.6*size*k*.5;cam=camera((0,-9*k,0),(0,0,0),50);cam.data.dof.use_dof=False;cam.data.sensor_fit='HORIZONTAL';half=max(size*.62,1.3)*k;cam.data.angle=2*math.atan(half/(9*k));cam.data.clip_end=1000
    R=lambda a:(Matrix.Rotation(tilt,3,'X')@Matrix.Rotation(a,3,'Z')).to_euler();box=[1,0,1,0]
    for a in angs:
        e.rotation_euler=R(a);bpy.context.view_layer.update()
        s.render.resolution_x=s.render.resolution_y=1000;V=[]
        for o in roots: verts(o,V)
        for v in V: u=W2C(s,cam,v);box=[min(box[0],u.x),max(box[1],u.x),min(box[2],u.y),max(box[3],u.y)]
    pad=.012;box=[max(0,box[0]-pad),min(1,box[1]+pad),max(0,box[2]-pad),min(1,box[3]+pad)];full=round(px/max(box[1]-box[0],box[3]-box[2]));
    if mode=='still': full=round(full*300/px);angs=[angs[len(angs)//2 if len(angs)<30 else 0]]
    rd=s.render;rd.use_border=True;rd.use_crop_to_border=True;rd.border_min_x,rd.border_max_x,rd.border_min_y,rd.border_max_y=box;rd.film_transparent=True;s.cycles.film_transparent_glass=False;rd.image_settings.color_mode='RGBA'
    d=f'{S}cine/sp/';os.makedirs(d+name,exist_ok=True);un=2*half/k   # scene units across the full square
    json.dump(dict(n=len(angs),a0=angs[0],full=len(angs)>=12 and abs(angs[-1]+angs[1]-math.tau-angs[0])<.01,arc=(angs[-1]-angs[0]),x0=(box[0]-.5)*un,x1=(box[1]-.5)*un,y0=(box[2]-.5)*un,y1=(box[3]-.5)*un,tilt=tilt),open(f'{d}{name}.json','w')) if mode!='still' else None
    spp={'bottle':22,'tea':90}.get(name,16);s.cycles.use_light_tree=True
    for i,a in enumerate(angs):
        p=f'{d}{name}/{i:02d}.png' if mode!='still' else f'{d}still-{name}.png'
        if mode!='still' and os.path.exists(p): continue
        e.rotation_euler=R(a);render(p,full,full,spp,.55)
NAMES='bottle pom half brancha branchb olives tea date date2 mint cinnamon anise bowl bowlp bowlc saffron pist pist2 lemon tomato baklava aril card thread thread2'.split()
for n in (sys.argv[2].split(',') if len(sys.argv)>2 else NAMES): shot(n,sys.argv[1]);print('ITEM',n,flush=True)
print('SPRITES-END',flush=True)
