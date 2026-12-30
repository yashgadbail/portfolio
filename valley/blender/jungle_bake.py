# blender -b --factory-startup -P jungle_bake.py -- hi|bake name scan.glb pixels cage     hi: points and colours of the scan; bake: colour, relief and roughness from the scan onto the repaired layout
import bpy, sys, numpy as np
what, name, src, px, cage = sys.argv[sys.argv.index('--') + 1:][:5]; D = 'E:/portfolio/valley/source/jungle/'; px = int(px); cage = float(cage)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene; ms = [o for o in S.objects if o.type == 'MESH']
for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for o in list(S.objects):
    if o not in ms: bpy.data.objects.remove(o)
hi = ms[0]; bpy.context.view_layer.objects.active = hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); m = hi.data.materials[0]; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); col = b.inputs['Base Color'].links[0].from_socket; im = col.node.image if col.node.type == 'TEX_IMAGE' else next(n.image for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name == 'sRGB'); print('SCAN', len(hi.data.polygons), im.size[:])
if what == 'hi':
    me = hi.data; nf = len(me.polygons); V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); F = np.empty(nf * 3, int); me.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3); U = np.empty(nf * 6); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 3, 2); w, h = im.size; X = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(X); X = X.reshape(h, w, 4)[..., :3]; P, C = [], []
    for q in ((1/3, 1/3, 1/3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8)): q = np.array(q)[None, :, None]; u = (U * q).sum(1) % 1; P.append((V[F] * q).sum(1)); C.append(X[np.clip((u[:, 1] * h).astype(int), 0, h - 1), np.clip((u[:, 0] * w).astype(int), 0, w - 1)])
    np.savez(D + name + '_hi.npz', P=np.concatenate(P).astype('f'), C=np.concatenate(C).astype('f')); print('HI', len(P[0]) * 4); sys.exit()
z = np.load(D + name + '.npz'); q = np.load(D + name + '_uv.npz'); me = bpy.data.meshes.new('low'); me.from_pydata(z['V'].tolist(), [], z['F'].tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', q['U'].ravel()); o = bpy.data.objects.new('low', me); S.collection.objects.link(o); me.shade_smooth(); lm = bpy.data.materials.new('low'); lm.use_nodes = True; me.materials.append(lm); t = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = t
hi.data.shade_smooth(); bpy.context.view_layer.objects.active = hi; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0003); bpy.ops.object.mode_set(mode='OBJECT')
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception: pass
S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; kw = dict(use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=cage * 2.5, margin=10); H = int(round(px / float(q['k'])))
def bake(kind, f, data, w, h):
    i = bpy.data.images.new(kind, w, h, is_data=data, alpha=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; t.image = i; bpy.ops.object.bake(type=kind, **kw, **({'normal_space': 'TANGENT'} if kind == 'NORMAL' else {})); i.filepath_raw = f; i.file_format = 'PNG'; i.save(); print('BAKED', kind)
bake('NORMAL', D + name + '_n2.png', True, px, H)
e = nt.nodes.new('ShaderNodeEmission'); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); nt.links.new(col, e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0]); bake('EMIT', D + name + '_c2.png', False, px, H)
r = b.inputs['Roughness'].links; nt.links.new(r[0].from_socket, e.inputs[0]) if r else None; bake('EMIT', D + name + '_r2.png', True, px // 2, H // 2)
