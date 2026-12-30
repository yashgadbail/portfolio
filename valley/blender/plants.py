# Grows the trees leaf by leaf (oak, blossom tree, poplar) and the wild flowers (poppy, daisy, lavender), each in three levels of detail.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
pi = math.pi
KIND = sys.argv[sys.argv.index('--') + 1]
reset()
for n in ('leaf',):
    PLAIN[n] = ((1, 1, 1), 0.65, 0)
mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b))

TREES = {
    'oak': dict(h=9.5, trunk=0.36, first=0.24, spread=0.95, up=0.30, crown=(4.5, 3.4), leaf=0.19, n=34000, c0=(0.030, 0.085, 0.010), c1=(0.170, 0.270, 0.022), c2=(0.40, 0.42, 0.04), bark=(0.9, 0.85, 0.8)),
    'blossom': dict(h=6.6, trunk=0.25, first=0.20, spread=1.15, up=0.18, crown=(3.7, 2.4), leaf=0.088, n=62000, c0=(0.36, 0.055, 0.130), c1=(0.86, 0.33, 0.43), c2=(1.0, 0.74, 0.76), bark=(0.55, 0.42, 0.42)),
    'poplar': dict(h=13.0, trunk=0.27, first=0.10, spread=0.30, up=0.95, crown=(1.45, 6.0), leaf=0.17, n=16000, c0=(0.022, 0.070, 0.012), c1=(0.105, 0.210, 0.026), c2=(0.26, 0.34, 0.05), bark=(1, 0.98, 0.9)),
}


def grow(kind, seed):
    """the skeleton: a list of branches, each a list of points with radii"""
    K, R = TREES[kind], random.Random(seed)
    out_, tips = [], []

    def branch(p, d, length, r, level):
        n = 9 if level == 0 else 6
        pts, rad = [p.copy()], [r]
        q, e = p.copy(), d.normalized()
        for i in range(n):
            t = (i + 1) / n
            w = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))
            e = (e + w * (0.10 if level == 0 else 0.20) + Z * (0.05 if level == 0 else K['up'] * 0.20)).normalized()
            q = q + e * length / n
            pts.append(q.copy())
            rad.append(r * (1 - t * (0.62 if level == 0 else 0.80)))
        out_.append((level, pts, rad))
        if level >= 3:
            tips.append((pts[-1], e))
            tips.append((pts[3], e))
            return
        kids = {0: 13 if kind != 'poplar' else 26, 1: 5, 2: 4}[level]
        for k in range(kids):
            t = (K['first'] + (1 - K['first']) * (k + R.random() * 0.6) / kids) if level == 0 else 0.30 + 0.70 * (k + R.random() * 0.5) / kids
            i = min(n - 1, int(t * n))
            o = pts[i].lerp(pts[i + 1], t * n - i)
            a = k * 2.399 + R.uniform(-0.4, 0.4)
            ax = (pts[i + 1] - pts[i]).normalized()
            x = ax.orthogonal().normalized()
            side = x * math.cos(a) + ax.cross(x) * math.sin(a)
            nd = side * K['spread'] + ax * (0.55 if level else 0.42) + Z * K['up'] * 0.5
            shape = math.sin(pi * min(1, (t - K['first'] * 0.6) * 0.95 + 0.22)) if level == 0 else 1
            branch(o, nd, length * {0: 0.42 if kind != 'poplar' else 0.20, 1: 0.52, 2: 0.52}[level] * (0.55 + 0.6 * shape) * R.uniform(0.8, 1.15), rad[i] * (0.52 if level == 0 else 0.60), level + 1)
        tips.append((pts[-1], e))
    branch(Vector((0, 0, -0.25)), Vector((0.03, 0.02, 1)), K['h'] * 0.80, K['trunk'], 0)
    return out_, tips


def tree(kind, lod, seed):
    K, R = TREES[kind], random.Random(seed + 100)
    skel, tips = grow(kind, seed)
    b = Build()
    for level, pts, rad in skel:
        if level > (3, 2, 1)[lod]:
            continue
        seg = ((12, 7, 5, 3), (7, 4, 3, 3), (5, 3, 3, 3))[lod][level]
        P = pts if lod == 0 else pts[::(2 if lod == 1 else 3)] + ([] if (len(pts) - 1) % (2 if lod == 1 else 3) == 0 else [pts[-1]])
        Q = rad if lod == 0 else rad[::(2 if lod == 1 else 3)] + ([] if (len(pts) - 1) % (2 if lod == 1 else 3) == 0 else [rad[-1]])
        if level == 0:
            Q = [r * (1 + 0.9 * math.exp(-max(0, p.z + 0.1) * 2.6)) for p, r in zip(P, Q)]
        b.tube(P, Q, seg, 'bark', tint=lambda i, j: tuple(c * (0.55 + 0.45 * min(1, P[i].z / 2 + 0.4) if level == 0 else c * 0.62) for c in K['bark']))
    nb = len(b.v)
    N = [None] * nb
    cz = sum(p.z for p, _ in tips) / len(tips)
    centre = Vector((0, 0, cz))
    far = max((p - centre).length for p, _ in tips)
    shade = lambda p, up, extra=0: (0.15 + 0.75 * min(1, ((p - centre).length / far) ** 1.2) * (0.55 + 0.45 * up) + extra)
    # twigs: each card shows a whole leafy branch cut from the scan (tools/twigs.py); lit as one round crown, dark inside, light where the sky is
    size, per, inner = {'oak': (1.02, (4.6, 2.0, 0.62), 0.42), 'blossom': (0.86, (3.4, 1.7, 0.55), 0.30), 'poplar': (0.86, (3.0, 1.5, 0.50), 0.30)}[kind]
    size *= (1, 1.36, 2.15)[lod]
    tile = (0.5, 0.0) if kind == 'blossom' else (0.0, 0.5)
    n = int(len(tips) * per[lod])
    for i in range(n):
        tip, d = tips[i % len(tips)]
        deep = R.random() < inner
        out = (tip - centre)
        p = tip + Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 0.8))) * (0.30 if kind != 'poplar' else 0.16) - out * (R.uniform(0.22, 0.55) if deep else R.uniform(0.0, 0.16))
        o1 = (p - centre).normalized()
        clump = (o1 * 0.9 + Z * 0.35 + Vector((R.gauss(0, 0.16), R.gauss(0, 0.16), R.gauss(0, 0.16)))).normalized()
        ax = (o1 * 0.75 + d * 0.65 + Vector((R.gauss(0, 0.55), R.gauss(0, 0.55), R.gauss(-0.12 if kind != 'poplar' else 0.75, 0.40)))).normalized()
        sd = ax.cross((clump + Vector((R.gauss(0, 0.75), R.gauss(0, 0.75), R.gauss(0, 0.75)))).normalized())
        if sd.length < 0.1:
            continue
        sd.normalize()
        up = sd.cross(ax)
        s = size * R.uniform(0.74, 1.22) * (1.15 if deep else 1)
        light = shade(p, clump.z, R.uniform(-0.12, 0.14)) * (0.62 if deep else 1)
        c = mix(K['c0'], K['c1'], light * 1.35)
        c = mix(c, K['c2'], (light - 0.62) * 1.6)
        g = R.uniform(0.84, 1.14)
        c = tuple(q * g for q in c)
        t0, fl = R.randrange(2) * 0.5, R.random() < 0.5
        k = len(b.v)
        for y in (0, 0.55, 1):
            for x in (-1, 0, 1):
                b.v.append(p + ax * s * (y - 0.30) + sd * s * 0.5 * x + up * s * (-0.16 * abs(x) - 0.22 * y * y + 0.06))
                b.c.append(tuple(q * (0.72 + 0.36 * y) for q in c))
                N.append((clump + sd * x * 0.35).normalized())
        uv = lambda q: (t0 + 0.004 + 0.492 * (0.5 + 0.5 * (((q % 3) - 1) * (-1 if fl else 1))), 1 - (tile[0] + 0.004 + 0.492 * (1 - (0, 0.55, 1)[q // 3])))
        for r in range(2):
            for h in range(2):
                f = (r * 3 + h, r * 3 + h + 1, r * 3 + h + 4, r * 3 + h + 3)
                b.f.append(tuple(k + q for q in f)); b.uv += [uv(q) for q in f]; b.m.append(b.mat('leaf'))
    o = b.object(f'{kind}_{lod}', smooth=0)
    me = o.data
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update()
    vn = [tuple(N[i]) if N[i] is not None else tuple(v.normal) for i, v in enumerate(me.vertices)]
    me.normals_split_custom_set_from_vertices(vn)
    return o


def flower(kind, lod, seed):
    R = random.Random(seed)
    b = Build()
    P = lambda x, y, z: Vector((x, y, z))
    if kind == 'poppy':
        for s in range((3, 2, 1)[lod]):
            a = s * 2.1 + 0.4
            h = R.uniform(0.40, 0.56)
            top = P(0.07 * math.cos(a) * s, 0.07 * math.sin(a) * s, h)
            b.tube([P(0, 0, 0), top * 0.5 + P(0.02, 0, 0.02), top], [0.004, 0.003, 0.0026], (6, 4, 3)[lod], 'leaf', tint=(0.07, 0.14, 0.03))
            for ring, n in ((0, 2), (1, 2)) if lod < 2 else ((0, 3),):
                for q in range(n):
                    t0 = a + q * 2 * pi / n + ring * pi / 2
                    nu, nv = ((7, 10), (3, 4), (1, 2))[lod]
                    rows = []
                    for i in range(nu + 1):
                        u = i / nu
                        rows.append([top + P(math.cos(t0 + v) * (0.004 + 0.058 * math.sin(u * pi / 2)), math.sin(t0 + v) * (0.004 + 0.058 * math.sin(u * pi / 2)), 0.036 * u ** 1.7 + 0.004 * math.sin(v * 9 + ring) * u * u - 0.004 * ring) for v in [(-1 + 2 * j / nv) * 1.02 * (0.55 + 0.45 * u ** 0.4) for j in range(nv + 1)]])
                    b.grid(rows, 'leaf', lambda i, j: (0, 0), tint=lambda i, j: mix((0.10, 0.002, 0.002), (0.86, 0.035, 0.010), i / nu * 2.2) if i < nu or lod else (0.95, 0.07, 0.02))
            if lod < 2:
                b.push(T(top))
                b.lathe([(0.001, 0.0), (0.008, 0.004), (0.010, 0.012), (0.008, 0.016), (0.001, 0.017)], (10, 5)[lod], 'leaf', tint=(0.03, 0.05, 0.015))
                b.pop()
        for i in range((9, 5, 3)[lod]):
            a = i * 2.4
            L = R.uniform(0.12, 0.22)
            b.face([P(0, 0, 0.02), P(0.5 * L * math.cos(a) - 0.014 * math.sin(a), 0.5 * L * math.sin(a) + 0.014 * math.cos(a), 0.6 * L), P(L * math.cos(a), L * math.sin(a), 0.75 * L), P(0.5 * L * math.cos(a) + 0.014 * math.sin(a), 0.5 * L * math.sin(a) - 0.014 * math.cos(a), 0.6 * L)], 'leaf', uv=[(0, 0)] * 4, tint=(0.045, 0.11, 0.025))
    elif kind == 'daisy':
        for s in range((5, 4, 3)[lod]):
            a = s * 2.4 + 0.3
            rr = R.uniform(0.02, 0.10)
            h = R.uniform(0.16, 0.32)
            top = P(rr * math.cos(a), rr * math.sin(a), h)
            tl = Matrix.Translation(top) @ Matrix.Rotation(R.uniform(-0.5, 0.5), 4, 'X') @ Matrix.Rotation(R.uniform(-0.5, 0.5), 4, 'Y')
            b.tube([P(0, 0, 0), top * 0.55, top], 0.0022, (5, 3, 3)[lod], 'leaf', tint=(0.05, 0.12, 0.025))
            b.push(tl)
            n = (17, 10, 6)[lod]
            for i in range(n):
                t = i / n * 2 * pi
                w = 0.0050 if lod == 0 else 0.0085 if lod == 1 else 0.013
                c, q = math.cos(t), math.sin(t)
                b.face([P(c * 0.006, q * 0.006, 0.001), P(c * 0.019 - q * w, q * 0.019 + c * w, 0.0035), P(c * 0.030, q * 0.030, 0.001), P(c * 0.019 + q * w, q * 0.019 - c * w, 0.0035)][::-1], 'leaf', uv=[(0, 0)] * 4, tint=(0.88, 0.88, 0.84))
            b.lathe([(0.0088, 0.001), (0.0070, 0.0055), (0.001, 0.0075)], (10, 6, 4)[lod], 'leaf', tint=(0.90, 0.46, 0.015))
            b.pop()
        for i in range((12, 6, 4)[lod]):
            a = i * 2.4
            L = R.uniform(0.07, 0.13)
            b.face([P(0, 0, 0), P(0.5 * L * math.cos(a) - 0.012 * math.sin(a), 0.5 * L * math.sin(a) + 0.012 * math.cos(a), 0.35 * L), P(L * math.cos(a), L * math.sin(a), 0.30 * L), P(0.5 * L * math.cos(a) + 0.012 * math.sin(a), 0.5 * L * math.sin(a) - 0.012 * math.cos(a), 0.35 * L)], 'leaf', uv=[(0, 0)] * 4, tint=(0.05, 0.13, 0.02))
    else:       # lavender
        for s in range((16, 10, 6)[lod]):
            a = s * 2.4
            rr = 0.05 + 0.13 * R.random()
            h = R.uniform(0.36, 0.52)
            top = P(rr * math.cos(a), rr * math.sin(a), h)
            b.tube([P(0.02 * math.cos(a), 0.02 * math.sin(a), 0), top * 0.55, top], 0.0022, 3, 'leaf', tint=(0.09, 0.15, 0.06))
            d = (top - top * 0.55).normalized()
            for i in range((15, 7, 3)[lod]):
                p = top + d * (i / (15, 7, 3)[lod] * 0.10 - 0.012)
                for q in range((5, 3, 2)[lod]):
                    t = q / (5, 3, 2)[lod] * 2 * pi + i * 0.8
                    e = Vector((math.cos(t), math.sin(t), 0.5)).normalized()
                    w = e.cross(d).normalized()
                    L = (0.014, 0.022, 0.040)[lod] * (1 - 0.4 * i / 15)
                    k = R.uniform(0.75, 1.2)
                    b.face([p, p + e * L * 0.6 + w * L * 0.42, p + e * L, p + e * L * 0.6 - w * L * 0.42], 'leaf', uv=[(0, 0)] * 4, tint=(0.20 * k, 0.10 * k, 0.52 * k))
        for i in range((26, 12, 6)[lod]):
            a = i * 2.4
            L = R.uniform(0.12, 0.24)
            b.face([P(0, 0, 0), P(0.4 * L * math.cos(a) - 0.007 * math.sin(a), 0.4 * L * math.sin(a) + 0.007 * math.cos(a), 0.55 * L), P(0.8 * L * math.cos(a), 0.8 * L * math.sin(a), L), P(0.4 * L * math.cos(a) + 0.007 * math.sin(a), 0.4 * L * math.sin(a) - 0.007 * math.cos(a), 0.55 * L)], 'leaf', uv=[(0, 0)] * 4, tint=(0.10, 0.17, 0.09))
    o = b.object(f'{kind}_{lod}', smooth=0)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


if KIND in TREES:
    obs = [tree(KIND, l, 5) for l in range(3)]
    H, D = TREES[KIND]['h'], 15 if KIND != 'poplar' else 19
else:
    obs = []
    for k in ('poppy', 'daisy', 'lavender'):
        obs += [flower(k, l, 3) for l in range(3)]
export(KIND, obs)
if 'only' in sys.argv:
    sys.exit()
m = material('leaf')
nt = m.node_tree
tr, mx = nt.nodes.new('ShaderNodeBsdfTranslucent'), nt.nodes.new('ShaderNodeMixShader')
mx.inputs[0].default_value = 0.35
nt.links.new(nt.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_socket, tr.inputs[0])
nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mx.inputs[1])
nt.links.new(tr.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs[0])
studio(sun=(50, 0, 40), strength=4.2, sky=1.0)
if KIND in TREES:
    for i, o in enumerate(obs):
        o.location = (i * TREES[KIND]['crown'][0] * 2.5, 0, 0)
    w = TREES[KIND]['crown'][0] * 2.5
    shoot('tree_' + KIND, (w, -D * 1.6, 2.0), (w, 0, H * 0.52), 34, (1200, 800))
else:
    for i, o in enumerate(obs):
        o.location = ((i % 3) * 0.55, (i // 3) * 0.0 + 0, (i // 3) * 0.62)
    shoot('wild', (0.55, -2.3, 1.1), (0.55, 0, 0.90), 42, (1200, 1000))
