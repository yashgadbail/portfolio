# The castle in the sky: stepped terraces, a great hall with a rose window, a belfry with a golden sun wheel, on a torn-out island.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
R = random.Random(11)
reset()
b = Build()
pi = math.pi


def round_tower(x, y, z, r, h, roof, win=3, rows=2, flag=False, open_top=False, base=1.0, belt=None):
    b.push(T((x, y, z)))
    seg = 44 if r > 4 else 32
    g = lambda i, j: (lambda k: (k, k * 0.985, k * 0.96))(0.92 + 0.16 * noise.noise(Vector((x + j * 0.35, y, i * 0.9))))
    pr = [(r * 1.16 * base, -7), (r * 1.13 * base, 1.2), (r * 1.03, 2.6), (r, 3.2)] + [(r, 3.2 + (h - 3.2) * i / 8) for i in range(1, 9)]
    b.lathe(pr, seg, 'stone', tint=g)
    for q in (belt or [0.36, 0.70]):
        b.lathe([(r, h * q - 0.35), (r + 0.34, h * q - 0.15), (r + 0.34, h * q + 0.15), (r, h * q + 0.35)], seg, 'trim')
    cw = max(0.45, r * 0.12)
    d = max(0.5, r * 0.14)
    corbels(b, r, h, cw, cw * 1.9, d)
    b.lathe([(r, h), (r + d, h), (r + d, h + 0.45), (r + d * 0.92, h + 0.5), (r + d * 0.92, h + 1.5), (r + d * 1.1, h + 1.55), (r + d * 1.1, h + 1.85), (r + d * 0.5, h + 1.85), (r + d * 0.5, h + 0.4), (0.01, h + 0.4)], seg, 'stone')
    if open_top:
        merlons(b, r + d * 0.78, h + 1.8, max(0.8, r * 0.2), max(1.1, r * 0.24), 0.55)
    else:
        n = max(8, int(r * 2.4))
        for i in range(n):      # an open gallery under the roof
            a = i / n * 2 * pi
            b.push(out(a, r + d * 0.42, h + 1.85))
            b.box((0, 0, 1.2), (0.34, 0.34, 2.4), 'trim')
            b.pop()
        b.lathe([(r * 0.78, h + 0.4), (r * 0.78, h + 4.4)], seg, 'dark')
        b.lathe([(r + d * 0.9, h + 4.15), (r + d * 1.05, h + 4.2), (r + d * 1.05, h + 4.65), (r * 0.7, h + 4.65)], seg, 'trim')
        spire(b, r + d + 0.75, roof, h + 4.6, seg=seg, flag=flag, seedling=x)
        if r > 4.5:
            for i in range(4):
                a = i * pi / 2 + 0.5
                t = 0.24
                b.push(out(a, (r + d + 0.75) * (1 - t) * 0.86, h + 4.6 + roof * t * 0.72))
                window(b, r * 0.20, r * 0.42, depth=r * 0.10, frame=r * 0.045, mullions=0, sill=False)
                w, hh = r * 0.19, r * 0.50
                for s in (-1, 1):
                    p = [(0, r * 0.16, hh * 1.75), (0, -r * 0.55, hh * 1.75), (s * w * 1.25, -r * 0.55, hh * 0.85), (s * w * 1.25, r * 0.16, hh * 0.85)]
                    b.face(p if s < 0 else p[::-1], 'roof')
                    q2 = [(s * w, 0, -0.3), (s * w, -r * 0.6, -0.3), (s * w, -r * 0.6, hh * 0.95), (s * w, 0, hh * 0.95)]
                    b.face(q2[::-1] if s < 0 else q2, 'stone')
                b.face([(-w * 1.1, -0.01, hh * 0.8), (w * 1.1, -0.01, hh * 0.8), (0, -0.01, hh * 1.72)][::-1], 'stone')
                b.pop()
    for k in range(rows):
        zz = h * (0.16 + 0.58 * k / max(1, rows - 1) if rows > 1 else 0.5)
        for i in range(win):
            a = i / win * 2 * pi + k * 0.7 + x
            b.push(out(a, r - 0.06, zz))
            window(b, r * 0.24, r * 0.62, depth=0.42, frame=r * 0.05, mullions=0 if r < 5 else 1)
            b.pop()
    b.pop()


def wall(x0, y0, x1, y1, z, h, t=2.4, win=0):
    d = Vector((x1 - x0, y1 - y0))
    L = d.length
    b.push(T((x0, y0, z)) @ Rz(math.atan2(d.y, d.x)))
    n = max(2, int(L / 3))
    b.box((L / 2, 0, h / 2 - 4), (L, t, h + 8), 'stone', top=True)
    b.box((L / 2, 0, h + 0.1), (L, t + 1.0, 0.5), 'trim', bottom=True)
    for s in (-1, 1):
        b.box((L / 2, s * (t / 2 + 0.3), h + 0.75), (L, 0.45, 1.0), 'stone')
        m = int(L / 2.2)
        for i in range(m):
            b.box(((i + 0.5) * L / m, s * (t / 2 + 0.3), h + 1.8), (1.15, 0.5, 1.1), 'stone')
            b.box(((i + 0.5) * L / m, s * (t / 2 + 0.3), h + 2.42), (1.3, 0.66, 0.16), 'trim', bottom=True)
        c = int(L / 1.5)
        for i in range(c):
            b.box(((i + 0.5) * L / c, s * (t / 2 + 0.22), h - 0.55), (0.55, 0.45, 0.9), 'trim', bottom=True)
        k = int(L / 9)
        for i in range(k):
            b.box(((i + 0.5) * L / k, s * (t / 2 + 0.55), h * 0.42 - 4), (1.5, 1.4, h * 0.84 + 8), 'stone', taper=0.72)
    b.pop()


def gable_house(x, y, z, w, l, h, rot, mat='clay', body='plaster', rh=None, chimney=True, dark=True):
    """timbered house with a tiled roof"""
    rh = rh or w * 0.72
    b.push(T((x, y, z)) @ Rz(rot))
    b.box((0, 0, h * 0.18 - 2), (w + 0.3, l + 0.3, h * 0.36 + 4), 'stone')
    b.box((0, 0, h * 0.68), (w, l, h * 0.64), body, top=False)
    for s in (-1, 1):
        g = [(-w / 2, s * l / 2, h), (w / 2, s * l / 2, h), (0, s * l / 2, h + rh)]
        b.face(g if s < 0 else g[::-1], body)
        for xx in (-0.5, -0.17, 0.17, 0.5):
            b.box((xx * w, s * (l / 2 + 0.05), h * 0.68), (0.24, 0.2, h * 0.64), 'wood')
        for zz in (0.37, 0.68, 1.0):
            b.box((0, s * (l / 2 + 0.06), h * zz), (w + 0.2, 0.22, 0.26), 'wood', bottom=True)
        for q in (-1, 1):
            b.tube([(q * w * 0.5, s * (l / 2 + 0.06), h), (0, s * (l / 2 + 0.06), h + rh)], 0.15, 4, 'wood')
            b.tube([(q * w * 0.48, s * (l / 2 + 0.06), h * 0.38), (q * w * 0.18, s * (l / 2 + 0.06), h * 0.98)], 0.11, 4, 'wood')
        b.push(T((0, s * (l / 2 + 0.02), h * 0.72)) @ Rz(0 if s > 0 else pi))
        window(b, w * 0.16, h * 0.26, depth=0.2, frame=0.12, mullions=1, trim='wood')
        b.pop()
    for s in (-1, 1):
        for i in range(max(2, int(l / 2.6))):
            n = max(2, int(l / 2.6))
            b.box((s * (w / 2 + 0.05), -l / 2 + l * (i + 0.5) / n, h * 0.68), (0.2, 0.22, h * 0.64), 'wood')
        ov, th = 0.55, 0.20
        e = (s * (w / 2 + ov), h - ov * rh / (w / 2))
        rows = 9
        for i in range(rows):
            t0, t1 = i / rows, (i + 1) / rows
            P = lambda t, u: (e[0] * (1 - t), u, e[1] + (h + rh - e[1]) * t + th)
            lift = 0.09
            y0, y1 = -l / 2 - 0.6, l / 2 + 0.6
            a = [P(t0, y0), P(t0, y1), P(t1, y1), P(t1, y0)]
            a = [(q[0], q[1], q[2] + (lift if k < 2 else 0)) for k, q in enumerate(a)]
            b.face(a if s > 0 else a[::-1], mat)
            c = [(a[0][0], y0, a[0][2] - lift - 0.05), (a[1][0], y1, a[1][2] - lift - 0.05), a[1], a[0]]
            b.face(c if s > 0 else c[::-1], mat)
        for y0 in (-l / 2 - 0.6, l / 2 + 0.6):
            b.tube([(e[0], y0, e[1]), (0, y0, h + rh)], 0.16, 4, 'wood')
    b.tube([(0, -l / 2 - 0.65, h + rh + th), (0, l / 2 + 0.65, h + rh + th)], 0.2, 8, mat)
    if chimney:
        b.box((w * 0.22, l * 0.22, h + rh * 0.75), (0.9, 0.9, rh * 1.3), 'stone')
        b.box((w * 0.22, l * 0.22, h + rh * 1.42), (1.15, 1.15, 0.25), 'trim', bottom=True)
    b.pop()


# ---- terraces
def terrace(r, z, h, ang=0.0, squash=0.86):
    n = 16
    P = [(r * math.cos(a) * (1 + 0.05 * math.sin(3 * a)), r * squash * math.sin(a)) for a in [ang + i / n * 2 * pi for i in range(n)]]
    for i in range(n):
        p, q = P[i], P[(i + 1) % n]
        b.face([(*p, z - 9), (*q, z - 9), (*q, z + h), (*p, z + h)], 'stone')
        L = math.dist(p, q)
        a = math.atan2(q[1] - p[1], q[0] - p[0])
        b.push(T((p[0], p[1], z + h)) @ Rz(a))
        b.box((L / 2, 0, 0.1), (L + 0.4, 1.1, 0.4), 'trim', bottom=True)
        m = int(L / 1.0)
        for k in range(m):
            b.box(((k + 0.5) * L / m, 0, 0.75), (0.26, 0.26, 1.0), 'trim')
        b.box((L / 2, 0, 1.32), (L + 0.3, 0.6, 0.24), 'trim', bottom=True)
        b.box((0, 0, 0.9), (0.9, 0.9, 1.6), 'trim')
        for k in range(max(1, int(L / 7))):   # blind arches lighten the wall
            c = max(1, int(L / 7))
            b.push(T(((k + 0.5) * L / c, -0.02, -h - 1)) @ Rz(pi))
            window(b, 2.6, h * 0.85, depth=0.5, frame=0.4, mullions=0, sill=False, glass='dark' if (i + k) % 3 else 'glass')
            b.pop()
        b.pop()
    b.face([(*p, z + h) for p in P], 'slate')


terrace(47, 0, 9)
terrace(33, 9, 8, 0.2, 0.9)
# ---- great hall, looking to -y (towards the valley)
HZ = 17
b.push(T((0, 2, HZ)))
W, L, H, RH = 20, 34, 26, 19
b.box((0, 0, H / 2), (W, L, H), 'stone', top=False)
for s in (-1, 1):
    g = [(-W / 2, s * L / 2, H), (W / 2, s * L / 2, H), (0, s * L / 2, H + RH)]
    b.face(g if s < 0 else g[::-1], 'stone')
rows = 16
for s in (-1, 1):
    for i in range(rows):
        t0, t1 = i / rows, (i + 1) / rows
        a = [(s * (W / 2 + 1.1) * (1 - t0), -L / 2 - 0.4, H - 1.6 + (RH + 2) * t0 + 0.32), (s * (W / 2 + 1.1) * (1 - t0), L / 2 + 0.4, H - 1.6 + (RH + 2) * t0 + 0.32),
             (s * (W / 2 + 1.1) * (1 - t1), L / 2 + 0.4, H - 1.6 + (RH + 2) * t1 + 0.16), (s * (W / 2 + 1.1) * (1 - t1), -L / 2 - 0.4, H - 1.6 + (RH + 2) * t1 + 0.16)]
        b.face(a if s > 0 else a[::-1], 'roof')
        c = [(a[0][0], a[0][1], a[0][2] - 0.4), (a[1][0], a[1][1], a[1][2] - 0.4), a[1], a[0]]
        b.face(c if s > 0 else c[::-1], 'roof')
    for i in range(5):      # tall side windows between buttresses with pinnacles
        y = -L / 2 + L * (i + 0.5) / 5
        b.push(T((s * W / 2, y, 6)) @ Rz(-s * pi / 2))
        window(b, 3.0, 15, depth=0.6, frame=0.45, mullions=2)
        b.pop()
    for i in range(6):
        y = -L / 2 + L * i / 5
        b.box((s * (W / 2 + 1.1), y, H * 0.42), (2.2, 1.5, H * 0.84), 'stone', taper=0.8)
        b.box((s * (W / 2 + 0.9), y, H * 0.84 + 0.2), (2.1, 1.6, 0.5), 'trim', bottom=True)
        b.push(T((s * (W / 2 + 0.95), y, H * 0.86)))
        b.box((0, 0, 1.4), (1.1, 1.1, 2.8), 'trim')
        spire(b, 0.95, 4.2, 2.8, seg=8, rows=7, mat='trim', finial=0.7)
        b.pop()
# front: portal, rose window, gable crest
b.push(T((0, -L / 2, 0)) @ Rz(pi))
window(b, 6.0, 9.5, depth=1.5, frame=1.1, mullions=0, sill=False, glass='wood')
for k in range(3):
    b.push(T((0, 0.25 * k, 0)))
    window(b, 6.0 + k * 0.9, 9.5 + k * 0.6, depth=1.7 - 0.45 * k, frame=0.35, mullions=0, sill=False, glass='dark' if k else 'wood')
    b.pop()
b.push(T((0, 0.05, 18.2)) @ Rx(-pi / 2))
RR = 5.0
b.face([(RR * math.cos(a), RR * math.sin(a), 0.05) for a in [i / 40 * 2 * pi for i in range(40)]], 'glass')
b.lathe([(RR * 0.97, 0.0), (RR * 0.97, 0.7), (RR * 1.08, 0.9), (RR * 1.22, 0.7), (RR * 1.22, 0.0)], 48, 'trim')
b.lathe([(RR * 0.26, 0.0), (RR * 0.26, 0.45), (RR * 0.33, 0.45), (RR * 0.33, 0.0)], 24, 'trim')
b.lathe([(RR * 0.62, 0.0), (RR * 0.62, 0.35), (RR * 0.66, 0.35), (RR * 0.66, 0.0)], 40, 'trim')
for i in range(12):
    a = i / 12 * 2 * pi
    b.push(Rz(a))
    b.box((RR * 0.64, 0, 0.22), (RR * 0.68, 0.2, 0.44), 'trim')
    b.push(T((RR * 0.80, 0, 0)) @ Rz(0))
    b.pop()
    b.pop()
for i in range(12):
    a = (i + 0.5) / 12 * 2 * pi
    b.push(T((RR * 0.80 * math.cos(a), RR * 0.80 * math.sin(a), 0)))
    b.lathe([(0.62, 0), (0.62, 0.35), (0.78, 0.35), (0.78, 0)], 12, 'trim')
    b.pop()
b.pop()
for i in range(7):
    b.push(T((-7.2 + 2.4 * i, 0, 11.2)))
    window(b, 1.0, 2.6, depth=0.4, frame=0.2, mullions=0, sill=False)
    b.pop()
b.box((0, 0.3, 10.9), (W, 0.9, 0.4), 'trim', bottom=True)
b.box((0, 0.3, 24.2), (W * 0.95, 0.9, 0.4), 'trim', bottom=True)
for s in (-1, 1):
    b.tube([(s * (W / 2 + 0.8), 0.2, H - 1.0), (0, 0.2, H + RH + 0.7)], 0.55, 6, 'trim')
    for i in range(1, 9):
        t = i / 9
        b.push(T((s * (W / 2 + 0.8) * (1 - t), 0.2, H - 0.6 + (RH + 1.7) * t)))
        b.lathe([(0.12, 0), (0.42, 0.5), (0.30, 0.9), (0.01, 1.3)], 6, 'trim')
        b.pop()
b.pop()
b.pop()
for s in (-1, 1):
    round_tower(s * 11.5, -16.5, HZ, 3.3, 33, 17, win=4, rows=3, flag=True)
# stairs to the portal
for i in range(20):
    b.box((0, -21.0 - i * 0.7, HZ - 0.4 - i * 0.42), (11 + i * 0.12, 0.9, 1.0), 'trim')

# ---- belfry with a turning golden sun wheel (exported on its own)
b.push(T((-4, 27, HZ)))
S = 6.8
for a in range(4):
    b.push(Rz(a * pi / 2))
    b.face([(S, -S, -8), (S, S, -8), (S, S, 62), (S, -S, 62)], 'stone')
    for k in range(3):
        b.push(T((S, 0, 8 + 15 * k)) @ Rz(-pi / 2))
        window(b, 2.4, 8, depth=0.6, frame=0.45, mullions=1)
        b.pop()
    for y in (-2.9, 2.9):
        b.push(T((S, y, 51)) @ Rz(-pi / 2))
        window(b, 2.9, 9.0, depth=0.8, frame=0.5, mullions=1, glass='dark')
        b.pop()
    for z in (5, 21, 36, 49, 62):
        b.box((S + 0.25, 0, z), (0.7, 2 * S + 1, 0.55), 'trim', bottom=True)
    b.box((S, S, 30), (2.6, 2.6, 76), 'stone')
    b.push(T((S, S, 68)))
    b.lathe([(1.7, -1), (1.9, -0.4), (1.45, 0), (1.45, 4.5), (1.8, 4.8), (1.8, 5.2)], 8, 'trim')
    spire(b, 2.1, 9, 5.2, seg=16, finial=1.1)
    b.pop()
    for i in range(5):
        b.box((S + 0.2, -S + 1.8 + i * (2 * S - 3.6) / 4, 64), (0.8, 1.2, 1.6), 'stone')
    b.pop()
b.face([(-S, -S, 62), (S, -S, 62), (S, S, 62), (-S, S, 62)], 'slate')
b.push(Rz(pi / 8))
b.lathe([(6.4, 62), (6.4, 72), (6.9, 72.4), (6.9, 73)], 8, 'stone')
b.pop()
for i in range(8):
    b.push(out(i * pi / 4 + 0, 5.95, 63.5))
    window(b, 2.2, 7, depth=0.5, frame=0.35, mullions=1)
    b.pop()
b.push(Rz(pi / 8))
spire(b, 7.6, 44, 73, seg=8, rows=34, bell=0.22, finial=1.0)
b.pop()
b.pop()

# ---- round towers of the inner ring
for x, y, z, r, h, rf, fl in [(-20, 12, 14, 5.4, 44, 25, True), (19, 16, 14, 6.2, 55, 28, True), (24, -8, 9, 4.6, 34, 20, False), (-25, -9, 9, 4.8, 30, 19, False), (12, 33, 12, 4.4, 40, 21, True), (-22, 31, 9, 4.6, 32, 19, False), (31, 27, 4, 4.0, 30, 17, True)]:
    round_tower(x, y, z, r, h, rf, win=5, rows=4, flag=fl)
# a bridge in the sky between two towers
b.push(T((-15.5, 14, 48)) @ Rz(math.atan2(2, 30)))
for i in range(12):
    x0, x1 = i * 2.4, (i + 1) * 2.4
    f = lambda x: 1.6 * math.sin(pi * x / 28.8)
    for s in (-1.5, 1.5):
        b.box(((x0 + x1) / 2, s, f((x0 + x1) / 2) + 1.0), (2.45, 0.35, 1.2), 'trim')
    b.box(((x0 + x1) / 2, 0, f((x0 + x1) / 2)), (2.5, 3.2, 0.8), 'stone', bottom=True)
b.pop()

# ---- curtain wall, towers, gatehouse
N = 11
P = [(61 * math.cos(a), 52 * math.sin(a)) for a in [-pi / 2 + (i + 0.5) / N * 2 * pi for i in range(N)]]
for i in range(N):
    p, q = P[i], P[(i + 1) % N]
    if i == N - 1:
        continue
    wall(*p, *q, 0, 12)
for i, p in enumerate(P):
    round_tower(*p, 0, 4.6 + 0.9 * (i % 2), 19 + 4 * ((i * 7) % 3), 13 + 2 * (i % 3), win=4, rows=2, flag=i % 2 == 0, open_top=i in (3, 8))
g0, g1 = P[-1], P[0]
wall(*g0, -7, g0[1] - 1, 0, 12)
wall(7, g1[1] - 1, *g1, 0, 12)
for s in (-1, 1):
    round_tower(s * 7.5, g0[1] - 2, 0, 4.4, 25, 15, win=3, rows=3, flag=True)
b.box((0, g0[1] - 1, 15.5), (11, 6, 9), 'stone')
b.push(T((0, g0[1] - 4.0, 0)) @ Rz(pi))
window(b, 6.2, 10.6, depth=1.2, frame=0.9, mullions=0, sill=False, glass='wood')
for k in range(3):
    b.push(T((-3 + 3 * k, 0, 13.6)))
    window(b, 1.3, 3.6, depth=0.4, frame=0.25, mullions=0)
    b.pop()
b.pop()
# ---- houses between the walls
R.seed(5)
for i in range(17):
    a = -pi / 2 + 0.33 + (2 * pi - 0.66) * i / 16
    r = R.uniform(0.86, 0.93)
    gable_house(54 * r * math.cos(a), 45 * r * math.sin(a), 0, R.uniform(5, 6.6), R.uniform(6.5, 9), R.uniform(5, 7.5), a + pi / 2 + R.uniform(-0.2, 0.2), mat='clay')
castle = b.object('castle', smooth=36)

# ---- the sun wheel above the belfry
g = Build()
for r, t in ((9.0, 0.34), (7.2, 0.22)):
    g.tube([(r * math.cos(a), 0, r * math.sin(a)) for a in [i / 72 * 2 * pi for i in range(73)]], t, 10, 'gold')
for i in range(24):
    a = i / 24 * 2 * pi
    r1 = 12.6 if i % 2 == 0 else 10.9
    p = lambda r, da: (r * math.cos(a + da), 0, r * math.sin(a + da))
    w = 0.075
    for s in (-1, 1):
        m = Vector(p(9.6, 0)) + Vector((0, s * 0.42, 0))
        for q in (-1, 1):
            tri = [p(9.2, q * w), p(r1, 0), tuple(m)]
            g.face(tri if s * q > 0 else tri[::-1], 'gold')
for i in range(12):
    a = i / 12 * 2 * pi
    g.tube([(1.5 * math.cos(a), 0, 1.5 * math.sin(a)), (7.2 * math.cos(a), 0, 7.2 * math.sin(a))], 0.11, 6, 'gold')
g.lathe([(0.01, -1.7), (0.9, -1.45), (1.5, -0.8), (1.7, 0), (1.5, 0.8), (0.9, 1.45), (0.01, 1.7)], 24, 'glass')
wheel = g.object('sunwheel', smooth=30)
wheel.location = (-4, 27, HZ + 73 + 44 + 14)

# ---- the island: grassy rim, then a torn root of rock that runs out in long teeth
def island(name, rad, depth, seg, rings, seed, dome=3.0, teeth=1.0):
    v, f, c = [], [], []
    off = Vector((seed * 17.3, seed * 5.1, seed))
    rim = lambda a: rad * (1 + 0.13 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 0)) + off) + 0.06 * noise.noise(Vector((math.cos(a) * 4, math.sin(a) * 4, 3)) + off))
    top = max(10, rings // 5)
    for i in range(top + 1):
        t = i / top
        for j in range(seg):
            a = j / seg * 2 * pi
            r = rim(a) * t
            p = Vector((r * math.cos(a), r * 0.9 * math.sin(a), 0))
            z = -0.6 + dome * noise.noise(p * 0.03 + off) * (t > 0.5) - 4.2 * max(0, t - 0.88) / 0.12
            v.append((p.x, p.y, z))
    for i in range(1, rings + 1):
        t = i / rings
        for j in range(seg):
            a = j / seg * 2 * pi
            u = Vector((math.cos(a), math.sin(a), 0))
            tooth = (0.5 + 0.5 * noise.noise(Vector((u.x * 2.6, u.y * 2.6, 0)) + off)) * 0.55 + (0.5 + 0.5 * noise.noise(Vector((u.x * 7, u.y * 7, 9)) + off)) * 0.45
            prof = (1 - t ** 1.25) ** 0.72
            r = rim(a) * prof
            z = -4.8 - depth * t * (0.72 + 0.55 * tooth * teeth)
            p = Vector((r * u.x, r * 0.9 * u.y, z))
            q = Vector((p.x * 0.055, p.y * 0.055, p.z * 0.016)) + off
            crag = 1 - 2 * abs(noise.noise(q))
            crag2 = 1 - 2 * abs(noise.noise(q * 2.7 + Vector((4, 1, 0))))
            fine = noise.fractal(Vector((p.x * 0.22, p.y * 0.22, p.z * 0.07)) + off, 1.0, 2.1, 4)
            ledge = 0.5 - abs((p.z * 0.085 + 1.2 * noise.noise(p * 0.02 + off)) % 1 - 0.5)
            w = min(1, t * 6) * rad / 90
            p += u * (crag * 9.5 + crag2 * 4.2 + fine * 2.6 + ledge * 5.0 - 6) * w * (1 - 0.35 * t)
            p.z += (noise.noise(Vector((p.x * 0.09, p.y * 0.09, 2)) + off) * 16 * t) * rad / 90 * teeth
            v.append(tuple(p))
    n = top + rings
    for i in range(n):
        for j in range(seg):
            a, k = i * seg + j, i * seg + (j + 1) % seg
            f.append((a, a + seg, k + seg, k))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.materials.append(material('grass'))
    me.materials.append(material('rock'))
    me.polygons.foreach_set('material_index', [0 if i < (top) * seg else 1 for i in range(len(f))])
    lay = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if p.material_index == 0:
                lay.data[li].uv = (co.x, co.y)
            else:
                a = math.atan2(p.center.y, p.center.x)
                lay.data[li].uv = (a * rad * 0.8 + (co - p.center).dot(Vector((-math.sin(a), math.cos(a), 0))), co.z)
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.ones(len(v) * 4, dtype=np.float32))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    only(o)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(42))
    return o


isl = island('island', 84, 96, 560, 210, 1)
small = [island(f'islet{i}', r, d, 120, 46, 3 + i, dome=1.0) for i, (r, d) in enumerate([(13, 19), (8, 13), (5, 9)])]
for o, p in zip(small, [(-104, -28, -22), (98, 34, -34), (92, -40, -12)]):
    o.location = p


def weather(p, n, col, ao):
    """rain streaks, moss on ledges and damp feet, so that no wall is one flat colour"""
    k = np.array([noise.noise(Vector((float(q[0]) * 0.16, float(q[1]) * 0.16, float(q[2]) * 0.035))) for q in p])[:, None]
    f = np.array([noise.noise(Vector((float(q[0]) * 0.05, float(q[1]) * 0.05, float(q[2]) * 0.05 + 9))) for q in p])[:, None]
    warm = np.array([1.06, 1.0, 0.90]) * (0.5 + 0.5 * f) + np.array([0.94, 0.98, 1.04]) * (0.5 - 0.5 * f)
    c = col * warm * (1 + 0.24 * k)
    moss = np.clip((n[:, 2:3] - 0.35) * 1.6, 0, 1) * np.clip(0.55 - ao[:, None], 0, 1) * 1.6
    return np.clip(c * (1 - moss) + np.array([0.22, 0.30, 0.10]) * moss, 0, 1.6)


bake_ao([castle], 14, 0.85, 40, weather)
bake_ao([isl] + small, 30, 0.9, 32, lambda p, n, c, ao: c)
bake_ao([wheel], 2, 0.3, 16)
export('castle', [castle, wheel])
export('island', [isl] + small)
studio(sun=(52, 0, 35), strength=4.2, sky=0.9)
shoot('castle_a', (150, -330, -10), (0, 5, 22), 48, (1400, 1050))
shoot('castle_b', (-48, -128, 40), (0, 0, 42), 34, (1400, 1050))
