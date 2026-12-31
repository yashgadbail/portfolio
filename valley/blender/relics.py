# Six relics, each on a brass mount inside a small copy of the glass sphere round the star. Everything solid shares one baked picture.
# blender -b --factory-startup -P blender/relics.py -- <folder for pictures and the dial>
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector, Matrix, noise
OUT = sys.argv[sys.argv.index('--') + 1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); random.seed(7)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = 24
R, CELL = 0.30, 512
# ---------------------------------------------------------------- materials: colour, roughness and metal are kept as sockets, so each can be baked by itself
class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.nt = s.m.node_tree; s.N = s.nt.nodes; s.L = s.nt.links; s.N.clear(); s.out = s.N.new('ShaderNodeOutputMaterial'); s.b = s.N.new('ShaderNodeBsdfPrincipled'); s.L.new(s.b.outputs[0], s.out.inputs[0]); s.e = s.N.new('ShaderNodeEmission'); s.tc = s.N.new('ShaderNodeTexCoord').outputs['Object']; ALL.append(s)
    def set(s, i, v):
        k = s.b.inputs[i]
        if hasattr(v, 'links'): s.L.new(v, k)
        else: k.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
        return s
    def noise(s, scale, detail=6, rough=0.55, vec=None, stretch=None):
        n = s.N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; v = vec or s.tc
        if stretch: mp = s.N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; s.L.new(v, mp.inputs[0]); v = mp.outputs[0]
        s.L.new(v, n.inputs['Vector']); return n.outputs[0]
    def math(s, op, a, b=0.5, c=None):
        q = s.N.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if hasattr(v, 'links'): s.L.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def ramp(s, f, *stops):
        r = s.N.new('ShaderNodeValToRGB'); s.L.new(f, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(0.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
        return r.outputs[0]
    def mix(s, f, a, b, how='MIX'):
        q = s.N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = how
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'links'): s.L.new(v, q.inputs[i])
            else: q.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return q.outputs[2]
    def bump(s, h, k, dist=0.002):
        q = s.N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = k; q.inputs['Distance'].default_value = dist; s.L.new(h, q.inputs['Height']); s.L.new(q.outputs[0], s.b.inputs['Normal']); return s
    def edge(s, r=0.004):
        """1 where an edge sticks out: worn there"""
        b = s.N.new('ShaderNodeBevel'); b.inputs['Radius'].default_value = r; g = s.N.new('ShaderNodeNewGeometry'); d = s.N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; s.L.new(b.outputs[0], d.inputs[0]); s.L.new(g.outputs['Normal'], d.inputs[1]); return s.math('MULTIPLY', s.math('SUBTRACT', 1.0, d.outputs['Value']), 3.0)
    def bake(s, what):
        k = s.b.inputs[what]
        for l in list(s.e.inputs[0].links): s.L.remove(l)
        if k.is_linked: s.L.new(k.links[0].from_socket, s.e.inputs[0])
        else: v = k.default_value; s.e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
        s.L.new(s.e.outputs[0], s.out.inputs[0])
    def back(s): s.L.new(s.b.outputs[0], s.out.inputs[0])
ALL = []
def metal(name, bright, dark, rough=0.30, wear=0.5):
    s = Mat(name); n = s.noise(26, 9, 0.62); f = s.math('ADD', s.math('MULTIPLY', n, 1.0), s.math('MULTIPLY', s.edge(), wear)); s.set('Base Color', s.ramp(f, (0.40, dark), (0.62, bright))); s.set('Metallic', 1.0); s.set('Roughness', s.math('ADD', rough, s.math('MULTIPLY', s.noise(60, 6), 0.28))); return s.bump(s.noise(140, 4), 0.10, 0.0008)
BRASS = metal('brass', (0.80, 0.56, 0.23), (0.34, 0.205, 0.075)); GOLD = metal('gold', (0.92, 0.66, 0.30), (0.52, 0.32, 0.11), 0.17, 0.3); STEEL = metal('steel', (0.30, 0.30, 0.31), (0.055, 0.055, 0.060), 0.34, 0.9); COPPER = metal('copper', (0.86, 0.42, 0.25), (0.25, 0.10, 0.06), 0.24, 0.6); IRON = metal('iron', (0.62, 0.47, 0.25), (0.085, 0.058, 0.034), 0.38, 1.1)
BLACK = Mat('black').set('Base Color', (0.012, 0.012, 0.014)).set('Roughness', 0.32).set('Metallic', 0.0)
def shaped(): 
    s = Mat('hull'); sep = s.N.new('ShaderNodeSeparateXYZ'); s.L.new(s.tc, sep.inputs[0]); x, y, z = sep.outputs; w = s.noise(9, 3, 0.5, stretch=(1, 1, 0.35)); a = s.math('ARCTAN2', s.math('MULTIPLY', y, 1.9), x); st = s.math('SINE', s.math('ADD', s.math('MULTIPLY', a, 9.0), s.math('MULTIPLY', w, 5.5))); fine = s.noise(170, 4, 0.6, stretch=(1, 1, 0.045)); f = s.math('ADD', s.math('MULTIPLY_ADD', st, 0.5, 0.5), s.math('MULTIPLY', s.math('SUBTRACT', fine, 0.5), 0.9))
    s.set('Base Color', s.ramp(f, (0.52, (0.014, 0.013, 0.014)), (0.62, (0.52, 0.49, 0.43)), (0.88, (0.80, 0.77, 0.69)))); s.set('Roughness', s.math('ADD', 0.42, s.math('MULTIPLY', fine, 0.25))); return s.bump(s.math('ADD', fine, s.math('MULTIPLY', st, 0.12)), 0.45, 0.0016)
HULL = shaped()
def green():
    s = Mat('leaf'); n = s.noise(24, 7); v = s.noise(210, 3, 0.5, stretch=(1, 1, 0.3)); s.set('Base Color', s.ramp(n, (0.32, (0.085, 0.20, 0.030)), (0.66, (0.24, 0.42, 0.085)))); s.set('Roughness', 0.44); return s.bump(v, 0.18, 0.0012)
LEAF = green(); STEM = Mat('stem'); STEM.set('Base Color', STEM.ramp(STEM.noise(18, 5), (0.3, (0.38, 0.46, 0.20)), (0.7, (0.62, 0.62, 0.40)))).set('Roughness', 0.45)
def skin():
    s = Mat('potato'); a = s.noise(13, 9, 0.62); d = s.noise(6.5, 7, 0.66); q = s.N.new('ShaderNodeTexVoronoi'); q.inputs['Scale'].default_value = 95; q.inputs['Randomness'].default_value = 1.0; s.L.new(s.tc, q.inputs['Vector']); dot = s.ramp(q.outputs['Distance'], (0.10, (1, 1, 1)), (0.24, (0, 0, 0))); base = s.ramp(a, (0.30, (0.24, 0.130, 0.048)), (0.52, (0.41, 0.245, 0.098)), (0.74, (0.54, 0.355, 0.160)))
    pit = s.N.new('ShaderNodeAttribute'); pit.attribute_name = 'pit'; c = s.mix(s.math('MULTIPLY', dot, 0.55), base, (0.20, 0.11, 0.045)); c = s.mix(s.math('MULTIPLY', pit.outputs['Fac'], 0.72), c, (0.13, 0.066, 0.028)); dust = s.ramp(s.math('ADD', d, s.math('MULTIPLY', pit.outputs['Fac'], 0.10)), (0.50, (0, 0, 0)), (0.66, (1, 1, 1))); c = s.mix(s.math('MULTIPLY', dust, 0.80), c, (0.33, 0.115, 0.042)); s.set('Base Color', c); s.set('Roughness', s.math('ADD', 0.60, s.math('MULTIPLY', dust, 0.30))); return s.bump(s.math('ADD', s.math('MULTIPLY', s.noise(75, 9, 0.7), 0.8), s.math('MULTIPLY', dot, -0.35)), 0.55, 0.003)
SKIN = skin()
DIAL = Mat('dial'); _t = DIAL.N.new('ShaderNodeTexImage'); _t.image = bpy.data.images.load(os.path.join(OUT, 'dial.png')); _uv = DIAL.N.new('ShaderNodeUVMap'); _uv.uv_map = 'flat'; DIAL.L.new(_uv.outputs[0], _t.inputs[0]); DIAL.set('Base Color', _t.outputs[0]).set('Roughness', 0.22)
CERAMIC = Mat('ceramic'); CERAMIC.set('Base Color', CERAMIC.ramp(CERAMIC.noise(20, 8), (0.35, (0.46, 0.43, 0.37)), (0.6, (0.74, 0.71, 0.64)))).set('Roughness', 0.30)
DEAD = Mat('ant').set('Base Color', (0.030, 0.012, 0.004)).set('Roughness', 0.35); FERN = Mat('fern').set('Base Color', (0.060, 0.038, 0.008)).set('Roughness', 0.7)
def plain(name, col): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1); return m
GLASS, AMBER, GLOW = plain('glass', (0.8, 0.9, 1)), plain('amber', (0.9, 0.42, 0.06)), plain('glow', (1, 0.6, 0.25))
# ---------------------------------------------------------------- shapes
def add(name, bm, mat, smooth=True, at=None, angle=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); me.materials.append(mat.m if isinstance(mat, Mat) else mat); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = smooth
    if at is not None: o.matrix_world = at if isinstance(at, Matrix) else Matrix.Translation(at)
    if angle: 
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return o
def lathe(name, prof, mat, n=48, at=None, angle=35):
    """a profile of [radius, height] turned round the z axis"""
    bm = bmesh.new(); rings = []
    for r, z in prof: rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * i / n for i in range(n))] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            q = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return add(name, bm, mat, True, at, angle)
def tube(name, pts, r, mat, n=10, closed=False, taper=None):
    bm = bmesh.new(); P = [Vector(p) for p in pts]; m = len(P); up = None; rings = []
    for i, p in enumerate(P):
        d = (P[(i + 1) % m] - P[i - 1] if closed else P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized(); up = (up - d * up.dot(d)).normalized() if up else d.orthogonal().normalized(); s = d.cross(up); k = r * (taper(i / (m - 1)) if taper else 1); rings.append([bm.verts.new(p + (up * math.cos(a) + s * math.sin(a)) * k) for a in (2 * math.pi * j / n for j in range(n))])
    for i in range(m if closed else m - 1):
        a, b = rings[i], rings[(i + 1) % m]; o = 0 if i < m - 1 else min(range(n), key=lambda q: sum((a[j].co - b[(j + q) % n].co).length for j in range(n)))
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1 + o) % n], b[(j + o) % n]))
    if not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return add(name, bm, mat)
def ball(name, size, mat, sub=4, bend=None, at=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts: q = v.co.copy(); v.co = Vector(bend(q)) if bend else Vector((q.x * size[0], q.y * size[1], q.z * size[2]))
    return add(name, bm, mat, True, at)
def box(name, a, b, mat, bev=0.0015):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=[q - p for p, q in zip(a, b)], verts=bm.verts); bmesh.ops.translate(bm, vec=[(p + q) / 2 for p, q in zip(a, b)], verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES'); return add(name, bm, mat, True, None, 35)
circle = lambda r, n, z=0, c=(0, 0): [(c[0] + r * math.cos(2 * math.pi * i / n), 0, c[1] + z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def mount(lo, hi):
    """a brass ring round the relic, and two pins that hold it"""
    L = [tube('ring', circle(0.243, 72), 0.0052, BRASS, 8, True)]
    for a, b in ((-0.243, lo), (0.243, hi)): s = 1 if b > a else -1; L.append(tube('pin', [(0, 0, a), (0, 0, b)], 0.0040, BRASS, 8)); L.append(lathe('cup', [(0, -0.008), (0.011, -0.006), (0.013, 0), (0.011, 0.006), (0, 0.008)], BRASS, 20, (0, 0, a + s * 0.012)))
    return L
SOLID, CLEAR = {}, {}
# ---- a sunflower seed that has begun to grow
def hull(q):
    t = (q.z + 1) / 2; w = max(0.0, math.sin(math.pi * min(1, t ** 0.62 * 1.0))) ** 0.62 if 0 < t < 1 else 0; r = math.hypot(q.x, q.y) or 1; return q.x / r * 0.078 * w, q.y / r * 0.046 * w * (1 + 0.06 * math.cos(6 * math.atan2(q.y, q.x))), -0.175 + 0.205 * t
stem = [(0.010 * math.sin(math.pi * t) ** 2, 0.003 * math.sin(math.pi * t), 0.016 + 0.114 * t) for t in np.linspace(0, 1, 22)]
def leaf(sx):
    bm = bmesh.new(); G = []; nu, nv = 18, 9
    for i in range(nu + 1):
        t = i / nu; w = 0.034 * math.sin(math.pi * t ** 0.72) ** 0.72 if 0 < t < 1 else 0.003; row = []
        for j in range(nv): s = j / (nv - 1) * 2 - 1; up = 0.128 + 0.088 * t - 0.062 * t * t + 0.012 * s * s * math.sin(math.pi * t); row.append(bm.verts.new((sx * (0.004 + 0.128 * t), s * w, up)))
        G.append(row)
    for a, b in zip(G, G[1:]):
        for j in range(nv - 1): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = add('leaf', bm, LEAF); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.0042; q.offset = 0; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); return o
SOLID['valley'] = [ball('hull', None, HULL, 5, hull), tube('stem', stem, 0.0072, STEM, 12, taper=lambda t: 1.15 - 0.35 * t), leaf(1), leaf(-1), *mount(-0.172, 0.135)]
# ---- a pocket watch; it looks to -y
turn = Matrix.Rotation(math.radians(90), 4, 'X'); face = lambda y, z=-0.028: Matrix.Translation((0, y, z)) @ turn
case = lathe('case', [(0, -0.024), (0.080, -0.0235), (0.124, -0.018), (0.140, -0.006), (0.143, 0.002), (0.1405, 0.010), (0.136, 0.013), (0.133, 0.0205), (0.126, 0.0235), (0.1195, 0.0215), (0.117, 0.013)], GOLD, 96, face(0), 30)
dial = lathe('dial', [(0, 0.0130), (0.118, 0.0130)], DIAL, 64, face(0)); u = dial.data.uv_layers.new(name='flat')
for l in dial.data.loops: v = dial.data.vertices[l.vertex_index].co; u.data[l.index].uv = (0.5 + v.x / 0.236, 0.5 + v.y / 0.236)
crown = [lathe('neck', [(0.013, 0.108), (0.0125, 0.126), (0.011, 0.128)], GOLD, 24), lathe('crown', [(0, 0.124), (0.0175, 0.125), (0.0195, 0.129), (0.0195, 0.142), (0.017, 0.147), (0, 0.149)], GOLD, 24), tube('bow', [(0.026 * math.sin(a), 0, 0.150 + 0.026 * (1 - math.cos(a)) * 0.95) for a in np.linspace(0.35, 2 * math.pi - 0.35, 30)], 0.0040, GOLD, 10)]
for i in range(26): a = 2 * math.pi * i / 26; crown.append(box('k', (0.0190 * math.cos(a) - 0.0012, 0.0190 * math.sin(a) - 0.0012, 0.1285), (0.0190 * math.cos(a) + 0.0012, 0.0190 * math.sin(a) + 0.0012, 0.1425), GOLD, 0.0004))
SOLID['ocean'] = [case, dial, *crown, *mount(-0.170, 0.203)]
def hand(name, L, w, y, back=0.018, disc=0.006):
    p = [(-w * 0.5, -back), (-w, L * 0.55), (0, L), (w, L * 0.55), (w * 0.5, -back)]; bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in p]); g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, -0.0012, 0), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = add(name, bm, BLACK, False); c = lathe('hub', [(0, -0.001), (disc, -0.001), (disc, 0.0012), (0, 0.0016)], BLACK, 20, turn.copy()); return [o, c]
HANDS = {'hour': hand('h', 0.064, 0.0062, 0), 'minute': hand('m', 0.098, 0.0046, 0), 'second': hand('s', 0.104, 0.0013, 0, 0.030, 0.0042)}
CLEAR['ocean'] = [lathe('crystal', [(0.1185, 0.0220), (0.110, 0.0262), (0.085, 0.0296), (0.050, 0.0314), (0, 0.0320)], GLASS, 64, face(0))]
# ---- a potato
EYE = [Vector(v).normalized() for v in ((1, -.7, .5), (-.6, -1, .1), (.2, -1, -.6), (-1, -.2, .7), (.9, .5, -.3), (-.4, .9, .5), (.1, .8, -.7), (-.9, .1, -.5), (.35, -.8, .85), (.75, -.75, -.25))]
def spud(q, out=None):
    n = noise.fractal(q * 1.15 + Vector((3.1, 0, 7)), 0.7, 2.0, 3) * 0.085 + noise.noise(q * 0.8 + Vector((9, 2, 1))) * 0.09; pit = 0
    for i, e in enumerate(EYE): d = (q - e).length; pit = max(pit, math.exp(-(d / 0.135) ** 2)); n += 0.030 * math.exp(-((d - 0.20) / 0.075) ** 2) * (1 if (q - e).z > 0 else 0.35)
    r = 1 + n - pit * 0.10; return Vector((q.x * 0.175 * r, q.y * 0.118 * r, q.z * 0.122 * r + 0.012 * q.x * q.x)), pit
sp = ball('spud', None, SKIN, 5, lambda q: spud(q)[0]); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); at = sp.data.attributes.new('pit', 'FLOAT', 'POINT'); at.data.foreach_set('value', [spud(v.co)[1] for v in bm.verts]); bm.free()
SOLID['desert'] = [sp, *mount(-0.115, 0.118)]
# ---- amber, with an ant that was too slow and the tip of a fern
def stone(q): n = noise.fractal(q * 0.9 + Vector((5, 5, 2)), 0.8, 2.0, 3) * 0.13 + noise.noise(q * 1.7) * 0.05; r = 1 + n; return Vector((q.x * 0.128 * r, q.y * 0.095 * r, q.z * 0.158 * r))
CLEAR['jungle'] = [ball('amber', None, AMBER, 5, stone)]
A0 = Matrix.Translation((0.012, -0.030, 0.026)) @ Matrix.Rotation(0.55, 4, 'Y') @ Matrix.Rotation(-0.25, 4, 'X') @ Matrix.Scale(1.25, 4); ant = [ball('a', (0.0085, 0.0085, 0.0130), DEAD, 2, None, A0 @ Matrix.Translation((0, 0, -0.024))), ball('t', (0.0052, 0.0052, 0.0095), DEAD, 2, None, A0), ball('p', (0.0028, 0.003, 0.0032), DEAD, 1, None, A0 @ Matrix.Translation((0, 0, -0.0105))), ball('h', (0.0072, 0.006, 0.0070), DEAD, 2, None, A0 @ Matrix.Translation((0, 0, 0.0155)))]
for sx in (-1, 1):
    for z, dz in ((0.005, 0.016), (0, -0.002), (-0.005, -0.020)): o = tube('leg', [(sx * 0.004, 0, z), (sx * 0.016, 0.004, z + dz * 0.4), (sx * 0.024, -0.003, z + dz * 0.8), (sx * 0.031, -0.005, z + dz * 1.5)], 0.0011, DEAD, 5); o.matrix_world = A0; ant.append(o)
    o = tube('f', [(sx * 0.003, 0, 0.020), (sx * 0.010, -0.002, 0.028), (sx * 0.010, -0.004, 0.038)], 0.0008, DEAD, 5); o.matrix_world = A0; ant.append(o)
FM = Matrix.Translation((-0.030, 0.022, -0.055)) @ Matrix.Rotation(-0.35, 4, 'Y'); fern = [tube('rib', [(0, 0, 0), (0.004, 0, 0.05), (0.002, 0, 0.10), (-0.006, 0, 0.145)], 0.0016, FERN, 6, taper=lambda t: 1.1 - 0.8 * t)]
for i in range(13):
    t = i / 13; z = 0.010 + 0.130 * t; ln = 0.040 * (1 - t) ** 0.8 + 0.006
    for sx in (-1, 1):
        bm = bmesh.new(); V = [bm.verts.new((sx * ln * a, 0.002 * math.sin(a * 5 + i), z + ln * 0.35 * a + b)) for a, b in ((0, 0), (0.35, 0.0045), (0.75, 0.003), (1, 0), (0.75, -0.0035), (0.35, -0.0045))]; bm.faces.new(V); o = add('l', bm, FERN, False); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = 0.0008; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); fern.append(o)
for o in fern: o.matrix_world = FM
SOLID['jungle'] = [*ant, *fern, *mount(-0.150, 0.150)]
# ---- the last spark of a robot: a glowing coil between two copper caps
cap = [(0, 0.030), (0.020, 0.030), (0.022, 0.026), (0.044, 0.024), (0.060, 0.018), (0.064, 0.010), (0.064, 0.004), (0.060, 0.002), (0.060, -0.004), (0.064, -0.006), (0.064, -0.012), (0.058, -0.016), (0.0, -0.016)]
S = [lathe('top', cap, COPPER, 48, (0, 0, 0.112), 28), lathe('low', [(r, -z) for r, z in cap], COPPER, 48, (0, 0, -0.112), 28), lathe('seat', [(0, 0.100), (0.036, 0.100), (0.036, 0.086), (0.022, 0.080), (0, 0.080)], CERAMIC, 36), lathe('seat', [(0, -0.100), (0.036, -0.100), (0.036, -0.086), (0.022, -0.080), (0, -0.080)], CERAMIC, 36)]
for i in range(3): a = 2 * math.pi * i / 3 + 0.5; S.append(tube('rod', [(0.0665 * math.cos(a), 0.0665 * math.sin(a), -0.116), (0.0665 * math.cos(a), 0.0665 * math.sin(a), 0.116)], 0.0042, STEEL, 10)); S += [lathe('nut', [(0, 0.007), (0.0085, 0.007), (0.0095, 0.004), (0.0095, -0.004), (0.0085, -0.007), (0, -0.007)], STEEL, 6, (0.0665 * math.cos(a), 0.0665 * math.sin(a), z), 20) for z in (-0.118, 0.118)]
SOLID['scrap'] = [*S, *mount(-0.143, 0.143)]; CLEAR['scrap'] = [lathe('glass', [(0.052, -0.097), (0.052, 0.097)], GLASS, 40)]
COIL = tube('spark', [(0, 0, -0.082), (0, 0, -0.060), *[(0.017 * math.cos(a) * min(1, k / 5, (64 - k) / 5), 0.017 * math.sin(a) * min(1, k / 5, (64 - k) / 5), -0.052 + 0.104 * k / 64) for k, a in ((k, k / 64 * 2 * math.pi * 8) for k in range(65))], (0, 0, 0.060), (0, 0, 0.082)], 0.0026, GLOW, 6)
# ---- the key to a dream city
K = [tube('shaft', [(0, 0, -0.168), (0, 0, 0.060), (0, 0, 0.121)], 0.0105, IRON, 20)]; prof = lambda z, r: lathe('collar', [(0.0095, -0.010), (r * 0.8, -0.008), (r, -0.003), (r, 0.003), (r * 0.8, 0.008), (0.0095, 0.010)], IRON, 28, (0, 0, z)); K += [prof(0.058, 0.0205), prof(0.040, 0.0150), prof(-0.070, 0.0145), lathe('tip', [(0.0095, 0), (0.0125, -0.004), (0.0125, -0.009), (0.007, -0.014), (0, -0.015)], IRON, 24, (0, 0, -0.164))]
for x, z, r in ((0, 0.158, 0.031), (-0.041, 0.106, 0.031), (0.041, 0.106, 0.031)): K.append(tube('bow', circle(r, 40, 0, (x, z)), 0.0078, IRON, 10, True))
K.append(ball('knot', (0.017, 0.0105, 0.017), IRON, 3, None, (0, 0, 0.121)))
K += [box('bit', (0.006, -0.0052, -0.158), (0.070, 0.0052, -0.098), IRON), box('t1', (0.066, -0.0052, -0.158), (0.084, 0.0052, -0.142), IRON), box('t2', (0.066, -0.0052, -0.133), (0.078, 0.0052, -0.122), IRON), box('t3', (0.066, -0.0052, -0.112), (0.088, 0.0052, -0.098), IRON), box('t4', (0.030, -0.0052, -0.170), (0.044, 0.0052, -0.156), IRON)]
SOLID['city'] = [*K, *mount(-0.176, 0.192)]
# ---- the shell: 42 panes in a steel frame, like the great one
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1); fb, pb = bmesh.new(), bmesh.new(); mid = {f: f.calc_center_median().normalized() for f in bm.faces}
for v in bm.verts:
    n = v.co.normalized(); e = n.orthogonal().normalized(); h = n.cross(e); P = sorted((mid[f] for f in v.link_faces), key=lambda p: math.atan2(p.dot(h), p.dot(e))); C = sum(P, Vector()) / len(P); I = [C + (p - C) * (1 - 0.0125 / (p - C).length) for p in P]; ins = lambda p, k: p * k
    A, B, D, G = ([fb.verts.new(ins(p, R * k)) for p in Q] for Q, k in ((P, 1.012), (I, 1.004), (I, 0.968), (P, 0.960))); m = len(P)
    for i in range(m):
        j = (i + 1) % m
        for a, b in ((A, B), (B, D), (D, G)): fb.faces.new((a[i], a[j], b[j], b[i]))
    w = [pb.verts.new(p * R * 0.988) for p in I]; pb.faces.new(w)
bmesh.ops.remove_doubles(fb, verts=fb.verts, dist=1e-5); bmesh.ops.recalc_face_normals(fb, faces=fb.faces)
for f in pb.faces:
    if f.normal.dot(f.calc_center_median()) < 0: f.normal_flip()
SOLID['frame'] = [add('frame', fb, STEEL, False)]; CLEAR['panes'] = [add('panes', pb, GLASS, False)]
# ---------------------------------------------------------------- one picture for everything solid: 4 by 2 fields
def join(L, name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(L) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o
hands = [join(L, n) for n, L in HANDS.items()]; J = {k: join(L, k) for k, L in SOLID.items()}; order = ['valley', 'ocean', 'desert', 'jungle', 'scrap', 'city', 'frame']
def unwrap(L, cell):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L:
        if 'UVMap' not in o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
        o.data.uv_layers['UVMap'].active = True; o.data.uv_layers['UVMap'].active_render = True; o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.006, area_weight=0.2, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); a, b = cell; P = np.concatenate([np.array([q.uv[:] for q in o.data.uv_layers['UVMap'].data]) for o in L]); lo, hi = P.min(0), P.max(0); k = 0.976 / max(hi - lo)
    for o in L:
        for q in o.data.uv_layers['UVMap'].data: q.uv = ((a + 0.012 + (q.uv[0] - lo[0]) * k) / 4, (b + 0.012 + (q.uv[1] - lo[1]) * k) / 2)
for i, k in enumerate(order): unwrap([J[k]], (i % 4, i // 4))
unwrap(hands, (3, 1))
W, H = CELL * 4, CELL * 2; solid = [*J.values(), *hands]
for o in solid: o.location.x = 2.0 * (solid.index(o) + 1)                       # far apart, and away from the clear parts, or they would shade each other
(sc.world or setattr(sc, 'world', bpy.data.worlds.new('w')) or sc.world).light_settings.distance = 0.25
def picture(name, data): i = bpy.data.images.new(name, W, H, alpha=False, float_buffer=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def bake(name, data, kind='EMIT'):
    im = picture(name, data)
    for s in ALL: t = s.N.new('ShaderNodeTexImage'); t.image = im; s.N.active = t; t.select = True
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in solid]; bpy.context.view_layer.objects.active = solid[0]; bpy.ops.object.bake(type=kind, margin=6, use_clear=True); a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); return im, a.reshape(H, W, 4)
def pass_(what): [s.bake(what) for s in ALL]; r = bake(what, what != 'Base Color'); [s.back() for s in ALL]; return r
col, c = pass_('Base Color'); _, ro = pass_('Roughness'); _, me_ = pass_('Metallic'); sc.cycles.samples = 64; _, ao = bake('ao', True, 'AO'); sc.cycles.samples = 24; nor, _ = bake('nor', True, 'NORMAL')
shade = ao[..., :1] ** 0.8; c[..., :3] *= 0.30 + 0.70 * shade; col.pixels.foreach_set(c.ravel()); col.update(); orm = picture('orm', True); q = np.ones((H, W, 4), np.float32); q[..., 0] = ao[..., 0]; q[..., 1] = np.clip(ro[..., 0], 0.05, 1); q[..., 2] = me_[..., 0]; orm.pixels.foreach_set(q.ravel()); orm.update()
for i in (col, nor, orm): i.filepath_raw = os.path.join(OUT, i.name.replace(' ', '') + '.png'); i.file_format = 'PNG'; i.save(); i.pack()
m = bpy.data.materials.new('relic'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; tx = lambda i: (lambda t: (setattr(t, 'image', i), t)[1])(N.new('ShaderNodeTexImage')); L.new(tx(col).outputs[0], b.inputs['Base Color']); sp_ = N.new('ShaderNodeSeparateColor'); L.new(tx(orm).outputs[0], sp_.inputs[0]); L.new(sp_.outputs[1], b.inputs['Roughness']); L.new(sp_.outputs[2], b.inputs['Metallic']); nm = N.new('ShaderNodeNormalMap'); L.new(tx(nor).outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
for o in solid:
    o.location.x = 0; o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0
    for n in [u.name for u in o.data.uv_layers if u.name != 'UVMap']: o.data.uv_layers.remove(o.data.uv_layers[n])
    for n in [a.name for a in o.data.attributes if a.name == 'pit']: o.data.attributes.remove(o.data.attributes[n])
# the watch hands turn round the middle of the dial
for o, y in zip(hands, (0.0148, 0.0168, 0.0188)): o.location = (0, -y, -0.028); o.parent = J['ocean']
for k, L_ in CLEAR.items(): o = join(L_, 'panes' if k == 'panes' else 'clear-' + k); o.parent = J.get(k)
COIL.name = COIL.data.name = 'spark'; COIL.parent = J['scrap']
tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects if o.type == 'MESH'); print('RELICS', tri, 'triangles', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects})
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'public/models/relics.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=86, export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_yup=True, export_animations=False)
print('RELICS', round(os.path.getsize(os.path.join(ROOT, 'public/models/relics.glb')) / 1024), 'KB'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'relics.blend'))
