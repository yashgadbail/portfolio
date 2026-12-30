# Packs photo scans for one world: every model in up to three levels of detail, sharing one set of pictures.
# The jungle's own variant of packs.py: a fifth field picks parts by name, turns are kept.
# blender -b --factory-startup -P jungle_pack.py -- out.glb  name=path|tris0,tris1|pixels|split,nobase|pick  ...
import bpy, sys, os, re
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]
dst, items = A[0], A[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; keep = []
for it in items:
    name, rest = it.split('=', 1); q = rest.split('|'); src = q[0]; lods = [int(x) for x in q[1].split(',')] if len(q) > 1 and q[1] else [20000]; px = int(q[2]) if len(q) > 2 and q[2] else 1024; split = len(q) > 3 and 'split' in q[3]; base = not (len(q) > 3 and 'nobase' in q[3])
    old = set(S.objects); imgs = set(bpy.data.images); mats = set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=src); new = [o for o in S.objects if o not in old]; ms = [o for o in new if o.type == 'MESH' and re.search(q[4] if len(q) > 4 else '.', o.name)]
    for o in ms:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    for i in set(bpy.data.images) - imgs:
        if i.size[0] > px: i.scale(px, max(1, px * i.size[1] // i.size[0]))
    for m in set(bpy.data.materials) - mats: m.name = f'photo_{name}_{m.name}'[:40]
    groups = [[o] for o in ms] if split else [ms]
    for gi, g in enumerate(groups):
        bpy.ops.object.select_all(action='DESELECT')
        for o in g: o.select_set(True)
        o = g[0]; bpy.context.view_layer.objects.active = o
        if len(g) > 1: bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); me = o.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
        if base: V -= [(V[:, 0].min() + V[:, 0].max()) / 2, (V[:, 1].min() + V[:, 1].max()) / 2, V[:, 2].min()]; me.vertices.foreach_set('co', V.ravel())
        tag = name + (chr(97 + gi) if split else ''); k = sum(len(p.vertices) - 2 for p in me.polygons); print('ITEM', tag, 'size', (V.max(0) - V.min(0)).round(2), 'tris', k, 'mats', [m.name for m in me.materials])
        for L, want in enumerate(lods):
            c = o.copy(); c.data = o.data.copy(); S.collection.objects.link(c); c.name = c.data.name = f'{tag}_{L}'
            if k > want:
                md = c.modifiers.new('d', 'DECIMATE'); md.ratio = want / k; md.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = c
                for x in S.objects: x.select_set(x is c)
                bpy.ops.object.modifier_apply(modifier='d')
            keep.append(c)
        bpy.data.objects.remove(o)
for o in S.objects: o.select_set(o in keep)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=78, export_animations=False, export_skins=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('PACK', dst, round(os.path.getsize(dst) / 1e6, 2), 'MB', len(keep))
