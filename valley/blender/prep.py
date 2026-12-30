# Sky picture from the HDR, scanned rocks cut down to two levels of detail, fence and lantern.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
reset()
im = bpy.data.images.load(os.path.join(ROOT, 'source', 'sky', 'sky_4k.hdr'))
a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
im.pixels.foreach_get(a)
np.save(os.path.join(OUT, 'sky.npy'), a.reshape(im.size[1], im.size[0], 4)[::-1, :, :3].astype(np.float16))
print('SKY', im.size[:])
rocks = []
bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, 'rock_moss_set_01', 'rock_moss_set_01_2k.gltf'))
for i, o in enumerate(sorted([o for o in bpy.context.scene.objects if o.type == 'MESH'], key=lambda o: o.name)):
    only(o)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.location = (0, 0, 0)
    o.data.materials.clear()
    m = bpy.data.materials.get('scan') or bpy.data.materials.new('scan')
    o.data.materials.append(m)
    for lod, want in ((0, 5200), (1, 700)):
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        c.name = c.data.name = f'rock{i}_{lod}'
        only(c)
        md = c.modifiers.new('d', 'DECIMATE')
        md.ratio = min(1, want / tris(c))
        bpy.ops.object.modifier_apply(modifier='d')
        z = min(v.co.z for v in c.data.vertices)
        for v in c.data.vertices:
            v.co.z -= z
        rocks.append(c)
export('rocks', rocks)
TILE.update({'wood': 1.1, 'stone': 1.6, 'trim': 1.6})
R = random.Random(5)
b = Build()


def beam(p, q, w, h, seed, n=7):
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    s = d.cross(Z) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    s.normalize()
    u = s.cross(d)
    k = 0.22
    rows = []
    for i in range(n + 1):
        c = p.lerp(q, i / n)
        ring = []
        for x, y in ((-1, -1 + k), (-1 + k, -1), (1 - k, -1), (1, -1 + k), (1, 1 - k), (1 - k, 1), (-1 + k, 1), (-1, 1 - k), (-1, -1 + k)):
            t = noise.noise(Vector((i * 0.9 + seed, x * 1.3, y * 1.3))) * 0.16
            ring.append(c + s * x * w / 2 * (1 + t) + u * y * h / 2 * (1 + t))
        rows.append(ring)
    L = (q - p).length
    b.grid(rows, 'wood', lambda i, j: (i / n * L, j * (w + h) / 4), tint=lambda i, j: (lambda v: (v, v * 0.97, v * 0.92))(0.95 + 0.4 * noise.noise(Vector((i * 0.8, j * 0.9, seed)))))
    b.face(rows[0][-2::-1], 'wood', tint=(1.25, 1.1, 0.9))
    b.face(rows[-1][:-1], 'wood', tint=(1.25, 1.1, 0.9))


beam((0, 0, -0.5), (0.01, 0.015, 1.16), 0.15, 0.15, 1)
beam((0.02, 0.095, 0.44), (2.62, 0.09, 0.47), 0.05, 0.14, 2, 9)
beam((0.02, 0.095, 0.90), (2.62, 0.10, 0.87), 0.05, 0.14, 7, 9)
for z in (0.44, 0.90):
    for x in (-0.03, 0.03):
        b.push(T((x, 0.125, z)) @ Rx(-math.pi / 2))
        b.lathe([(0.011, 0), (0.009, 0.006), (0.001, 0.008)], 8, 'iron')
        b.pop()
fence = b.object('fence', 40)
b = Build()
beam((0, 0, -0.5), (0, 0, 2.55), 0.13, 0.13, 3, 10)
beam((0, -0.12, 2.38), (0, 0.72, 2.38), 0.08, 0.09, 4, 6)
b.tube([(0, 0.03, 1.95), (0, 0.18, 2.24), (0, 0.42, 2.35)], 0.028, 8, 'iron')
b.push(T((0, 0.62, 1.86)))
b.tube([(0, 0, 0.36), (0, 0, 0.47)], 0.008, 6, 'iron')
b.lathe([(0.03, 0.36), (0.05, 0.345), (0.15, 0.27), (0.155, 0.255), (0.11, 0.255)], 6, 'iron')
b.lathe([(0.10, 0.0), (0.12, -0.02), (0.12, -0.045), (0.05, -0.06), (0.001, -0.06)], 6, 'iron')
for i in range(6):
    a = i / 6 * 2 * math.pi
    b.tube([(0.108 * math.cos(a), 0.108 * math.sin(a), -0.02), (0.125 * math.cos(a), 0.125 * math.sin(a), 0.262)], 0.007, 5, 'iron')
b.lathe([(0.001, 0.02), (0.045, 0.06), (0.05, 0.11), (0.03, 0.19), (0.001, 0.24)], 6, 'glass')
b.pop()
for i in range(7):
    a = i / 7 * 2 * math.pi
    s = R.uniform(0.12, 0.19)
    b.push(T((0.17 * math.cos(a), 0.17 * math.sin(a), 0.03)) @ Rz(R.random() * 6) @ Matrix.Diagonal((s, s * 0.85, s * 0.7, 1)))
    b.lathe([(0.01, -0.9), (0.75, -0.6), (1.0, 0), (0.7, 0.65), (0.01, 0.8)], 9, 'stone')
    b.pop()
lamp = b.object('lamp', 40)
bake_ao([fence, lamp], 0.4, 0.7, 32)
export('props', [fence, lamp])
