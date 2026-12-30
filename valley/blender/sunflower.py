# Sculpts one sunflower at three levels of detail and renders a sharp cut-out of it for the far fields.
# Run: blender -b -P blender/sunflower.py -- <output folder>
import bpy, sys, math, random
import numpy as np
from mathutils import Vector, Matrix, Euler

OUT = sys.argv[sys.argv.index('--') + 1]
R = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True)


def mesh(name, verts, faces, cols, uvs=None):
    """verts, faces, one colour per vertex (r, g, b, bend) in linear light"""
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(v) for v in verts], [], faces)
    a = m.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.asarray(cols, dtype=np.float32).ravel())
    for p in m.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    return o


class Build:
    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def add(self, v, f, c):
        n = len(self.v)
        self.v += v
        self.c += c
        self.f += [tuple(i + n for i in q) for q in f]

    def grid(self, fn, nu, nv):
        """fn(u, v) -> (Vector, colour); u along, v across"""
        v, c, f = [], [], []
        for i in range(nu + 1):
            for j in range(nv + 1):
                p, k = fn(i / nu, j / nv)
                v.append(p)
                c.append(k)
        w = nv + 1
        for i in range(nu):
            for j in range(nv):
                a = i * w + j
                f.append((a, a + 1, a + w + 1, a + w))
        self.add(v, f, c)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def petal(b, ang, base, length, width, lift, curl, twist, tone, nu, nv, back=False):
    """a ray petal: narrow root, broad belly, pointed tip, folded along its veins"""
    root, belly, tip = (0.72, 0.21, 0.004), (0.96, 0.50, 0.008), (1.0, 0.68, 0.035)
    if back:
        root, belly, tip = (0.42, 0.13, 0.006), (0.78, 0.33, 0.008), (0.90, 0.46, 0.02)
    ca, sa = math.cos(ang), math.sin(ang)

    def fn(u, v):
        s = v * 2 - 1
        w = width * (0.30 + 0.70 * math.sin(math.pi * min(1, u * 0.93 + 0.07)) ** 0.62) * (1 - max(0, u - 0.80) / 0.2 * 0.92)
        rad = base + length * u
        a = lift * u - curl * u * u * 1.0 + 0.05 * math.sin(u * 7 + ang * 5) * u
        z = length * a + abs(s) ** 1.6 * w * 0.42 * (1 - u * 0.4) - math.cos(s * 7.5) * w * 0.055
        side = s * w + twist * u * u * length * 0.25
        zt = z + s * twist * u * w * 0.9
        p = Vector((ca * rad - sa * side, sa * rad + ca * side, zt))
        k = mix(root, belly, u * 2.6)
        k = mix(k, tip, (u - 0.45) * 1.6)
        vein = 0.86 + 0.14 * (0.5 + 0.5 * math.cos(s * 15))
        k = tuple(x * vein * tone * (0.70 + 0.30 * min(1, u * 3)) for x in k)
        return p, (*k, 0.0)
    b.grid(fn, nu, nv)


def head(b, lod):
    """disc of seeds in a golden spiral, two rings of petals, green bracts behind; faces +Z"""
    rd = 0.086
    dome = lambda r: 0.020 * (1 - (r / rd) ** 2) - 0.010 * math.exp(-((r / rd) / 0.30) ** 2)
    if lod == 0:
        n = 620
        for i in range(n):
            r = rd * math.sqrt((i + 0.5) / n)
            a = i * 2.399963
            q = r / rd
            s = 0.0036 * (0.62 + 0.55 * q)
            h = s * (1.0 + 1.5 * max(0, q - 0.55))
            col = mix((0.10, 0.085, 0.014), (0.050, 0.018, 0.005), q * 2.2)
            if q > 0.60:
                col = mix(col, (0.30, 0.105, 0.010), (q - 0.60) * 2.6 * (0.6 + 0.6 * R.random()))
            c = Vector((r * math.cos(a), r * math.sin(a), dome(r)))
            vs, cs = [], []
            for k in range(4):
                t = a + k * math.pi / 2
                vs.append(c + Vector((math.cos(t) * s, math.sin(t) * s, 0)))
                cs.append((*(x * 0.22 for x in col), 0))
            for k in range(4):
                t = a + k * math.pi / 2
                vs.append(c + Vector((math.cos(t) * s * 0.42, math.sin(t) * s * 0.42, h)))
                cs.append((*(x * 1.5 for x in col), 0))
            b.add(vs, [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)] + [(4, 5, 6, 7)], cs)
    rings, seg = ((7, 40), (4, 18), (2, 10))[lod]

    def disc(u, v):
        r = rd * u * 1.02
        t = v * 2 * math.pi
        speck = 0.75 + 0.5 * R.random()
        col = mix((0.085, 0.066, 0.012), (0.036, 0.013, 0.004), u * 2)
        col = mix(col, (0.20, 0.068, 0.007), (u - 0.62) * 2.3)
        k = 0.35 if lod == 0 else speck
        return Vector((r * math.cos(t), r * math.sin(t), dome(r) - (0.001 if lod == 0 else -0.003))), (*(x * k for x in col), 0)
    b.grid(disc, rings, seg)
    n1, n2, res = ((25, 23, (10, 6)), (19, 15, (4, 2)), (13, 0, (2, 1)))[lod]
    for i in range(n2):
        a = (i + 0.5 + R.uniform(-0.22, 0.22)) / n2 * 2 * math.pi
        petal(b, a, rd * 0.88, R.uniform(0.112, 0.142), 0.0205, R.uniform(-0.02, 0.10), R.uniform(0.02, 0.30), R.uniform(-0.5, 0.5), R.uniform(0.72, 0.92), *res, back=True)
    for i in range(n1):
        a = (i + R.uniform(-0.25, 0.25)) / n1 * 2 * math.pi
        petal(b, a, rd * 0.90, R.uniform(0.100, 0.132), 0.0200 if lod < 2 else 0.030, R.uniform(0.12, 0.42), R.uniform(0.05, 0.45), R.uniform(-0.6, 0.6), R.uniform(0.88, 1.08), *res)
    g0, g1 = (0.030, 0.085, 0.012), (0.085, 0.185, 0.026)
    nb = (22, 11, 0)[lod]
    for i in range(nb):
        a = (i + R.uniform(-0.3, 0.3)) / nb * 2 * math.pi
        L, W = R.uniform(0.050, 0.074), 0.017
        ca, sa = math.cos(a), math.sin(a)
        curl = R.uniform(-0.1, 0.5)

        def bract(u, v):
            s = v * 2 - 1
            w = W * (1 - u ** 1.7) * (0.75 + 0.5 * u * (1 - u) * 2)
            rad = rd * 0.62 + L * u
            p = Vector((ca * rad - sa * s * w, sa * rad + ca * s * w, -0.022 + 0.020 * u - curl * u * u * 0.05 + abs(s) * w * 0.3))
            return p, (*mix(g0, g1, u * 0.8 + 0.2 * abs(s)), 0)
        b.grid(bract, 5 if lod == 0 else 2, 2)

    def back(u, v):
        t = -v * 2 * math.pi
        r = rd * (1.0 - u) + 0.013 * u
        z = -0.006 - 0.036 * math.sin(u * math.pi / 2)
        return Vector((r * math.cos(t), r * math.sin(t), z)), (*mix(g1, g0, u), 0)
    b.grid(back, (5, 2, 1)[lod], (26, 10, 6)[lod])


def leaf(b, base, ang, length, droop, pitch, lod):
    """heart-shaped leaf with a stalk, sunken veins and a toothed rim"""
    ca, sa = math.cos(ang), math.sin(ang)
    stalk = length * 0.42
    dark, light, vein = (0.018, 0.062, 0.010), (0.050, 0.140, 0.018), (0.150, 0.240, 0.060)

    def at(d, s, up):
        """d along the leaf's arc, s sideways, up along its surface normal"""
        t = pitch - droop * d / length
        # integrate the arc so that the leaf bends instead of shearing
        x = z = 0.0
        n = 8
        for i in range(n):
            q = pitch - droop * (d * (i + 0.5) / n) / length
            x += math.cos(q) * d / n
            z += math.sin(q) * d / n
        x -= math.sin(t) * up
        z += math.cos(t) * up
        return base + Vector((ca * x - sa * s, sa * x + ca * s, z))
    tube(b, [at(stalk * i / 4, 0, 0) for i in range(5)], [0.0052, 0.0044, 0.0040, 0.0038, 0.0034], 6 if lod == 0 else 3, (0.045, 0.11, 0.018), (0.075, 0.16, 0.03), bend=base.z)
    nu, nv = ((16, 12), (6, 4), (3, 2))[lod]

    def fn(u, v):
        s = v * 2 - 1
        prof = (math.sin(math.pi * min(1, u ** 0.62)) ** 0.85) * (1 - 0.25 * u) + 0.02
        if lod == 0:
            prof *= 1 + 0.045 * math.cos(u * 70) * (abs(s) > 0.9)
        w = length * 0.43 * prof
        lobe = -length * 0.10 * abs(s) ** 1.5 * max(0, 1 - u * 5)
        ribs = math.cos((u * 6.2 - abs(s) * 1.7) * 2 * math.pi)
        up = abs(s) * w * 0.32 - (1 - abs(s)) ** 5 * length * 0.02 + (ribs * length * 0.006 if lod == 0 else 0) + 0.10 * w * math.sin(u * 9 + ang) * abs(s)
        p = at(stalk + length * u + lobe, s * w, up)
        k = mix(dark, light, 0.45 + 0.35 * ribs * (lod == 0) + 0.25 * u)
        mid = math.exp(-(s / 0.07) ** 2) if lod < 2 else 0
        side = max(0, (ribs - 0.90) * 8) * 0.45 if lod == 0 else 0
        return p, (*mix(k, vein, mid + side), min(1, p.z / 2.0))
    b.grid(fn, nu, nv)


def tube(b, pts, rad, seg, c0, c1, bend=0):
    v, c, f = [], [], []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        x = d.cross(Vector((0.3, 0.9, 0.1))).normalized()
        y = d.cross(x)
        for k in range(seg):
            t = k / seg * 2 * math.pi
            v.append(p + (x * math.cos(t) + y * math.sin(t)) * rad[i])
            c.append((*mix(c0, c1, i / (len(pts) - 1) + 0.25 * math.cos(t)), min(1, p.z / 2.0)))
    for i in range(len(pts) - 1):
        for k in range(seg):
            a, d2 = i * seg + k, i * seg + (k + 1) % seg
            f.append((a, d2, d2 + seg, a + seg))
    b.add(v, f, c)


def plant(lod, height=1.62, seed=1):
    """the whole flower, standing at the origin and looking along +Y"""
    R.seed(seed)
    b = Build()
    n = (14, 7, 3)[lod]
    pts = []
    for i in range(n + 1):
        u = i / n
        neck = max(0, (u - 0.90) / 0.10)
        pts.append(Vector((0.025 * math.sin(u * 5), 0.05 * u * u + 0.062 * neck ** 1.4, height * u - 0.035 * neck ** 2)))
    tube(b, pts, [0.0165 - 0.0065 * i / n for i in range(n + 1)], (10, 5, 3)[lod], (0.045, 0.085, 0.018), (0.080, 0.170, 0.028))
    nl = (14, 10, 5)[lod]
    for i in range(nl):
        u = 0.10 + 0.78 * i / nl
        j = min(n - 1, int(u * n))
        p = pts[j].lerp(pts[j + 1], u * n - j)
        leaf(b, p, i * 2.4 + R.uniform(-0.3, 0.3), (0.46 - 0.30 * abs(u - 0.45)) * R.uniform(0.82, 1.15), R.uniform(1.1, 1.9), R.uniform(0.55, 0.95), lod)
    h = Build()
    head(h, lod)
    tilt = Matrix.Translation(pts[-1] + Vector((0, 0.030, 0.004))) @ Euler((math.radians(-72), 0, 0)).to_matrix().to_4x4()
    h.v = [tilt @ (p * 1.42) for p in h.v]
    h.c = [(c[0], c[1], c[2], 1.0) for c in h.c]
    b.add(h.v, h.f, h.c)
    return mesh(f'sunflower_{lod}', b.v, b.f, b.c)


def material():
    m = bpy.data.materials.new('plant')
    m.use_nodes = True
    nt = m.node_tree
    s = nt.nodes.get('Principled BSDF')
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Color'
    nt.links.new(a.outputs['Color'], s.inputs['Base Color'])
    s.inputs['Roughness'].default_value = 0.62
    t = nt.nodes.new('ShaderNodeBsdfTranslucent')
    nt.links.new(a.outputs['Color'], t.inputs['Color'])
    x = nt.nodes.new('ShaderNodeMixShader')
    x.inputs[0].default_value = 0.32
    nt.links.new(s.outputs[0], x.inputs[1])
    nt.links.new(t.outputs[0], x.inputs[2])
    nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


mat = material()
lods = [plant(i) for i in range(3)]
for o in lods:
    o.data.materials.append(mat)
    o.data.calc_loop_triangles()
    print('SUNFLOWER', o.name, len(o.data.vertices), 'vertices', len(o.data.loop_triangles), 'triangles')

for o in bpy.data.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/sunflower.glb', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE', export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_color_quantization=10)

# ---- pictures: a portrait to judge it, and flat cut-outs (front, side, back) for the far fields
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 48
sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU render not available:', e)
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.72, 1.0, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.75
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy = 3.6
sun.data.color = (1, 0.93, 0.82)
sun.data.angle = 0.03
sun.rotation_euler = Euler((math.radians(48), 0, math.radians(150)))
sc.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
sc.view_settings.view_transform = 'Standard'


def shoot(path, at, to, lens=None, ortho=None, size=(900, 900), alpha=False, only=0):
    cam.location = at
    cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        cam.data.ortho_scale = ortho
    else:
        cam.data.lens = lens
    for i, o in enumerate(lods):
        o.hide_render = i != only
    sc.render.film_transparent = alpha
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


shoot(f'{OUT}/look_head.png', (0.42, 1.15, 1.95), (0, 0.1, 1.80), lens=62)
shoot(f'{OUT}/look_whole.png', (1.3, 3.2, 1.5), (0, 0, 1.0), lens=50)
shoot(f'{OUT}/look_lod1.png', (0.42, 1.15, 1.95), (0, 0.1, 1.80), lens=62, only=1)
