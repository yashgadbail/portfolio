# The film projector: body in one piece, the two reels as pieces of their own that turn about their middle.
import bpy, sys, numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
ms = [o for o in S.objects if o.type == 'MESH']
for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for o in [o for o in S.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
for i in bpy.data.images:
    print('img', i.name, tuple(i.size))
    if i.size[0] > 1024: i.scale(1024, 1024 * i.size[1] // i.size[0])
for i in list(bpy.data.images):          # the smallest one arrives in a form that cannot be saved, so every picture is copied
    n = bpy.data.images.new(i.name.replace('Image', 'proj'), i.size[0], i.size[1], alpha=False); n.colorspace_settings.name = i.colorspace_settings.name; a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); n.pixels.foreach_set(a); n.pack(); i.user_remap(n)
def join(L, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = L[0]; o.name = name; o.data.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
reel = [o for o in ms if 'Reel.0' in o.name]; rest = [o for o in ms if o not in reel]; body = join(rest, 'body')
for k, o in enumerate(sorted(reel, key=lambda o: o.matrix_world.translation.y)):
    o = join([o], f'reel{k}'); V = np.array([v.co[:] for v in o.data.vertices]); c = (V.min(0) + V.max(0)) / 2; print(o.name, 'mid', c, 'size', V.max(0) - V.min(0))
    for v in o.data.vertices: v.co -= type(v.co)(c)
    o.location = c
V = np.array([v.co[:] for v in body.data.vertices]); print('body', V.min(0), V.max(0), [m.name for m in body.data.materials])
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_yup=True, export_animations=False)
