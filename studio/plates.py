# The empty set behind the floating ingredients, one light mood per scene.
import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from fly import *
import fly
exec(compile(PRE+HIDE,'pl','exec'));_setup();c=camera((0,-5,1),(0,0,0))
for o in bpy.data.objects:
    if o.type=='LIGHT': o.visible_glossy=False   # no bright patches on the wood
for q in range(6):
    aim(c,0);c.location.x+=q*D;c.data.dof.aperture_fstop=.16;p=f'{S}cine/plate/{q}.png';os.makedirs(S+'cine/plate',exist_ok=True)
    if not os.path.exists(p): render(p,1280,720,16,.45)
print('PLATES-END',flush=True)
