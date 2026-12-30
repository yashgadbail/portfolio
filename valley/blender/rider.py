# A touring bicycle down to spokes, chain and stitching, and its rider: a travelling wizard with a crooked hat. Forward is -y.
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
    P = bez([C, C + Vector((s * 0.14, 0.0, 0.03)), C + Vector((s * 0.33, -0.05, 0.13)), C + Vector((s * 0.285, 0.10, 0.125)), C + Vector((s * 0.265, 0.25, 0.10))], 40)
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

# ================= rider
b = Build()
W, BN = [], {}


def mark(fn):
    for p in b.v[len(W):]:
        W.append(fn(p))


sm = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (c - a))))


def cloth(P, rad, mat, seg=30, rings=70, fold=0.010, sx=1.0, seed=0, flat=None, cuffs=()):
    """a sleeve or trouser leg: folds run across at the joints and along the free parts"""
    P = [Vector(p) for p in P]
    L = [0]
    for p, q in zip(P, P[1:]):
        L.append(L[-1] + (q - p).length)
    T_ = [x / L[-1] for x in L]

    def at(t):
        i = max(0, min(len(P) - 2, next((k for k in range(len(P) - 1) if t <= T_[k + 1]), len(P) - 2)))
        a, c, d, e = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        u = (t - T_[i]) / (T_[i + 1] - T_[i])
        return 0.5 * ((2 * c) + (d - a) * u + (2 * a - 5 * c + 4 * d - e) * u * u + (3 * c - a - 3 * d + e) * u ** 3)

    def rd(t):
        i = max(0, min(len(rad) - 2, int(t * (len(rad) - 1))))
        u = t * (len(rad) - 1) - i
        return rad[i] + (rad[i + 1] - rad[i]) * (u * u * (3 - 2 * u))
    rows, x = [], None
    tn = []
    for i in range(rings + 1):
        t = i / rings
        p, d = at(t), (at(min(1, t + 0.01)) - at(max(0, t - 0.01))).normalized()
        x = (Vector((1, 0, 0)) - d * d.x).normalized() if x is None else (x - d * x.dot(d)).normalized()
        y = d.cross(x)
        r = rd(t)
        rw, tw = [], []
        for j in range(seg + 1):
            a = j / seg * 2 * pi
            q = Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, t * L[-1] * 22 + 0.8 * math.sin(a + seed)))
            f = 1 - abs(noise.noise(q + Vector((seed * 7, 0, 0)))) * 2.4
            g = noise.noise(q * 2.3 + Vector((3, seed, 1)))
            k = f * fold + g * fold * 0.35
            for c in cuffs:
                k *= 1 - math.exp(-((t - c) / 0.03) ** 2) * 0.9
            rw.append(p + (x * math.cos(a) * sx + y * math.sin(a)) * (r + k))
            v = 0.80 + 0.26 * f
            tw.append((v, v, v))
        rows.append(rw)
        tn.append(tw)
    b.grid(rows, mat, lambda i, j: (j / seg, i / rings), lambda i, j: tn[i][j])
    return at


J = {'pelvis': Vector((0, 0.315, 0.985)), 'spine': Vector((0, 0.285, 1.11)), 'chest': Vector((0, 0.185, 1.30)), 'neck': Vector((0, 0.115, 1.475)), 'head': Vector((0, 0.080, 1.56)), 'crown': Vector((0, 0.045, 1.80))}
for s, S in ((-1, 'R'), (1, 'L')):
    J['sh' + S], J['el' + S], J['wr' + S] = Vector((s * 0.178, 0.135, 1.425)), Vector((s * 0.285, 0.035, 1.215)), GR[s] + Vector((s * 0.004, 0.045, 0.045))
    J['hip' + S] = Vector((s * 0.088, 0.285, 0.965))
    ped = BB + Vector((s * 0.105, -s * 0.0 + (-0.165 if s < 0 else 0.165), 0.0))
    J['an' + S] = ped + Vector((0, 0.075, 0.105))
    a, c, l1, l2 = J['hip' + S], J['an' + S], 0.435, 0.425
    d = (c - a).length
    k = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    h = math.sqrt(max(1e-4, l1 * l1 - k * k))
    u = (c - a) / d
    f = (Vector((s * 0.10, -1, 0.35)) - u * Vector((s * 0.10, -1, 0.35)).dot(u)).normalized()
    J['kn' + S] = a + u * k + f * h
    J['toe' + S] = ped + Vector((0, -0.075, 0.035))
    BN['thigh' + S], BN['shin' + S], BN['foot' + S] = (a, J['kn' + S], 'pelvis'), (J['kn' + S], c, 'thigh' + S), (c, J['toe' + S], 'shin' + S)
    BN['arm' + S], BN['fore' + S], BN['hand' + S] = (J['sh' + S], J['el' + S], 'chest'), (J['el' + S], J['wr' + S], 'arm' + S), (J['wr' + S], GR[s], 'fore' + S)
BN['pelvis'], BN['spine'], BN['chest'], BN['neck'], BN['head'] = (J['pelvis'], J['spine'], None), (J['spine'], J['chest'], 'pelvis'), (J['chest'], J['neck'], 'spine'), (J['neck'], J['head'], 'chest'), (J['head'], J['crown'], 'neck')
TOR = [(J['pelvis'] + Vector((0, 0.02, -0.075)), 0.10, 0.10), (J['pelvis'] + Vector((0, 0.01, 0.0)), 0.172, 0.142), (J['spine'], 0.150, 0.115), (lerp(J['spine'], J['chest'], 0.5), 0.152, 0.112), (J['chest'], 0.178, 0.122), (lerp(J['chest'], J['neck'], 0.45), 0.200, 0.122), (lerp(J['chest'], J['neck'], 0.78), 0.172, 0.100), (J['neck'] + Vector((0, 0, -0.005)), 0.075, 0.068), (J['neck'] + Vector((0, 0, 0.05)), 0.056, 0.056)]


def torso(mat, t0, t1, grow, fold, seed, rings=60, seg=56, open_=False):
    rows, tn = [], []
    for i in range(rings + 1):
        t = (t0 + (t1 - t0) * i / rings) * (len(TOR) - 1)
        k = min(len(TOR) - 2, int(t))
        u = t - k
        get = lambda q: TOR[max(0, min(len(TOR) - 1, q))]
        cr = lambda a, c, d, e: ((c * 2) + (d - a) * u + (a * 2 - c * 5 + d * 4 - e) * (u * u) + (c * 3 - a - d * 3 + e) * (u ** 3)) * 0.5
        p = cr(get(k - 1)[0], get(k)[0], get(k + 1)[0], get(k + 2)[0])
        w, d = (cr(get(k - 1)[m], get(k)[m], get(k + 1)[m], get(k + 2)[m]) for m in (1, 2))
        d2 = (get(k + 1)[0] - get(k)[0]).normalized()
        y = Vector((1, 0, 0)).cross(d2)
        rw, tw = [], []
        for j in range(seg + 1):
            a = j / seg * 2 * pi
            f = 1 - abs(noise.noise(Vector((math.cos(a) * 1.6 + seed, math.sin(a) * 1.6, t * 2.2 + math.sin(a) * 0.6)))) * 2.4
            blade = 0.008 * math.exp(-((abs(math.cos(a)) - 0.55) / 0.2) ** 2) * (math.sin(a) < 0) * sm(4, 5, t) * (1 - sm(5.6, 6.4, t))
            q = grow + f * fold + blade
            rw.append(p + Vector((1, 0, 0)) * math.cos(a) * (w + q) + y * math.sin(a) * (d + q))
            v = 0.78 + 0.28 * f
            tw.append((v, v, v))
        rows.append(rw)
        tn.append(tw)
    b.grid(rows, mat, lambda i, j: (j / seg, i / rings), lambda i, j: tn[i][j])
    return rows


def tw(q):
    t = max(0, min(1, (q.z - 0.99) / 0.50))
    a = sm(0.05, 0.35, t)
    c = sm(0.40, 0.72, t)
    n = sm(0.93, 1.06, (q.z - 0.99) / 0.50)
    return {'pelvis': 1 - a, 'spine': a * (1 - c), 'chest': c * (1 - n), 'neck': n}


torso('trouser', 0.0, 0.27, 0.004, 0.004, 1, rings=24)
torso('linen', 0.20, 0.93, 0.004, 0.006, 2)
vest = torso('vest', 0.22, 0.80, 0.014, 0.003, 3)
for r in (vest[0], vest[-1]):
    b.tube(r, 0.0055, 6, 'leather')
belt = torso('leather', 0.215, 0.262, 0.021, 0.0, 4, rings=6)
mark(tw)
b.push(T(J['neck'] + Vector((0, 0.0, 0.0))))      # knitted scarf, wound twice
for k in range(2):
    n = 120
    b.tube([Vector(((0.088 - 0.008 * k) * math.cos(a), (0.086 - 0.006 * k) * math.sin(a) + 0.004, 0.006 + 0.040 * k + 0.012 * math.sin(a + k))) for a in [i / n * 2 * pi for i in range(n + 1)]], [0.030 + 0.0028 * math.sin(i * 1.55) for i in range(n + 1)], 16, 'scarf', tint=lambda i, j: (lambda v: (v, v, v))(0.80 + 0.22 * math.sin(i * 1.55) + 0.06 * math.sin(j * 2.4)))
b.pop()
mark(lambda q: {'neck': 0.5, 'chest': 0.5})
for s, S in ((-1, 'R'), (1, 'L')):
    # legs: trousers into tall boots
    a, k, c, t = J['hip' + S], J['kn' + S], J['an' + S], J['toe' + S]

    def lw(q, S=S, a=a, k=k, c=c, t=t):
        dt = []
        for x0, x1 in ((a, k), (k, c), (c, t)):
            e = x1 - x0
            dt.append((q - (x0 + e * max(0, min(1, (q - x0).dot(e) / e.length_squared)))).length)
        w = [1 / (d + 0.012) ** 5 for d in dt]
        n = sum(w)
        r = max(0, 1 - (q - a).length / 0.17) * 0.85
        return {'thigh' + S: w[0] / n * (1 - r), 'shin' + S: w[1] / n * (1 - r), 'foot' + S: w[2] / n * (1 - r), 'pelvis': r}
    cloth([a + Vector((-s * 0.012, 0.02, 0.03)), lerp(a, k, 0.45) + Vector((0, 0, 0.012)), k, lerp(k, c, 0.42)], [0.100, 0.104, 0.090, 0.078, 0.070, 0.064, 0.064, 0.060], 'trouser', seg=40, rings=110, fold=0.0075, seed=s + 3)
    mark(lw)
    cloth([lerp(k, c, 0.22), lerp(k, c, 0.45) + Vector((0, 0.012, 0)), lerp(k, c, 0.8), c + Vector((0, 0.002, -0.02))], [0.072, 0.069, 0.060, 0.049, 0.043, 0.045], 'boot', seg=36, rings=60, fold=0.0040, seed=s + 9)
    top_ = [lerp(k, c, 0.225) + v for v in []]
    d = (c - k).normalized()
    x = d.orthogonal().normalized()
    y = d.cross(x)
    b.tube([lerp(k, c, 0.235) + (x * math.cos(q) + y * math.sin(q)) * 0.076 for q in [i / 32 * 2 * pi for i in range(33)]], 0.0065, 8, 'leather')
    for v in (0.42, 0.78):
        rr_ = 0.071 if v < 0.5 else 0.051
        b.tube([lerp(k, c, v) + Vector((0, 0.008 if v < 0.5 else 0.002, 0)) + (x * math.cos(q) + y * math.sin(q)) * rr_ for q in [i / 32 * 2 * pi for i in range(33)]], 0.0055, 8, 'leather', tint=(0.5, 0.45, 0.42))
        b.push(T(lerp(k, c, v) + Vector((s * (rr_ + 0.004), 0, 0))))
        b.box((0, 0, 0), (0.007, 0.022, 0.022), 'brass', bottom=True)
        b.pop()
    # boot foot: lofted along the sole
    he, tt = c + Vector((0, 0.050, -0.078)), t + Vector((0, -0.052, -0.012))
    rows = []
    for i in range(33):
        u = i / 32
        p = lerp(he, tt, u)
        w = 0.036 + 0.014 * sm(0.35, 0.72, u)
        w *= math.sqrt(max(0.03, 1 - max(0, (u - 0.80) / 0.20) ** 2.2)) * math.sqrt(min(1, 0.22 + u * 7))
        h = (0.098 - 0.055 * sm(0.15, 0.62, u) - 0.012 * u) * math.sqrt(max(0.10, 1 - max(0, (u - 0.80) / 0.20) ** 2.2))
        rows.append([p + Vector((w * math.copysign(abs(math.cos(q)) ** 0.8, math.cos(q)), 0, h * max(0, math.sin(q)) ** 0.8 if math.sin(q) > 0 else -0.004)) for q in [j / 24 * 2 * pi for j in range(25)]])
    b.grid(rows, 'boot', lambda i, j: (j / 24, i / 32), tint=lambda i, j: (lambda v: (v, v, v))(0.85 + 0.25 * noise.noise(Vector((i * 0.4, j * 0.5, s)))))
    so = [[Vector((p.x + (p.x - r[6].x) * 0.10, p.y, r[18].z + dz)) for p in (r[0], r[12])] for r in rows for dz in (0,)]
    for dz0, dz1 in ((0.004, -0.014),):
        A = [r[0] + Vector((0.004 * s * 0 + 0.004, 0, 0)) for r in rows] + [r[12] + Vector((-0.004, 0, 0)) for r in rows[::-1]]
        n = len(A)
        for i in range(n):
            p, q = A[i], A[(i + 1) % n]
            z0 = lambda v: Vector((v.x, v.y, v.z + dz0))
            z1 = lambda v: Vector((v.x, v.y, v.z + dz1 - (0.012 if v.y > c.y - 0.01 else 0)))
            b.face([z1(p), z1(q), z0(q), z0(p)], 'rubber')
        b.face([Vector((v.x, v.y, v.z + dz1)) for v in A][::-1], 'rubber')
    mark(lambda q, S=S: {'foot' + S: 1})
    # arms: loose linen sleeves, rolled cuffs, leather gloves with fingers round the grip
    a, k, c = J['sh' + S], J['el' + S], J['wr' + S]

    def aw(q, S=S, a=a, k=k, c=c):
        r = max(0, 1 - (q - (a + Vector((-s * 0.03, 0, 0.0)))).length / 0.11) * 0.8
        d1 = (k - a).normalized() + (c - k).normalized()
        t = sm(-0.045, 0.045, (q - k).dot(d1.normalized()))
        return {'chest': r, 'arm' + S: (1 - r) * (1 - t), 'fore' + S: (1 - r) * t}
    cloth([a + Vector((-s * 0.055, 0.0, 0.012)), a + Vector((s * 0.012, -0.004, -0.018)), lerp(a, k, 0.55), k, lerp(k, c, 0.55), lerp(k, c, 0.86)], [0.066, 0.076, 0.068, 0.064, 0.062, 0.060, 0.056, 0.037], 'linen', seg=38, rings=130, fold=0.0105, seed=s + 20)
    e = (c - k).normalized()
    x = e.orthogonal().normalized()
    y = e.cross(x)
    b.tube([lerp(k, c, 0.86) + (x * math.cos(q) + y * math.sin(q)) * 0.037 for q in [i / 28 * 2 * pi for i in range(29)]], 0.0085, 10, 'linen')
    mark(aw)
    cloth([lerp(k, c, 0.80), lerp(k, c, 0.95), c], [0.036, 0.031, 0.028, 0.030], 'glove', seg=22, rings=20, fold=0.002, seed=s)
    g = GR[s]
    gd = Vector((-s * 0.04, 0.97, -0.10)).normalized()
    up = Vector((0, 0.10, 0.99)).normalized()
    sd = gd.cross(up).normalized() * (1 if gd.cross(up).x * s > 0 else -1)
    rows = []
    for i in range(13):
        u = i / 12
        p = lerp(c + e * -0.012, g + up * 0.026 - gd * 0.016, u)
        w, h = 0.026 + 0.018 * math.sin(pi * min(1, u * 0.75)), 0.025 - 0.010 * u
        ax2 = sd
        rows.append([p + ax2 * math.cos(q) * w + up * math.sin(q) * h for q in [j / 20 * 2 * pi for j in range(21)]])
    b.grid(rows, 'glove', lambda i, j: (j / 20, i / 12))
    for f in range(4):
        o = g - gd * 0.034 + gd * 0.021 * f * 1.0
        r = 0.0215
        P = [o + (sd * math.cos(q) + up * math.sin(q)) * (r + 0.004) for q in [1.75 - i / 12 * 3.9 for i in range(13)]]
        b.tube(P, [0.0098 - 0.0022 * (i / 12) for i in range(13)], 10, 'glove', cap=True)
    P = [g + gd * 0.030 - sd * 0.010 + up * 0.026, g + gd * 0.036 - sd * 0.030 + up * 0.012, g + gd * 0.024 - sd * 0.030 - up * 0.012, g + gd * 0.010 - sd * 0.018 - up * 0.022]
    b.tube(bez(P, 10), [0.0125 - 0.003 * i / 10 for i in range(11)], 10, 'glove', cap=True)
    mark(lambda q, S=S: {'hand' + S: 1})
# head: face, hair in a braid, and the hat
HC = J['head'] + Vector((0, -0.012, 0.085))
rows, tn = [], []
for i in range(61):
    v = i / 60
    ph = -pi / 2 + pi * v
    r = []
    for j in range(73):
        a = j / 72 * 2 * pi                 # 0 = +x, 3pi/2 = front
        ca, sa = math.cos(a), math.sin(a)
        x, y, z = ca * math.cos(ph) * 0.076, sa * math.cos(ph) * 0.093, math.sin(ph) * 0.115
        fr = max(0, -sa) ** 1.5
        jaw = sm(0.0, -0.09, z)
        x *= 1 - 0.26 * jaw
        y -= fr * 0.010 * jaw
        g2 = lambda x0, z0, sx, sz: math.exp(-((x - x0) / sx) ** 2 - ((z - z0) / sz) ** 2) * (sa < 0)
        y -= g2(0, -0.022, 0.011, 0.016) * 0.020 + g2(0, 0.004, 0.007, 0.022) * 0.010 + g2(0, -0.052, 0.020, 0.007) * 0.006 + g2(0, -0.063, 0.017, 0.006) * 0.005 + g2(0, -0.090, 0.018, 0.014) * 0.006
        y += (g2(0.029, 0.010, 0.015, 0.010) + g2(-0.029, 0.010, 0.015, 0.010)) * 0.008
        r.append(HC + Vector((x, y, z)))
    rows.append(r)
b.grid(rows, 'skin', lambda i, j: (j / 72, i / 60))
for s in (-1, 1):
    b.push(T(HC + Vector((s * 0.029, -0.072, 0.010))) @ Rx(pi / 2))
    b.lathe([(0.0125, -0.004), (0.0110, 0.004), (0.0065, 0.0085)], 18, 'linen', tint=(1.15, 1.25, 1.5))
    b.lathe([(0.0066, 0.0084), (0.0001, 0.0106)], 18, 'dark', tint=(4, 9, 16))
    b.pop()
    b.tube(bez([HC + Vector((s * 0.014, -0.094, 0.025)), HC + Vector((s * 0.030, -0.093, 0.034)), HC + Vector((s * 0.047, -0.078, 0.025))], 8), [0.002, 0.0034, 0.004, 0.0042, 0.004, 0.0036, 0.003, 0.0024, 0.0015], 7, 'hair')
    for k in range(9):
        b.tube(bez([HC + Vector((s * 0.050, -0.055 + k * 0.011, 0.07)), HC + Vector((s * (0.088 + 0.004 * math.sin(k * 2)), -0.045 + k * 0.012, 0.0)), HC + Vector((s * (0.070 + 0.006 * math.cos(k * 3)), 0.0 + k * 0.009, -0.085 - 0.012 * math.sin(k * 1.7)))], 12), [0.010 * math.sin(pi * (0.12 + 0.86 * q / 12)) + 0.001 for q in range(13)], 7, 'hair')
for k in range(15):
    a = -0.15 + (pi + 0.3) * k / 14
    b.tube(bez([HC + Vector((0.050 * math.cos(a), 0.055 * math.sin(a) + 0.01, 0.085)), HC + Vector((0.090 * math.cos(a), 0.108 * math.sin(a), 0.02)), HC + Vector((0.052 * math.cos(a), 0.085 * math.sin(a) + 0.012, -0.085)), HC + Vector((0.012 * math.cos(a), 0.105, -0.112))], 14), [0.0135 * math.sin(pi * (0.16 + 0.72 * q / 14)) + 0.001 for q in range(15)], 8, 'hair')
mark(lambda q: {'head': 1})
root, L = HC + Vector((0, 0.100, -0.105)), 0.34
for st in range(3):                 # braid
    P = [root + Vector((0.017 * math.sin(u * 22 + st * 2 * pi / 3), 0.012 * math.sin(u * 44 + st * 4 * pi / 3) + 0.045 * u + 0.020 * math.sin(u * 3), -L * u)) for u in [i / 60 for i in range(61)]]
    b.tube(P, [0.0145 * (1 - 0.45 * i / 60) for i in range(61)], 9, 'hair')
b.tube([root + Vector((0, 0.047, -L * 0.985)), root + Vector((0, 0.049, -L * 1.03))], 0.016, 12, 'scarf')
b.tube([root + Vector((0, 0.049, -L * 1.02)), root + Vector((0, 0.052, -L * 1.10)), root + Vector((0, 0.050, -L * 1.22))], [0.010, 0.017, 0.001], 9, 'hair')
mark(lambda q: (lambda t: {'head': (1 - t) * 1.0, 'neck': t * 0.4, 'chest': t * 0.6})(sm(1.52, 1.34, q.z)))
# hat: wide curled brim, tall crooked crown, stitched seams and a band with a buckle
HT = HC + Vector((0, 0.010, 0.058))
tilt = Rx(0.10)
seg = 80
rows, tn = [], []


def brim(r, a, under):
    w = 1 + 0.05 * math.sin(a * 2 + 0.4) + 0.03 * math.sin(a * 5)
    z = 0.010 - 0.030 * max(0, (r - 0.09) / 0.17) ** 1.5 * (1 + 0.55 * math.sin(a * 2 + 1.1) + 0.25 * math.sin(a * 3)) + 0.028 * max(0, (r - 0.215) / 0.045) ** 2
    return Vector((r * w * math.cos(a), r * w * math.sin(a), z - under))


rr = [0.086 + 0.174 * i / 20 for i in range(21)]
cir = [j / seg * 2 * pi for j in range(seg + 1)]
rows = [[HT + tilt @ brim(r, a, 0.0045) for a in cir] for r in rr] + [[HT + tilt @ (brim(0.2625, a, 0.0022)) for a in cir]] + [[HT + tilt @ brim(r, a, 0) for a in cir] for r in rr[::-1]]
crv = bez([(0, 0, 0), (0, 0.00, 0.11), (0, 0.015, 0.22), (0.02, 0.115, 0.285), (0.05, 0.215, 0.262)], 44)
prev = None
for i, p in enumerate(crv):
    d = (crv[min(44, i + 1)] - crv[max(0, i - 1)]).normalized()
    x = Vector((1, 0, 0))
    x = (x - d * x.dot(d)).normalized()
    y = d.cross(x)
    t = i / 44
    r0 = 0.089 * (1 - t) ** 0.92 + 0.004
    rows.append([HT + tilt @ (p + (x * math.cos(a) + y * math.sin(a)) * (r0 + (0.0080 * (1 - abs(noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, t * 7.5)))) * 2.6) * math.sin(pi * min(1, t * 1.05)) ** 0.7))) for a in cir])
b.grid(rows, 'felt', lambda i, j: (j / seg, i / len(rows)), tint=lambda i, j: (lambda v: (v, v, v))(0.80 + 0.34 * noise.noise(Vector((i * 0.45, j * 0.32, 4)))))
b.grid([[HT + tilt @ (Vector(p) + Vector((math.cos(a), math.sin(a), 0)) * (rd + 0.0035)) for a in cir] for p, rd in [((0, 0.0006 * k, 0.008 + 0.0065 * k), 0.0905 - 0.0012 * k) for k in range(6)]], 'leather', lambda i, j: (j * 0.007, i * 0.0065))
b.push(T(HT) @ tilt @ T((0.092, -0.012, 0.024)))
b.box((0.002, 0, 0), (0.005, 0.036, 0.040), 'gold', bottom=True)
b.pop()
for i in range(90):         # stitches round the brim
    a = i / 90 * 2 * pi
    p, q = (HT + tilt @ (brim(0.247, a + d, 0) + Vector((0, 0, 0.0012))) for d in (0, 0.040))
    b.tube([p, q], 0.0012, 4, 'gold')
mark(lambda q: {'head': 1})
assert len(W) == len(b.v)
o = b.object('rider', 0)
o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
only(o)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
arm = bpy.data.armatures.new('rig')
ao = bpy.data.objects.new('rider_rig', arm)
bpy.context.collection.objects.link(ao)
only(ao)
bpy.ops.object.mode_set(mode='EDIT')
for n, (a, c, p) in BN.items():
    e = arm.edit_bones.new(n)
    e.head, e.tail = a, c
for n, (a, c, p) in BN.items():
    if p:
        arm.edit_bones[n].parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
gr = {n: o.vertex_groups.new(name=n) for n in BN}
for i, w in enumerate(W):
    big = sorted(((x, n) for n, x in w.items() if x > 0.004), reverse=True)[:4]
    t = sum(x for x, _ in big) or 1
    for x, n in big:
        gr[n].add([i], x / t, 'REPLACE')
crank.location = BB
crank.rotation_euler = (pi / 2, 0, 0)
wr.location, wf.location = RAX, FAX
pedal.location = BB + Vector((0.115, 0.165, 0))
p2 = pedal.copy()
bpy.context.collection.objects.link(p2)
p2.location = BB + Vector((-0.115, -0.165, 0))
bake_ao([o], 0.10, 0.75, 40)
bake_ao([frame, steer, crank], 0.07, 0.65, 32)
bake_ao([wr, wf, pedal], 0.03, 0.4, 16)
o.parent = ao
md = o.modifiers.new('rig', 'ARMATURE')
md.object = ao
crank.rotation_euler = (0, 0, 0)
export('rider', [ao, o] + bike, anim=True)
crank.rotation_euler = (pi / 2, 0, 0)
print('JOINTS', {k: [round(x, 4) for x in v] for k, v in {**J, 'gripL': GR[1], 'gripR': GR[-1], 'BB': BB, 'RAX': RAX, 'FAX': FAX, 'HT0': HT0, 'HT1': HT1}.items()})
studio(sun=(48, 0, 40), strength=4.0, sky=0.9)
me = bpy.data.meshes.new('floor')
me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
fl = bpy.data.objects.new('floor', me)
bpy.context.collection.objects.link(fl)
fm = bpy.data.materials.new('floor')
fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.24, 0.16, 0.09, 1)
me.materials.append(fm)
shoot('rider_a', (1.55, 2.35, 1.55), (0, 0.05, 0.95), 42, (1200, 900))
shoot('rider_b', (2.5, -1.4, 1.25), (0, 0.05, 0.95), 42, (1200, 900))
