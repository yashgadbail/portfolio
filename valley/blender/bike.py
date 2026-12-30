# A touring bicycle down to spokes, chain and stitching. Forward is -y.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
pi = math.pi
R = random.Random(2)
TILE.update({'leather': 0.35, 'wood': 0.8})
PLAIN.update({'lacquer': ((0.80, 0.70, 0.50), 0.22, 0), 'brass': ((0.90, 0.58, 0.22), 0.26, 1), 'chrome': ((0.75, 0.76, 0.78), 0.16, 1), 'rubber': ((0.018, 0.017, 0.017), 0.75, 0), 'lamp': ((1, 0.85, 0.55), 0.1, 0), 'red': ((0.55, 0.012, 0.010), 0.15, 0),
              'linen': ((0.80, 0.72, 0.58), 0.9, 0), 'trouser': ((0.055, 0.075, 0.10), 0.92, 0), 'boot': ((0.12, 0.052, 0.022), 0.5, 0), 'glove': ((0.17, 0.075, 0.032), 0.55, 0), 'skin': ((0.62, 0.33, 0.21), 0.5, 0), 'hair': ((0.10, 0.028, 0.010), 0.45, 0),
              'felt': ((0.030, 0.040, 0.135), 0.95, 0), 'vest': ((0.17, 0.060, 0.030), 0.7, 0), 'scarf': ((0.80, 0.36, 0.035), 0.95, 0), 'blanket': ((0.42, 0.055, 0.040), 0.95, 0)})
reset()
lerp = lambda a, b, t: Vector(a).lerp(Vector(b), t)


def bez(P, n):
    P = [Vector(p) for p in P]
    r = []
    for i in range(n + 1):
        t, Q = i / n, P
        while len(Q) > 1:
            Q = [Q[k].lerp(Q[k + 1], t) for k in range(len(Q) - 1)]
        r.append(Q[0])
    return r


# ================= bicycle
RAX, FAX, BB, RAD = Vector((0, 0.53, 0.34)), Vector((0, -0.56, 0.34)), Vector((0, 0.09, 0.29)), 0.34
HT0, HT1 = Vector((0, -0.375, 0.62)), Vector((0, -0.325, 0.80))      # steering head
SEAT = Vector((0, 0.27, 0.80))


def wheel(name):
    b = Build()
    circ = lambda r, n=96, x=0: [(x, r * math.cos(i / n * 2 * pi), r * math.sin(i / n * 2 * pi)) for i in range(n + 1)]
    b.tube(circ(RAD - 0.019), 0.019, 14, 'rubber')
    for i in range(120):        # tread
        a = i / 120 * 2 * pi
        b.push(Rx(a) @ T((0, 0, RAD - 0.001)))
        for x in (-0.008, 0.008):
            b.box((x, 0.004 if x > 0 else -0.004, 0), (0.010, 0.008, 0.004), 'rubber')
        b.pop()
    b.tube(circ(RAD - 0.019), 0.0192, 14, 'rubber', tint=(1, 1, 1))
    for x, r in ((0.013, RAD - 0.040), (-0.013, RAD - 0.040)):
        b.tube(circ(r, 96, x), 0.0052, 8, 'chrome')
    b.tube(circ(RAD - 0.044), 0.0085, 8, 'chrome')
    for i in range(36):
        s = 1 if i % 2 else -1
        a = i / 36 * 2 * pi
        h = a + (0.55 if (i // 2) % 2 else -0.55)
        b.tube([(s * 0.026, 0.022 * math.cos(h), 0.022 * math.sin(h)), (0, (RAD - 0.046) * math.cos(a), (RAD - 0.046) * math.sin(a))], 0.0011, 5, 'chrome')
    b.push(Ry(pi / 2))
    b.lathe([(0.004, -0.055), (0.010, -0.052), (0.010, -0.034), (0.026, -0.030), (0.026, -0.024), (0.014, -0.020), (0.014, 0.020), (0.026, 0.024), (0.026, 0.030), (0.010, 0.034), (0.010, 0.052), (0.004, 0.055)], 24, 'chrome')
    b.pop()
    return b.object(name, 40)


wr, wf = wheel('wheelR'), wheel('wheelF')
b = Build()
P = bez([HT0 + Vector((0, 0.02, 0.02)), (0, -0.16, 0.36), (0, 0.02, 0.30), BB], 26)          # swan-neck down tube
b.tube(P, 0.0175, 18, 'lacquer')
P = bez([HT1 + Vector((0, 0.02, -0.03)), (0, -0.10, 0.60), (0, 0.10, 0.52), lerp(BB, SEAT, 0.42)], 26)
b.tube(P, 0.0145, 18, 'lacquer')
b.tube([BB, SEAT], 0.0160, 18, 'lacquer')
b.tube([lerp(BB, SEAT, 0.93), SEAT + (SEAT - BB).normalized() * 0.11], 0.0125, 14, 'chrome')
b.tube([HT0 - (HT1 - HT0) * 0.12, HT1 + (HT1 - HT0) * 0.08], 0.0215, 20, 'lacquer')
for t in (-0.10, 1.05):
    q = lerp(HT0, HT1, t)
    b.tube([q - (HT1 - HT0) * 0.03, q + (HT1 - HT0) * 0.05], 0.0255, 20, 'brass')
for s in (-1, 1):
    b.tube(bez([BB + Vector((s * 0.022, 0.015, 0)), BB + Vector((s * 0.050, 0.15, 0.01)), RAX + Vector((s * 0.062, -0.10, 0)), RAX + Vector((s * 0.062, 0, 0))], 14), 0.0095, 12, 'lacquer')
    b.tube(bez([lerp(BB, SEAT, 0.88) + Vector((s * 0.010, 0, 0)), lerp(BB, SEAT, 0.8) + Vector((s * 0.055, 0.05, 0)), RAX + Vector((s * 0.062, -0.02, 0.10)), RAX + Vector((s * 0.062, 0, 0))], 14), 0.0080, 12, 'lacquer')
    b.push(T(RAX + Vector((s * 0.062, 0, 0))) @ Ry(pi / 2))
    b.lathe([(0.001, -0.008), (0.017, -0.008), (0.017, 0.008), (0.001, 0.008)], 18, 'brass')
    b.pop()
    b.tube([RAX + Vector((s * 0.068, 0.01, 0.01)), (s * 0.070, 0.62, 0.735)], 0.0045, 8, 'chrome')
    b.tube([(s * 0.066, 0.31, 0.735), (s * 0.075, 0.80, 0.735)], 0.0055, 8, 'chrome')
b.push(T(BB) @ Ry(pi / 2))
b.lathe([(0.001, -0.042), (0.021, -0.042), (0.024, -0.036), (0.024, 0.036), (0.021, 0.042), (0.001, 0.042)], 24, 'lacquer')
b.pop()
for y in (0.31, 0.40, 0.49, 0.58, 0.67, 0.76, 0.80):
    b.tube([(-0.07, y, 0.735), (0.07, y, 0.735)], 0.0045, 8, 'chrome')
b.box((0, 0.60, 0.745), (0.17, 0.40, 0.012), 'wood', bottom=True)


def fender(c, a0, a1, mat='lacquer'):
    rows = []
    for i in range(41):
        a = a0 + (a1 - a0) * i / 40
        rows.append([c + Vector((0.031 * math.sin(q), (RAD + 0.018 + 0.012 * math.cos(q)) * math.cos(a), (RAD + 0.018 + 0.012 * math.cos(q)) * math.sin(a))) for q in [(-1 + 2 * k / 8) * 1.45 for k in range(9)]])
    b.grid(rows, mat, lambda i, j: (i, j))
    b.grid([[c + (p - c) * 0.992 for p in r[::-1]] for r in rows], mat, lambda i, j: (i, j))


fender(RAX, -0.45, 2.55)
# a coat guard of cords over the back wheel
for s in (-1, 1):
    for i in range(13):
        a = 0.15 + 2.1 * i / 12
        b.tube([RAX + Vector((s * 0.050, 0.03 * math.cos(a), 0.03 * math.sin(a))), RAX + Vector((s * 0.030, (RAD + 0.014) * math.cos(a), (RAD + 0.014) * math.sin(a)))], 0.0011, 4, 'linen')
# chain and its case edge
cr, rr = 0.092, 0.038
top = [BB + Vector((0.048, cr * math.cos(a), cr * math.sin(a))) for a in [pi / 2 + i / 24 * pi for i in range(25)]]
bot = [RAX + Vector((0.048, rr * math.cos(a), rr * math.sin(a))) for a in [-pi / 2 + i / 14 * pi for i in range(15)]]
loop = top + bot + [top[0]]
L = [0]
for p, q in zip(loop, loop[1:]):
    L.append(L[-1] + (q - p).length)
n = int(L[-1] / 0.0127)
for i in range(n):
    d = (i + 0.5) / n * L[-1]
    k = next(j for j in range(len(L) - 1) if d <= L[j + 1])
    p = loop[k].lerp(loop[k + 1], (d - L[k]) / (L[k + 1] - L[k] + 1e-9))
    e = (loop[k + 1] - loop[k]).normalized()
    b.push(T(p) @ Rx(math.atan2(e.z, e.y)))
    for x in ((-0.0035, 0.0035) if i % 2 else (-0.0022, 0.0022)):
        b.box((x, 0, 0), (0.0014, 0.0135, 0.0075), 'iron', bottom=True)
    b.pop()
b.push(T(RAX + Vector((0.048, 0, 0))) @ Ry(pi / 2))
b.lathe([(0.001, -0.002), (0.037, -0.002), (0.037, 0.002), (0.001, 0.002)], 18, 'iron')
b.pop()
# saddle with coil springs
SD = SEAT + (SEAT - BB).normalized() * 0.135
rows = []
for i in range(23):
    u = i / 22
    w = 0.017 + 0.080 * (max(0, (u - 0.28) / 0.72) ** 1.3)
    if u > 0.93:
        w *= math.sqrt(max(0.02, 1 - ((u - 0.93) / 0.07) ** 2 * 0.75))
    y = -0.145 + 0.275 * u
    crown = 0.012 * math.sin(pi * u) * -1 + 0.018 * u * u
    rows.append([SD + Vector((w * math.sin(q), y, crown + 0.035 * math.cos(q) * (0.75 + 0.35 * (1 - u)))) for q in [(-1 + 2 * k / 12) * 1.75 for k in range(13)]])
b.grid(rows, 'leather', lambda i, j: (i * 0.0125, j * 0.014))
for k in range(9):
    b.push(T(rows[21][2 + k] * 0.985 + rows[20][2 + k] * 0.015))
    b.lathe([(0.0055, -0.001), (0.0045, 0.003), (0.0001, 0.0045)], 10, 'brass')
    b.pop()
for s in (-1, 1):
    b.tube([SD + Vector((s * 0.058 + 0.017 * math.cos(a), 0.085 + 0.017 * math.sin(a), -0.075 + 0.068 * a / (10 * pi))) for a in [i / 80 * 10 * pi for i in range(81)]], 0.0026, 6, 'chrome')
    b.tube(bez([SD + Vector((s * 0.010, -0.12, 0.0)), SD + Vector((s * 0.022, -0.02, -0.075)), SD + Vector((s * 0.055, 0.085, -0.078))], 12), 0.0036, 7, 'chrome')
b.tube([SD + Vector((-0.06, 0.085, -0.078)), SD + Vector((0.06, 0.085, -0.078))], 0.0045, 7, 'chrome')
# leather bags with flaps, straps and buckles
for s in (-1, 1):
    c = Vector((s * 0.135, 0.60, 0.595))
    X, Y, Zz = 0.105, 0.30, 0.255
    rows = []
    for i in range(15):        # soft box
        v = i / 14
        z = -Zz / 2 + Zz * v
        bulge = 1 + 0.10 * math.sin(pi * v)
        r = []
        for j in range(49):
            a = j / 48 * 2 * pi
            ca, sa = math.cos(a), math.sin(a)
            k = 1 / (abs(ca) ** 7 + abs(sa) ** 7) ** (1 / 7)
            r.append(c + Vector((X / 2 * ca * k * bulge * (1 + 0.03 * noise.noise(Vector((a * 2, v * 4, s)))), Y / 2 * sa * k * (0.97 + 0.03 * bulge), z)))
        rows.append(r)
    b.grid(rows, 'leather', lambda i, j: (j / 48 * 0.8, i / 14 * 0.255))
    b.face([p for p in rows[0][:-1]][::-1], 'leather')
    b.face([p for p in rows[-1][:-1]], 'leather')
    fl = [[c + Vector(((X / 2 + 0.012) * (math.sin(q) if q < pi / 2 else 1) * s * (1 if True else 0) + (0.004 * s if q >= pi / 2 else 0), yy * (1 - 0.0 * q), Zz / 2 + 0.012 + (0.012 * math.cos(q) if q < pi / 2 else -(q - pi / 2) * 0.085))) for yy in [(-0.5 + k / 12) * (Y + 0.022) for k in range(13)]] for q in [-pi / 2 + i / 18 * 1.75 * pi * 0.86 for i in range(19)]]
    b.grid(fl, 'leather', lambda i, j: (j * 0.026, i * 0.012), tint=(0.86, 0.82, 0.80))
    b.grid([r[::-1] for r in fl], 'leather', lambda i, j: (j * 0.026, i * 0.012), tint=(0.86, 0.82, 0.80))
    for y in (-0.082, 0.082):
        st = [c + Vector((s * (X / 2 + 0.020 + 0.006 * math.sin(pi * v)), y, Zz / 2 + 0.010 - 0.20 * v)) for v in [i / 10 for i in range(11)]]
        b.grid([[p + Vector((0, -0.013, 0)), p + Vector((s * 0.003, 0, 0)), p + Vector((0, 0.013, 0))] for p in st], 'leather', lambda i, j: (j * 0.013, i * 0.02), tint=(0.42, 0.36, 0.34))
        b.grid([[p + Vector((0, 0.013, 0)), p + Vector((s * 0.003, 0, 0)), p + Vector((0, -0.013, 0))] for p in st], 'leather', lambda i, j: (j * 0.013, i * 0.02), tint=(0.42, 0.36, 0.34))
        q = c + Vector((s * (X / 2 + 0.031), y, 0.0))
        ring = [q + Vector((0, yy, zz)) for yy, zz in ((-0.018, -0.015), (0.018, -0.015), (0.018, 0.015), (-0.018, 0.015), (-0.018, -0.015))]
        b.tube(ring, 0.0028, 7, 'brass')
        b.tube([q + Vector((0, 0, -0.015)), q + Vector((0, 0, 0.014))], 0.002, 6, 'brass')
# a folded blanket on the rack is the little dragon's seat
rows = []
for i in range(25):
    a = i / 24 * 2 * pi
    ca, sa = math.cos(a), math.sin(a)
    k = 1 / (abs(ca) ** 5 + abs(sa) ** 5) ** 0.2
    rows.append([Vector((0.105 * ca * k * (1 + 0.02 * math.sin(y * 60)), 0.60 + y, 0.778 + 0.027 * sa * k)) for y in [-0.17 + q / 14 * 0.34 for q in range(15)]])
b.grid(rows, 'blanket', lambda i, j: (i, j), tint=lambda i, j: (1, 1, 1) if j not in (2, 3, 11, 12) else (1.9, 7.5, 5.5))
for e in (0, 14):
    b.face([r[e] for r in rows[:-1]], 'blanket')
# rear lamp
b.push(T((0, 0.905, 0.565)) @ Rx(-pi / 2))
b.lathe([(0.001, -0.02), (0.022, -0.018), (0.026, 0.0), (0.024, 0.006)], 20, 'brass')
b.lathe([(0.022, 0.005), (0.018, 0.015), (0.001, 0.020)], 20, 'red')
b.pop()
frame = b.object('frame', 40)

# steering part, origin on the steering axis
b = Build()
ax = (HT1 - HT0).normalized()
crown = HT0 - ax * 0.035
for s in (-1, 1):
    b.tube(bez([crown + Vector((s * 0.018, 0, 0.0)), crown + Vector((s * 0.050, 0.0, -0.03)), lerp(crown, FAX, 0.55) + Vector((s * 0.050, 0.035, 0)), FAX + Vector((s * 0.050, 0.0, 0))], 18), [0.0125 - 0.0045 * i / 18 for i in range(19)], 12, 'lacquer')
b.tube([crown + Vector((-0.045, 0, -0.012)), crown + Vector((0.045, 0, -0.012))], 0.014, 14, 'brass', cap=True)
st = HT1 + ax * 0.10
b.tube([HT1, st], 0.0115, 14, 'chrome')
b.tube(bez([st - ax * 0.02, st + Vector((0, -0.02, 0.03)), st + Vector((0, -0.05, 0.035))], 8), 0.012, 14, 'chrome')
C = st + Vector((0, -0.05, 0.035))
GR = {}
for s in (-1, 1):
    P = bez([C, C + Vector((s * 0.12, 0.0, 0.0)), C + Vector((s * 0.17, -0.15, 0.205)), C + Vector((s * 0.25, 0.02, 0.145)), C + Vector((s * 0.355, 0.155, 0.120))], 40)
    b.tube(P, 0.0110, 14, 'chrome')
    b.tube(P[29:], [0.0155 + 0.0012 * math.sin(i * 2.1) for i in range(12)], 14, 'leather', cap=True)
    b.tube([P[40], P[40] + (P[40] - P[39]) * 0.4], 0.0175, 14, 'brass', cap=True)
    GR[s] = P[35]
    b.tube(bez([P[25] + Vector((0, 0, -0.012)), P[30] + Vector((s * 0.012, 0, -0.045)), P[37] + Vector((s * 0.006, 0, -0.040))], 12), 0.0045, 8, 'chrome')
    b.tube(bez([P[25] + Vector((0, -0.01, 0)), P[22] + Vector((0, -0.10, 0.03)), C + Vector((s * 0.05, -0.12, -0.03)), crown + Vector((s * 0.01, -0.03, 0.05))], 20), 0.0026, 7, 'rubber')
b.push(T(lerp(C, GR[1], 0.35) + Vector((0.02, -0.03, 0.055))))           # bell
b.lathe([(0.022, 0), (0.023, 0.006), (0.019, 0.016), (0.010, 0.022), (0.004, 0.024), (0.004, 0.028), (0.0001, 0.029)], 22, 'brass')
b.pop()
b.push(T(HT1 + Vector((0, -0.085, 0.02))) @ Rx(pi / 2))                  # lantern
b.lathe([(0.001, -0.052), (0.020, -0.050), (0.034, -0.030), (0.043, 0.0), (0.043, 0.028), (0.047, 0.030), (0.047, 0.036), (0.041, 0.036)], 28, 'brass')
b.lathe([(0.041, 0.033), (0.030, 0.041), (0.001, 0.046)], 28, 'lamp')
b.pop()
b.tube([HT1, HT1 + Vector((0, -0.05, 0.02))], 0.008, 8, 'brass')
fc = FAX
rows = []
for i in range(31):
    a = 0.75 + (pi * 1.08 - 0.75) * i / 30 + 0.12
    rows.append([fc + Vector((0.031 * math.sin(q), (RAD + 0.018 + 0.012 * math.cos(q)) * math.cos(a), (RAD + 0.018 + 0.012 * math.cos(q)) * math.sin(a))) for q in [(-1 + 2 * k / 8) * 1.45 for k in range(9)]])
b.grid(rows, 'lacquer', lambda i, j: (i, j))
b.grid([[fc + (p - fc) * 0.992 for p in r[::-1]] for r in rows], 'lacquer', lambda i, j: (i, j))
# wicker basket in front
bc = HT1 + Vector((0, -0.245, -0.02))
sq = lambda a, w, d, k=5: (w * math.cos(a) / (abs(math.cos(a)) ** k + abs(math.sin(a)) ** k) ** (1 / k), d * math.sin(a) / (abs(math.cos(a)) ** k + abs(math.sin(a)) ** k) ** (1 / k))
for i in range(17):
    v = i / 16
    b.tube([bc + Vector((*[q * (0.84 + 0.16 * v) + 0.0032 * math.cos(j * pi + i * pi) * q / 0.12 for q in sq(j / 64 * 2 * pi, 0.165, 0.115)], -0.02 + 0.20 * v)) for j in range(65)], 0.0058 if i < 16 else 0.0095, 6, 'wood', tint=(1.5, 1.15, 0.75))
for j in range(32):
    a = j / 32 * 2 * pi
    b.tube([bc + Vector((*[q * (0.84 + 0.16 * v) for q in sq(a, 0.165, 0.115)], -0.02 + 0.20 * v)) for v in (0, 0.5, 1)], 0.0042, 5, 'wood', tint=(1.3, 0.95, 0.62))
b.box(tuple(bc + Vector((0, 0, -0.02))), (0.27, 0.19, 0.008), 'wood', bottom=True)
for p in range(5):          # bread and apples
    q = bc + Vector((R.uniform(-0.09, 0.09), R.uniform(-0.05, 0.05), 0.13))
    b.push(T(q))
    b.lathe([(0.002, -0.030), (0.022, -0.028), (0.036, -0.004), (0.032, 0.022), (0.014, 0.030), (0.002, 0.024)], 18, 'red', tint=(1.1, 1 + 9 * (p % 2), 1))
    b.pop()
b.tube(bez([bc + Vector((0.10, 0.05, 0.02)), bc + Vector((0.09, 0.03, 0.2)), bc + Vector((0.13, 0.0, 0.33))], 10), [0.026, 0.031, 0.032, 0.031, 0.033, 0.031, 0.032, 0.031, 0.030, 0.024, 0.006], 14, 'wood', tint=(2.4, 1.6, 0.85))
steer = b.object('steer', 40)

b = Build()
b.push(T((0.048, 0, 0)) @ Ry(pi / 2))
b.lathe([(0.088, -0.002), (0.092, -0.002), (0.092, 0.002), (0.088, 0.002)], 44, 'chrome')
b.lathe([(0.030, -0.003), (0.034, -0.003), (0.034, 0.003), (0.030, 0.003)], 30, 'chrome')
for i in range(5):
    b.push(Rz(i / 5 * 2 * pi))
    b.box((0.060, 0, 0), (0.060, 0.012, 0.004), 'chrome', bottom=True)
    b.pop()
b.pop()
for s in (-1, 1):
    b.tube([(s * 0.045, 0, 0), (s * 0.066, 0, s * 0.02), (s * 0.072, 0, s * 0.165)], [0.011, 0.0095, 0.0085], 12, 'chrome', cap=True)
b.tube([(-0.05, 0, 0), (0.05, 0, 0)], 0.010, 12, 'chrome', cap=True)
crank = b.object('crank', 40)
b = Build()
b.tube([(-0.045, 0, 0), (0.045, 0, 0)], 0.006, 10, 'chrome')
for y in (-0.030, 0.030):
    b.box((0, y, 0), (0.085, 0.024, 0.020), 'rubber', bottom=True)
pedal = b.object('pedal', 40)
bike = [frame, steer, wr, wf, crank, pedal]

crank.location = BB
crank.rotation_euler = (pi / 2, 0, 0)
wr.location, wf.location = RAX, FAX
pedal.location = BB + Vector((0.115, 0.165, 0))
p2 = pedal.copy()
bpy.context.collection.objects.link(p2)
p2.location = BB + Vector((-0.115, -0.165, 0))
bake_ao([frame, steer, crank], 0.07, 0.65, 32)
bake_ao([wr, wf, pedal], 0.03, 0.4, 16)
crank.rotation_euler = (0, 0, 0)
export('bike', bike + [p2])
s = 1
P = bez([C, C + Vector((s * 0.12, 0.0, 0.0)), C + Vector((s * 0.17, -0.15, 0.205)), C + Vector((s * 0.25, 0.02, 0.145)), C + Vector((s * 0.355, 0.155, 0.120))], 40)
print('GRIP', [round(x, 4) for x in P[35]], 'AXIS', [round(x, 4) for x in (P[29] - P[40]).normalized()], 'SADDLE', [round(x, 4) for x in SD])
