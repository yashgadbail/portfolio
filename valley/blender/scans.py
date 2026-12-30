# Trims the photo scans to what we need, thins them and packs them for the page. Credits: see src/credits.js
# blender -b -P scans.py -- castle|windmill <scan.glb> <out.glb>
import bpy, sys, os
import numpy as np
kind, src, dst = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
S = bpy.context.scene
ms = [q for q in S.objects if q.type == 'MESH']
for o in ms:
    w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for q in list(S.objects):
    if q not in ms:
        bpy.data.objects.remove(q)
for o in ms:
    o.select_set(True)
o = ms[0]
bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def verts(o):
    n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); return V.reshape(-1, 3)


def cut(o, gone):                                              # removes points
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.vertices.foreach_set('select', gone); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')


def weld(o):
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=5e-4); bpy.ops.object.mode_set(mode='OBJECT')


def crumbs(o, least):                                          # drops loose bits smaller than `least` points
    V = len(o.data.vertices); E = np.array([e.vertices[:] for e in o.data.edges]); lab = np.arange(V)
    while True:
        a = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); new = lab.copy(); np.minimum.at(new, E[:, 0], a); np.minimum.at(new, E[:, 1], a); new = new[new]
        if (new == lab).all(): break
        lab = new
    c = np.bincount(lab, minlength=V); cut(o, c[lab] < least)


def thin(o, n):
    k = len(o.data.polygons)
    if k > n:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = n / k; md.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
    o.data.shade_smooth()


def colour(o):                                                 # the photographed colour at every point
    me = o.data; L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L); U = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', U); uv = np.zeros((len(me.vertices), 2)); uv[L] = U.reshape(-1, 2)
    im = [i for i in bpy.data.images if i.size[0]][0]; w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    return px[(uv[:, 1] % 1 * (h - 1)).astype(int), (uv[:, 0] % 1 * (w - 1)).astype(int), :3]


objs = [o]
if kind == 'castle':
    V = verts(o); C = colour(o)
    T = [(-18.7, -10.3, 5.3), (1.5, -12.1, 5.3), (-17.9, 8.4, 5.4), (3.1, 7.4, 5.3)]        # the four round corner towers, seen from above
    ins = (V[:, 0] > -19.4) & (V[:, 0] < 4.2) & (V[:, 1] > -11.0) & (V[:, 1] < 7.6)
    for x, y, r in T:
        ins |= np.hypot(V[:, 0] - x, V[:, 1] - y) < r
    green = (C[:, 1] > C[:, 0] * 1.06) & (C[:, 1] > C[:, 2] * 1.05)
    core = (V[:, 0] > -15) & (V[:, 0] < 3) & (V[:, 1] > -8) & (V[:, 1] < 6)
    cut(o, ~ins | (V[:, 2] < 2.6) | (green & (V[:, 2] > 5.2) & ~core))
    weld(o); crumbs(o, 900); thin(o, 150000)
    V = verts(o); print('CASTLE', V.min(0).round(2), V.max(0).round(2)); c = np.array([(V[:, 0].min() + V[:, 0].max()) / 2, (V[:, 1].min() + V[:, 1].max()) / 2, 4.2]); o.data.vertices.foreach_set('co', (V - c).ravel()); big = 4096; o.name = 'castle'
else:
    V = verts(o); r = np.hypot(V[:, 0] - .21, V[:, 1] - .05)
    out = (r > 5.4) & (V[:, 2] > 3.0); P = V[out]; c = P.mean(0); n = np.linalg.svd((P - c)[::7], full_matrices=False)[2][2]; n = n * np.sign(n[:2] @ (c[:2] - [.21, .05])); print('SAIL PLANE', c.round(2), n.round(3), 'spread', np.abs((P - c) @ n).max().round(2))
    q = (V - c) @ n; sail = (V[:, 2] > 3.0) & (q > -0.55) & ((r > 4.35) | (q > -0.35)); hub = P.mean(0)
    ends = [P[np.argsort(-np.linalg.norm(P - hub, axis=1))[:1]][0]]
    me = o.data; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); me.vertices.foreach_set('select', sail); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    s = [x for x in S.objects if x.type == 'MESH' and x is not o][0]
    bpy.context.view_layer.objects.active = o; V = verts(o); r = np.hypot(V[:, 0] - .21, V[:, 1] - .05); cut(o, (r > 4.6) | ((V[:, 2] < 1.22) & (r > 3.2))); weld(o); crumbs(o, 400); thin(o, 60000)
    for x in S.objects: x.select_set(False)
    s.select_set(True); bpy.context.view_layer.objects.active = s; weld(s); crumbs(s, 60); print('SAILS HAVE', len(s.data.polygons)); thin(s, 110000)
    # the hub: the point of the sail plane all four arms turn about (their tips are equally far from it)
    W = verts(s); a = np.cross([0, 0, 1.], n); a /= np.linalg.norm(a); b = np.cross(n, a); X = (W - c) @ a; Y = (W - c) @ b
    from itertools import product
    best = min(((lambda R: np.ptp([R[(np.arctan2(Y - v, X - u) // (np.pi / 2)).astype(int) == k].max() for k in (-2, -1, 0, 1)]))(np.hypot(X - u, Y - v)), u, v) for u, v in product(np.linspace(-1.5, 1.5, 31), np.linspace(-1.5, 1.5, 31)))
    hub = c + a * best[1] + b * best[2]; print('HUB', hub.round(3), 'uneven by', round(best[0], 2), 'radius', np.hypot(X - best[1], Y - best[2]).max().round(2))
    base = np.array([.21, .05, 1.25]); V = verts(o); o.data.vertices.foreach_set('co', (V - base).ravel()); s.data.vertices.foreach_set('co', (W - hub).ravel()); s.location = hub - base; o.name = 'tower'; s.name = 'sails'; s['axis'] = [float(n[0]), float(n[2]), float(-n[1])]; objs = [o, s]; big = 1536
for i in bpy.data.images:
    if max(i.size) > big: i.scale(big, big)
for k, m in enumerate(list(bpy.data.materials)):
    m.name = f'photo_{k}'
for x in S.objects:
    x.select_set(x in objs)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_extras=True, export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14)
print('SAVED', [(x.name, len(x.data.polygons)) for x in objs], round(os.path.getsize(dst) / 1e6, 2), 'MB')
