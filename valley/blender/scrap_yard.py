# Cuts heaps out of the scrapyard scan, thins them and bakes the scan's colours and lost relief onto each. CC BY: "Scrapyard II" by orphanrtg.
# blender -b --factory-startup -P scrap_yard.py -- scrapyard_ii.glb outdir part
import bpy, sys, os, time, numpy as np
src, out, part = sys.argv[sys.argv.index('--') + 1:][:3]; t0 = time.time()
# in the scan's own units (1 = 2.2 m): boxes [x0, x1, y0, y1], triangles near/far, pixels
PARTS = {'main': ([[-2.35, 2.05, -0.85, 2.30], [-2.0, 0.75, -1.35, -0.85]], 54000, 12000, 2048), 'rebar': ([[2.62, 4.86, 0.35, 4.20], [1.95, 4.86, -1.55, 0.35]], 44000, 9000, 2048), 'red': ([[-4.13, -2.30, -1.25, 2.95]], 26000, 4500, 1024), 'loose': ([[-2.30, 2.10, -3.25, -1.05]], 20000, 3200, 1024)}
box, near, far, px = PARTS[part]; K = 2.2
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene; ms = [o for o in S.objects if o.type == 'MESH']
for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for o in list(S.objects):
    if o not in ms: bpy.data.objects.remove(o)
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); hi = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for m in bpy.data.materials:
    nt = m.node_tree; im = [n.image for n in nt.nodes if n.type == 'TEX_IMAGE'][0]; nt.nodes.clear(); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; e = nt.nodes.new('ShaderNodeEmission'); u = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], u.inputs[0])
me = hi.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); F = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3); C = V[F].mean(1)
# the yard's own floor: lowest things in a coarse grid, smoothed
G = 0.25; W, H = 38, 34; I = np.clip(((V[:, 0] + 4.2) / G).astype(int), 0, W - 1); J = np.clip(((V[:, 1] + 3.8) / G).astype(int), 0, H - 1); lo = np.full((H, W), np.nan)
for k in np.unique(J * W + I): lo.flat[k] = np.percentile(V[(J * W + I) == k, 2], 3)
row = np.nanpercentile(lo, 20, axis=1); row = np.interp(np.arange(H), np.where(~np.isnan(row))[0], row[~np.isnan(row)]); row = np.convolve(np.pad(row, 2, 'edge'), np.ones(5) / 5, 'valid'); floor = lambda y: np.interp((y + 3.8) / G - 0.5, np.arange(H), row); h = C[:, 2] - floor(C[:, 1]); print('floor', row.round(2))
g2 = 0.07; w2, h2 = 135, 120; q = np.clip(((C[:, 1] + 3.9) / g2).astype(int), 0, h2 - 1) * w2 + np.clip(((C[:, 0] + 4.3) / g2).astype(int), 0, w2 - 1); top = np.zeros(w2 * h2); np.maximum.at(top, q, h); T = top.reshape(h2, w2)
for _ in range(2): P = np.pad(T, 1, 'edge'); T = (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:] + 2 * P[1:-1, 1:-1]) / 6
keep = np.zeros(len(F), bool)
for x0, x1, y0, y1 in box: keep |= (C[:, 0] > x0) & (C[:, 0] < x1) & (C[:, 1] > y0) & (C[:, 1] < y1)
keep &= (h > 0.030) | (T.flat[q] > (0.13 if part != 'loose' else 0.16)); print('keep', keep.sum())
import bmesh
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(~keep)[0]], context='FACES'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.verts.ensure_lookup_table(); seen = set(); bad = []
for v in bm.verts:
    if v.index in seen: continue
    st = [v]; seen.add(v.index); L = []
    while st:
        a = st.pop(); L.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in seen: seen.add(b.index); st.append(b)
    if len(L) < 160: bad += L
bmesh.ops.delete(bm, geom=bad, context='VERTS'); bm.to_mesh(me); bm.free()
n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); c = [(V[:, 0].min() + V[:, 0].max()) / 2, (V[:, 1].min() + V[:, 1].max()) / 2]; V[:, 2] -= floor(V[:, 1]); V[:, :2] -= c; V *= K; me.vertices.foreach_set('co', V.ravel()); me.update(); me.shade_smooth(); print('CUT', part, len(me.polygons), V.min(0).round(2), V.max(0).round(2), round(time.time() - t0), 's')
o = hi.copy(); o.data = me.copy(); o.name = o.data.name = part + '_0'; S.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
md = o.modifiers.new('d', 'DECIMATE'); md.ratio = near / len(o.data.polygons); md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.0008, area_weight=0.6, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=0.0008, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
m = bpy.data.materials.new('photo_scrap_' + part); m.use_nodes = True; o.data.materials.clear(); o.data.materials.append(m); nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = 0.8; bs.inputs['Metallic'].default_value = 0.0
ci = bpy.data.images.new('c_' + part, px, px); ni = bpy.data.images.new('n_' + part, px, px, is_data=True); ni.colorspace_settings.name = 'Non-Color'; tc, tn = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeTexImage'); tc.image, tn.image = ci, ni
S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = 6; hi.select_set(True); bpy.context.view_layer.objects.active = o
for kind, t in (('EMIT', tc), ('NORMAL', tn)):
    nt.nodes.active = t; bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.07, max_ray_distance=0.2, margin=8); print('BAKED', kind, round(time.time() - t0), 's')
A = np.empty(px * px * 4, 'f4'); ci.pixels.foreach_get(A); A = A.reshape(-1, 4); print('mean', A[:, :3].mean(0)); os.makedirs(out, exist_ok=True)
for im, tag in ((ci, 'c'), (ni, 'n')): im.filepath_raw = f'{out}/{part}_{tag}.png'; im.file_format = 'PNG'; im.save()
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tc.outputs[0], bs.inputs['Base Color']); nt.links.new(tn.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
f = o.copy(); f.data = o.data.copy(); f.name = f.data.name = part + '_1'; S.collection.objects.link(f); bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active = f; md = f.modifiers.new('d', 'DECIMATE'); md.ratio = far / len(f.data.polygons); md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
bpy.data.objects.remove(hi); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{part}.blend'); print('SAVED', part, len(o.data.polygons), len(f.data.polygons), round(time.time() - t0), 's')
