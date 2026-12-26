import sys;sys.path.insert(0,'/tmp/claude-0/s/978850542632/scratchpad/cine')
from film import *
n=16;build();c=camera((0,-5,1),(0,0,0));s=bpy.context.scene
for f in range(-1,5*n+2):
    aim(c,min(5,max(0,f/n)));e=c.rotation_euler
    c.keyframe_insert('location',frame=f+10);c.keyframe_insert('rotation_euler',frame=f+10);c.data.keyframe_insert('lens',frame=f+10);c.data.dof.keyframe_insert('focus_distance',frame=f+10);c.data.dof.keyframe_insert('aperture_fstop',frame=f+10)
if sys.argv[1]=='depth':
    m=bpy.data.materials.new('z');m.use_nodes=True;t=m.node_tree;t.nodes.clear();cd=t.nodes.new('ShaderNodeCameraData');mr=t.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=4;mr.inputs[2].default_value=13;mr.inputs[3].default_value=1;mr.inputs[4].default_value=0;em=t.nodes.new('ShaderNodeEmission');o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(cd.outputs['View Z Depth'],mr.inputs[0]);t.links.new(mr.outputs[0],em.inputs[0]);t.links.new(em.outputs[0],o.inputs[0]);bpy.context.view_layer.material_override=m
    c.data.dof.use_dof=False;s.render.engine='CYCLES';s.cycles.samples=4;s.cycles.max_bounces=0;s.render.resolution_x=200;s.render.resolution_y=112;s.view_settings.view_transform='Raw';s.render.use_persistent_data=True
    for f in range(5*n+1): s.frame_set(f+10);s.render.filepath=f'{S}cine/depth/{f:02d}.png';bpy.ops.render.render(write_still=True)
    print('DEPTH ok');sys.exit()
s.render.use_motion_blur=True;s.render.motion_blur_shutter=.45
order=[i*n for i in range(6)]+[f for f in range(5*n+1) if f%n]
for f in order:
    if sys.argv[1]=='stops' and f%n: continue
    p=f'{S}cine/film/{f:02d}.png'
    if os.path.exists(p): continue
    s.frame_set(f+10);u=min(f%n,n-f%n);render(p,1440,810,{0:80,1:36,2:28,3:24}.get(u,20),.6)
print('FILM done',flush=True)
