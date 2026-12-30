# Prepares the ready-made hiker (Grab3D, CC0) for the bicycle: our bone names, hands that close around a grip, a pack that stays stiff, fewer triangles, small textures.
# blender -b -P hiker.py -- <hiker-rigged.glb> <out.glb> [<picture folder>]
import bpy, sys, os, math, heapq
import numpy as np
from mathutils import Vector, Matrix
args = sys.argv[sys.argv.index('--') + 1:]
src, dst = args[:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ao = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = [x for x in bpy.data.objects if x.type == 'MESH' and x.find_armature()][0]
for x in list(bpy.data.objects):
    if x not in (ao, o):
        bpy.data.objects.remove(x)
ao.animation_data_clear()
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
for b in ao.pose.bones:
    b.matrix_basis.identity()
bpy.context.view_layer.update()
me = o.data
M = np.array(o.matrix_world)
V = np.array([v.co[:] for v in me.vertices]) @ M[:3, :3].T + M[:3, 3]
G = {g.name: g.index for g in o.vertex_groups}
W = np.zeros((len(V), len(G)))
for v in me.vertices:
    for g in v.groups:
        W[v.index, g.group] = g.weight
bone = {b.name: np.array(ao.matrix_world @ b.head_local) for b in ao.data.bones}
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.linalg.norm(v)

# ---- the pack and its bedroll belong to the back, not to the shoulders
img = [i for i in bpy.data.images if 'basecolor' in i.name][0]
w, h = img.size
px = np.empty(w * h * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(h, w, 4)
uv = np.zeros((len(V), 2))
L = np.empty(len(me.loops), np.int32)
me.loops.foreach_get('vertex_index', L)
U = np.empty(len(me.loops) * 2, np.float32)
me.uv_layers.active.data.foreach_get('uv', U)
uv[L] = U.reshape(-1, 2)
C = px[(uv[:, 1] % 1 * (h - 1)).astype(int), (uv[:, 0] % 1 * (w - 1)).astype(int), :3]
dark = 1 - sm(0.10, 0.22, C.max(1))
pack = sm(0.060, 0.105, V[:, 1]) * sm(0.90, 0.95, V[:, 2]) * (1 - sm(1.625, 1.66, V[:, 2])) * np.maximum(dark, sm(0.13, 0.17, V[:, 1]))
pack *= (np.abs(V[:, 0]) < 0.24) & (V[:, 1] > 0.05) & ~((V[:, 2] > 1.52) & (V[:, 1] < 0.12) & (C[:, 0] > 0.25))
W *= (1 - pack)[:, None]
W[:, G['Spine01']] += pack
print('PACK', int((pack > 0.5).sum()))

# ---- hands: the fingers roll around a bar that lies across the palm, and the thumb meets them from underneath
BAR = 0.0165
info = {}
for side, s in (('Left', 1), ('Right', -1)):
    hand = W[:, G[side + 'Hand']] > 0.5
    P = V[hand]
    wr = bone[side + 'Hand']
    tip = P[np.argsort(P[:, 2])[:60]].mean(0)
    D = unit(tip - wr)
    thumbs = P[np.argsort(P[:, 1])[:80]].mean(0)
    A = np.array([0, -1.0, 0]); A = unit(A - D * A.dot(D))
    N = np.cross(A, D) * s; N = unit(N)                    # out of the back of the hand
    if N[0] * s < 0:
        N = -N
    d, a, n = (P - wr) @ D, (P - wr) @ A, (P - wr) @ N
    # which way the knuckles run: the finger tips tell
    reach = d.max()
    print(side, 'reach', round(reach, 3), 'a', a.min().round(3), a.max().round(3), 'n', n.min().round(3), n.max().round(3), 'D', D.round(2), 'N', N.round(2))
    thumb = a > np.interp(d, [0.02, 0.05, 0.085, 0.10, 0.16], [0.060, 0.036, 0.033, 0.034, 0.05])
    info[side] = (hand, P, wr, D, A, N, d, a, n, thumb)
    SL = 0.20                                               # a bar lies slantwise across a palm: further out at the first finger
    line = 0.113 + SL * a                                   # along this line the fingers begin to close
    mid = np.median(n[(d > 0.09) & (d < 0.12) & (a < 0.03) & (a > -0.05)])
    rc = BAR + 0.010                                        # the middle of a finger runs this far from the middle of the bar
    t = np.maximum(d - line, 0)                       # the palm already begins to round before the knuckles
    th = t / (rc + 0.006)
    th = np.minimum(th, 3.9)
    cen_n = mid - rc
    k = rc + (n - mid) * np.where(n > mid, 1, 0.8)
    d2 = np.where(t > 0, line + k * np.sin(th), d)
    n2 = np.where(t > 0, cen_n + k * np.cos(th), n)
    # which skin is thumb: walk over the surface from the wrist, the finger tips are the far ends of that walk
    Hx = np.stack([d, a, n - mid], 1)                       # hand space: along the fingers, towards the thumb, out of the back
    ids = np.where(hand)[0]
    _, key = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_inverse=True)
    key = key.ravel()
    loc = -np.ones(len(V), np.int64)
    loc[ids] = key
    ed = np.array([e.vertices[:] for e in me.edges])
    ed = loc[ed]
    ed = ed[(ed >= 0).all(1) & (ed[:, 0] != ed[:, 1])]
    m = key.max() + 1
    pos = np.zeros((m, 3))
    pos[key] = Hx
    nbs = [[] for _ in range(m)]
    for i, j in ed:
        q = float(np.linalg.norm(pos[i] - pos[j]))
        nbs[i].append((j, q))
        nbs[j].append((i, q))
    def walk(starts):
        g, hp = np.full(m, 9.0), [(0.0, int(i)) for i in starts]
        g[[i for _, i in hp]] = 0
        heapq.heapify(hp)
        while hp:
            q, i = heapq.heappop(hp)
            if q > g[i]:
                continue
            for j, l in nbs[i]:
                if q + l < g[j]:
                    g[j] = q + l
                    heapq.heappush(hp, (q + l, j))
        return g
    far = walk(np.where(pos[:, 0] < 0.012)[0])
    far[far > 8] = 0
    tips, left = [], far.copy()
    while len(tips) < 5:                                    # each tip is the farthest point of its own finger
        i = int(left.argmax())
        near = walk([i])
        if far[i] >= far[near < 0.022].max() and all(np.linalg.norm(pos[i] - pos[j]) > 0.014 for j in tips):
            tips.append(i)
        left[near < 0.030] = 0
        if left.max() <= 0:
            break
    tt = max(tips, key=lambda i: pos[i, 1] - 0.5 * pos[i, 0])
    S = walk([tt])
    rest_ = [walk([i]) for i in tips if i != tt]
    print('TIPS', side, [pos[i].round(3).tolist() for i in tips], 'thumb', pos[tt].round(3).tolist())
    # the thumb closes from the other side: three joints of its own swing it over to the wrist side of the bar and underneath
    ring = lambda q, e=0.004: pos[np.abs(S - q) < e].mean(0)
    J = [np.array([0.044, 0.020, -0.012]), ring(0.062), ring(0.031), ring(0.004, 0.005)]
    B = np.array([0.113 + SL * 0.05, 0.0, -rc])          # the middle of the bar where the thumb crosses it
    seg = [np.linalg.norm(J[i + 1] - J[i]) for i in range(3)]
    print('THUMB', side, [q.round(3).tolist() for q in J], 'lengths', np.round(seg, 3), 'bar', B.round(3))
    T1 = np.array([B[0] - 0.029, 0.052, -0.022])
    T2 = T1 + unit(np.array([B[0] - 0.016, 0.055, B[2] - 0.024]) - T1) * seg[1]
    T3 = T2 + unit(np.array([B[0] + 0.016, 0.043, B[2] - 0.0265]) - T2) * seg[2]
    Q = [J[0], T1, T2, T3]
    def turn(p, q, r, nail0, nail1, k):                     # bone p>q becomes a bone along r; k: how much of the twist towards the bar it takes
        e, f = unit(q - p), unit(r)
        v, co = np.cross(e, f), e.dot(f)
        X = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        R = np.eye(3) + X + X @ X / (1 + co)
        a0 = R @ unit(nail0 - e * nail0.dot(e))
        a1 = unit(nail1 - f * nail1.dot(f))
        tw = math.atan2(np.cross(a0, a1).dot(f), a0.dot(a1)) * k
        K = np.array([[0, -f[2], f[1]], [f[2], 0, -f[0]], [-f[1], f[0], 0]])
        return (np.eye(3) + math.sin(tw) * K + (1 - math.cos(tw)) * K @ K) @ R
    nail0 = np.array([0.0, 0.85, 0.50])
    flat = np.array([1, 0, 1])
    Rs = [turn(J[i], J[i + 1], Q[i + 1] - Q[i], nail0, ((Q[i] + Q[i + 1]) / 2 - B) * flat, (0.2, 0.6, 0.85)[i]) for i in range(3)]
    k1, k2 = 1 - sm(0.050, 0.072, S[key]), 1 - sm(0.022, 0.040, S[key])
    X3 = [(Hx - J[i]) @ Rs[i].T + Q[i] for i in range(3)]
    along = ((Hx - J[0]) @ unit(J[1] - J[0]))[:, None] * unit(T1 - J[0]) * (np.linalg.norm(T1 - J[0]) / seg[0] - 1)
    X3[0] = X3[0] + along                                    # the ball of the thumb folds together
    th3 = X3[0] * (1 - k1)[:, None] + (X3[1] * (1 - k2)[:, None] + X3[2] * k2[:, None]) * k1[:, None]
    other = np.min(rest_, 0) < 0.062
    w = np.where(other, 0, 1 - sm(0.066, 0.100, S))
    hard = (S < 0.058) & ~other
    deg = np.bincount(np.concatenate([ed[:, 0], ed[:, 1]]), minlength=m).astype(float)
    for _ in range(40):
        nb = np.bincount(ed[:, 0], w[ed[:, 1]], m) + np.bincount(ed[:, 1], w[ed[:, 0]], m)
        w = 0.4 * w + 0.6 * nb / np.maximum(deg, 1)
        w[hard], w[other] = 1, 0
    w = w[key][:, None]
    F = np.stack([d + (d2 - d), a, (n - mid) + (n2 - n)], 1) * (1 - w) + th3 * w
    V[hand] = wr + F[:, :1] * D + F[:, 1:2] * A + (F[:, 2:3] + mid) * N
    grip = wr + D * 0.113 + N * cen_n
    A = unit(A + D * SL)
    print('GRIPAT', side, (grip - wr).round(4), 'axis', A.round(3), '')
Mi = np.linalg.inv(M)
me.vertices.foreach_set('co', (V @ Mi[:3, :3].T + Mi[:3, 3]).ravel().astype(np.float32))

# ---- weights back, bones renamed
NAME = {'Hips': 'pelvis', 'Spine02': 'spine', 'Spine01': 'chest', 'Spine': 'chest2', 'neck': 'neck', 'Head': 'head'}
for a, s in (('Left', 'L'), ('Right', 'R')):
    NAME.update({a + 'Shoulder': 'clav' + s, a + 'Arm': 'arm' + s, a + 'ForeArm': 'fore' + s, a + 'Hand': 'hand' + s, a + 'UpLeg': 'thigh' + s, a + 'Leg': 'shin' + s, a + 'Foot': 'foot' + s, a + 'ToeBase': 'toe' + s})
W[:, G['Head']] += W[:, G['head_end']] + W[:, G['headfront']]
W[:, [G['head_end'], G['headfront']]] = 0
o.vertex_groups.clear()
order = [n for n in G if n in NAME]
gr = {n: o.vertex_groups.new(name=NAME[n]) for n in order}
W /= W.sum(1, keepdims=True)
for i in range(len(V)):
    r = W[i]
    big = np.argsort(r)[::-1][:4]
    t = r[big].sum()
    for j in big:
        if r[j] > 0.003:
            n = [k for k in G if G[k] == j][0]
            gr[n].add([i], float(r[j] / t), 'REPLACE')
bpy.context.view_layer.objects.active = ao
bpy.ops.object.mode_set(mode='EDIT')
for n in ('head_end', 'headfront'):
    ao.data.edit_bones.remove(ao.data.edit_bones[n])
bpy.ops.object.mode_set(mode='OBJECT')
for b in ao.data.bones:
    b.name = NAME[b.name]

# ---- fewer triangles, most of them kept in the face and the hands
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5, use_sharp_edge_from_normals=False)
bpy.ops.object.mode_set(mode='OBJECT')
me = o.data
if me.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
keep = o.vertex_groups.new(name='keep')
for v in me.vertices:
    p = o.matrix_world @ v.co
    face = p.z > 1.52 and p.y < 0.0
    hd = abs(p.x) > 0.455
    keep.add([v.index], 0.15 if face or hd else 1.0, 'REPLACE')
md = o.modifiers.new('less', 'DECIMATE')
md.ratio = 0.30
md.vertex_group = 'keep'
md.vertex_group_factor = 1.0
while o.modifiers[0].name != 'less':
    bpy.ops.object.modifier_move_up(modifier='less')
bpy.ops.object.modifier_apply(modifier='less')
o.vertex_groups.remove(o.vertex_groups['keep'])
o.data.calc_loop_triangles()
o.name, ao.name = 'hiker', 'hiker_rig'
print('TRIS', len(o.data.loop_triangles))
m = o.data.materials[0]
m.name = 'hiker'
for x in bpy.context.selected_objects:
    x.select_set(False)
o.select_set(True)
ao.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('SAVED', round(os.path.getsize(dst) / 1e6, 2), 'MB')
if len(args) > 2:
    sc = bpy.context.scene
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .62, 1)
    s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.5; s.rotation_euler = (.9, .2, .7); sc.collection.objects.link(s)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 600; c.data.clip_start = .01
    bpy.ops.mesh.primitive_cylinder_add(radius=BAR, depth=0.16, location=tuple(grip)); cy = bpy.context.object
    cy.rotation_euler = Vector(A).to_track_quat('Z', 'Y').to_euler()
    H = Vector(wr) + Vector(D) * 0.07
    for i, v in enumerate([(-.45, -.15, .1), (.45, -.2, .1), (-.1, -.5, -.05), (.10, -.28, -.42), (.30, .15, -.36), (.38, -.36, .05)]):
        c.location = H + Vector(v); c.rotation_euler = (H - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 70
        sc.render.filepath = f'{args[2]}/g{i}.png'; bpy.ops.render.render(write_still=True)
