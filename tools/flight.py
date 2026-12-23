import sys
sys.argv=[sys.argv[0]]+[x for x in sys.argv[1:] if not x.startswith('name=')]
src=open('scene.py').read();exec(src[:src.index("# ---------- camera")])

# second film: a flight down an avenue of hookahs to a giant moon
SC=2.6;Y0=21
for o in moon:
    oy=o.location.y;o.scale=(SC,)*3;o.location=(-.3,Y0+oy*SC,MZ*SC-.9)
for o in list(S.objects):
    if o.name.startswith('pl1'):o.hide_render=True
base_=[(o,o.location.copy()) for o in hk+[P2,P2g]]
for o in list(S.objects):
    if o.type=='LIGHT':bpy.data.objects.remove(o)
for r in range(8):
    for sd in (-1,1):
        dx=sd*1.35-HX;dy=r*2.5+.62;c=math.cos(math.pi if sd<0 else 0)
        for o,l in base_:
            if r==0 and sd==1:n=o
            else:n=o.copy();S.collection.objects.link(n);dry.objects.link(n)
            x,y=l.x-HX,l.y+.62
            n.location=(HX+dx+x*c,-.62+dy+y*c-0,l.z)
            if sd<0:n.rotation_euler.z+=math.pi
for sd,col,p in ((-1,(1,.78,.55),1500),(1,(.34,.5,1),2100)):
    for y in (2,10,18):area((sd*5,y,4.2),(0,y,1.3),7.5,1.0,col,p*.42)
area((0,9,7),(0,9,0),1.2,20,(.55,.68,1),700)
area((0,9,4),(0,21,6),8,2,(1,.75,.5),900)
rnd=random.Random(3);em=mat('ember',(0,0,0),1,em=(1,.17,.015),es=26);embers=[]
em0=lathe('emb',[(0,-.011),(.009,-.004),(.009,.004),(0,.011)],em,8)
for i in range(330):
    o=em0.copy() if i else em0
    if i:S.collection.objects.link(o)
    o.scale=(rnd.uniform(.4,1.15),)*3;embers.append((o,rnd.uniform(-3.4,3.4),rnd.uniform(-7,19),rnd.uniform(0,5.5),rnd.uniform(.6,2),rnd.uniform(0,6.3)))
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;c.clip_start=.01;c.dof.use_dof=True
S.render.image_settings.file_format='PNG'
for f in frames:
    fn=f"{out}/{mode}_{f:03d}.png"
    if os.path.exists(fn):continue
    u=f/(N-1);e=u*u*(3-2*u)*.5+u*.5;tall=mode=='tall'
    y=-6.5+e*(20.5 if not tall else 19.5);co.location=(.35*math.sin(e*5.2),y,.72+1.5*e**1.6)
    tz=1.55+4.2*max(0,e-.25)**1.15;tg=Vector((-.15*e,y+9,co.location.z+(tz-co.location.z)*.62+.25))
    co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler();co.rotation_euler.rotate_axis('Z',.05*math.sin(e*5.2+.6))
    c.lens=30 if not tall else 34;c.dof.aperture_fstop=1.1;c.dof.focus_distance=max(3.2,(9 if e<.6 else 9+(e-.6)*4))
    for o,x,yy,z,v,ph in embers:o.location=(x+.3*math.sin(u*4+ph),yy,(z+u*v*1.6)%5.5+.1)
    wn.inputs['W'].default_value=u*3
    S.render.filepath=os.path.abspath(fn);bpy.ops.render.render(write_still=True)
