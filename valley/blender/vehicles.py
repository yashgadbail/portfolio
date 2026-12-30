"""The vehicles he changes into: turned to our axes (front = -y, metres, wheels on z = 0), wheels cut free so that they roll, thinned and packed.
blender -b -P vehicles.py -- <kind> <in.glb> <out.glb> <views.jpg>   Credits: see src/content.js"""
import bpy, sys, os
import numpy as np
kind, src, dst, view = sys.argv[sys.argv.index('--') + 1:][:4]
K = {  # quarter turns, scale, triangles, texture size, wheels
    'hover': dict(turn=0, k=0.0098, tris=70000, tex=2048), 'buggy': dict(turn=0, k=0.0105, tris=80000, tex=1024), 'jeep': dict(turn=1, k=3.75, tris=46500, tex=2048),
    'racer': dict(turn=-1, k=1.0, tris=64000, tex=2048), 'car': dict(turn=1, k=0.80, tris=80000, tex=2048)}[kind]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene; bpy.context.view_layer.update()
O = [o for o in S.objects if o.type == 'MESH' and o.name != 'Plane.004_0']
if kind == 'buggy':                                                  # room for a man with a life support pack: roof, spare wheel, trunk and the upper half of his seat go
    def box(o): B = [o.matrix_world @ __import__('mathutils').Vector(c) for c in o.bound_box]; B = np.array(B); return (B.min(0) + B.max(0)) / 2
    gone = [o for o in O if (abs(box(o)[0]) < 45 and 60 < box(o)[1] < 160 and box(o)[2] > 108) or o.name.startswith(('Plane.046', 'Plane.003_diffuse', 'Cube_diffuse'))]; print('GONE', len(gone), [o.name for o in gone][:30]); O = [o for o in O if o not in gone]
c, s = [(1, 0), (0, 1), (0, 0), (0, -1)][K['turn'] % 4]; R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]]) * K['k']; P = {}
for o in O:
    n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); M = np.array(o.matrix_world); flip = np.linalg.det(M[:3, :3]) < 0; P[o] = (V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]) @ R.T
    if flip: o.data.flip_normals()
A = np.concatenate(list(P.values())); lo, hi = A.min(0), A.max(0); mid = np.array([(lo[0] + hi[0]) / 2 if kind != 'racer' else np.median(A[A[:, 2] < lo[2] + .03][:, 0]), 0, lo[2]])
for o in O:
    P[o] = P[o] - mid; o.parent = None; o.matrix_world.identity(); o.data.vertices.foreach_set('co', P[o].ravel()); o.data.update()
for q in list(S.objects):
    if q not in O: bpy.data.objects.remove(q)
A = np.concatenate(list(P.values())); print('SIZE', np.ptp(A, 0).round(3), 'y', A[:, 1].min().round(3), A[:, 1].max().round(3))
# the wheels, read off the measured drawings: name, y, radius, inner and outer edge
b_ = K['k'] / 0.0098; T_ = {'buggy': [('F', -1.0748 * b_, .3687 * b_, .705 * b_, .98 * b_), ('R', 1.1234 * b_, .3687 * b_, .705 * b_, .98 * b_)], 'jeep': [('F', -1.3226, .492, .59, .93), ('R', .9332, .492, .59, .93)], 'racer': [('F', -1.061, .342, -.085, .085), ('R', .455, .342, -.085, .085)], 'car': [('F', -1.814, .495, .74, 1.19), ('R', 1.928, .580, .86, 1.37)]}.get(kind, [])
W = [dict(n='wheel' + n + ('' if kind == 'racer' else 'L' if g > 0 else 'R'), y=y, r=r, x0=min(x0 * g, x1 * g), x1=max(x0 * g, x1 * g)) for n, y, r, x0, x1 in T_ for g in ((1,) if kind == 'racer' else (1, -1))]
def verts(o): n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); return V.reshape(-1, 3)
def tri_verts(o): o.data.calc_loop_triangles(); T = np.empty(len(o.data.loop_triangles) * 3, np.int32); o.data.loop_triangles.foreach_get('vertices', T); return T.reshape(-1, 3)
def pieces(o):                                                       # which loose piece every point belongs to, seams closed
    V = verts(o); _, inv = np.unique((V / 2e-4).round().astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); E = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', E); E = inv[E.reshape(-1, 2)]; lab = np.arange(inv.max() + 1)
    while True:
        a = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); new = lab.copy(); np.minimum.at(new, E[:, 0], a); np.minimum.at(new, E[:, 1], a); new = new[new]
        if (new == lab).all(): return lab[inv]
        lab = new
parts = {'body': []}
def separate(o, sel):                                                # sel: per polygon
    if not sel.any(): return None
    if sel.all(): return o
    for q in S.objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.polygons.foreach_set('select', np.zeros(len(sel), bool)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); o.data.polygons.foreach_set('select', sel); before = set(S.objects); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT'); return next(iter(set(S.objects) - before))
def poly_first(o): F = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('loop_start', F); L = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', L); return L[F]
def centres(o): C = np.empty(len(o.data.polygons) * 3); o.data.polygons.foreach_get('center', C); return C.reshape(-1, 3)
if kind == 'buggy':
    o = next(o for o in O if o.name.startswith('Cube.009_diffuse')); O.remove(o); C = centres(o); q = separate(o, C[:, 2] > .80); bpy.data.objects.remove(q); O.append(o)
if kind == 'hover': parts['body'] = list(O)
else:
    for o in list(O):
        for w in W:
            V = verts(o); half = (w['x1'] - w['x0']) / 2; cx = (w['x0'] + w['x1']) / 2; tol = .01
            ins = (np.hypot(V[:, 1] - w['y'], V[:, 2] - w['r']) < w['r'] * 1.035) & (np.abs(V[:, 0] - cx) < half + tol)
            if not ins.any(): continue
            if kind == 'jeep':
                C = centres(o); sel = (np.hypot(C[:, 1] - w['y'], C[:, 2] - w['r']) < w['r'] * 1.02) & (np.abs(C[:, 0] - cx) < half)
            else:
                lab = pieces(o); out = np.zeros(lab.max() + 1, bool); out[lab[~ins]] = True; sel = ~out[lab][poly_first(o)]
            q = separate(o, sel)
            if q is not None:
                parts.setdefault(w['n'], []).append(q)
                if q is o: break
        else: parts['body'].append(o)
    if kind == 'buggy':
        for o in list(parts['body']):
            V = verts(o)
            if o.name.startswith('NurbsCircle_Black'): parts['body'].remove(o); parts.setdefault('steer', []).append(o)
R_ = []
total = sum(len(o.data.loop_triangles) or len(tri_verts(o)) for L in parts.values() for o in L); print('PARTS', {k: len(v) for k, v in parts.items()}, 'triangles', total)
for k, L in parts.items():
    for q in S.objects: q.select_set(q in L)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = L[0]; o.name = k; n = len(tri_verts(o)); goal = K['tris'] / total
    if goal < .97 and n > 900:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = goal; bpy.ops.object.modifier_apply(modifier='d')
    w = next((w for w in (W if kind != 'hover' else []) if w['n'] == k), None); V = verts(o); at = np.array([(w['x0'] + w['x1']) / 2, w['y'], w['r']]) if w else (V.min(0) + V.max(0)) / 2 if k == 'steer' else np.zeros(3); o.data.vertices.foreach_set('co', (V - at).ravel()); o.location = at; o.data.update(); R_.append((o, at)); print('PART', k, len(tri_verts(o)), 'at', at.round(3), 'size', np.ptp(V, 0).round(3), [m.name for m in o.data.materials])
for i in bpy.data.images:
    if max(i.size) > K['tex']: i.scale(K['tex'], K['tex'])
for i, m in enumerate({m for o, _ in R_ for m in o.data.materials if m}): m.name = 'photo_' + kind + '_' + m.name.replace(' ', '')[:14]
for q in S.objects: q.select_set(q in [o for o, _ in R_])
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('SAVED', kind, round(os.path.getsize(dst) / 1e6, 2), 'MB')
# measured drawings: from the side, from above, from the front; a line every 10 cm
rng = np.random.default_rng(1); Q, Nn, Cc = [], [], []
for o, at in R_:
    V = verts(o) + at; T = tri_verts(o); a, b, c_ = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; n = np.cross(b - a, c_ - a); ar = np.linalg.norm(n, axis=1) + 1e-12; k = rng.choice(len(T), 60000 if o.name != 'body' else 600000, p=ar / ar.sum()); u, v = rng.random((2, len(k))); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; Q.append(a[k] + (b - a)[k] * u[:, None] + (c_ - a)[k] * v[:, None]); Nn.append(n[k] / ar[k][:, None]); Cc.append(np.full(len(k), 0 if o.name == 'body' else 1))
Q, Nn, Cc = map(np.concatenate, (Q, Nn, Cc)); px = 190
def draw(h, v, d, sg):                                               # horizontal, vertical, depth axis, which way is nearer
    a, b = Q[:, h], Q[:, v]; W_, H_ = int(np.ptp(a) * px) + 60, int(np.ptp(b) * px) + 60; im = np.full((H_, W_, 3), 245, np.uint8); a0, b0 = a.min(), b.min(); o = np.argsort(Q[:, d] * sg); x = ((a - a0) * px + 30).astype(int)[o]; y = (H_ - 30 - (b - b0) * px).astype(int)[o]; sh = 60 + 150 * np.abs(Nn[o] @ np.array([.35, .5, .79])); im[y, x] = np.stack([sh, sh * np.where(Cc[o], .7, 1), sh * np.where(Cc[o], .5, 1)], 1)
    for g in np.arange(np.ceil(a0 * 10) / 10, a.max(), .1): im[:, int((g - a0) * px + 30)] = im[:, int((g - a0) * px + 30)] * .75 + (np.array([255, 0, 0]) if abs(g - round(g * 2) / 2) < .01 else np.array([90, 140, 255])) * .25
    for g in np.arange(np.ceil(b0 * 10) / 10, b.max(), .1): im[int(H_ - 30 - (g - b0) * px)] = im[int(H_ - 30 - (g - b0) * px)] * .75 + (np.array([255, 0, 0]) if abs(g - round(g * 2) / 2) < .01 else np.array([90, 140, 255])) * .25
    return im
ims = [draw(1, 2, 0, 1), draw(1, 0, 2, 1), draw(0, 2, 1, -1)]; H_ = sum(i.shape[0] for i in ims); W_ = max(i.shape[1] for i in ims); sheet = np.full((H_, W_, 3), 255, np.uint8); y = 0
for i in ims: sheet[y:y + i.shape[0], :i.shape[1]] = i; y += i.shape[0]
im = bpy.data.images.new('v', W_, H_); im.pixels.foreach_set((np.dstack([sheet[::-1], np.full((H_, W_), 255, np.uint8)]) / 255).astype(np.float32).ravel()); im.filepath_raw = view; im.file_format = 'JPEG'; im.save()
