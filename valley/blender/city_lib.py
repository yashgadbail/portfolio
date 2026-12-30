# Tools for the rainy city: collects triangles (with colour, shine and room numbers) and turns them into one tidy model per thing.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Matrix, Vector, Euler
MATS = {}
def mat(name, base=None, nrm=None, arm=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; MATS[name] = m
    if base:
        i = t.nodes.new('ShaderNodeTexImage'); i.image = base; t.links.new(i.outputs[0], b.inputs['Base Color'])
        if nrm: k = t.nodes.new('ShaderNodeTexImage'); k.image = nrm; nrm.colorspace_settings.name = 'Non-Color'; q = t.nodes.new('ShaderNodeNormalMap'); t.links.new(k.outputs[0], q.inputs['Color']); t.links.new(q.outputs[0], b.inputs['Normal'])
        if arm: k = t.nodes.new('ShaderNodeTexImage'); k.image = arm; arm.colorspace_settings.name = 'Non-Color'; s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(k.outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic'])
    return m
def T(x=0, y=0, z=0, rz=0, rx=0, ry=0, k=1): return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*((k,) * 3 if np.isscalar(k) else k), 1))
class Heap:
    """triangles: P (n,3,3), N, U, V (second set), C (colour), M material name"""
    def __init__(s): s.b = {}
    def tri(s, m, P, N, U, V, C): s.b.setdefault(m, []).append((P, N, U, V, C))
    def mesh(s, src, M, name=None, uv1=(0.6, 0), col=(1, 1, 1), remat=None, uvf=None):
        """adds a Blender mesh; uvf(P, matname) may give new texture places"""
        A = arrays(src); X = np.array(M); R = np.linalg.inv(X[:3, :3]).T
        for k, (P, N, U, C) in A.items():
            n = name or (remat(k) if remat else k)
            if n is None: continue
            p = P @ X[:3, :3].T + X[:3, 3]; q = N @ R.T; q /= np.maximum(np.linalg.norm(q, axis=2, keepdims=True), 1e-9)
            if np.linalg.det(X[:3, :3]) < 0: p = p[:, ::-1]; q = q[:, ::-1]; U = U[:, ::-1]; C = C[:, ::-1]
            u = uvf(P, k) if uvf else U; v = np.broadcast_to(np.array(uv1, float), (len(p), 3, 2)).copy(); c = C * np.array(col) if C is not None else np.broadcast_to(np.array(col, float), (len(p), 3, 3)).copy(); s.tri(n, p, q, u, v, c)
    def poly(s, m, pts, col=(1, 1, 1), uv1=(0.6, 0), uv=None, M=None):
        """flat polygon, counter clockwise seen from outside"""
        P = np.array(pts, float); 
        if M is not None: X = np.array(M); P = P @ X[:3, :3].T + X[:3, 3]
        n = np.cross(P[1] - P[0], P[2] - P[0]); 
        if np.linalg.norm(n) < 1e-12: n = np.cross(P[2] - P[0], P[3] - P[0])
        n /= np.linalg.norm(n) + 1e-12
        if uv is None: a = np.abs(n); uv = P[:, [0, 1]] if a[2] > 0.7 else P[:, [0, 2]] if a[1] > a[0] else P[:, [1, 2]]
        uv = np.array(uv, float); I = [(0, i, i + 1) for i in range(1, len(P) - 1)]; k = len(I); s.tri(m, P[I], np.broadcast_to(n, (k, 3, 3)).copy(), uv[np.array(I)], np.broadcast_to(np.array(uv1, float), (k, 3, 2)).copy(), np.broadcast_to(np.array(col, float), (k, 3, 3)).copy())
    def box(s, a, b, col=(1, 1, 1), uv1=(0.6, 0), m='paint', M=None, skip='', bev=0.0):
        (x0, y0, z0), (x1, y1, z1) = a, b
        if bev > 0:
            e = bev; F = dict(f=[(x0 + e, y0, z0 + e), (x1 - e, y0, z0 + e), (x1 - e, y0, z1 - e), (x0 + e, y0, z1 - e)], k=[(x1 - e, y1, z0 + e), (x0 + e, y1, z0 + e), (x0 + e, y1, z1 - e), (x1 - e, y1, z1 - e)], l=[(x0, y1 - e, z0 + e), (x0, y0 + e, z0 + e), (x0, y0 + e, z1 - e), (x0, y1 - e, z1 - e)], r=[(x1, y0 + e, z0 + e), (x1, y1 - e, z0 + e), (x1, y1 - e, z1 - e), (x1, y0 + e, z1 - e)], t=[(x0 + e, y0 + e, z1), (x1 - e, y0 + e, z1), (x1 - e, y1 - e, z1), (x0 + e, y1 - e, z1)], b=[(x0 + e, y1 - e, z0), (x1 - e, y1 - e, z0), (x1 - e, y0 + e, z0), (x0 + e, y0 + e, z0)],
                 ft=[(x0 + e, y0, z1 - e), (x1 - e, y0, z1 - e), (x1 - e, y0 + e, z1), (x0 + e, y0 + e, z1)], fb=[(x0 + e, y0 + e, z0), (x1 - e, y0 + e, z0), (x1 - e, y0, z0 + e), (x0 + e, y0, z0 + e)], fl=[(x0, y0 + e, z0 + e), (x0 + e, y0, z0 + e), (x0 + e, y0, z1 - e), (x0, y0 + e, z1 - e)], fr=[(x1 - e, y0, z0 + e), (x1, y0 + e, z0 + e), (x1, y0 + e, z1 - e), (x1 - e, y0, z1 - e)], lt=[(x0, y0 + e, z1 - e), (x0 + e, y0 + e, z1), (x0 + e, y1 - e, z1), (x0, y1 - e, z1 - e)], rt=[(x1 - e, y0 + e, z1), (x1, y0 + e, z1 - e), (x1, y1 - e, z1 - e), (x1 - e, y1 - e, z1)])
        else: F = dict(f=[(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], k=[(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], l=[(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], r=[(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], t=[(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], b=[(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)])
        for k, q in F.items():
            if k not in skip.split(','): s.poly(m, q, col, uv1, M=M)
    def tube(s, a, b, r, col=(1, 1, 1), uv1=(0.4, 0), n=8, r2=None, caps=True, m='paint'):
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; h = np.array([0, 0, 1.0]) if abs(d[2]) < 0.9 else np.array([1.0, 0, 0]); u = np.cross(h, d); u /= np.linalg.norm(u); v = np.cross(d, u); r2 = r if r2 is None else r2; t = np.arange(n + 1) * 2 * math.pi / n; ring = np.outer(np.cos(t), u) + np.outer(np.sin(t), v); A, B = a + ring * r, b + ring * r2
        P, N, U = [], [], []
        for i in range(n):
            P += [(A[i], A[i + 1], B[i + 1]), (A[i], B[i + 1], B[i])]; N += [(ring[i], ring[i + 1], ring[i + 1]), (ring[i], ring[i + 1], ring[i])]; w = 2 * math.pi * r / n; U += [((i * w, 0), (i * w + w, 0), (i * w + w, L)), ((i * w, 0), (i * w + w, L), (i * w, L))]
        k = len(P); s.tri(m, np.array(P), np.array(N), np.array(U), np.broadcast_to(np.array(uv1, float), (k, 3, 2)).copy(), np.broadcast_to(np.array(col, float), (k, 3, 3)).copy())
        if caps: s.poly(m, B[:-1], col, uv1); s.poly(m, A[:-1][::-1], col, uv1)
    def grid(s, G, col=(1, 1, 1), uv1=(0.6, 0), m='paint', turn=False):
        """smooth surface from rows of points; the rows close on themselves"""
        G = np.array(G, float); v, u = G.shape[0] - 1, G.shape[1] - 1; a = np.gradient(G, axis=0); b = np.stack([(G[:, (i + 1) % u] - G[:, (i - 1) % u]) for i in range(u)] + [G[:, 1] - G[:, u - 1]], 1); n = np.cross(a, b); n = -n if turn else n; L = np.linalg.norm(n, axis=2, keepdims=True); c = G.mean((0, 1)); out = (G - c) / (np.linalg.norm(G - c, axis=2, keepdims=True) + 1e-9); n = np.where(L > 1e-7, n / np.maximum(L, 1e-9), out); P, N = [], []
        for j in range(v):
            for i in range(u):
                for t in (((j + 1, i), (j + 1, i + 1), (j, i + 1)), ((j + 1, i), (j, i + 1), (j, i))):
                    q = [G[k] for k in t]; g = np.cross(q[1] - q[0], q[2] - q[0])
                    if np.linalg.norm(g) > 1e-9: P.append(q); N.append([n[k] for k in t])
        k = len(P); s.tri(m, np.array(P), np.array(N), np.zeros((k, 3, 2)), np.broadcast_to(np.array(uv1, float), (k, 3, 2)).copy(), np.broadcast_to(np.array(col, float), (k, 3, 3)).copy())
    def count(s): return sum(len(x[0]) for v in s.b.values() for x in v)
    def make(s, name):
        ks = list(s.b); P = np.concatenate([x[0] for k in ks for x in s.b[k]]); N = np.concatenate([x[1] for k in ks for x in s.b[k]]); U = np.concatenate([x[2] for k in ks for x in s.b[k]]); V = np.concatenate([x[3] for k in ks for x in s.b[k]]); C = np.concatenate([x[4] for k in ks for x in s.b[k]]); I = np.concatenate([np.full(sum(len(x[0]) for x in s.b[k]), i) for i, k in enumerate(ks)])
        n = len(P); me = bpy.data.meshes.new(name); me.vertices.add(n * 3); me.vertices.foreach_set('co', P.reshape(-1)); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(n) * 3)
        for k in ks: me.materials.append(mat(k))
        me.polygons.foreach_set('material_index', I.astype(np.int32)); a = me.uv_layers.new(name='UVMap'); a.data.foreach_set('uv', U.reshape(-1)); b = me.uv_layers.new(name='Info'); b.data.foreach_set('uv', V.reshape(-1)); c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); c.data.foreach_set('color', np.concatenate([C, np.ones((n, 3, 1))], 2).reshape(-1)); me.update(); me.validate(); me.normals_split_custom_set(N.reshape(-1, 3)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print('MADE', name, n, 'tris', {k: sum(len(x[0]) for x in s.b[k]) for k in ks}); return o
_arr = {}
def arrays(me):
    if me.name in _arr: return _arr[me.name]
    me.calc_loop_triangles(); n = len(me.loop_triangles); L = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', L); W = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', W); I = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', I)
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nr = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.zeros((len(me.loops), 2), np.float32)
    if me.uv_layers: q = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', q); uv = q.reshape(-1, 2)
    P, N, U = co[W].reshape(-1, 3, 3), nr[L].reshape(-1, 3, 3).astype(float), uv[L].reshape(-1, 3, 2).astype(float); out = {}
    for i, m in enumerate(me.materials or [None]):
        k = I == i
        if k.any(): out[m.name if m else 'none'] = (P[k], N[k], U[k], None)
    _arr[me.name] = out; return out
def thinner(me, ratio, name):
    """a copy with fewer triangles"""
    if name in bpy.data.meshes: return bpy.data.meshes[name]
    o = bpy.data.objects.new('tmp', me.copy()); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); r = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); r.name = name; bpy.data.objects.remove(o); return r
def flat(me, name):
    """a flat wall needs only its outline"""
    if name in bpy.data.meshes: return bpy.data.meshes[name]
    r = me.copy(); r.name = name; b = bmesh.new(); b.from_mesh(r); bmesh.ops.dissolve_limit(b, angle_limit=0.02, verts=b.verts, edges=b.edges, use_dissolve_boundaries=False); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(r); b.free(); return r
FONT = {}
def text(h, s, M, size, font, col, glow, tube=0.011, fill=False, res=2, depth=0.0, align='CENTER'):
    """letters as bent glass tubes (outline), or as solid letters"""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = align; c.align_y = 'CENTER'; c.resolution_u = res
    if font not in FONT: FONT[font] = bpy.data.fonts.load('C:/Windows/Fonts/' + font)
    c.font = FONT[font]; c.fill_mode = 'FRONT' if fill and not depth else 'BOTH' if fill else 'NONE'; c.extrude = depth
    if not fill: c.bevel_depth = tube; c.bevel_resolution = 0
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.name = f't{len(_arr)}_{s}'; bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(mat('paint')); h.mesh(me, M @ Matrix.Rotation(math.pi / 2, 4, 'X'), name='paint', uv1=(0.3, glow), col=col)
def load(path, tag):
    """all meshes of a model joined to {material: arrays} in its own metres"""
    old = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.context.scene.objects if o not in old]; bpy.context.view_layer.update(); out = []
    for o in new:
        if o.type == 'MESH': me = o.data.copy(); me.name = tag + '_' + o.name; me.transform(o.matrix_world); out.append((o.name, me))
    for o in new: bpy.data.objects.remove(o)
    return out
def export(path, objs, q=80):
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=q, export_animations=False, export_skins=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=9, export_draco_texcoord_quantization=13, export_draco_color_quantization=8)
    print('WROTE', path, round(os.path.getsize(path) / 1e6, 2), 'MB')
