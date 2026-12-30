"""Shared helpers: a small mesh builder with real-size texture coordinates, the scanned materials, light baking, export and test pictures."""
import bpy, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'source', 'polyhaven')
OUT = os.path.join(ROOT, 'source', 'out')
Z = Vector((0, 0, 1))
# name: (scan, metres one tile covers, tint)
SCANS = {'stone': ('medieval_blocks_02', 1.0, (1.0, 0.95, 0.86)), 'trim': ('medieval_blocks_02', 0.0, (1.15, 1.06, 0.92)), 'slate': ('castle_wall_slates', 1.0, (1, 1, 1)),
         'roof': ('grey_roof_tiles_02', 1.0, (0.50, 0.66, 0.86)), 'clay': ('clay_roof_tiles_02', 1.0, (1, 0.9, 0.85)), 'wood': ('medieval_wood', 1.0, (1, 0.92, 0.84)),
         'rock': ('cliff_side', 1.0, (1, 1, 1)), 'grass': ('forrest_ground_01', 1.0, (0.8, 1, 0.6)), 'leather': ('brown_leather', 1.0, (1, 1, 1)), 'bark': ('bark_brown_02', 1.0, (1, 1, 1))}
PLAIN = {'plaster': ((0.80, 0.70, 0.54), 0.9, 0), 'gold': ((0.95, 0.62, 0.20), 0.28, 1), 'iron': ((0.05, 0.05, 0.055), 0.45, 1), 'glass': ((1.0, 0.62, 0.25), 0.25, 0),
         'cloth': ((0.78, 0.72, 0.60), 0.85, 0), 'flag': ((0.03, 0.30, 0.34), 0.8, 0), 'dark': ((0.012, 0.012, 0.016), 0.7, 0), 'paint': ((0.02, 0.17, 0.22), 0.35, 0)}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


class Build:
    """collects faces per material; M is the current placement"""

    def __init__(self, scale=1.0):
        self.v, self.f, self.uv, self.m, self.c = [], [], [], [], []
        self.mats, self.M, self.stack, self.tint, self.scale = [], Matrix(), [], (1, 1, 1), scale

    def push(self, m):
        self.stack.append(self.M)
        self.M = self.M @ m
        return self

    def pop(self):
        self.M = self.stack.pop()

    def mat(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def face(self, pts, mat, uv=None, tint=None):
        """a flat face; without uv it is laid out in metres along the surface"""
        n = len(self.v)
        w = [self.M @ Vector(p) for p in pts]
        if uv is None:
            nor = (w[1] - w[0]).cross(w[2] - w[0])
            nor = nor.normalized() if nor.length > 1e-9 else Z
            t = Z.cross(nor)
            t = t.normalized() if t.length > 0.05 else Vector((1, 0, 0))
            q = nor.cross(t)
            uv = [(p.dot(t), p.dot(q)) for p in w]
        self.v += w
        self.f.append(tuple(range(n, n + len(w))))
        self.uv += uv
        self.m.append(self.mat(mat))
        self.c += [tint or self.tint] * len(w)

    def grid(self, rows, mat, uv, tint=None, close=False):
        """rows of points joined into quads, sharing vertices"""
        n, w = len(self.v), len(rows[0])
        for i, r in enumerate(rows):
            for j, p in enumerate(r):
                self.v.append(self.M @ Vector(p))
                self.c.append(tint(i, j) if callable(tint) else (tint or self.tint))
        k = self.mat(mat)
        for i in range(len(rows) - 1):
            for j in range(w - 1):
                a = n + i * w + j
                self.f.append((a, a + 1, a + w + 1, a + w))
                self.uv += [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)]
                self.m.append(k)

    def box(self, c, s, mat, taper=1.0, top=True, bottom=False, tint=None):
        x, y, z = s[0] / 2, s[1] / 2, s[2] / 2
        q = [Vector((c[0] + a * x * (taper if e > 0 else 1), c[1] + b * y * (taper if e > 0 else 1), c[2] + e * z)) for e in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            self.face([q[a], q[b], q[b + 4], q[a + 4]], mat, tint=tint)
        if top:
            self.face(q[4:], mat, tint=tint)
        if bottom:
            self.face(q[3::-1], mat, tint=tint)

    def lathe(self, prof, seg, mat, tint=None, a0=0, a1=2 * math.pi, sharp=True):
        """profile of (radius, height) turned around the local z axis"""
        R = max(p[0] for p in prof)
        acc = [0]
        for a, b in zip(prof, prof[1:]):
            acc.append(acc[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        ring = lambda r, z: [(r * math.cos(a0 + (a1 - a0) * j / seg), r * math.sin(a0 + (a1 - a0) * j / seg), z) for j in range(seg + 1)]
        rows = [ring(*p) for p in prof]
        self.grid(rows, mat, lambda i, j: ((a1 - a0) * j / seg * R, acc[i]), tint)

    def tube(self, pts, rad, seg, mat, tint=None, cap=False):
        pts = [Vector(p) for p in pts]
        rad = rad if isinstance(rad, (list, tuple)) else [rad] * len(pts)
        rows, acc, x = [], [0], None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if x is None:
                x = d.orthogonal().normalized()
            x = (x - d * x.dot(d)).normalized()
            y = d.cross(x)
            rows.append([p + (x * math.cos(k / seg * 2 * math.pi) + y * math.sin(k / seg * 2 * math.pi)) * rad[i] for k in range(seg + 1)])
            if i:
                acc.append(acc[-1] + (p - pts[i - 1]).length)
        self.grid(rows, mat, lambda i, j: (j / seg * 2 * math.pi * max(rad), acc[i]), tint)
        if cap:
            self.face(rows[0][-2::-1], mat, tint=tint if not callable(tint) else None)
            self.face(rows[-1][:-1], mat, tint=tint if not callable(tint) else None)

    def object(self, name, smooth=38):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p * self.scale) for p in self.v], [], self.f)
        lay = me.uv_layers.new(name='UVMap')
        li = np.array(self.uv, dtype=np.float32)
        lay.data.foreach_set('uv', li.ravel())
        me.polygons.foreach_set('material_index', np.array(self.m, dtype=np.int32))
        for n in self.mats:
            me.materials.append(material(n))
        c = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        c.data.foreach_set('color', np.c_[np.array(self.c, dtype=np.float32), np.ones(len(self.c), dtype=np.float32)].ravel())
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        only(o)
        if smooth:
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.remove_doubles(threshold=0.0015)
            bpy.ops.object.mode_set(mode='OBJECT')
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
        return o


def only(o):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def material(name):
    """scanned surface (or plain colour) multiplied by the baked vertex colour"""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    s = t.nodes.get('Principled BSDF')
    vc = t.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    mul = t.nodes.new('ShaderNodeMix')
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs[0].default_value = 1
    t.links.new(vc.outputs[0], mul.inputs[7])
    t.links.new(mul.outputs[2], s.inputs['Base Color'])
    if name in SCANS:
        scan, tile, tint = SCANS[name]
        d = os.path.join(SRC, scan, 'textures')
        co = t.nodes.new('ShaderNodeTexCoord')
        mp = t.nodes.new('ShaderNodeMapping')
        k = 1 / TILE.get(name, 3.0)
        mp.inputs['Scale'].default_value = (k, k, k)
        t.links.new(co.outputs['UV'], mp.inputs[0])

        def img(key, data):
            f = next((x for x in os.listdir(d) if key in x), None)
            if not f:
                return None
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(os.path.join(d, f), check_existing=True)
            if data:
                n.image.colorspace_settings.name = 'Non-Color'
            t.links.new(mp.outputs[0], n.inputs[0])
            return n
        a = img('_diff', False) or img('_albedo', False) or img('_col', False)
        tn = t.nodes.new('ShaderNodeMix')
        tn.data_type, tn.blend_type = 'RGBA', 'MULTIPLY'
        tn.inputs[0].default_value = 1
        tn.inputs[7].default_value = (*tint, 1)
        t.links.new(a.outputs[0], tn.inputs[6])
        t.links.new(tn.outputs[2], mul.inputs[6])
        nn = img('_nor_gl', True)
        if nn:
            nm = t.nodes.new('ShaderNodeNormalMap')
            t.links.new(nn.outputs[0], nm.inputs['Color'])
            t.links.new(nm.outputs[0], s.inputs['Normal'])
        s.inputs['Roughness'].default_value = 0.85
    else:
        col, ro, me = PLAIN[name]
        mul.inputs[6].default_value = (*col, 1)
        s.inputs['Roughness'].default_value = ro
        s.inputs['Metallic'].default_value = me
        if name == 'glass':
            s.inputs['Emission Color'].default_value = (1, 0.55, 0.18, 1)
            s.inputs['Emission Strength'].default_value = 1.6
    return m


TILE = {'stone': 7.0, 'trim': 9.0, 'slate': 4.0, 'roof': 6.0, 'clay': 3.0, 'wood': 2.2, 'rock': 22.0, 'grass': 8.0, 'leather': 0.6, 'bark': 1.4}


def gpu(samples=32):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    return sc


def bake_ao(objs, distance, strength=0.9, samples=48, post=None):
    """soft contact shade baked into the vertex colours; post(position, normal, colour) can weather them"""
    sc = gpu(samples)
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = distance
    sc.render.bake.target = 'VERTEX_COLORS'
    for o in objs:
        me = o.data
        a = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = a
        only(o)
        bpy.ops.object.bake(type='AO')
        n = len(me.vertices)
        ao, col = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
        a = me.color_attributes['AO']
        a.data.foreach_get('color', ao)
        c = me.color_attributes['Color']
        c.data.foreach_get('color', col)
        ao, col = ao.reshape(-1, 4), col.reshape(-1, 4)
        k = np.clip(ao[:, :1], 0, 1) ** 1.1 * strength + 1 - strength
        col[:, :3] *= k
        if post:
            p, q = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32)
            me.vertices.foreach_get('co', p)
            me.vertices.foreach_get('normal', q)
            col[:, :3] = post(p.reshape(-1, 3), q.reshape(-1, 3), col[:, :3], k[:, 0])
        c.data.foreach_set('color', col.ravel())
        me.color_attributes.remove(me.color_attributes['AO'])
        me.color_attributes.active_color = me.color_attributes['Color']
        me.color_attributes.render_color_index = me.color_attributes.find('Color')


PACK = dict(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=15, export_draco_normal_quantization=10, export_draco_texcoord_quantization=16, export_draco_color_quantization=10, export_draco_generic_quantization=12)


def tris(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def export(name, objs, anim=False):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        o.select_set(True)
    keep = {}
    for m in bpy.data.materials:   # the page brings its own textures, so only the names travel
        s = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if s:
            keep[m] = [(l.from_socket, l.to_socket) for l in m.node_tree.links if l.to_node == s]
            for l in [l for l in m.node_tree.links if l.to_node == s]:
                m.node_tree.links.remove(l)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_image_format='NONE',
                              export_animations=False, export_skins=anim, **PACK)
    for m, ls in keep.items():
        for a, b in ls:
            m.node_tree.links.new(a, b)
    print('EXPORT', name, [(o.name, tris(o)) for o in objs if o.type == 'MESH'], round(os.path.getsize(os.path.join(OUT, name + '.glb')) / 1e6, 2), 'MB')


def studio(sun=(50, 0, 140), strength=3.6, sky=0.8):
    sc = gpu(40)
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    e = nt.nodes.new('ShaderNodeTexEnvironment')
    e.image = bpy.data.images.load(os.path.join(ROOT, 'source', 'sky', 'sky_4k.hdr'), check_existing=True)
    nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = sky
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    s.data.energy, s.data.color, s.data.angle = strength, (1, 0.92, 0.80), 0.02
    s.rotation_euler = Euler([math.radians(a) for a in sun])
    sc.collection.objects.link(s)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.clip_end = 5000
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Punchy'
    return sc


def shoot(name, at, to, lens=50, size=(1100, 800)):
    sc = bpy.context.scene
    cam = sc.camera
    cam.location = at
    cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 92
    sc.render.filepath = os.path.join(OUT, name + '.jpg')
    bpy.ops.render.render(write_still=True)


T = Matrix.Translation
Rz = lambda a: Matrix.Rotation(a, 4, 'Z')
Rx = lambda a: Matrix.Rotation(a, 4, 'X')
Ry = lambda a: Matrix.Rotation(a, 4, 'Y')


def out(a, r, z):
    """a spot on a round wall: local x along the wall, y outwards, z up"""
    return T((r * math.cos(a), r * math.sin(a), z)) @ Rz(a - math.pi / 2)


def arch_path(w, h, n=7, point=1.25):
    """outline of a pointed window from the lower left corner to the lower right"""
    r = w * point
    s = h - math.sqrt(max(0, r * r - (r - w / 2) ** 2))
    left = [(-w / 2, 0)]
    e = math.acos((r - w / 2) / r)
    left += [(-w / 2 + r - r * math.cos(e * i / n), s + r * math.sin(e * i / n)) for i in range(n + 1)]
    return left + [(-x, z) for x, z in left[-2::-1]]


def window(b, w, h, depth=0.35, frame=0.28, mullions=1, sill=True, glass='glass', trim='trim'):
    """pointed window on the wall plane y = 0, looking along +y"""
    p = arch_path(w, h)
    q = arch_path(w + 2 * frame, h + frame * 1.25)
    F = lambda a, y: (-a[0], y, a[1])
    b.face([F(a, 0.04) for a in p], glass)
    for i in range(len(p) - 1):
        a0, a1, c0, c1 = p[i], p[i + 1], q[i], q[i + 1]
        b.face([F(a0, depth), F(a1, depth), F(c1, depth), F(c0, depth)][::-1], trim)
        b.face([F(a0, 0.04), F(a1, 0.04), F(a1, depth), F(a0, depth)][::-1], trim)
        b.face([F(c0, 0), F(c1, 0), F(c1, depth), F(c0, depth)], trim)
    bar = frame * 0.42
    for i in range(mullions):
        x = -w / 2 + w * (i + 1) / (mullions + 1)
        top = h * (0.97 - 0.25 * abs(x) / w * 2)
        b.box((x, depth * 0.32, top / 2), (bar, depth * 0.5, top), trim)
    for z in ([h * 0.34, h * 0.62] if h > w * 1.7 else [h * 0.5]):
        b.box((0, depth * 0.25, z), (w, depth * 0.35, bar * 0.8), trim)
    if sill:
        b.box((0, depth * 0.7, -frame * 0.4), (w + frame * 3.2, depth * 1.6, frame * 0.8), trim, bottom=True)


def merlons(b, r, z, w, h, d, mat='stone', gap=0.8):
    n = max(8, int(2 * math.pi * r / (w * (1 + gap))))
    for i in range(n):
        b.push(out(i / n * 2 * math.pi, r, z))
        b.box((0, 0, h / 2), (w, d, h), mat)
        b.box((0, 0, h + 0.09), (w * 1.12, d * 1.25, 0.18), 'trim', bottom=True)
        b.pop()


def corbels(b, r, z, w, h, d):
    n = max(8, int(2 * math.pi * r / (w * 2.1)))
    for i in range(n):
        b.push(out(i / n * 2 * math.pi, r, z))
        b.face([(w / 2, 0, -h), (-w / 2, 0, -h), (-w / 2, d, 0), (w / 2, d, 0)], 'trim')
        for s in (-1, 1):
            t = [(s * w / 2, 0, -h), (s * w / 2, d, 0), (s * w / 2, 0, 0)]
            b.face(t if s < 0 else t[::-1], 'trim')
        b.pop()


def spire(b, r, h, z, seg=40, rows=None, mat='roof', bell=0.16, finial=1.0, flag=False, seedling=0):
    """cone roof laid in overlapping rows, slightly bell-shaped, with a golden tip"""
    rows = rows or max(8, int(h / 1.1))
    R = lambda t: r * ((1 - t) ** 1.0 * (1 - bell * math.sin(math.pi * t) * 1.2) + 0.012)
    prof = [(r * 0.80, z - r * 0.02)]
    for i in range(rows):
        t0, t1 = i / rows, (i + 1) / rows
        lip = min(0.16, r * 0.03)
        prof += [(R(t0) + lip, z + h * t0 - lip * 0.7), (R(t1) + lip * 0.35, z + h * t1 - lip * 0.7)]
    b.lathe(prof, seg, mat, tint=lambda i, j: (lambda k: (k, k, k))(0.82 + 0.30 * noise.noise(Vector((i * 0.7, j * 1.9, seedling)))))
    f = finial * max(0.5, r * 0.16)
    b.lathe([(f * 0.35, z + h - f * 0.4), (f * 0.5, z + h), (f * 0.16, z + h + f * 0.3), (f * 0.55, z + h + f * 0.8), (f * 0.62, z + h + f * 1.15), (f * 0.40, z + h + f * 1.55), (f * 0.10, z + h + f * 1.9), (f * 0.07, z + h + f * 4.6), (0.001, z + h + f * 4.9)], 12, 'gold')
    if flag:
        L, H, y = r * 1.1 + 1.5, r * 0.42 + 0.6, z + h + f * 3.4
        rows2 = [[(L * u / 10 + 0.05, 0.28 * math.sin(u * 0.95 + r) * u / 6, y + H * (1 - v) * (1 - u / 10 * 0.75) + H * u / 10 * 0.3 - H * 0.5) for v in (0, 1)] for u in range(11)]
        b.grid(rows2, 'flag', lambda i, j: (i / 10, j))
        b.grid([q[::-1] for q in rows2], 'flag', lambda i, j: (i / 10, j))
