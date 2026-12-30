# The island under the castle, a fifth of its former size: neighbouring faces of the rock share their corners again. The old one gave every face its own place on the rock picture, which made four corners out of one.
# blender -b --factory-startup -P blender/island_slim.py -- <old island.glb> <new island.glb>
import bpy, sys, os, numpy as np
src, out = sys.argv[sys.argv.index('--') + 1:][:2]; RAD = {'island': 84, 'islet0': 13, 'islet1': 8, 'islet2': 5}
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    me = o.data; n0 = len(me.vertices); nl = len(me.loops); N = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); rad = RAD[o.name.split('.')[0]]
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); V = np.empty(n0 * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); ca = me.color_attributes[0]; C = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', C); C = C.reshape(-1, 4); C = C if ca.domain == 'CORNER' else C[vi]; uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); rock = np.repeat(np.array([m.name.startswith('rock') for m in me.materials])[mi], 3); P = V[vi]
    a = np.arctan2(P[:, 1], P[:, 0]); T = a.reshape(-1, 3); T = np.where((T.max(1) - T.min(1) > np.pi)[:, None] & (T < 0), T + 2 * np.pi, T).reshape(-1); new = np.stack([T * rad * 0.8, uv[:, 1]], 1)      # the picture runs on around the rock, with one seam at the back
    uv = np.where(rock[:, None], new, uv)
    key, first, inv = np.unique(np.round(P * 2000).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); F = inv.reshape(-1, 3); ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); L = np.repeat(ok, 3); F = F[ok]
    m2 = bpy.data.meshes.new(me.name); m2.from_pydata(P[first].tolist(), [], F.tolist()); [m2.materials.append(m) for m in me.materials]; m2.polygons.foreach_set('material_index', mi[ok]); m2.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[L].astype(np.float32).ravel()); m2.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', C[first].astype(np.float32).ravel())
    m2.color_attributes.active_color = m2.color_attributes[0]; m2.color_attributes.render_color_index = 0; m2.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); m2.normals_split_custom_set(N[L].tolist()); o.data = m2; print('ISLAND', o.name, n0, '->', len(first), 'faces', len(F))
bpy.ops.export_scene.gltf(filepath=out, export_yup=True, export_animations=False, export_vertex_color='ACTIVE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14, export_draco_color_quantization=10)
print('WROTE', os.path.getsize(out) / 1e6)
