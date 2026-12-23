s=open('snipb.py').read()
pre=s[:s.index("HS=[]")]
ar=s[s.index("def area("):s.index("area((.6,2.6")]
bk=s[s.index("back=mat('back'"):s.index("c=bpy.data.cameras.new('c')")]
bk=bk.replace('(-.6,-.6,-2.2)','(-.6,-.2,-4.6)').replace('l.energy=1500','l.energy=700')
new=pre+ar+bk+r'''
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
area((-.6,4.2,2.6),(-.5,-.6,-.4),5.5,1.6,(1,.88,.76),260);area((-5.0,.6,-2.4),(-.6,-.8,-.5),1.4,4,(1,.60,.38),330);area((4.6,1.4,-2.6),(-.3,-.8,-.5),1.4,4,(.78,.86,1),330);area((-3.4,.4,4.4),(-.4,-.6,0),1.4,2.6,(1,.84,.70),420);area((1.8,-.2,6.8),(.6,.3,0),2.8,.5,(1,.95,.9),70)
c=bpy.data.cameras.new('c');CO=bpy.data.objects.new('c',c);S.collection.objects.link(CO);S.camera=CO;dyn=[]
rk=RG.normal(0,1,(NS,4));lk=RG.random(130)[ck];held=lk>.17;spin=.30*cj[:,0]+.03*rk[:,0]
def pose(p):
    for q in dyn:bpy.data.hair_curves.remove(q)
    dyn.clear()
    th=th_at(p);op=math.radians(9)*ss(.60,.78,p);A_.rotation_euler.z=th+op;B_.rotation_euler.z=-th-op
    rig.location=(PX+1.5*(1-ss(-.35,.16,p))+2.8*ss(.66,1.0,p),CY+.25*ss(.66,1,p),.10*0);rig.rotation_euler=(math.radians(-8),math.radians(4),math.pi)
    up=ss(.53,.90,p);comb.location=(-.5-.5*up,.98+2.3*up,-.18-.3*up);comb.rotation_euler=(math.radians(-6-18*up),0,math.radians(1.5+7*up))
    cut=p>=tc
    if (~cut).any():dyn.append(curves(sect(vv*np.ones((NS,1)))[~cut],.0042))
    if cut.any():
        lo=float(ss(.50,.80,p));dyn.append(curves(sect(vv*vc,lo)[cut],.0042,.8))
        G=sect(vc+(1-vc)*vv);hm_=cut&held;cut=cut&~held
        if hm_.any():
            R3=np.array(Matrix.Rotation(math.radians(5.5*up),3,'Z')@Matrix.Rotation(math.radians(-18*up),3,'X'));o0=np.array([-.5,.98,-.18]);H=(G[hm_]-o0)@R3.T+np.array(comb.location);dyn.append(curves(H,.0042,.8))
        if not cut.any():cut[np.argmin(tc)]=True
        F=G[cut];ctr=F.mean(1,keepdims=True);t_=np.clip((p-np.maximum(tc[cut],.0)-.035-.045*np.abs(cj[cut,3])-.006*np.abs(rk[cut,3])),0,1)[:,None]
        R=F-ctr;a=(spin[cut][:,None]*3.6*t_);ca,sa=np.cos(a),np.sin(a);x=R[...,0]*ca-R[...,1]*sa;y=R[...,0]*sa+R[...,1]*ca;b_=(.5+.5*cj[cut,1:2])*t_;z=R[...,2]+y*np.sin(b_);y=y*np.cos(b_)
        bend=(np.linspace(-1,1,KS)[None]**2)*.16*np.minimum(1,4*t_)*cj[cut,2:3];x=x+bend*np.cos(a)*.5
        dx=(.55*cj[cut,0:1]+.10*rk[cut,1:2])*t_+.10*np.sin(9*t_+cj[cut,2:3]*3)*np.minimum(1,t_*5);dz=.9*np.minimum(1,t_*5)+(1.2+.30*cj[cut,3:4]+.08*rk[cut,2:3])*t_*1.6;dy=-13.5*t_**1.75*(1+.12*cj[cut,3:4]+.03*rk[cut,3:4])
        dyn.append(curves(np.stack([x+ctr[...,0]+dx,y+ctr[...,1]+dy,z+ctr[...,2]+dz],-1),.0042,.8))
    z_=ss(-.1,.5,p);fz=ss(.54,1,p)
    cam=Vector((.55-.40*z_,.3+.45*z_-.5*fz,14.2-5.6*z_+3.2*fz));tg=Vector((.45-.55*z_,-1.25+.95*z_-1.1*fz,-.2))
    if tall:cam=Vector((-.35,1.1-.3*z_-.2*fz,11.6-2.7*z_+2.0*fz));tg=Vector((-.15-.22*z_,-.75+.35*z_-.8*fz,-.2))
    CO.location=cam;Zc=(cam-tg).normalized();Xc=Vector((0,1,0)).cross(Zc).normalized();Yc=Zc.cross(Xc);CO.rotation_euler=Matrix((Xc,Yc,Zc)).transposed().to_euler();c.lens=50;c.dof.use_dof=True;c.dof.focus_distance=(cam-Vector((-.4,.4,0))).length;c.dof.aperture_fstop=2.4;c.sensor_fit='HORIZONTAL' if not tall else 'VERTICAL'
N=g('n',2)
if __name__=='__main__':
  for f in eval(A.get('f','[0]')):
    fn=os.path.abspath(f"{A['out']}/{A.get('mode','wide')}{f:03d}.png")
    if os.path.exists(fn):continue
    pose(f/(N-1));S.render.filepath=fn;bpy.ops.render.render(write_still=True);print('F',f,flush=True)
'''
open('head.py','w').write(new)
