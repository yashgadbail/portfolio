# Sprays of leaves for the treetops, and low plants for the floor, photographed flat: eight pictures with an outline that stays crisp, and the direction every leaf faces.
# blender -b --factory-startup -P jungle_sprays.py -- outdir [names]
import bpy, sys, math, random, glob
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; out, only = A[0], A[1:]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; P = 'E:/portfolio/valley/source/polyhaven'
def load(f, pick=None):
    old = set(S.objects); bpy.ops.import_scene.gltf(filepath=f); L = [o for o in S.objects if o not in old and o.type == 'MESH' and (not pick or o.name.startswith(pick))]
    for o in L: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
    for o in S.objects: o.hide_render = True
    return L
G = {'palm': load('E:/portfolio/valley/public/models/jungle_leaves.glb', 'leavesd_0'), 'palm2': load('E:/portfolio/valley/public/models/jungle_leaves.glb', 'leavesc_0'), 'grass': [o for o in load(glob.glob(P + '/grass_medium_01/*.gltf')[0]) if 'tall' not in o.name and 'LOD0' in o.name], 'lady': load('E:/portfolio/valley/public/models/jungle_plants.glb', 'lady_0'), 'fern': load('E:/portfolio/valley/public/models/jungle_plants.glb', 'fern_0'), 'philo': load('E:/portfolio/valley/public/models/jungle_plants.glb', 'philo_0')}
# single oval leaves with the photographed skin of the island tree
im = bpy.data.images.load(P + '/island_tree_02/textures/island_tree_02_leaves_diff_2k.jpg'); m = bpy.data.materials.new('oval'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs[0], b.inputs['Base Color']); G['oval'] = []
for u0, v0, u1, v1, ax in [(.005, .625, .125, .99, .06), (.145, .625, .305, .995, .06), (.70, .605, .82, .995, 0), (.505, .62, .625, .97, 0), (.155, .02, .33, .40, 0), (.335, .0, .475, .44, 0)]:
    V, F, U = [], [], []; n = 6; asp = (u1 - u0) / (v1 - v0)
    for i in range(n + 1):
        for j in range(3): x, y = j / 2 - .5, i / n; V.append((x * asp, y, -.22 * y * y - (.10 if j != 1 else 0) * math.sin(math.pi * y) * -1)); U.append((u0 + (u1 - u0) * j / 2, v0 + (v1 - v0) * y))
    for i in range(n):
        for j in range(2): F.append((i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3))
    me = bpy.data.meshes.new('oval'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: uv.data[li].uv = U[me.loops[li].vertex_index]
    me.materials.append(m); o = bpy.data.objects.new('oval', me); S.collection.objects.link(o); o.hide_render = True; G['oval'].append(o)
cut = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], cut.inputs[0]); mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'GREATER_THAN'; mt.inputs[1].default_value = .035; nt.links.new(cut.outputs[1], mt.inputs[0]); nt.links.new(mt.outputs[0], b.inputs['Alpha'])
# every material twice: its own colour in the shade of its neighbours, and where it faces
mats = []
for m in bpy.data.materials:
    if not m.node_tree: continue
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); o = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not b or not o: continue
    N = nt.nodes.new; e = N('ShaderNodeEmission'); x = N('ShaderNodeMixShader'); l = b.inputs['Base Color'].links; a = b.inputs['Alpha'].links; ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .5; mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = .88
    if l: nt.links.new(l[0].from_socket, mu.inputs[6])
    else: mu.inputs[6].default_value = b.inputs['Base Color'].default_value
    nt.links.new(ao.outputs['Color'], mu.inputs[7]); nt.links.new(mu.outputs[2], e.inputs[0]); e2 = N('ShaderNodeEmission'); ge = N('ShaderNodeNewGeometry'); vt = N('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; nl = b.inputs['Normal'].links; nt.links.new(nl[0].from_socket if nl else ge.outputs['Normal'], vt.inputs[0]); ma = N('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5, .5, -.5); ma.inputs[2].default_value = (.5, .5, .5); nt.links.new(vt.outputs[0], ma.inputs[0]); nt.links.new(ma.outputs[0], e2.inputs[0]); tr = N('ShaderNodeBsdfTransparent'); x.inputs[0].default_value = 1
    if a: nt.links.new(a[0].from_socket, x.inputs[0])
    nt.links.new(tr.outputs[0], x.inputs[1]); nt.links.new(e.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], o.inputs[0]); mats.append((nt, x, e, e2))
bark = bpy.data.materials.new('twig'); bark.use_nodes = True; nt = bark.node_tree; e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (.035, .026, .016, 1); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.clip_end = 100; S.camera = cam
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 1024; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.cycles.transparent_max_bounces = 24; S.render.threads_mode = 'FIXED'; S.render.threads = 10
def shoot(name):
    S.cycles.samples = 24; S.view_settings.view_transform = 'Standard'; S.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
    for nt, x, e, e2 in mats: nt.links.new(e2.outputs[0], x.inputs[2])
    S.cycles.samples = 10; S.view_settings.view_transform = 'Raw'; S.render.filepath = f'{out}/{name}_n.png'; bpy.ops.render.render(write_still=True)
    for nt, x, e, e2 in mats: nt.links.new(e.outputs[0], x.inputs[2])
def twig(Q, r0, r1):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; s = c.splines.new('POLY'); s.points.add(len(Q) - 1)
    for i, p in enumerate(Q): s.points[i].co = (*p, 1); s.points[i].radius = r0 + (r1 - r0) * i / (len(Q) - 1)
    o = bpy.data.objects.new('t', c); c.materials.append(bark); S.collection.objects.link(o); return o
def place(src, M): o = src.copy(); o.hide_render = False; S.collection.objects.link(o); o.matrix_world = M; return o
mid = lambda s: Vector([sum(v[i] for v in s.bound_box) / 8 for i in range(3)])
# ---- sprays: a bough that forks twice, leaves only where the light is: along the outer half of every twig
W = 3.1
def spray(name, seed, kind, start, aim, spread, boughs, size, per):
    if only and name not in only: return
    R = random.Random(seed); made = []; had = []; cam.data.ortho_scale = W; cam.location = (0, -30, 0); cam.rotation_euler = (math.pi / 2, 0, 0); lim = W * .5 - .10
    def leafy(q, d, k):
        if kind == 'oval':
            for j in range(per):
                s = R.choice(G['oval']); z = size * k * R.uniform(.75, 1.2); a = math.atan2(d.x, d.z) + R.choice((-1, 1)) * R.uniform(.35, 1.2); M = Matrix.Translation(q + d * R.uniform(-.12, .12)) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(math.pi / 2 + R.uniform(-.75, .75), 4, 'X') @ Matrix.Rotation(R.uniform(-.8, .8), 4, 'Y') @ Matrix.Scale(z, 4)
                tip = M @ Vector((0, 1, 0))
                if abs(tip.x) < lim and abs(tip.z) < lim: made.append(place(s, M))
        else:
            s = R.choice(G['palm'] + G['palm2']); z = size * k * R.uniform(.7, 1.15); q = q + Vector((R.uniform(-.10, .10), R.uniform(-.25, .25), R.uniform(-.12, .08))); r = z * .62
            if abs(q.x) < lim - r and abs(q.z) < lim - r and all((q - h).length > size * .55 for h in had): had.append(q.copy()); made.append(place(s, Matrix.Translation(q) @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(R.uniform(-.7, .7), 4, 'X') @ Matrix.Rotation(R.uniform(-.7, .7), 4, 'Y') @ Matrix.Scale(z, 4) @ Matrix.Translation(-mid(s))))
    def grow(p, a, L, r, deep):
        d = Vector((math.sin(a), 0, math.cos(a))); Q = [p.copy()]; n = 8
        for i in range(n):
            d = (d + Vector((R.uniform(-.13, .13), R.uniform(-.12, .12), R.uniform(-.13, .09)))).normalized(); q = Q[-1] + d * L / n
            if abs(q.x) > lim or abs(q.z) > lim: break
            Q.append(q)
            if deep < 2 and i in (2, 4, 6): grow(q, math.atan2(d.x, d.z) + R.choice((-1, 1)) * R.uniform(.45, .95), L * R.uniform(.38, .6), r * .55, deep + 1)
            if deep or i > 0: leafy(q, d, 1 if deep or i > 2 else .8)
        leafy(Q[-1], d, 1.05)
        while len(Q) > 1 and max(abs(Q[-1].x), abs(Q[-1].z)) > lim - .02: Q.pop()
        if len(Q) > 1: made.append(twig(Q, r, r * .3))
    for b in range(boughs): grow(Vector(start), aim + spread * ((b + .5) / boughs - .5) * 2 + R.uniform(-.1, .1), W * R.uniform(.62, .84), .008, 0)
    print('SPRAY', name, len(made)); shoot(name)
    for o in made: bpy.data.objects.remove(o)
spray('s0', 21, 'palm', (0, 0, -W * .36), 0, 1.25, 5, .46, 1); spray('s1', 34, 'oval', (-W * .28, 0, -W * .26), .80, 1.0, 5, .29, 2)
spray('s2', 45, 'palm', (-W * .34, 0, W * .08), 1.65, 1.05, 5, .42, 1); spray('s3', 58, 'oval', (W * .02, 0, -W * .32), .0, 1.3, 6, .25, 2)
# ---- the floor, seen from the side and a little from above; every plant fills its picture
el = math.radians(20)
def low(name, seed, parts, wide):
    if only and name not in only: return
    R = random.Random(seed); made = []; cam.data.ortho_scale = wide; cam.location = Vector((0, -20 * math.cos(el), wide * .47 + 20 * math.sin(el))); cam.rotation_euler = (math.pi / 2 - el, 0, 0)
    for n, k, spread, sc, lean in parts:
        for i in range(k): s = R.choice(G[n]); w = s.matrix_world.copy(); c = [w @ Vector(v) for v in s.bound_box]; lo = min(v.z for v in c); c = Vector((sum(v.x for v in c) / 8, sum(v.y for v in c) / 8, lo)); a = R.uniform(0, 6.28); r = spread * wide * .5 * R.random() ** .7; made.append(place(s, Matrix.Translation((math.cos(a) * r, math.sin(a) * r * .5, 0)) @ Matrix.Rotation(math.cos(a) * lean * r / (wide * .5), 4, 'Y') @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(sc * R.uniform(.75, 1.1), 4) @ Matrix.Translation(-c) @ w))
    shoot(name)
    for o in made: bpy.data.objects.remove(o)
low('h0', 5, [('palm2', 5, .42, .62, .5), ('fern', 3, .5, .4, 0)], 1.25); low('h1', 6, [('grass', 60, .62, 1.9, 1.0)], .95); low('h2', 7, [('lady', 3, .12, .95, 0)], 1.35); low('h3', 8, [('philo', 1, .05, .55, 0), ('grass', 26, .7, 1.3, .8), ('palm2', 2, .6, .45, .4)], 1.35)
