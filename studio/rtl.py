# Label patches for mirrored (right-to-left) pages: re-render only the bottle area with a mirrored label.
import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from film import *
from bpy_extras.object_utils import world_to_camera_view as W2C
n=16;build();c=camera((0,-5,1),(0,0,0));s=bpy.context.scene
for f in range(-1,5*n+2):
    aim(c,min(5,max(0,f/n)))
    for o,k in((c,'location'),(c,'rotation_euler'),(c.data,'lens'),(c.data.dof,'focus_distance'),(c.data.dof,'aperture_fstop')): o.keyframe_insert(k,frame=f+10)
labs=[o for o in bpy.data.objects if o.type=='MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('label')]
for me in {o.data for o in labs}:
    for u in me.uv_layers[0].data: u.uv=(1-u.uv[0],u.uv[1])
s.render.use_motion_blur=True;s.render.motion_blur_shutter=.45;s.render.use_border=True;s.render.use_crop_to_border=False;s.render.film_transparent=False;s.render.resolution_x=1440;s.render.resolution_y=810
print('labels',len(labs),flush=True)
for f in [i*n for i in (0,1,5)]+[] if 'stops' in sys.argv else [i*n for i in (0,1,5)]+[f for f in range(81) if (f<=26 or f>=70) and f%n]:
    if os.path.exists(f'{S}cine/rtl/{f:02d}.txt'): continue
    s.frame_set(f+10);X=[];Y=[]
    for g in(-.3,.3):
        s.frame_set(f+10,subframe=0);bpy.context.view_layer.update()
        for o in labs:
            for k in(0,16,32,48,64,20*65,20*65+32,20*65+64): 
                p=W2C(s,c,o.matrix_world@o.data.vertices[k].co)
                if p.z>0 and -.3<p.x<1.3: X.append(p.x);Y.append(p.y)
    if not X or max(X)<0 or min(X)>1: print('SKIP',f,flush=True);continue
    x0,x1,y0,y1=max(0,min(X)-.05),min(1,max(X)+.05),max(0,min(Y)-.05),min(1,max(Y)+.05)
    r=s.render;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,y0,y1
    u=min(f%n,n-f%n);render(f'{S}cine/rtl/{f:02d}.png',1440,810,{0:80,1:36,2:28,3:24}.get(u,20),.6)
    open(f'{S}cine/rtl/{f:02d}.txt','w').write(f'{x0} {1-y1} {x1} {1-y0}')
print('RTL done')
