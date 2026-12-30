# The humanoid (CC BY, 3dUVpro) gets a skeleton. Its white shells stay stiff; only the black joints between them give way, with weights that run smoothly from shell to shell.
# blender -b --factory-startup -P scrap_robot.py -- robot.glb out.blend triangles
import bpy, sys, numpy as np
src, out, tris = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene; ms = [o for o in S.objects if o.type == 'MESH']
for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
for o in list(S.objects):
    if o not in ms: bpy.data.objects.remove(o)
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); me = o.data
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception: pass
def read():
    global n, V, x, y, z, ax, side, B, blue, E
    n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); x, y, z = V.T; ax = np.abs(x); side = np.where(x > 0, 0, 1)
    L = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', L); U = np.empty(len(L) * 2); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2); C = A[np.clip((U[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((U[:, 0] % 1 * w).astype(int), 0, w - 1), :3]; B = np.zeros(n); np.maximum.at(B, L, C.max(1)); blue = np.zeros(n); np.maximum.at(blue, L, C[:, 2] - C[:, 0]); E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
im = bpy.data.images['Image_0']; w, h = im.size; A = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(A); A = A.reshape(h, w, 4); read()
def comps(mask):
    p = np.arange(n)
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for a, b in E[mask[E[:, 0]] & mask[E[:, 1]]]:
        a, b = f(a), f(b)
        if a != b: p[a] = b
    return np.array([f(i) if mask[i] else -1 for i in range(n)])
J = {'pelvis': (0, .03, .02), 'spine': (0, .045, .15), 'chest': (0, .06, .27), 'neck': (0, .045, .56), 'head': (0, .03, .68)}
for s, k in (('L', 1), ('R', -1)): J |= {'clav' + s: (.10 * k, .04, .53), 'arm' + s: (.285 * k, .035, .53), 'fore' + s: (.325 * k, .06, .262), 'hand' + s: (.392 * k, -.03, -.095), 'fing' + s: (.415 * k, -.085, -.205), 'thigh' + s: (.135 * k, .045, -.01), 'shin' + s: (.152 * k, .01, -.415), 'foot' + s: (.165 * k, .056, -.835)}
N = list(J); I = {k: i for i, k in enumerate(N)}; seed = np.full(n, -1)
def box(name, m, th): # the largest bright pieces whose middle lies in the box
    lab = comps(B > th); u, c = np.unique(lab[lab >= 0], return_counts=True)
    for j in u[c > 12]:
        q = lab == j; P = V[q]; a = P.min(0); b = P.max(0); mid = (a + b) / 2; t = name(mid, a, b, int(q.sum()))
        if t: seed[q & (seed < 0) & m] = I[t]
def shells(m, a, b, k):
    s = 'L' if m[0] > 0 else 'R'; X = abs(m[0])
    if a[2] > .60 and X < .05: return 'head'
    if X < .08 and a[2] > .2 and b[2] < .64: return 'chest'
    if X < .06 and b[2] < .22 and a[2] > -.2: return 'pelvis'
    if X > .2 and a[2] > .18: return 'arm' + s
    if X > .28 and a[2] > -.15 and b[2] < .23: return 'fore' + s
    if .05 < X < .2 and a[2] > -.40 and b[2] < .1: return 'thigh' + s
def lows(m, a, b, k):
    s = 'L' if m[0] > 0 else 'R'; X = abs(m[0])
    if X > .05 and b[2] < -.36 and a[2] > -.90: return 'shin' + s
    if X > .05 and b[2] < -.79: return 'foot' + s
box(shells, z > -.40, .60); box(lows, z < -.38, .70)
gs = [o.vertex_groups.new(name=k) for k in N]
for i in range(len(N)): gs[i].add(np.where(seed == i)[0].tolist(), 1.0, 'REPLACE')
print('SHELLS', {k: int((seed == i).sum()) for k, i in I.items()})
hi = o.copy(); hi.data = o.data.copy(); hi.data.shade_smooth(); S.collection.objects.link(hi)
g = o.vertex_groups.new(name='w'); fine = (z > 0.62) | ((ax > 0.3) & (z < -0.05)); g.add(np.where(~fine)[0].tolist(), 1.0, 'REPLACE'); g.add(np.where(fine)[0].tolist(), 0.75, 'REPLACE')
md = o.modifiers.new('d', 'DECIMATE'); md.ratio = int(tris) / len(me.polygons); md.use_collapse_triangulate = True; md.vertex_group = 'w'; md.vertex_group_factor = 1.0; bpy.ops.object.modifier_apply(modifier='d'); me.shade_smooth(); read(); seed = np.full(n, -1); ns = len(N)
for v in me.vertices:
    for q in v.groups:
        if q.group < ns and q.weight > .9: seed[v.index] = q.group
o.vertex_groups.clear()
def fix(m, name):
    for s, k in (('L', 0), ('R', 1)):
        q = m & ((side == k) if '#' in name else np.ones(n, bool)); seed[q] = I[name.replace('#', s)]
        if '#' not in name: break
fix((ax > .245) & (z > .43) & (seed < 0), 'arm#'); fix((ax < .055) & (z > .585) & (z < .625) & (y > -.02) & (y < .10) & (B < .5) & (seed < 0), 'neck'); fix((ax < .1) & (z > .17) & (z < .235) & (seed < 0), 'spine')
fix((ax > .3) & (z < -.115) & (z > -.185), 'hand#'); fix((ax > .3) & (z < -.225) & (y < -.03), 'fing#'); fix((ax > .3) & (z < -.115) & (y > -.045) & (z < -.2), 'hand#')
fix((ax > .04) & (z < -.90), 'foot#'); fix((ax > .04) & (z < -.36) & (z > -.80) & (B > .75) & (z < -.47), 'shin#'); fix((ax < .16) & (z > .32) & (z < .5) & (y > .08), 'chest')
print('SEEDS', {k: int((seed == i).sum()) for k, i in I.items()}, 'free', int((seed < 0).sum()), 'of', n)
W = np.zeros((n, len(N))); has = seed >= 0; W[has, seed[has]] = 1
# loose bits without a path to a shell follow the nearest shell
lab = comps(np.ones(n, bool)); good = np.unique(lab[has]); lost = np.where(~np.isin(lab, good))[0]; hv = np.where(has)[0]
for l in np.unique(lab[lost]): q = np.where(lab == l)[0]; m = V[q].mean(0); k = seed[hv[((V[hv] - m) ** 2).sum(1).argmin()]]; seed[q] = k; W[q] = 0; W[q, k] = 1
has = seed >= 0; print('LOST', len(lost)); free = np.where(~has)[0]; d = ((V[free, None] - np.array([J[k] for k in N])[None]) ** 2).sum(-1); W[free, d.argmin(1)] = 1
deg = np.bincount(E.ravel(), minlength=n).astype(float); deg[deg == 0] = 1; fr = ~has
for it in range(900):
    X = np.zeros_like(W)
    for b in range(len(N)):
        if W[:, b].any(): X[:, b] = np.bincount(E[:, 0], W[E[:, 1], b], n) + np.bincount(E[:, 1], W[E[:, 0], b], n)
    X /= deg[:, None]; W[fr] = X[fr]
W[W < .02] = 0; top = np.sort(W, 1)[:, -4][:, None]; W[W < top] = 0; W /= W.sum(1, keepdims=True)
# what the thinning lost comes back as a relief picture
m = o.data.materials[0] = hi.data.materials[0].copy(); m.name = 'human'; nt = m.node_tree; ni = bpy.data.images.new('human_n', 2048, 2048, is_data=True); ni.colorspace_settings.name = 'Non-Color'; col = [l.from_node.image for q in nt.nodes if q.type == 'BSDF_PRINCIPLED' for l in q.inputs['Base Color'].links][0]; nt.nodes.clear()
u = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bs.outputs[0], u.inputs[0]); tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = col; nt.links.new(tc.outputs[0], bs.inputs['Base Color']); tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = ni; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(nm.outputs[0], bs.inputs['Normal']); bs.inputs['Roughness'].default_value = .5; nt.nodes.active = tn
S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = 8; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.03, margin=6); nt.links.new(tn.outputs[0], nm.inputs['Color']); ni.pack(); bpy.data.objects.remove(hi); print('BAKED relief', col.name)
hj = np.array([0, .03, .665]); V = V + W[:, I['head']][:, None] * (V - hj) * (.86 - 1); x, y, z = V.T
eye = (blue > .12) & (z > .72) & (y < 0)
for k in (1, -1): q = eye & (x * k > 0); print('EYE', V[q].mean(0).round(4), V[q].std(0).round(4), int(q.sum()))
q = (ax < .015) & (np.abs(z - .5) < .03) & (y < 0); print('CHEST front y', V[q, 1].min().round(4)); print('LOW', z.min())
H = .93; base = float(z.min()) * H; V = V * H; V[:, 2] -= base; me.vertices.foreach_set('co', V.ravel()); me.update()
arm = bpy.data.armatures.new('bones'); ao = bpy.data.objects.new('robot', arm); S.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.select_all(action='DESELECT'); ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
par = {'spine': 'pelvis', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for s in 'LR': par |= {'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'fing' + s: 'hand' + s, 'thigh' + s: 'pelvis', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s}
for k in N: b = arm.edit_bones.new(k); p = np.array(J[k]) * H; p[2] -= base; b.head = p; b.tail = p + np.array([0, 0, .06])
for k, v in par.items(): arm.edit_bones[k].parent = arm.edit_bones[v]
bpy.ops.object.mode_set(mode='OBJECT')
for i, k in enumerate(N):
    vg = o.vertex_groups.new(name=k); q = np.where(W[:, i] > 0)[0]
    for j in q: vg.add([int(j)], float(W[j, i]), 'REPLACE')
o.parent = ao; md = o.modifiers.new('a', 'ARMATURE'); md.object = ao; o.name = me.name = 'robot_0'; bpy.ops.wm.save_as_mainfile(filepath=out); print('RIG', out, n, len(me.polygons))
