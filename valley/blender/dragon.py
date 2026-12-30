# Sculpts a dragon from a spine curve: scaled hide, belly plates, horned head, clawed legs and veined wings, with bones inside.
# The same sculptor makes the big one in the sky ("dragon") and the little one on the bicycle ("baby").
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
pi = math.pi
KIND = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'dragon'
BABY = KIND == 'baby'
R = random.Random(4)
reset()
for n, c, r, m in (('hide', (1, 1, 1), 0.52, 0), ('horn', (1, 1, 1), 0.35, 0), ('wing', (1, 1, 1), 0.5, 0), ('eye', (1, 1, 1), 0.06, 0)):
    PLAIN[n] = (c, r, m)

mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))


def curve(keys, t):
    """smooth (Catmull-Rom) reading of [(t, value or vector), ...]"""
    k = [x[0] for x in keys]
    i = max(0, min(len(k) - 2, next((j for j in range(len(k) - 1) if t <= k[j + 1]), len(k) - 2)))
    p = [keys[max(0, min(len(k) - 1, i + d))] for d in (-1, 0, 1, 2)]
    u = (t - p[1][0]) / max(1e-9, p[2][0] - p[1][0])
    vec = isinstance(p[0][1], (tuple, Vector))
    V = [Vector(q[1]) if vec else q[1] for q in p]
    s1 = (V[2] - V[0]) * ((p[2][0] - p[1][0]) / max(1e-9, p[2][0] - p[0][0]))
    s2 = (V[3] - V[1]) * ((p[2][0] - p[1][0]) / max(1e-9, p[3][0] - p[1][0]))
    a, b2 = u * u * (3 - 2 * u), u * (1 - u) ** 2
    c2 = -u * u * (1 - u)
    return V[1] * (1 - a) + V[2] * a + s1 * b2 + s2 * c2


# ---- the plan. y runs backwards: the head looks to -y, z is up, 1 unit = 1 m
if not BABY:
    SPINE = [(0.0, (0, 8.6, 0.5)), (0.12, (0.15, 6.6, 0.18)), (0.26, (0, 4.4, -0.02)), (0.40, (0, 2.3, 0.0)), (0.52, (0, 0.6, 0.02)), (0.64, (0, -1.1, 0.12)), (0.74, (0, -2.3, 0.55)), (0.85, (0, -3.5, 1.10)), (0.94, (0, -4.55, 1.28)), (1.0, (0, -5.1, 1.24))]
    WIDE = [(0, 0.03), (0.12, 0.12), (0.26, 0.27), (0.38, 0.47), (0.48, 0.60), (0.60, 0.80), (0.68, 0.66), (0.76, 0.42), (0.88, 0.32), (0.95, 0.33), (1, 0.26)]
    TALL = [(0, 0.03), (0.12, 0.14), (0.26, 0.31), (0.38, 0.52), (0.48, 0.62), (0.60, 0.94), (0.68, 0.80), (0.76, 0.52), (0.88, 0.38), (0.95, 0.38), (1, 0.30)]
    HS, HEAD_AT, NU, NV, SPAN = 1.0, Vector((0, -5.0, 1.24)), 620, 96, 1.0
    top, side, belly, spot = (0.150, 0.008, 0.020), (0.36, 0.030, 0.022), (0.95, 0.52, 0.16), (0.06, 0.004, 0.018)
    web0, web1, bone = (0.52, 0.055, 0.030), (0.98, 0.42, 0.075), (0.20, 0.016, 0.020)
    ivory = (0.86, 0.72, 0.48)
else:
    SPINE = [(0.0, (0.10, 0.30, -0.075)), (0.12, (0.13, 0.245, -0.10)), (0.26, (0.075, 0.16, -0.105)), (0.40, (0.01, 0.075, -0.085)), (0.52, (0, 0.022, -0.035)), (0.64, (0, -0.008, 0.045)), (0.74, (0, -0.012, 0.105)), (0.85, (0, -0.016, 0.155)), (0.94, (0, -0.040, 0.195)), (1.0, (0, -0.070, 0.205))]
    WIDE = [(0, 0.004), (0.12, 0.010), (0.26, 0.022), (0.38, 0.046), (0.48, 0.068), (0.60, 0.066), (0.68, 0.050), (0.76, 0.036), (0.88, 0.033), (0.95, 0.040), (1, 0.034)]
    TALL = [(0, 0.004), (0.12, 0.011), (0.26, 0.024), (0.38, 0.050), (0.48, 0.070), (0.60, 0.062), (0.68, 0.050), (0.76, 0.037), (0.88, 0.034), (0.95, 0.042), (1, 0.036)]
    HS, HEAD_AT, NU, NV, SPAN = 0.150, Vector((0, -0.062, 0.212)), 260, 64, 0.075
    top, side, belly, spot = (0.030, 0.150, 0.160), (0.055, 0.32, 0.30), (0.98, 0.80, 0.42), (0.02, 0.09, 0.13)
    web0, web1, bone = (0.90, 0.36, 0.10), (1.0, 0.66, 0.22), (0.05, 0.24, 0.25)
    ivory = (0.95, 0.84, 0.62)

b = Build()
W = []      # per vertex: {bone: weight}
BONES = {}  # name: (head, tail, parent)


def mark(fn):
    """give weights to every vertex added since the last call"""
    for p in b.v[len(W):]:
        W.append(fn(p))


# ---- body
frames = []
for i in range(NU + 1):
    t = i / NU
    p = curve(SPINE, t)
    d = (curve(SPINE, min(1, t + 0.004)) - curve(SPINE, max(0, t - 0.004))).normalized()
    x = Vector((1, 0, 0))
    x = (x - d * x.dot(d)).normalized()
    frames.append((p, d, x, d.cross(x), curve(WIDE, t), curve(TALL, t)))
around = 26 if not BABY else 20
row, rows_at = 0.0, []
for i in range(NU + 1):
    rows_at.append(row)
    if i < NU:
        step = (frames[i + 1][0] - frames[i][0]).length
        row += step / max(0.012 * (1 if not BABY else 0.15), (frames[i][4] + frames[i][5]) * pi / around * 0.92)


def hide(i, j):
    t = i / NU
    p, d, x, up, w, h = frames[i]
    a = j / NV * 2 * pi          # 0 = back ridge, pi = belly
    s, c = math.sin(a), math.cos(a)
    q = Vector((s * w, c * h * (1.0 if c > 0 else 0.90), 0))
    q.x *= 1 + 0.10 * (1 - abs(c)) * sm(0.45, 0.6, t) * (1 - sm(0.66, 0.74, t))
    ridge = math.exp(-(min(a, 2 * pi - a) / 0.20) ** 2) * 0.13 * h
    q.y += ridge
    r = rows_at[i]
    under = sm(2.30, 2.52, a) * (1 - sm(2 * pi - 2.52, 2 * pi - 2.30, a))
    k = math.floor(r)
    # overlapping pointed scales in staggered rows
    best, tone = 0.0, 0.0
    for m in (k, k - 1):
        u = a / (2 * pi) * around + 0.5 * (m % 2)
        cu = u - math.floor(u) - 0.5
        along = r - m
        edge = 1.55 - 1.9 * abs(cu) ** 1.6
        if along < edge:
            hgt = 0.35 + 0.65 * along / 1.55 - 0.9 * cu * cu
            if hgt > best:
                best, tone = hgt, noise.noise(Vector((math.floor(u) * 1.7, m * 2.3, 5)))
    size = (w + h) * pi / around
    plate = (r * 0.62) % 1
    ph = 0.25 + 0.75 * plate ** 1.5
    lift = (best * (1 - under) + ph * 0.9 * under) * size * 0.20
    n = Vector((s / max(w, 1e-4), c / max(h, 1e-4), 0)).normalized()
    v = p + x * (q.x + n.x * lift) + up * (q.y + n.y * lift)
    col = mix(top, side, sm(0.25, 1.7, min(a, 2 * pi - a)))
    st = noise.noise(Vector((t * 16, a * 1.1 if a < pi else (2 * pi - a) * 1.1, 1)))
    col = mix(col, spot, sm(0.12, 0.42, st) * 0.8 * (1 - under))
    col = tuple(q2 * (0.50 + 0.70 * best) * (1 + 0.35 * tone) for q2 in col)
    col = mix(col, tuple(q2 * (0.42 + 0.62 * plate ** 0.6) for q2 in belly), under)
    return v, col


g = [[hide(i, j) for j in range(NV + 1)] for i in range(NU + 1)]
b.grid([[q[0] for q in r] for r in g], 'hide', lambda i, j: (j / NV, i / NU), lambda i, j: g[i][j][1])
names = ['tail6', 'tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hips', 'chest', 'neck1', 'neck2', 'neck3', 'head']
cuts = [0.0, 0.08, 0.15, 0.22, 0.30, 0.38, 0.47, 0.57, 0.69, 0.78, 0.87, 0.95, 1.0]
SP = [curve(SPINE, c) for c in cuts]
order = ['hips'] + names[5::-1] + names[7:]
for i, n in enumerate(names):
    a, c = (SP[i + 1], SP[i]) if i < 6 else (SP[i], SP[i + 1])
    BONES[n] = (a, c, {'hips': None, 'tail1': 'hips', 'chest': 'hips'}.get(n, names[i + 1] if i < 6 else names[i - 1]))
mid = [(cuts[i] + cuts[i + 1]) / 2 for i in range(12)]


def spine_weights(t):
    if t <= mid[0]:
        return {names[0]: 1}
    for i in range(11):
        if t <= mid[i + 1]:
            k = sm(0, 1, (t - mid[i]) / (mid[i + 1] - mid[i]))
            return {names[i]: 1 - k, names[i + 1]: k}
    return {'head': 1}


samples = [curve(SPINE, i / 300) for i in range(301)]


def near(p):
    return min(range(301), key=lambda i: (samples[i] - p).length_squared) / 300


for i in range(NU + 1):
    for j in range(NV + 1):
        W.append(spine_weights(i / NU))


def horn(pts, r0, seg=10, rings=26, col=ivory, tip=(0.10, 0.055, 0.035), flat=1.0, groove=0.10, mat='horn', n_groove=9):
    """curved, ringed horn, spike or claw"""
    K = [(i / (len(pts) - 1), Vector(p)) for i, p in enumerate(pts)]
    P = [curve(K, i / rings) for i in range(rings + 1)]
    rad = [r0 * (1 - (i / rings) ** 1.25) * (1 + groove * math.sin(i / rings * n_groove * 2 * pi) * (1 - i / rings)) + r0 * 0.012 for i in range(rings + 1)]
    b.tube(P, rad, seg, mat, tint=lambda i, j: mix(tuple(c * (0.62 + 0.38 * min(1, i / 5)) for c in col), tip, sm(0.45, 1.0, i / rings)))


# ---- spikes along the back
ns = 34 if not BABY else 15
for i in range(ns):
    t = 0.05 + 0.885 * i / (ns - 1)
    p, d, x, up, w, h = frames[int(t * NU)]
    s = (0.10 + 0.42 * math.sin(pi * min(1, t * 1.05)) ** 1.4) * HS * (1.0 if not BABY else 0.55) * (1 + 0.5 * sm(0.70, 0.80, t) * (1 - sm(0.88, 0.95, t)))
    o = p + up * h * 1.04
    horn([o - up * s * 0.2, o + up * s * 0.55 - d * s * 0.30, o + up * s * 0.98 - d * s * 0.95], s * 0.26, seg=8, rings=12, col=mix(ivory, side, 0.35), groove=0.0)
    mark(lambda q, t=t: spine_weights(t))
# ---- a leaf-shaped blade at the end of the tail
if True:
    p, d, x, up, w, h = frames[3]
    L = 1.15 * HS * (1 if not BABY else 0.42)
    rows = []
    for i in range(15):
        u = i / 14
        wd = L * 0.42 * math.sin(pi * u ** 0.75) ** 0.8 * (1 + 0.12 * math.sin(u * 26)) + 0.002 * HS
        rows.append([p - d * L * (u - 0.12) + x * wd * v + up * (L * 0.05 * (1 - abs(v)) * (1 - u) + 0.05 * L * math.sin(u * 3)) for v in (-1, -0.5, 0, 0.5, 1)])
    tn = lambda i, j: mix(web0, web1, abs(j - 2) / 2 * 0.8 + 0.1 * (i % 2))
    b.grid(rows, 'wing', lambda i, j: (i / 14, j / 4), tn)
    b.grid([r[::-1] for r in rows], 'wing', lambda i, j: (i / 14, 1 - j / 4), tn)
    mark(lambda q: {'tail6': 1})

# ---- head: skull and jaw are lofted, everything else is set into them
H = lambda x, y, z: HEAD_AT + Vector((x, y, z)) * HS
bs = 1.0 if not BABY else 0.80      # a shorter snout looks younger
SKW = [(0, 0.02), (0.025, 0.17), (0.07, 0.29), (0.14, 0.36), (0.30, 0.385), (0.42, 0.33), (0.58, 0.225), (0.76, 0.19), (0.90, 0.185), (0.97, 0.13), (1, 0.03)]
SKT = [(0, 0.02), (0.025, 0.17), (0.07, 0.29), (0.14, 0.35), (0.30, 0.37), (0.42, 0.30), (0.58, 0.195), (0.76, 0.155), (0.90, 0.165), (0.97, 0.12), (1, 0.03)]
if BABY:
    SKW = [(0, 0.02), (0.025, 0.20), (0.07, 0.35), (0.14, 0.45), (0.30, 0.50), (0.44, 0.43), (0.60, 0.29), (0.78, 0.235), (0.90, 0.21), (0.97, 0.14), (1, 0.03)]
    SKT = [(0, 0.02), (0.025, 0.20), (0.07, 0.36), (0.14, 0.46), (0.30, 0.50), (0.44, 0.40), (0.60, 0.235), (0.78, 0.175), (0.90, 0.17), (0.97, 0.12), (1, 0.03)]
LEN = 1.62 if not BABY else 1.10
EY, EZ, EX = (-0.50, 0.165, 0.262) if not BABY else (-0.30, 0.12, 0.275)
nu, nv = (190, 140) if not BABY else (90, 72)
g = []
for i in range(nu + 1):
    u = i / nu
    w, h = curve(SKW, u), curve(SKT, u)
    r = []
    for j in range(nv + 1):
        a = j / nv * 2 * pi
        s, c = math.sin(a), math.cos(a)
        flat = 0.24 * sm(0.30, 0.55, u)
        z = c * h * (1 if c > 0 else 1 - 0.72 * sm(0.28, 0.5, u)) - 0.02
        x = s * w * (1 + 0.10 * abs(s * c))
        y = (0.12 if not BABY else 0.24) - LEN * u
        top_ = max(0, c)
        brow = math.exp(-((u - (0.40 if not BABY else 0.36)) / 0.085) ** 2) * math.exp(-((abs(s) - 0.72) / 0.26) ** 2) * (c > 0)
        brow *= 1 if not BABY else 0.18
        nose = math.exp(-((u - 0.90) / 0.05) ** 2) * math.exp(-((abs(s) - 0.55) / 0.3) ** 2) * (c > 0)
        bridge = math.exp(-(s / 0.28) ** 2) * top_ * sm(0.35, 0.5, u) * (1 - sm(0.8, 0.95, u))
        socket = math.exp(-(((y - EY) / 0.13) ** 2 + ((z - EZ) / 0.10) ** 2)) * (abs(s) > 0.3)
        x += math.copysign(brow * 0.085 + nose * 0.045 - socket * (0.05 if not BABY else 0.02), s) if abs(s) > 1e-6 else 0
        z += brow * 0.10 + nose * 0.055 + bridge * 0.045
        cell = noise.voronoi(Vector((x * 17, y * 15, z * 17)))[0]
        pebble = min(1, (cell[1] - cell[0]) * 2.4)
        n = Vector((s, 0, c))
        q = Vector((x, y, z)) + n * pebble * (0.022 if not BABY else 0.010)
        col = mix(side, top, 0.35 + 0.65 * top_)
        col = mix(col, spot, brow * 0.6 + bridge * 0.4)
        col = mix(col, belly, sm(0.0, 0.10, -z - 0.02 + 0.03 * sm(0.4, 1, u)) * 0.85)
        col = mix(col, (0.02, 0.004, 0.004), nose * 0.25 + socket * (0.75 if not BABY else 0.35))
        r.append((H(*q), tuple(k * (0.50 + 0.62 * pebble) for k in col)))
    g.append(r)
b.grid([[q[0] for q in r] for r in g], 'hide', lambda i, j: (j / nv, i / nu), lambda i, j: g[i][j][1])
mark(lambda q: {'head': 1})
# jaw, a little open
JA = 0.17 if not BABY else 0.05
g = []
for i in range(49):
    u = i / 48
    w = curve([(0, 0.25), (0.3, 0.27), (0.55, 0.185), (0.8, 0.155), (0.95, 0.11), (1, 0.02)], u) * (1 if not BABY else 1.22)
    h = curve([(0, 0.20), (0.3, 0.15), (0.6, 0.085), (0.9, 0.085), (1, 0.02)], u)
    y0 = -0.10 - (LEN - 0.30) * u
    z0 = -0.115 - JA * u * (LEN - 0.3) * 0.9 + 0.05 * u * u
    r = []
    for j in range(41):
        a = j / 40 * 2 * pi
        s, c = math.sin(a), math.cos(a)
        x, z = s * w, z0 + (c * h if c < 0 else c * h * 0.12 - (1 - abs(s)) * 0.035)
        cell = noise.voronoi(Vector((x * 14, y0 * 14, z * 14)))[0]
        pb = min(1, (cell[1] - cell[0]) * 2.4)
        inner = c > 0.05 and abs(s) < 0.93
        col = (0.30, 0.030, 0.035) if inner else tuple(k * (0.55 + 0.55 * pb) for k in mix(side, belly, sm(0.1, 0.9, -c)))
        r.append((H(x, y0, z), col))
    g.append(r)
b.grid([[q[0] for q in r] for r in g], 'hide', lambda i, j: (j / 40, i / 48), lambda i, j: g[i][j][1])
for i in range(6 if not BABY else 0):      # teeth, long ones in front
    u = 0.50 + 0.46 * i / 5
    for s in (-1, 1):
        w = curve(SKW, 0.26 + 0.72 * u)
        L = 0.045 + 0.105 * (i == 4) + 0.03 * R.random()
        yy = -0.10 - (LEN - 0.30) * u
        ww = curve([(0, 0.25), (0.3, 0.27), (0.55, 0.185), (0.8, 0.155), (0.95, 0.11), (1, 0.02)], u)
        zz = -0.115 - JA * u * (LEN - 0.3) * 0.9 + 0.05 * u * u
        horn([H(s * ww * 0.86, yy, zz - 0.01), H(s * ww * 0.93, yy - 0.01, zz + L * 0.6), H(s * ww * 0.88, yy + 0.02, zz + L)], 0.024 * HS, seg=7, rings=7, col=(0.95, 0.90, 0.76), tip=(0.95, 0.90, 0.76), groove=0)
mark(lambda q: {'jaw': 1})
for i in range(8 if not BABY else 0):
    u = 0.50 + 0.455 * i / 7
    for s in (-1, 1):
        w, yy = curve(SKW, u), 0.12 - LEN * u
        L = 0.045 + 0.125 * (i == 6) + 0.06 * (i == 3) + 0.03 * R.random()
        horn([H(s * w * 0.90, yy, -0.045), H(s * w * 0.95, yy - 0.01, -0.06 - L * 0.6), H(s * w * 0.88, yy + 0.02, -0.06 - L)], 0.026 * HS, seg=7, rings=7, col=(0.95, 0.90, 0.76), tip=(0.95, 0.90, 0.76), groove=0)
for s in (-1, 1):
    k = 1 if not BABY else 0.62
    horn([H(s * 0.20, -0.16, 0.27), H(s * 0.34, 0.16, 0.50), H(s * 0.46, 0.62, 0.66), H(s * 0.42, 1.10, 0.92)] if not BABY else [H(s * 0.24, -0.08, 0.38), H(s * 0.33, 0.10, 0.60), H(s * 0.36, 0.32, 0.72)], 0.105 * HS * (1 if not BABY else 0.95), seg=14, rings=44, groove=0.09, n_groove=13)
    for (x, y, z), (dx, dy, dz), r0 in (((0.33, -0.02, 0.10), (0.20, 0.34, 0.10), 0.060), ((0.34, 0.02, -0.06), (0.20, 0.30, -0.03), 0.052), ((0.28, -0.02, -0.20), (0.14, 0.26, -0.13), 0.044)):
        horn([H(s * x, y, z), H(s * (x + dx * 0.6), y + dy * 0.5, z + dz * 0.5), H(s * (x + dx * 0.9), y + dy * 1.15, z + dz * 1.3)], r0 * HS * k, seg=9, rings=16, groove=0.05)
    # frill behind the cheek
    root = [Vector((0.33, 0.04, 0.16)), Vector((0.36, 0.05, 0.02)), Vector((0.32, 0.05, -0.14))]
    rows = []
    for i in range(13):
        v = i / 12
        p0 = curve([(0, root[0]), (0.5, root[1]), (1, root[2])], v)
        fan = (0.5 - v) * 1.6
        ln = (0.46 - 0.10 * abs(v - 0.4)) * (1 - 0.17 * abs(math.sin(v * pi * 3))) * k
        rows.append([H(s * (p0.x + ln * u * 0.62 + 0.05 * math.sin(u * 3)), p0.y + ln * u * 0.80, p0.z + ln * u * math.sin(fan) * 0.9) for u in [q / 8 for q in range(9)]])
    tn = lambda i, j: mix(tuple(c * (0.55 if i % 4 == 0 else 1) for c in web0), web1, j / 8)
    b.grid(rows, 'wing', lambda i, j: (j / 8, i / 12), tn)
    b.grid([r[::-1] for r in rows], 'wing', lambda i, j: (1 - j / 8, i / 12), lambda i, j: tn(i, 8 - j))
    # eye with a slit pupil, and lids
    er = 0.108 if not BABY else 0.205
    c0 = Vector((s * EX, EY, EZ))
    look = (Vector((s * 0.80, -0.58, 0.08)) if not BABY else Vector((s * 0.74, -0.66, 0.10))).normalized()
    ex = look.cross(Z).normalized()
    ey = ex.cross(look)
    rows, tn = [], {}
    for i in range(23):
        th = i / 22 * pi * 0.62
        r = []
        for j in range(33):
            ph = j / 32 * 2 * pi
            e = ex * math.sin(th) * math.cos(ph) + ey * math.sin(th) * math.sin(ph) + look * math.cos(th)
            r.append(H(*(c0 + e * er)))
            px, py = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph)
            iris = math.hypot(px, py)
            sl = 0.10 if not BABY else 0.27
            col = (0.01, 0.005, 0.0) if abs(px) < sl * math.sqrt(max(0, 1 - (py / (0.58 if not BABY else 0.50)) ** 2)) and abs(py) < 0.58 else mix((1.0, 0.62, 0.05), (0.80, 0.16, 0.01), iris * 1.3 + 0.18 * math.sin(ph * 17)) if iris < 0.72 else ((0.03, 0.012, 0.01) if not BABY else mix((0.03, 0.02, 0.02), tuple(c * 0.55 for c in side), (iris - 0.72) * 9 if th < pi / 2 else 1))
            if BABY and (px + 0.26) ** 2 + (py - 0.30) ** 2 < 0.018:
                col = (3, 3, 3)
            tn[(i, j)] = col
        rows.append(r)
    q = [rows[9][4], rows[9][5], rows[10][5]]
    flip = (q[1] - q[0]).cross(q[2] - q[0]).dot(q[0] - H(*c0)) < 0       # the surface has to look outwards
    b.grid([r[::-1] for r in rows] if flip else rows, 'eye', lambda i, j: (i / 22, j / 32), lambda i, j: tn[(i, 32 - j if flip else j)])
    for up_, lo in ((1, 0.42 if not BABY else 0.80), (-1, 0.62 if not BABY else 0.86)):
        arc = [c0 + (ex * math.cos(a) * 1.0 + ey * up_ * math.sin(a) * lo + look * (0.42 + 0.60 * math.sin(a))) * er * 1.02 for a in [q / 14 * pi for q in range(15)]]
        b.tube([H(*q) for q in arc], [er * HS * ((0.10 + (0.17 if up_ > 0 else 0.08) * math.sin(q / 14 * pi)) if not BABY else 0.05 + 0.13 * math.sin(q / 14 * pi) * (up_ > 0)) for q in range(15)], 8, 'hide', tint=tuple(c * 0.7 for c in top))
mark(lambda q: {'head': 1})
BONES['jaw'] = (H(0, -0.05, -0.10), H(0, -LEN + 0.2, -0.2), 'head')


# ---- legs
def limb(P, rad, col0, col1, seg=22, rings=54, squash=1.0):
    K = [(i / (len(P) - 1), p) for i, p in enumerate(P)]
    Q = [curve(K, i / rings) for i in range(rings + 1)]
    KR = [(i / (len(rad) - 1), r) for i, r in enumerate(rad)]
    L = sum((Q[i + 1] - Q[i]).length for i in range(rings))

    def rr(i):      # rounded off at the start so that no open end shows
        return curve(KR, i / rings) * math.sqrt(min(1, 0.02 + i / rings * 11))
    rows, tn, x = [], [], None
    acc = 0.0
    for i, p in enumerate(Q):
        d = (Q[min(i + 1, rings)] - Q[max(i - 1, 0)]).normalized()
        x = d.orthogonal().normalized() if x is None else (x - d * x.dot(d)).normalized()
        y = d.cross(x)
        r = rr(i)
        acc += (Q[i] - Q[max(0, i - 1)]).length / max(r * (0.42 if not BABY else 0.30), 1e-5)
        rw, tw = [], []
        for j in range(seg + 1):
            a = j / seg * 2 * pi
            m = math.floor(acc)
            u = a / (2 * pi) * 13 + 0.5 * (m % 2)
            cu = u - math.floor(u) - 0.5
            hgt = max(0, (acc - m) - 1.7 * cu * cu)
            rw.append(p + (x * math.cos(a) + y * math.sin(a) * squash) * r * (1 + (0.10 if not BABY else 0.030) * hgt))
            tw.append(tuple(k * ((0.55 + 0.55 * hgt) if not BABY else (0.80 + 0.22 * hgt)) for k in mix(col0, col1, i / rings)))
        rows.append(rw)
        tn.append(tw)
    b.grid(rows, 'hide', lambda i, j: (j / seg, i / rings), lambda i, j: tn[i][j])
    return Q


def foot(at, fwd, down, size, n, name):
    sx = fwd.cross(down).normalized()
    for k in range(n + 1):
        back = k == n
        a = (k - (n - 1) / 2) * 0.42
        d = (-fwd * 0.75 + down * 0.35).normalized() if back else (fwd * math.cos(a) + sx * math.sin(a)).normalized()
        s = size * (0.62 if back else 1 - 0.12 * abs(a))
        P = [at, at + d * s * 0.45 - down * s * 0.12, at + d * s * 0.95 + down * s * 0.06]
        limb(P, [s * 0.21, s * 0.17, s * 0.13], side, spot, seg=12, rings=14)
        horn([P[2] - d * s * 0.06, P[2] + d * s * 0.26 + down * s * 0.03, P[2] + d * s * 0.42 + down * s * 0.27], s * 0.115, seg=9, rings=12, col=(0.24, 0.15, 0.10), tip=(0.03, 0.02, 0.02), groove=0)
    mark(lambda q: {name: 1})


for s, S in ((-1, 'R'), (1, 'L')):
    if not BABY:
        hip, knee, ank, toe = Vector((s * 0.42, 1.25, -0.12)), Vector((s * 0.92, 0.72, -0.72)), Vector((s * 0.80, 2.05, -0.98)), Vector((s * 0.74, 2.75, -0.92))
        rad, fs = [0.50, 0.50, 0.27, 0.22, 0.15, 0.125, 0.13], 0.50
        P = [hip, hip.lerp(knee, 0.5), knee, knee.lerp(ank, 0.4), ank, ank.lerp(toe, 0.5), toe]
        ff, fd = Vector((0, 0.95, -0.30)).normalized(), Vector((0, -0.3, -0.95)).normalized()
        A = [Vector((s * 0.52, -1.35, -0.20)), Vector((s * 0.88, -0.62, -0.70)), Vector((s * 0.72, -1.45, -1.12)), Vector((s * 0.66, -1.80, -1.22))]
        ar, afs = [0.34, 0.30, 0.19, 0.17, 0.115, 0.11, 0.115], 0.38
        af, ad = Vector((0, -0.55, -0.83)).normalized(), Vector((0, 0.83, -0.55)).normalized()
    else:       # sits like a cat: haunches folded, front paws together
        hip, knee, ank, toe = Vector((s * 0.048, 0.045, -0.052)), Vector((s * 0.082, -0.030, -0.052)), Vector((s * 0.078, 0.032, -0.100)), Vector((s * 0.078, -0.012, -0.112))
        rad, fs = [0.040, 0.046, 0.032, 0.022, 0.017, 0.016, 0.016], 0.038
        P = [hip, hip.lerp(knee, 0.5), knee, knee.lerp(ank, 0.5), ank, ank.lerp(toe, 0.5), toe]
        ff, fd = Vector((0, -1, 0)), Vector((0, 0, -1))
        A = [Vector((s * 0.044, -0.030, 0.050)), Vector((s * 0.056, -0.028, -0.010)), Vector((s * 0.040, -0.060, -0.070)), Vector((s * 0.036, -0.066, -0.108))]
        ar, afs = [0.026, 0.026, 0.018, 0.016, 0.013, 0.013, 0.014], 0.030
        af, ad = Vector((0, -1, 0)), Vector((0, 0, -1))
    limb(P, rad, side, mix(side, spot, 0.6), seg=26, rings=64)

    def lw(q, P=P, S=S):
        a, k1, c, e = P[0], P[2], P[4], P[6]
        dt = [(q - (x0 + (x1 - x0) * max(0, min(1, (q - x0).dot(x1 - x0) / (x1 - x0).length_squared)))).length for x0, x1 in ((a, k1), (k1, c), (c, e))]
        w = [1 / (d + 0.02 * HS) ** 4 for d in dt]
        t = sum(w)
        root = max(0, 1 - (q - a).length / ((k1 - a).length * 0.75))
        r = {'thigh' + S: w[0] / t * (1 - root), 'shin' + S: w[1] / t * (1 - root * 0.5), 'foot' + S: w[2] / t}
        r['hips'] = root
        return r
    mark(lw)
    foot(P[-1], ff, fd, fs, 3, 'foot' + S)
    BONES['thigh' + S], BONES['shin' + S], BONES['foot' + S] = (P[0], P[2], 'hips'), (P[2], P[4], 'thigh' + S), (P[4], P[6], 'shin' + S)
    Q = [A[0], A[0].lerp(A[1], 0.5), A[1], A[1].lerp(A[2], 0.4), A[2], A[2].lerp(A[3], 0.5), A[3]]
    limb(Q, ar, side, mix(side, spot, 0.6), seg=22, rings=48)

    def aw(q, A=A, S=S):
        t = sm(0, 1, (q - A[1]).dot((A[2] - A[0]).normalized()) / (0.5 * HS) + 0.5)
        root = max(0, 1 - (q - A[0]).length / ((A[1] - A[0]).length * 0.8))
        return {'arm' + S: (1 - t) * (1 - root), 'fore' + S: t * (1 - root), 'chest': root}
    mark(aw)
    foot(A[3], af, ad, afs, 3, 'fore' + S)
    BONES['arm' + S], BONES['fore' + S] = (A[0], A[1], 'chest'), (A[1], A[3], 'arm' + S)

    # ---- wing: arm, four long fingers, billowing skin with veins between them
    if not BABY:
        w0, w1, w2 = Vector((s * 0.50, -1.15, 0.62)), Vector((s * 2.35, -0.35, 1.25)), Vector((s * 4.55, -1.75, 1.50))
        tips = [Vector((s * 10.6, -0.30, 1.30)), Vector((s * 9.5, 2.75, 0.90)), Vector((s * 7.05, 4.35, 0.62)), Vector((s * 4.25, 4.45, 0.45))]
        end = Vector((s * 0.62, 2.55, 0.30))
        th = 1.0
    else:           # folded on the back
        w0, w1, w2 = Vector((s * 0.040, 0.026, 0.066)), Vector((s * 0.098, 0.074, 0.112)), Vector((s * 0.112, 0.020, 0.176))
        tips = [Vector((s * 0.150, 0.190, 0.100)), Vector((s * 0.128, 0.182, 0.040)), Vector((s * 0.104, 0.158, -0.004)), Vector((s * 0.078, 0.122, -0.030))]
        end = Vector((s * 0.045, 0.082, -0.016))
        th = 0.075
    up = Vector((0, 0, 1)) if not BABY else Vector((s * 0.9, 0.2, 0.3)).normalized()
    limb([w0 - (w1 - w0) * 0.06, w0.lerp(w1, 0.35) + up * 0.05 * th, w0.lerp(w1, 0.8), w1], [0.34 * th, 0.30 * th, 0.17 * th, 0.17 * th], side, bone, seg=20, rings=40)
    mark(lambda q, S=S, a=w0, c=w1: (lambda t: {'chest': 1 - t, 'wingA' + S: t})(sm(0.0, 0.35, (q - a).dot(c - a) / (c - a).length_squared)))
    limb([w1, w1.lerp(w2, 0.35) + up * 0.04 * th, w1.lerp(w2, 0.8), w2], [0.17 * th, 0.18 * th, 0.12 * th, 0.13 * th], bone, bone, seg=18, rings=40)
    mark(lambda q, S=S: {'wingB' + S: 1})
    horn([w2, w2 + (Vector((s * 0.10, -0.36, 0.16)) if not BABY else Vector((s * 0.1, -0.30, 0.30))) * th, w2 + (Vector((s * 0.34, -0.62, 0.02)) if not BABY else Vector((s * 0.24, -0.62, 0.30))) * th], 0.085 * th, seg=10, rings=16, groove=0.04)
    mark(lambda q, S=S: {'wingB' + S: 1})
    fingers = []
    for f, tip in enumerate(tips):
        bow = (Vector((s * 0.25, -0.75 + 0.42 * f, 0.55)) if not BABY else Vector((s * 0.35, 0.10, 0.12))) * th
        K = [(0, w2), (0.35, w2.lerp(tip, 0.35) + bow), (0.7, w2.lerp(tip, 0.70) + bow * 0.72), (1, tip)]
        fingers.append(K)
        P = [curve(K, i / 40) for i in range(41)]
        b.tube(P, [th * (0.105 * (1 - i / 40) ** 0.7 + 0.018 + 0.030 * math.exp(-((i / 40 - 0.42) / 0.035) ** 2)) for i in range(41)], 10, 'hide', tint=lambda i, j: mix(bone, spot, 0.5 * i / 40))
        kn = K[1][1].lerp(K[2][1], 0.2)
        nA, nB = f'fin{f}a{S}', f'fin{f}b{S}'
        BONES[nA], BONES[nB] = (w2, kn, 'wingB' + S), (kn, tip, nA)
        mark(lambda q, a=w2, k=kn, e=tip, nA=nA, nB=nB: (lambda t: {nA: 1 - t, nB: t})(sm(0.32, 0.52, (q - a).dot(e - a) / (e - a).length_squared)))
        horn([P[-3], P[-1], P[-1] + (P[-1] - P[-6]) * 0.9], 0.035 * th, seg=7, rings=8, groove=0)
        mark(lambda q, nB=nB: {nB: 1})
    BONES['wingA' + S], BONES['wingB' + S] = (w0, w1, 'chest'), (w1, w2, 'wingA' + S)

    def skin(edge0, edge1, w_a, w_b, nu=46, nv=30, scallop=0.17, seed=0, root0=None):
        """membrane between two edges, both running outwards from the arm"""
        rows, tn, wt = [], [], []
        for i in range(nu + 1):
            u = i / nu
            r, t2, w2_ = [], [], []
            for j in range(nv + 1):
                v = j / nv
                uu = u * (1 - scallop * math.sin(pi * v) * u ** 2)
                p = edge0(uu).lerp(edge1(uu), v)
                belly_ = math.sin(pi * v) * math.sin(pi * min(1, uu * 0.9)) ** 0.8
                p = p + (up * -0.34 if not BABY else up * 0.12) * th * belly_ * (1.2 if not BABY else 1)
                wr = noise.noise(Vector((u * 3 + seed, v * 14, 2))) * 0.045 * th * sm(0, 0.2, v) * sm(0, 0.2, 1 - v)
                p = p + up * wr
                # veins fork away from the fingers
                vv = v + 0.09 * math.sin(u * 5 + seed) + 0.05 * noise.noise(Vector((u * 7, v * 5, seed)))
                vein = max(0, 1 - abs(math.sin(vv * pi * 4 + u * 2.2)) * 7) + max(0, 1 - abs(math.sin((u * 5.5 + vv * vv * 5) * pi)) * 9) * 0.55
                k = mix(web0, web1, 0.15 + 0.85 * belly_ * (0.55 + 0.45 * u) + 0.30 * noise.noise(Vector((u * 4, v * 4, seed + 7))))
                k = mix(k, bone, min(0.75, vein * 0.55) + 0.55 * (1 - sm(0.0, 0.10, min(v, 1 - v))) + 0.35 * sm(0.93, 1.0, u))
                r.append(p)
                t2.append(k)
                w2_.append((v, uu))
            rows.append(r)
            tn.append(t2)
            wt.append(w2_)
        for rev in (False, True):
            rr = [q[::-1] for q in rows] if rev else rows
            tt = [q[::-1] for q in tn] if rev else tn
            b.grid(rr, 'wing', lambda i, j: ((nv - j if rev else j) / nv, i / nu), lambda i, j: tt[i][j])
            for q in wt:
                for v, uu in (q[::-1] if rev else q):
                    m = {}
                    for w, k in ((w_a(uu), 1 - v), (w_b(uu), v)):
                        for n, x in w.items():
                            m[n] = m.get(n, 0) + x * k
                    W.append(m)

    def fw(f):
        return lambda u, S=S: (lambda t: {f'fin{f}a{S}': 1 - t, f'fin{f}b{S}': t})(sm(0.32, 0.52, u))
    E = [lambda u, K=K: curve(K, u) for K in fingers]
    for f in range(3):
        a, c = (E[f], E[f + 1]) if s > 0 else (E[f], E[f + 1])
        skin(a, c, fw(f), fw(f + 1), seed=f * 3.1 + s)
    # from the last finger to the body, hanging from the arm
    armc = [(0, w2), (0.5, w1 + Vector((0, 0.12, -0.04)) * th), (1, w0 + Vector((s * 0.02, 0.5, -0.1)) * th)]
    low = [(0, tips[3]), (0.5, tips[3].lerp(end, 0.5) - Vector((0, 0.95, 0.05)) * th), (1, end)]
    rowsA = lambda v: curve(armc, v)

    def e0(u):
        return E[3](u)
    nu, nv = 34, 44
    rows, tn, wt = [], [], []
    for i in range(nu + 1):
        u = i / nu
        r, t2, w3 = [], [], []
        for j in range(nv + 1):
            v = j / nv
            straight = curve(armc, v).lerp(curve(low, v), u)
            k = (1 - v) ** 3
            p = straight.lerp(e0(u), k)
            bl = math.sin(pi * v) * math.sin(pi * min(1, u))
            p = p + (up * -0.26 if not BABY else up * 0.10) * th * bl + up * 0.04 * th * noise.noise(Vector((u * 3, v * 12, s)))
            vein = max(0, 1 - abs(math.sin((v * 5 + 0.3 * u) * pi)) * 8) + max(0, 1 - abs(math.sin((u * 3.5 + v * v * 4) * pi)) * 9) * 0.5
            q = mix(web0, web1, 0.15 + 0.75 * bl + 0.3 * noise.noise(Vector((u * 4, v * 4, 9))))
            q = mix(q, bone, min(0.7, vein * 0.5) + 0.45 * (1 - sm(0, 0.10, min(v, 1 - v, u))) + 0.3 * sm(0.94, 1, u))
            r.append(p)
            t2.append(q)
            ta = sm(0.35, 0.65, v)
            tb = sm(0.70, 1.0, v)
            f3 = (1 - v) ** 2 * min(1, u * 1.6)
            m = {'wingB' + S: (1 - ta) * (1 - f3), 'wingA' + S: ta * (1 - tb), 'chest': tb * (1 - 0.6 * u), 'hips': tb * 0.6 * u}
            for n, x in fw(3)(u).items():
                m[n] = m.get(n, 0) + x * f3
            t2x = sum(m.values())
            w3.append({n: x / t2x for n, x in m.items()})
        rows.append(r)
        tn.append(t2)
        wt.append(w3)
    for rev in (False, True):
        rr = [q[::-1] for q in rows] if rev else rows
        tt = [q[::-1] for q in tn] if rev else tn
        b.grid(rr, 'wing', lambda i, j: ((nv - j if rev else j) / nv, i / nu), lambda i, j: tt[i][j])
        for q in wt:
            W.extend(q[::-1] if rev else q)
assert len(W) == len(b.v), (len(W), len(b.v))

o = b.object(KIND, smooth=0)
o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
# normals of closed shapes point outwards; the two-sided skins keep their own
only(o)
wi = {o.data.materials.find('wing'), o.data.materials.find('eye')}
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
o.data.polygons.foreach_set('select', [q.material_index not in wi for q in o.data.polygons])
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
arm = bpy.data.armatures.new('rig')
ao = bpy.data.objects.new(KIND + '_rig', arm)
bpy.context.collection.objects.link(ao)
only(ao)
bpy.ops.object.mode_set(mode='EDIT')
for n, (a, c, p) in BONES.items():
    e = arm.edit_bones.new(n)
    e.head, e.tail = a, c
for n, (a, c, p) in BONES.items():
    if p:
        arm.edit_bones[n].parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
groups = {n: o.vertex_groups.new(name=n) for n in BONES}
for i, w in enumerate(W):
    big = sorted(((x, n) for n, x in w.items() if x > 0.004), reverse=True)[:4]
    t = sum(x for x, _ in big) or 1
    for x, n in big:
        groups[n].add([i], x / t, 'REPLACE')
bake_ao([o], 1.2 * (1 if not BABY else 0.06), 0.62, 32)
o.parent = ao
md = o.modifiers.new('rig', 'ARMATURE')
md.object = ao
export(KIND, [ao, o], anim=True)
studio(sun=(48, 0, 40), strength=4.2, sky=0.95)
wm = material('wing')      # sunlight glows through the skin
nt = wm.node_tree
tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
mx = nt.nodes.new('ShaderNodeMixShader')
mx.inputs[0].default_value = 0.45
src = nt.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_socket
nt.links.new(src, tr.inputs[0])
nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mx.inputs[1])
nt.links.new(tr.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs[0])
if not BABY:
    shoot('dragon_a', (13, -17, -3.5), (0, 0.8, 0.6), 34, (1200, 900))
    shoot('dragon_b', (3.0, -8.0, 1.5), (0, -4.7, 1.15), 46, (1200, 900))
else:
    shoot('baby_a', (0.50, -0.86, 0.34), (0, 0.03, 0.09), 50, (1200, 900))
    shoot('baby_b', (-0.62, 0.86, 0.42), (0, 0.05, 0.08), 50, (1200, 900))
