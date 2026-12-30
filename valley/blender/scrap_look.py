# pictures of a model from several sides, to choose from. blender -b --factory-startup -P scrap_look.py -- out_prefix file.glb "view;view" [res]
# a view: name,px,py,pz,tx,ty,tz,fov | ortho: name,top,x0,x1,y0,y1
import bpy, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; pre, src, views = A[:3]; res = int(A[3]) if len(A) > 3 else 900; flat = len(A) > 4
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
P = [o.matrix_world @ Vector(c) for o in S.objects if o.type == 'MESH' for c in o.bound_box]; lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)]); print('BOX', [round(v, 2) for v in lo], [round(v, 2) for v in hi])
S.render.engine = 'BLENDER_WORKBENCH' if flat else 'BLENDER_EEVEE'
if flat: S.display.shading.light = 'FLAT'; S.display.shading.color_type = 'TEXTURE'
else:
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.82, 0.95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = 0.03; o = bpy.data.objects.new('s', l); o.rotation_euler = (0.85, 0.2, 0.7); S.collection.objects.link(o)
S.view_settings.view_transform = 'Standard'; c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.clip_end = 2000; c.clip_start = 0.005; S.render.resolution_x = res; S.render.image_settings.file_format = 'JPEG'
for v in views.split(';'):
    q = v.split(','); n = q[0]
    if q[1] == 'top': x0, x1, y0, y1 = map(float, q[2:6]); c.type = 'ORTHO'; c.ortho_scale = max(x1 - x0, y1 - y0); co.location = ((x0 + x1) / 2, (y0 + y1) / 2, hi.z + 5); co.rotation_euler = (0, 0, 0); S.render.resolution_y = int(res * (y1 - y0) / (x1 - x0))
    else:
        f = list(map(float, q[1:8])); c.type = 'PERSP'; c.angle = math.radians(f[6]); co.location = f[:3]; co.rotation_euler = (Vector(f[3:6]) - Vector(f[:3])).to_track_quat('-Z', 'Y').to_euler(); S.render.resolution_y = int(res * 0.62)
    S.render.filepath = f'{pre}{n}.jpg'; bpy.ops.render.render(write_still=True)
