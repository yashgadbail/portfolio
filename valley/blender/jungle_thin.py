# Thins a dinosaur to a weight a page can carry (its head finer than the rest) and keeps the lost skin detail as a normal picture.
# blender -b --factory-startup -P jungle_thin.py -- in.glb out(.blend/.npz) triangles headline(y) finer pixels cage
import bpy, sys, os, numpy as np
src, dst, tris, headY, finer, px, cage, weld, coarse = sys.argv[sys.argv.index('--') + 1:][:9]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
ms = [o for o in S.objects if o.type == 'MESH']
for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for o in list(S.objects):
    if o not in ms: bpy.data.objects.remove(o)
hi = ms[0]; bpy.context.view_layer.objects.active = hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=float(weld)); bpy.ops.object.mode_set(mode='OBJECT')
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception: pass
import bmesh; bm = bmesh.new(); bm.from_mesh(hi.data)
for k in (1, 2, 4, 8): bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary], dist=float(weld) * k); print('WELD', k, sum(e.is_boundary for e in bm.edges), sum(len(e.link_faces) > 2 for e in bm.edges))
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=24); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); print('FILLED', sum(e.is_boundary for e in bm.edges)); bm.to_mesh(hi.data); bm.free()
hi.data.shade_smooth()
o = hi.copy(); o.data = hi.data.copy(); o.name = o.data.name = 'low'; S.collection.objects.link(o); n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
g = o.vertex_groups.new(name='far'); far = V[:, 1] > float(headY); g.add(np.where(far)[0].tolist(), float(coarse), 'REPLACE'); g.add(np.where(~far)[0].tolist(), float(finer), 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
md = o.modifiers.new('d', 'DECIMATE'); md.ratio = int(tris) / len(o.data.polygons); md.use_collapse_triangulate = True; md.vertex_group = 'far'; md.vertex_group_factor = 1.0; bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); o.vertex_groups.clear()
m = o.data.materials[0] = hi.data.materials[0].copy(); m.name = 'low'; nt = m.node_tree; im = bpy.data.images.new('normal', int(px), int(px), is_data=True); im.colorspace_settings.name = 'Non-Color'; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.nodes.active = t
S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'; hi.select_set(True)
bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=float(cage), max_ray_distance=float(cage) * 2.5, margin=12, normal_space='TANGENT')
im.filepath_raw = dst + '_n.png'; im.file_format = 'PNG'; im.save()
for i in bpy.data.images:
    if i.name.startswith('Image'): i.filepath_raw = dst + ('_c.png' if i.colorspace_settings.name == 'sRGB' else '_r.png'); i.file_format = 'PNG'; i.save()
bm = bmesh.new(); bm.from_mesh(o.data); print('OPEN', sum(e.is_boundary for e in bm.edges), 'multi', sum(len(e.link_faces) > 2 for e in bm.edges)); bm.free()
me = o.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); F = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', F); U = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', U)
np.savez(dst + '.npz', V=V.reshape(-1, 3), F=F.reshape(-1, 3), U=U.reshape(-1, 3, 2)); V = V.reshape(-1, 3); print('THIN', dst, n, len(me.polygons), 'head verts', int((V[:, 1] < float(headY)).sum()))
