# Close pictures of a model: blender -b --factory-startup -P jungle_look.py -- file out.png  "x,y,z|x,y,z|lens-size" ...   (looked-at point | direction to the camera | width in metres)
import bpy, sys, mathutils, os
f, out, *views = sys.argv[sys.argv.index('--') + 1:]
if f.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=f)
else: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
S = bpy.context.scene; S.render.engine = 'BLENDER_WORKBENCH'; s = S.display.shading; s.light = 'STUDIO'; s.color_type = 'TEXTURE'; s.show_cavity = True; s.show_backface_culling = os.environ.get('CULL') == '1'; S.render.resolution_x = 900; S.render.resolution_y = 700; S.view_settings.view_transform = 'Standard'; S.world = S.world or bpy.data.worlds.new('w'); s.background_type = 'VIEWPORT'; s.background_color = (.25, .3, .35)
if os.environ.get('CLAY'): s.color_type = 'SINGLE'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 200
for i, v in enumerate(views):
    p, d, w = v.split('|'); p = mathutils.Vector(map(float, p.split(','))); d = mathutils.Vector(map(float, d.split(','))).normalized(); cam.data.ortho_scale = float(w); cam.location = p + d * 40; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.render.filepath = f'{out}{i}.png'; bpy.ops.render.render(write_still=True)
