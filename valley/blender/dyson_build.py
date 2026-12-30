# The Dyson sphere of the opening film, shapes only: a star inside a shell of curved glass panes that is still being built.
# blender -b --factory-startup -P blender/dyson_build.py   ->   source/film/dyson.blend
import bpy, sys, math, time, numpy as np
from mathutils import Matrix, Vector
rng = np.random.default_rng(11); T0 = time.time()
say = lambda *a: print('FILM', round(time.time() - T0, 1), *a, flush=True)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; R = 10.0; STAR = 3.1
OPEN = unit(np.array([0.62, -0.72, 0.30]))                                           # where the shell is not finished yet
SKIM0, SKIM1 = unit(np.array([-0.75, -0.55, 0.36])), unit(np.array([0.05, -0.93, 0.36]))    # the camera flies low over the plates from here to there
# ------------------------------------------------------------------ cells: the dual of a finely divided icosahedron, hexagons and twelve pentagons
def cells(f):
    g = (1 + 5 ** 0.5) / 2; V = unit(np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)], float)); F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    key, P, T = {}, [], []
    def pt(p):
        p = p / np.linalg.norm(p); k = tuple(np.round(p, 5) + 0.0); 
        if k not in key: key[k] = len(P); P.append(p)
        return key[k]
    for a, b, c in F:
        I = {(i, j): pt(V[a] * (f - i - j) + V[b] * i + V[c] * j) for i in range(f + 1) for j in range(f + 1 - i)}
        for i in range(f):
            for j in range(f - i):
                T.append((I[i, j], I[i + 1, j], I[i, j + 1])); 
                if i + j < f - 1: T.append((I[i + 1, j], I[i + 1, j + 1], I[i, j + 1]))
    P = np.array(P); M = unit(P[np.array(T)].mean(1)); near = [[] for _ in P]
    for t, tri in enumerate(T):
        for v in tri: near[v].append(t)
    out = []
    for v, ts in enumerate(near):
        n = P[v]; e = unit(np.cross(n, [0.0, 0.31, 0.95])); g_ = np.cross(n, e); q = M[ts]; an = np.arctan2(q @ g_, q @ e); out.append(q[np.argsort(an)])
    return P, out
class Mesh:
    def __init__(s): s.v, s.f, s.a, s.b, s.n = [], [], [], [], 0
    def add(s, v, f, uv, tag): s.v.append(v); s.f.append(np.asarray(f) + s.n); s.a.append(uv); s.b.append(np.broadcast_to(np.asarray(tag, np.float32), (len(v), 3))); s.n += len(v)
    def make(s, name, smooth=False):
        V, F, a, b = np.concatenate(s.v), np.concatenate(s.f), np.concatenate(s.a), np.concatenate(s.b); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth))
        for n, x in (('place', a), ('tag', b)): me.attributes.new(n, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', x.astype(np.float32).ravel())
        o = bpy.data.objects.new(name, me); S.collection.objects.link(o); say(name, len(V), 'points', len(F), 'faces'); return o
BOX = np.array([(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
def box(m, c, x, y, z, sx, sy, h0, h1, uv, tag, taper=0.9):
    q = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float); lo = c + (q[:, :1] * sx) * x + (q[:, 1:] * sy) * y; hi = c + (q[:, :1] * sx * taper) * x + (q[:, 1:] * sy * taper) * y; m.add(np.concatenate([lo + z * h0, hi + z * h1]), BOX, np.concatenate([uv + np.c_[q * [sx, sy], np.zeros(4)]] * 2), tag)
def strut(m, a, b, n, w, h, tag):
    d = unit(b - a); s = unit(np.cross(n, d)); up = np.cross(d, s); c = [a - s * w - up * h, a + s * w - up * h, a + s * w + up * h, a - s * w + up * h, b - s * w - up * h, b + s * w - up * h, b + s * w + up * h, b - s * w + up * h]; L = np.linalg.norm(b - a); m.add(np.array(c), [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], np.array([(0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0), (0, L, 0), (w, L, 0), (w, L + h, 0), (0, L + h, 0)], float), tag)
# ------------------------------------------------------------------ the shell
C, POLY = cells(16); say(len(C), 'cells'); blobs = [(unit(rng.normal(size=3)), rng.uniform(5, 11), rng.uniform(0, 6.28)) for _ in range(7)]; rough = sum(np.sin(C @ d * f + p) for d, f, p in blobs) / 7
ang = np.degrees(np.arccos(np.clip(C @ OPEN, -1, 1))) + rough * 26; loose = rng.uniform(size=len(C)); gone = (ang < 27) | ((ang < 46) & (loose < 0.62 * (1 - (ang - 27) / 19))) | (loose > 0.988)
axis = unit(np.cross(SKIM0, SKIM1)); low = (np.abs(C @ axis) < 0.17) & (C @ unit(SKIM0 + SKIM1) > 0.45)
plates, bones, panes, frames, hubs = Mesh(), Mesh(), Mesh(), Mesh(), Mesh()
def plate(m, c, n, poly, detail, seed):
    """a panel of metal: a tray with even cooling fins"""
    r = np.random.default_rng(seed); q = rounded(poly - c, 0.055); k = len(q); own = r.uniform(); e1 = unit((poly - c)[0]); e2 = np.cross(n, e1); off = np.array([seed * 0.137 % 9, seed * 0.071 % 7, 0]); L = [(0.960, -0.105), (0.985, -0.070), (0.985, -0.008), (0.979, 0.004), (0.966, 0.009), (0.930, 0.009), (0.920, -0.030), (0.0, -0.030)]
    v = np.concatenate([c + q * a + n * h for a, h in L]); loc = np.concatenate([np.c_[(q * a) @ e1, (q * a) @ e2, np.full(k, h)] for a, h in L]); t = np.tile([own * 0.4, 0.0, 0.0], (len(v), 1)); t[:2 * k, 1] = 1; m.add(v, [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(L) - 1) for j in range(k)], loc + off, t)
    turn = r.integers(3) * math.pi / 3; x, y = e1 * math.cos(turn) + e2 * math.sin(turn), -e1 * math.sin(turn) + e2 * math.cos(turn); big = np.linalg.norm(poly - c, axis=1).mean() * 0.90; P2 = np.c_[(poly - c) @ x, (poly - c) @ y] * 0.89; N_ = 18
    for i in range(N_):
        u = (i + 0.5) / N_ * 2 - 1; u *= big * 0.98; lo, hi = [], []
        for j in range(len(P2)):
            a, b = P2[j], P2[(j + 1) % len(P2)]
            if (a[0] - u) * (b[0] - u) < 0: w = a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); lo.append(w)
        if len(lo) == 2 and max(lo) - min(lo) > 0.06: box(m, c + x * u + y * (lo[0] + lo[1]) / 2, x, y, n, 0.0055, (max(lo) - min(lo)) / 2, -0.032, 0.002, off, (own * 0.5, 0, 1), 1.0)
def rounded(q, f, m=5):
    """the same outline with soft corners"""
    k = len(q); out = []
    for j in range(k):
        a, b, c = q[j] + (q[j - 1] - q[j]) * f, q[j], q[j] + (q[(j + 1) % k] - q[j]) * f
        for t in np.linspace(0, 1, m): out.append(a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t)
    return np.array(out)
def pane(c, n, poly, seed):
    """a slim dark frame that carries one domed slab of clear glass"""
    r = np.random.default_rng(seed); q = poly - c; own = r.uniform(); I, O_ = rounded(q, 0.20), rounded(q, 0.055); K = len(I); e1 = unit(q[0]); e2 = np.cross(n, e1); off = np.array([seed * 0.137 % 9, seed * 0.071 % 7, 0])
    fr = [(I, 0.918, -0.060), (I, 0.918, -0.006), (I, 0.924, 0.004), (I, 0.934, 0.009), (O_, 0.966, 0.009), (O_, 0.979, 0.004), (O_, 0.985, -0.008), (O_, 0.985, -0.070), (O_, 0.960, -0.105), (I, 0.930, -0.105)]; L = len(fr); v = np.concatenate([c + g * a + n * h for g, a, h in fr]); loc = np.concatenate([np.c_[(g * a) @ e1, (g * a) @ e2, np.full(K, h)] for g, a, h in fr]); f = [(i * K + j, i * K + (j + 1) % K, ((i + 1) % L) * K + (j + 1) % K, ((i + 1) % L) * K + j) for i in range(L) for j in range(K)]; t = np.tile(np.array([own * 0.4, 0.0, 0.0]), (len(v), 1)); t[7 * K:9 * K, 1] = 1; t[K:2 * K, 2] = 2.0; frames.add(v, f, loc + off, t)
    lv = [(0.921, -0.036), (0.921, -0.012), (0.912, -0.004), (0.892, 0.001), (0.70, 0.013), (0.45, 0.023), (0.22, 0.028), (0.0, 0.030), (0.0, -0.010), (0.22, -0.012), (0.45, -0.016), (0.70, -0.024), (0.892, -0.036), (0.912, -0.040)]; M_ = len(lv); v = np.concatenate([c + I * a + n * h for a, h in lv]); loc = np.concatenate([np.c_[(I * a) @ e1, (I * a) @ e2, np.zeros(K)] for a, h in lv]); f = [(i * K + j, i * K + (j + 1) % K, ((i + 1) % M_) * K + (j + 1) % K, ((i + 1) % M_) * K + j) for i in range(M_) for j in range(K) if i != 7]; panes.add(v, f, loc, (own, r.uniform(), 0.0))
solid = rng.uniform(size=len(C)) < 0.05
for i, (c, poly) in enumerate(zip(C, POLY)):
    if not gone[i] and not solid[i]: pane(c * R, unit(c + rng.normal(size=3) * 0.005), poly * R, i + 1)
    elif not gone[i]: tilt = unit(c + rng.normal(size=3) * 0.004); plate(plates, c * R, tilt, poly * R, 150 if low[i] else 26, i + 1)
edges = {}
for i, poly in enumerate(POLY):
    for j in range(len(poly)): a, b = poly[j], poly[(j + 1) % len(poly)]; e = edges.setdefault(tuple(np.round((a + b) * 1e4).astype(int)), [a, b, False]); e[2] |= bool(gone[i])
for a, b, bare in edges.values():                                                     # the bare lattice can be seen where the glass is still missing
    if not bare: continue
    n = unit(a + b); strut(bones, a * (R - 0.13), b * (R - 0.13), n, 0.015, 0.030, (0.5, 0.5, 0)); strut(bones, a * (R - 0.44), b * (R - 0.44), n, 0.009, 0.014, (0.5, 0.5, 0))
    for p in (a, b): strut(bones, p * (R - 0.44), p * (R - 0.10), unit(np.cross(a, b)), 0.009, 0.009, (0.5, 0.5, 0))
# ------------------------------------------------------------------ two rings round it, made of repeating pieces so that they can turn without an end
def ring(m, rad, n, wide, seed):
    r = np.random.default_rng(seed); kit = [(r.uniform(0.05, 0.95), r.uniform(-0.8, 0.8), r.uniform(0.02, 0.10), r.uniform(0.02, 0.12), r.uniform(0.02, 0.10), r.uniform()) for _ in range(26)]; z = np.array([0.0, 0, 1])
    for i in range(n):
        t0, t1 = i / n * 2 * math.pi, (i + 0.94) / n * 2 * math.pi; p = lambda t: np.array([math.cos(t), math.sin(t), 0])
        for s in (-1, 1): strut(m, p(t0) * rad + z * wide * s, p(t1) * rad + z * wide * s, z, 0.030, 0.050, (0.4, 0.2, 0)); strut(m, p(t0) * (rad + 0.16) + z * wide * s, p(t1) * (rad + 0.16) + z * wide * s, z, 0.014, 0.020, (0.4, 0.2, 0))
        strut(m, p(t0) * rad - z * wide, p(t0) * rad + z * wide, p(t0), 0.022, 0.030, (0.4, 0.2, 0)); strut(m, p(t0) * rad - z * wide, p(t1) * rad + z * wide, p(t0), 0.009, 0.012, (0.4, 0.2, 0)); c = p((t0 + t1) / 2); y = np.array([-c[1], c[0], 0]); L = rad * (t1 - t0) / 2
        box(m, c * (rad - 0.02), y, z, c, L * 0.96, wide * 0.80, -0.02, 0.02, np.array([0.0, i * 1.0, 0]), (0.45, 0, 0), 0.99)
        for a, b, sx, sy, h, q in kit: box(m, c * rad + y * (a * 2 - 1) * L * 0.8 + z * b * wide * 0.8, y, z, c, sx * 0.8, sy * 0.7, 0, h, np.array([a, b, q]), (q, 0, 1), 0.9)

# panes on their way to their places in front of the opening
def spin(v, ax, a): return v * math.cos(a) + np.cross(ax, v) * math.sin(a) + ax * (v @ ax)[..., None] * (1 - math.cos(a))
idx = [i for i in np.flatnonzero(gone) if 20 < ang[i] < 52]; 
for i in rng.choice(idx, 34, replace=False): c = C[i] * R; away = C[i] * (0.5 + 3.4 * rng.uniform() ** 1.6) + rng.normal(size=3) * 0.35; ax = unit(rng.normal(size=3)); a = rng.uniform(0.08, 0.7); pane(c + away, spin(C[i][None], ax, a)[0], spin(POLY[i] * R - c, ax, a) + c + away, i + 9000)
# a round joint wherever three frames meet, as long as one of them is there
dot = {}
for i, poly in enumerate(POLY):
    for p in poly: dot.setdefault(tuple(np.round(p * 1e4).astype(int)), [p, 0])[1] += int(not gone[i])
CQ = [(0.052, -0.05), (0.052, 0.012), (0.046, 0.018), (0.030, 0.018), (0.027, 0.013), (0.0, 0.013)]
for p, n_ in dot.values():
    if not n_: continue
    e = unit(np.cross(p, [0.1, 0.3, 0.9])); g = np.cross(p, e); t = np.arange(16) / 16 * 2 * math.pi; d = np.cos(t)[:, None] * e + np.sin(t)[:, None] * g; hubs.add(np.concatenate([p * (R + h) + d * a for a, h in CQ]), [(i * 16 + j, i * 16 + (j + 1) % 16, (i + 1) * 16 + (j + 1) % 16, (i + 1) * 16 + j) for i in range(5) for j in range(16)], np.concatenate([np.c_[d @ e * a, d @ g * a, np.full(16, h)] for a, h in CQ]), (0.35, 0, 0))
plates.make('plates'); bones.make('bones'); frames.make('frames', True); panes.make('panes', True); hubs.make('hubs')
for i, (rad, n_, w_) in enumerate(((13.6, 72, 0.42), (15.9, 96, 0.20))): m = Mesh(); ring(m, rad, n_, w_, 5 + i); m.make(f'ring{i}')
S['gate'] = [float(x) for x in C[int(np.argmax(np.where(gone, C @ OPEN, -9)))]]; bpy.ops.wm.save_as_mainfile(filepath='E:/portfolio/valley/source/film/dyson.blend', compress=True); say('saved')
