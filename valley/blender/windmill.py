# A tower mill: stone foot, timbered body, gallery, shingled cap and four lattice sails. The sails are their own object so they can turn.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
TILE.update({'stone': 3.2, 'trim': 3.2, 'slate': 2.2, 'clay': 2.6, 'wood': 1.6})
R = random.Random(3)
reset()
b = Build()
pi = math.pi
N = 8
ring = lambda r, z, k=0: [(r * math.cos((i + 0.5) / N * 2 * pi), r * math.sin((i + 0.5) / N * 2 * pi), z) for i in range(N)]


def eight(r0, z0, r1, z1, mat):
    a, c = ring(r0, z0), ring(r1, z1)
    for i in range(N):
        j = (i + 1) % N
        b.face([a[i], a[j], c[j], c[i]], mat)


eight(5.0, -1.5, 4.6, 5.2, 'stone')
eight(4.75, 5.0, 4.75, 5.35, 'trim')
eight(4.35, 5.3, 3.25, 14.2, 'plaster')
for i in range(N):      # posts, rails and braces
    a = (i + 0.5) / N * 2 * pi
    P = lambda r, z, k=0: (r * math.cos(a + k), r * math.sin(a + k), z)
    b.tube([P(4.42, 5.3), P(3.32, 14.2)], 0.17, 6, 'wood')
    q = 2 * pi / N
    R0 = lambda z: 4.40 - (z - 5.3) / 8.9 * 1.10
    for z in (5.5, 8.4, 11.3, 14.1):
        b.tube([P(R0(z), z), P(R0(z), z, q)], 0.14, 5, 'wood')
    for z0, z1, s in ((5.6, 8.3, i % 2), (8.5, 11.2, 1 - i % 2), (11.4, 14.0, i % 2)):
        b.tube([P(R0(z0 if not s else z1), z0 if not s else z1), P(R0(z1 if not s else z0), z1 if not s else z0, q)], 0.10, 5, 'wood')
for i in range(N):
    a = i / N * 2 * pi
    ap = math.cos(pi / N)
    if i in (0, 2, 3, 5, 6):
        b.push(out(a, (4.40 - 0.42) * ap + 0.02, 8.9) @ Rx(0.12))
        window(b, 0.85, 1.6, depth=0.18, frame=0.13, mullions=1, trim='wood')
        for s in (-1, 1):
            b.box((s * 0.86, 0.10, 0.75), (0.55, 0.07, 1.5), 'paint')
        b.pop()
    if i in (1, 4, 7):
        b.push(out(a, 4.78 * ap, 1.6))
        window(b, 0.8, 1.7, depth=0.28, frame=0.22, mullions=1)
        b.pop()
# door towards -y
b.push(T((0, -4.72 * math.cos(pi / N), -0.2)) @ Rz(pi))
window(b, 1.7, 3.1, depth=0.45, frame=0.34, mullions=0, sill=False, glass='wood')
for x in (-0.5, 0, 0.5):
    b.box((x, 0.10, 1.4), (0.42, 0.10, 2.6), 'wood')
for z in (0.7, 2.1):
    b.box((0, 0.17, z), (1.5, 0.05, 0.12), 'iron')
b.box((0, 1.2, -0.1), (2.6, 1.7, 0.35), 'trim')
b.box((0, 2.0, -0.3), (3.0, 1.2, 0.35), 'trim')
b.pop()
# gallery
gr = 6.3
for i in range(48):
    a = (i + 0.5) / 48 * 2 * pi
    b.push(out(a, (4.3 + gr) / 2, 5.95))
    b.box((0, 0, 0), ((4.3 + gr) / 2 * 2 * pi / 48 * 0.94, gr - 4.3, 0.11), 'wood', bottom=True, tint=(lambda k: (k, k, k))(R.uniform(0.7, 1.12)))
    b.pop()
for r, z, t in ((gr - 0.12, 5.80, 0.13), (gr - 0.15, 7.05, 0.075), (gr - 0.15, 6.55, 0.05)):
    b.tube([(r * math.cos(i / 48 * 2 * pi), r * math.sin(i / 48 * 2 * pi), z) for i in range(49)], t, 6, 'wood')
for i in range(24):
    a = i / 24 * 2 * pi
    c, s = math.cos(a), math.sin(a)
    b.box(((gr - 0.15) * c, (gr - 0.15) * s, 6.5), (0.12, 0.12, 1.15), 'wood')
    if i % 2 == 0:
        b.tube([((gr - 0.2) * c, (gr - 0.2) * s, 5.8), (4.65 * c, 4.65 * s, 3.7)], 0.11, 6, 'wood')
# cap
b.lathe([(3.4, 14.1), (3.95, 14.25), (3.95, 14.6), (3.2, 14.7)], 40, 'wood')
prof = []
rows = 15
for i in range(rows):
    t0, t1 = i / rows, (i + 1) / rows
    f = lambda t: 4.25 * math.cos(t * pi / 2) ** 0.80 * (1 - 0.16 * math.sin(t * pi)) + 0.03
    prof += [(f(t0) + 0.07, 14.55 + 4.3 * t0 - 0.05), (f(t1) + 0.02, 14.55 + 4.3 * t1 - 0.05)]
b.lathe(prof, 40, 'slate', tint=lambda i, j: (lambda k: (k, k, k))(0.85 + 0.4 * noise.noise(Vector((i * 0.9, j * 1.7, 0)))))
b.push(T((0, 0, 18.7)))
b.lathe([(0.2, 0), (0.3, 0.25), (0.1, 0.45), (0.05, 2.0), (0.001, 2.1)], 10, 'gold')
b.box((0.45, 0, 1.5), (1.1, 0.04, 0.28), 'gold', bottom=True)
b.pop()
# axle housing towards -y
b.push(T((0, -3.2, 15.7)) @ Rx(pi / 2 - 0.10))
b.lathe([(0.75, -1.2), (0.75, 0.55), (0.62, 0.7), (0.34, 0.75), (0.34, 1.25)], 16, 'wood')
b.pop()
# lean-to and barrels
b.push(T((7.6, 1.4, 0)) @ Rz(0.12))
w, l, h = 6.4, 5.2, 2.9
b.box((0, 0, h / 2 - 0.6), (w, l, h + 1.2), 'stone', top=False)
for s in (-1, 1):
    tri = [(s * w / 2, -l / 2, h), (s * w / 2, l / 2, h), (s * w / 2, 0, h + 2.3)]
    b.face(tri if s > 0 else tri[::-1], 'plaster')
    for q in (-1, 1):
        b.tube([(s * (w / 2 + 0.3), q * (l / 2 + 0.45), h - 0.35), (s * (w / 2 + 0.3), 0, h + 2.42)], 0.11, 5, 'wood')
for s in (-1, 1):
    k = 11
    for i in range(k):
        t0, t1 = i / k, (i + 1) / k
        P = lambda t, x, u: (x, s * (l / 2 + 0.5) * (1 - t), h - 0.42 + 2.85 * t + u)
        a = [P(t0, -w / 2 - 0.35, 0.10), P(t0, w / 2 + 0.35, 0.10), P(t1, w / 2 + 0.35, 0.03), P(t1, -w / 2 - 0.35, 0.03)]
        b.face(a if s < 0 else a[::-1], 'clay')
        c = [P(t0, -w / 2 - 0.35, -0.04), P(t0, w / 2 + 0.35, -0.04), a[1], a[0]]
        b.face(c if s < 0 else c[::-1], 'clay')
for i in range(9):
    x = -w / 2 - 0.3 + i * (w + 0.6) / 8
    b.tube([(x - 0.02, 0, h + 2.50), (x + 0.86, 0, h + 2.56)], [0.17, 0.14], 8, 'clay')
b.push(T((0.6, -l / 2, 0.8)) @ Rz(pi))
window(b, 1.0, 1.3, depth=0.2, frame=0.16, mullions=1)
b.pop()
b.pop()
for x, y in ((4.6, -4.4), (5.5, -4.0), (5.2, -5.0)):
    b.push(T((x, y, 0)))
    b.lathe([(0.01, 0), (0.33, 0), (0.42, 0.3), (0.44, 0.5), (0.42, 0.7), (0.33, 1.0), (0.30, 1.0), (0.30, 0.94), (0.01, 0.94)], 18, 'wood')
    for z in (0.18, 0.8):
        b.lathe([(0.40, z - 0.04), (0.405, z), (0.40, z + 0.04)], 18, 'iron')
    b.pop()
for i in range(26):     # flour sacks and stones at the foot
    a = R.uniform(0, 2 * pi)
    r = 5.3 + R.random() * 0.7
    s = R.uniform(0.15, 0.42)
    b.push(T((r * math.cos(a), r * math.sin(a), 0)) @ Rz(R.random() * 6) @ Matrix.Diagonal((s, s * R.uniform(0.7, 1), s * 0.7, 1)))
    b.lathe([(0.01, -0.8), (0.7, -0.6), (1.0, 0), (0.75, 0.6), (0.01, 0.8)], 9, 'stone')
    b.pop()
mill = b.object('mill', smooth=32)

s = Build()
for k in range(4):
    s.push(Ry(k * pi / 2 + 0.35))
    L = 10.6
    s.box((0, 0, L / 2), (0.30, 0.26, L), 'wood', taper=0.55)
    W0, tw = 1.95, 0.22
    X = lambda x, z, y=0: (x, -0.10 - x * tw * (1.25 - z / L) + y, z)
    for x in (0.55, 1.05, 1.55, W0):
        s.tube([X(x, 1.6), X(x, L - 0.1)], 0.035, 5, 'wood')
    s.tube([X(-0.55, 1.6), X(-0.55, L - 0.1)], 0.035, 5, 'wood')
    n = 24
    for i in range(n + 1):
        z = 1.6 + (L - 1.7) * i / n
        s.tube([X(-0.58, z), X(W0 + 0.03, z)], 0.030, 5, 'wood')
    rows = [[(X(0.14 + (W0 - 0.16) * u / 6, 1.75 + (L - 2.0) * v / 26, -0.055 - 0.06 * math.sin(pi * u / 6) * abs(math.sin(v / 26 * pi * 4))))for u in range(7)] for v in range(27)]
    tint = lambda i, j: (lambda q: (q, q * 0.98, q * 0.94))(0.9 + 0.3 * noise.noise(Vector((i * 0.3, j * 0.5, k * 5))))
    s.grid(rows, 'cloth', lambda i, j: (j / 6, i / 4), tint)
    s.grid([r[::-1] for r in rows], 'cloth', lambda i, j: (j / 6, i / 4), tint)
    s.pop()
s.push(Rx(pi / 2))
s.lathe([(0.01, 0.62), (0.28, 0.5), (0.42, 0.25), (0.42, -0.35), (0.30, -0.5)], 16, 'iron')
s.pop()
sails = s.object('sails', smooth=32)
sails.location = (0, -4.75, 15.85)


def weather(p, n, col, ao):
    k = np.array([noise.noise(Vector((float(q[0]) * 0.8, float(q[1]) * 0.8, float(q[2]) * 0.18))) for q in p])[:, None]
    foot = np.clip(1 - p[:, 2:3] / 1.6, 0, 1) * 0.45
    return np.clip(col * (1 + 0.22 * k) * (1 - foot) + np.array([0.16, 0.20, 0.07]) * foot, 0, 1.6)


bake_ao([mill], 2.6, 0.85, 48, weather)
bake_ao([sails], 0.6, 0.6, 24)
export('windmill', [mill, sails])
studio(sun=(52, 0, 35), strength=4.0, sky=0.9)
g = bpy.data.meshes.new('floor')
g.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
go = bpy.data.objects.new('floor', g)
bpy.context.collection.objects.link(go)
fm = bpy.data.materials.new('floor')
fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.12, 0.17, 0.05, 1)
g.materials.append(fm)
shoot('mill_a', (13, -27, 3.0), (1.2, 0, 9.6), 32, (1050, 1200))
shoot('mill_b', (6, -11, 7.5), (0.5, 0, 7.2), 32, (1050, 1200))
