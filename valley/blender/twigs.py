# Leafy twigs and blossom sprays, photographed flat: four tiles that every tree of the valley wears. Leaves are cut from the scanned island tree.
import bpy, math, random, os
from mathutils import Vector, Matrix
ROOT = 'E:/portfolio/valley/'; OUT = ROOT + 'source/twig/'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def flat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new
    out, em = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'); col, al = build(nt, N)
    ao, geo, dot, mr, mu, mv = N('ShaderNodeAmbientOcclusion'), N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'), N('ShaderNodeMapRange'), N('ShaderNodeVectorMath'), N('ShaderNodeVectorMath')
    ao.inputs['Distance'].default_value = 0.16; ao.samples = 8; dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = Vector((-0.35, -0.65, 0.70)).normalized(); nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    ab = N('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(dot.outputs['Value'], ab.inputs[0]); nt.links.new(ab.outputs[0], mr.inputs[0]); mr.inputs[3].default_value = 0.42; mr.inputs[4].default_value = 1.12
    mu.operation = mv.operation = 'MULTIPLY'; nt.links.new(col, mu.inputs[0]); nt.links.new(ao.outputs['Color'], mu.inputs[1]); sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; nt.links.new(mu.outputs[0], sc.inputs[0]); nt.links.new(mr.outputs[0], sc.inputs['Scale'])
    oi = N('ShaderNodeObjectInfo'); rr = N('ShaderNodeMapRange'); nt.links.new(oi.outputs['Random'], rr.inputs[0]); rr.inputs[3].default_value = 0.72; rr.inputs[4].default_value = 1.25; s2 = N('ShaderNodeVectorMath'); s2.operation = 'SCALE'; nt.links.new(sc.outputs[0], s2.inputs[0]); nt.links.new(rr.outputs[0], s2.inputs['Scale'])
    nt.links.new(s2.outputs[0], em.inputs[0])
    if al: tr, mx = N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'); nt.links.new(al, mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    else: nt.links.new(em.outputs[0], out.inputs[0])
    return m
def scan(nt, N): t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(OUT + 'leaves.png'); return t.outputs[0], t.outputs[1]
def plain(c):
    def f(nt, N): r = N('ShaderNodeRGB'); r.outputs[0].default_value = (*c, 1); return r.outputs[0], None
    return f
def petal(nt, N):
    a = N('ShaderNodeVertexColor'); a.layer_name = 'c'; return a.outputs[0], None
LEAF, TWIG, PETAL = flat('leaf', scan), flat('twig', plain((0.075, 0.058, 0.040))), flat('petal', petal)
B = [(16, 18, 131, 358, 88), (148, 18, 304, 352, 246), (466, 43, 585, 326, 535), (624, 18, 735, 372, 677), (195, 519, 320, 897, 287), (15, 566, 163, 876, 82)]   # leaves in the scan, and where the stalk begins
def leaf_mesh(i):
    x0, y0, x1, y1, st = B[i]; L = (y1 - y0) / 340; me = bpy.data.meshes.new(f'l{i}'); V, F, UV = [], [], []; nx, ny = 4, 6
    for b in range(ny + 1):
        for a in range(nx + 1):
            u, v = a / nx, b / ny; x = (x0 + (x1 - x0) * u - st) / 340; V.append((x, -0.35 * x * x * 2 + 0.10 * v * v - abs(x) * 0.22, v * L)); UV.append(((x0 + (x1 - x0) * u) / 900, 1 - (y1 - (y1 - y0) * v) / 900))
    for b in range(ny):
        for a in range(nx): k = b * (nx + 1) + a; F.append((k, k + 1, k + nx + 2, k + nx + 1))
    me.from_pydata(V, [], F); u = me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices: u.data[li].uv = UV[me.loops[li].vertex_index]
    me.materials.append(LEAF); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return me
def flower_mesh(seed):
    R = random.Random(seed); V, F, C = [], [], []; me = bpy.data.meshes.new('f')
    for p in range(5):
        a = p * 1.2566 + R.uniform(-.12, .12); k = len(V); t = R.uniform(.12, .45)
        for r, w, c in ((0.02, 0.10, (0.55, 0.16, 0.24)), (0.30, 0.30, (0.92, 0.74, 0.80)), (0.62, 0.43, (1, .95, .97)), (0.88, 0.36, (1, 1, 1)), (1.0, 0.13, (1, 1, 1))):
            for s in (-1, 0, 1): x, y = r, s * w; V.append((math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y, t * r * r + abs(s) * 0.06 * r)); C.append(c)
        for j in range(4):
            for s in range(2): q = k + j * 3 + s; F.append((q, q + 3, q + 4, q + 1))
    for j in range(9): a = R.uniform(0, 6.28); r = R.uniform(.1, .3); k = len(V); d = Vector((math.cos(a) * r, math.sin(a) * r, .38)); V += [(0, 0, .05), d + Vector((.022, 0, 0)), d + Vector((-.011, .02, 0))]; C += [(.8, .5, .4), (1, .72, .2), (1, .72, .2)]; F.append((k, k + 1, k + 2))
    me.from_pydata(V, [], F); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(C): at.data[i].color = (*c, 1)
    me.materials.append(PETAL); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return me
LV, FL = [leaf_mesh(i) for i in range(len(B))], [flower_mesh(i) for i in range(5)]
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.0; cam.location = (0, -10, 0.5); cam.rotation_euler = (math.pi / 2, 0, 0); S.camera = cam
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; S.render.threads_mode = 'FIXED'; S.render.threads = 12; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 1024; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.color_depth = '16'; S.cycles.transparent_max_bounces = 24
def rod(P, a, b):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; s = c.splines.new('POLY'); s.points.add(len(P) - 1)
    for i, p in enumerate(P): s.points[i].co = (*p, 1); s.points[i].radius = a + (b - a) * i / (len(P) - 1)
    o = bpy.data.objects.new('t', c); c.materials.append(TWIG); S.collection.objects.link(o); return o
def put(me, M): o = bpy.data.objects.new('x', me); o.matrix_world = M; S.collection.objects.link(o); return o
for t in range(4):
    R = random.Random(40 + t); made = []; bloom = t >= 2; ends = []
    def grow(p, d, L, r, lev):
        n = 9 - lev * 2; P = [p.copy()]
        for i in range(n): d = (d + Vector((R.uniform(-.17, .17), R.uniform(-.10, .10), R.uniform(-.10, .13)))).normalized(); P.append(P[-1] + d * L / n)
        made.append(rod(P, r, r * .4))
        for i in range(1 if lev else 2, n + 1): ends.append((P[i], (P[i] - P[i - 1]).normalized(), lev, i / n))
        if lev < 2:
            for k in range((7, 3)[lev]):
                i = 1 + int((k + R.random() * .7) * (n - 1) / (7, 3)[lev]); s = (-1) ** k; e = P[i] - P[i - 1]; a = s * R.uniform(.55, 1.05); e = Vector((e.x * math.cos(a) + e.z * math.sin(a), R.uniform(-.35, .35) * e.length, -e.x * math.sin(a) + e.z * math.cos(a)))
                grow(P[i], e, L * R.uniform(.34, .56) * (1.1 - .45 * i / n), r * .55, lev + 1)
    grow(Vector((0, 0, 0.0)), Vector((R.uniform(-.1, .1), 0, 1)), 0.80, .0085, 0)
    for p, d, lev, f in ends:
        for j in range((3 if lev else 2) if not bloom else (4 if lev else 3)):
            if bloom:
                k = R.uniform(.026, .040); q = p + Vector((R.gauss(0, .024), R.uniform(-.05, .05), R.gauss(0, .024))); M = Matrix.Translation(q) @ Matrix.Rotation(math.pi / 2 + R.gauss(0, .55), 4, 'X') @ Matrix.Rotation(R.gauss(0, .6), 4, 'Y') @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(k, 4); me = R.choice(FL)
                if abs(q.x) > .455 or q.z > .955 or q.z < .05: continue
            else:
                a = math.atan2(d.x, d.z) + (-1) ** j * R.uniform(.25, 1.15); k = R.uniform(.095, .150) * (1.1 - .25 * f); e = p + Vector((math.sin(a), 0, math.cos(a))) * k
                if abs(e.x) > .485 or e.z > .985 or e.z < .015: continue
                M = Matrix.Translation(p + Vector((0, R.uniform(-.07, .07), 0))) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(R.gauss(0, .55), 4, 'Z') @ Matrix.Rotation(R.gauss(-.15, .45), 4, 'X') @ Matrix.Scale(k, 4); me = R.choice(LV)
            made.append(put(me, M))
    S.render.filepath = f'{OUT}t{t}.png'; bpy.ops.render.render(write_still=True); print('TWIG', t, len(made))
    for o in made: bpy.data.objects.remove(o)
