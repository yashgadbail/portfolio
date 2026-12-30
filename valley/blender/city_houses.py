# The houses of the rainy city, put together from a scanned facade (Poly Haven, CC0): five fronts, near and far, with fire escapes, roofs, tanks and chimneys.
import sys, math, random; sys.path.insert(0, 'E:/portfolio/valley/blender'); from city_lib import *
bpy.ops.wm.read_factory_settings(use_empty=True)
F = 'modular_urban_apartments_facade_'; K = {}
for n, me in load('E:/portfolio/valley/source/polyhaven/modular_urban_apartments_facade/modular_urban_apartments_facade.gltf', 'k'): K[n] = me
src = bpy.context.scene
# the pieces came with their place applied; put each back to its own corner
import json; J = json.load(open('E:/portfolio/valley/source/polyhaven/modular_urban_apartments_facade/modular_urban_apartments_facade.gltf', encoding='utf-8'))
for nd in J['nodes']:
    if nd['name'] in K: x, y, z = nd.get('translation', [0, 0, 0]); K[nd['name']].transform(Matrix.Translation((-x, z, -y)))
imgs = {(i.name + " " + i.filepath): i for i in bpy.data.images}; print("IMGS", list(imgs)[:12])
def img(k, px=1024):
    i = next(v for n, v in imgs.items() if k in n)
    if i.size[0] > px: i.scale(px, px)
    return i
for tag, k in (('wall', 'plaster'), ('trim1', 'trim_01'), ('trim2', 'trim_02'), ('obj', 'objects')): mat(tag, img(k + '_diff', 1024 if k in ('objects', 'plaster') else 512), img(k + '_nor', 1024 if k == 'objects' else 512), img(k + '_arm', 512))
RE = lambda k: 'glass' if 'glass' in k else 'wall' if 'plaster' in k else 'trim1' if 'trim_01' in k else 'trim2' if 'trim_02' in k else 'obj'
def room(P, k): return np.stack([P[..., 0] + 3, P[..., 2]], -1)          # inside a room: metres from its left wall and its floor
IRON, DARK, STEEL, TAR, WOOD = (0.022, 0.023, 0.026), (0.03, 0.03, 0.033), (0.30, 0.31, 0.32), (0.055, 0.055, 0.058), (0.16, 0.10, 0.065)
class House(Heap):
    def __init__(s, lod): super().__init__(); s.lod = lod; s.id = 0
    def piece(s, n, x, z, y=0, ry=0):
        me = K[n]; w = n.startswith('wall'); me = flat(me, 'flat_' + n) if w else me if len(me.polygons) < 90 else thinner(me, 0.035 if 'window' in n or 'door' in n else 0.06, 'far_' + n) if s.lod > 1 else thinner(me, 0.13 if 'window' in n or 'door' in n else 0.22, 'thin_' + n) if s.lod else thinner(me, 0.45 if 'crown' in n else 0.55, 'near_' + n); M = T(x, y, z)
        A = arrays(me); s.id += 1
        for k, (P, N, U, C) in A.items():
            m = RE(k); X = np.array(M); n_ = len(P); s.tri(m, P + X[:3, 3], N, room(P, k) if m == 'glass' else U, np.broadcast_to(np.array((s.id * 0.173 % 1, 0.0) if m == 'glass' else (0.6, 0.0)), (n_, 3, 2)).copy(), np.ones((n_, 3, 3)))
    def bay(s, kind, v, x, z): s.piece('wall_window_' + kind + '_0' + str(v), x, z); s.piece('window_' + kind + '_0' + str(v), x, z)
    def side(s, x, z0, z1, d, out, top=0.0):
        """plain end wall in tiles of three metres"""
        z = z0
        while z < z1 - 0.01:
            h = min(3, z1 - z); y = 0
            while y < d - 0.01:
                w = min(3, d - y); q = [(x, y, z), (x, y + w, z), (x, y + w, z + h), (x, y, z + h)]; uv = [(0, 0), (w / 3, 0), (w / 3, h / 3), (0, h / 3)]
                if out < 0: q = q[::-1]; uv = uv[::-1]
                s.poly('wall', q, uv=uv); y += w
            z += h
def small_window(h, x, z, y, w=1.1, t=1.5, facing=1, seed=0.0):
    """a plain window in a back or end wall"""
    e = 0.05 * facing; q = [(x + w / 2, y + e, z), (x - w / 2, y + e, z), (x - w / 2, y + e, z + t), (x + w / 2, y + e, z + t)]; uv = [(1.5 - w / 2, 0.9), (1.5 + w / 2, 0.9), (1.5 + w / 2, 0.9 + t), (1.5 - w / 2, 0.9 + t)]; h.poly('glass', q, uv=uv, uv1=(seed, 0.0))
    if h.lod > 1: return
    for a, b in (((x - w / 2 - 0.07, y, z - 0.10), (x + w / 2 + 0.07, y + 0.11, z)), ((x - w / 2 - 0.07, y, z + t), (x + w / 2 + 0.07, y + 0.11, z + t + 0.12)), ((x - w / 2 - 0.07, y, z), (x - w / 2, y + 0.10, z + t)), ((x + w / 2, y, z), (x + w / 2 + 0.07, y + 0.10, z + t)), ((x - w / 2, y + 0.04, z + t / 2 - 0.025), (x + w / 2, y + 0.09, z + t / 2 + 0.025))): h.box(a, b, DARK, (0.6, 0))
def escape(h, x, floors, z0, w=3.0, lod=0):
    """iron stairs along the front"""
    d = 1.05
    for f in range(floors):
        z = z0 + 3 * f; n = 13 if lod == 0 else 3 if lod == 1 else 2
        for i in range(n): a = -d + (i + 0.5) * d / n; h.box((x - w / 2, a - 0.018 * (13 / n) ** 0.8, z - 0.035), (x + w / 2, a + 0.018 * (13 / n) ** 0.8, z), IRON, (0.5, 0))
        for q in (-w / 2, 0, w / 2): h.box((x + q - 0.03, -d, z - 0.10), (x + q + 0.03, 0, z - 0.035), IRON, (0.5, 0)); h.tube((x + q, -d + 0.05, z - 0.08), (x + q, 0, z - 0.80), 0.018, IRON, (0.5, 0), 4)
        for zz in (0.95, 0.50): h.box((x - w / 2, -d - 0.015, z + zz), (x + w / 2, -d + 0.015, z + zz + 0.035), IRON, (0.5, 0)); [h.box((x + q * w / 2 - 0.015, -d, z + zz), (x + q * w / 2 + 0.015, 0, z + zz + 0.035), IRON, (0.5, 0)) for q in (-1, 1)]
        k = 21 if lod == 0 else 7 if lod == 1 else 2
        for i in range(k): q = x - w / 2 + i * w / (k - 1); h.box((q - 0.009, -d - 0.009, z), (q + 0.009, -d + 0.009, z + 0.95), IRON, (0.5, 0), skip='t,b')
        if f < floors - 1:                                          # the stair up to the next landing
            s = 1 if f % 2 else -1; a, b = np.array((x - s * 1.15, -0.62, z)), np.array((x + s * 0.75, -0.62, z + 3.0)); 
            for q in (-0.27, 0.27): h.tube(a + (0, q, 0), b + (0, q, 0), 0.03, IRON, (0.5, 0), 4); h.tube(a + (0, q, 0.85), b + (0, q, 0.85), 0.014, IRON, (0.5, 0), 4)
            m = 13 if lod == 0 else 5 if lod == 1 else 2
            for i in range(m): p = a + (b - a) * ((i + 0.5) / m); h.box((p[0] - 0.10, p[1] - 0.27, p[2] - 0.012), (p[0] + 0.10, p[1] + 0.27, p[2] + 0.012), IRON, (0.5, 0))
def cooler(h, x, z, lod): h.box((x - 0.33, -0.42, z), (x + 0.33, 0.02, z + 0.42), (0.42, 0.41, 0.38), (0.55, 0), bev=0.02 if lod == 0 else 0); [h.box((x - 0.29, -0.428, z + 0.05 + i * 0.055), (x + 0.29, -0.420, z + 0.075 + i * 0.055), (0.10, 0.10, 0.10), (0.7, 0)) for i in range(6 if lod == 0 else 0)]
def tank(h, x, y, z, lod):
    n = 20 if lod == 0 else 10; r = 1.35
    for a in range(4): c, s = math.cos(a * math.pi / 2 + 0.785), math.sin(a * math.pi / 2 + 0.785); h.tube((x + c * 1.15, y + s * 1.15, z), (x + c * 1.05, y + s * 1.05, z + 2.4), 0.07, IRON, (0.6, 0), 5); c2, s2 = math.cos((a + 1) * math.pi / 2 + 0.785), math.sin((a + 1) * math.pi / 2 + 0.785); h.tube((x + c * 1.13, y + s * 1.13, z + 0.4), (x + c2 * 1.07, y + s2 * 1.07, z + 2.0), 0.025, IRON, (0.6, 0), 4)
    h.tube((x, y, z + 2.4), (x, y, z + 2.52), r + 0.12, WOOD, (0.8, 0), n); h.tube((x, y, z + 2.52), (x, y, z + 5.0), r, WOOD, (0.85, 0), n, r2=r * 0.95, caps=False); h.tube((x, y, z + 5.0), (x, y, z + 5.95), r + 0.10, (0.11, 0.11, 0.115), (0.6, 0), n, r2=0.03, caps=False)
    for q in (2.8, 3.3, 3.8, 4.3, 4.8): h.tube((x, y, z + q), (x, y, z + q + 0.03), r * (1 - 0.02 * (q - 2.5)) + 0.015, IRON, (0.5, 0), n)
def roof(h, W, D, z, lod, R, tnk=False, light=False):
    x0, x1 = -W / 2, W / 2; h.poly('paint', [(x0, 0.3, z), (x1, 0.3, z), (x1, D, z), (x0, D, z)], TAR, (0.85, 0.0)); P = 0.55
    for a, b in (((x0, D - 0.25, z), (x1, D, z + P)), ((x0, 0.10, z), (x0 + 0.25, D - 0.25, z + P)), ((x1 - 0.25, 0.10, z), (x1, D - 0.25, z + P))): h.box(a, b, (0.17, 0.15, 0.14), (0.9, 0)); h.box((a[0] - 0.03, a[1] - 0.03, z + P), (b[0] + 0.03, b[1] + 0.03, z + P + 0.07), (0.24, 0.23, 0.22), (0.8, 0))
    bx = R.uniform(x0 + 2.2, x1 - 2.2); h.box((bx - 1.2, D - 4.6, z), (bx + 1.2, D - 1.4, z + 2.4), (0.20, 0.175, 0.16), (0.9, 0)); h.box((bx - 1.32, D - 4.72, z + 2.4), (bx + 1.32, D - 1.28, z + 2.52), TAR, (0.8, 0)); h.box((bx - 0.45, D - 4.64, z + 0.05), (bx + 0.45, D - 4.58, z + 2.1), (0.05, 0.075, 0.08), (0.5, 0)); h.box((bx - 0.14, D - 4.72, z + 2.16), (bx + 0.14, D - 4.60, z + 2.28), (1.0, 0.72, 0.40), (0.5, 0.35))
    if tnk: tank(h, -bx * 0.8 if abs(bx) > 1.8 else x0 + 2.4, D * 0.42, z, lod)
    if light: q = -bx * 0.6; h.box((q - 1.3, 3.0, z), (q + 1.3, 5.6, z + 0.35), (0.12, 0.12, 0.12), (0.7, 0)); [h.poly('paint', [(q - 1.2, 3.1, z + 0.36), (q + 1.2, 3.1, z + 0.36), (q + 1.2, 4.3, z + 0.95), (q - 1.2, 4.3, z + 0.95)], (1.0, 0.66, 0.34), (0.2, 0.12)), h.poly('paint', [(q + 1.2, 5.5, z + 0.36), (q - 1.2, 5.5, z + 0.36), (q - 1.2, 4.3, z + 0.95), (q + 1.2, 4.3, z + 0.95)], (1.0, 0.66, 0.34), (0.2, 0.12))]; [h.box((q - 1.2 + i * 0.6 - 0.03, 3.08, z + 0.35), (q - 1.2 + i * 0.6 + 0.03, 5.52, z + 0.40), IRON, (0.6, 0)) for i in range(0)]
    for i in range(R.randint(2, 4)):
        a, b = R.uniform(x0 + 1, x1 - 1.5), R.uniform(1.4, D - 6); w = R.uniform(0.8, 1.3); h.box((a - w / 2, b - 0.45, z + 0.18), (a + w / 2, b + 0.45, z + 1.05), (0.33, 0.33, 0.32), (0.5, 0), bev=0.03 if lod == 0 else 0); h.tube((a, b, z + 1.05), (a, b, z + 1.09), 0.33, (0.03, 0.03, 0.03), (0.6, 0), 14 if lod == 0 else 8); [h.box((a + q - 0.05, b - 0.4, z), (a + q + 0.05, b + 0.4, z + 0.18), IRON, (0.7, 0)) for q in (-w / 3, w / 3)]
    for i in range(R.randint(2, 5)): a, b = R.uniform(x0 + 0.6, x1 - 0.6), R.uniform(1.0, D - 1); hh = R.uniform(0.5, 1.4); h.tube((a, b, z), (a, b, z + hh), 0.07, STEEL, (0.5, 0), 7); h.tube((a, b, z + hh), (a, b, z + hh + 0.12), 0.13, STEEL, (0.5, 0), 7, r2=0.05)
KIND = {'L': 'centered_large', 'S': 'centered_small', 'D': 'centered_double', 'O': 'offset_small'}
def house(name, cols, floors, D, lod, seed, esc=(), tnk=False, sky=False, bands=(), base='shop', doors=()):
    """cols: one letter for each three metres; the ground floor stays open for shops where doors has none"""
    R = random.Random(seed); h = House(lod); n = len(cols); W = 3 * n; G = 4.0; H = G + 3 * floors
    for f in range(floors):
        z = G + 3 * f; v = 1 if f == 0 else 2 if f < floors - 1 else 3
        for i, c in enumerate(cols):
            x = -W / 2 + 3 * (i + 1)
            if c == 'O': h.piece('wall_window_offset_small_0' + {1: '1', 2: '3', 3: '5'}[v], x, z); h.piece('window_offset_small_0' + {1: '1', 2: '3', 3: '5'}[v], x, z)
            elif c == '-': h.piece('wall_standard_standard_01', x, z)
            else: h.bay(KIND[c], v, x, z)
            if f in bands or f == 0: h.piece('cornice_standard_standard_01', x, z - (0.10 if f else 0.0))
            if c in 'SO' and R.random() < 0.16 and not esc and lod < 2: cooler(h, x - 1.5 if c == 'S' else x - 1.5, z + 0.42, lod)
    for i in range(n): h.piece('crown_standard_standard_01', -W / 2 + 3 * (i + 1), H - 0.30)
    h.box((-W / 2, 0.0, H - 0.1), (W / 2, 0.30, H + 0.52), (0.17, 0.15, 0.14), (0.9, 0))
    for q in (-1, 1): h.box((q * W / 2 - 0.02 if q > 0 else -W / 2 - 0.02, -0.33, H - 0.30), (q * W / 2 + 0.02 if q > 0 else -W / 2 + 0.02, 0.1, H + 0.45), DARK, (0.7, 0))
    h.side(-W / 2, 0, H + 0.2, D, -1); h.side(W / 2, 0, H + 0.2, D, 1)
    for f in range(floors + 1):                                  # back
        z = 0 if f == 0 else G + 3 * (f - 1)
        for i in range(n):
            x = -W / 2 + 3 * i; t = G if f == 0 else 3; h.poly('wall', [(x + 3, D, z), (x, D, z), (x, D, z + t), (x + 3, D, z + t)], uv=[(1, 0), (0, 0), (0, t / 3), (1, t / 3)])
            if R.random() < 0.8: small_window(h, x + 1.5, z + 0.9, D, seed=R.random())
    if D > 9:                                                # a few windows on the end walls
        for q in (-1, 1):
            for f in range(floors):
                for y in (4.0, 8.5):
                    if R.random() < 0.55: z = G + 3 * f + 0.9; x = q * (W / 2 + 0.03); P = [(x, y - 0.5 * q, z), (x, y + 0.5 * q, z), (x, y + 0.5 * q, z + 1.45), (x, y - 0.5 * q, z + 1.45)]; h.poly('glass', P, uv=[(1.0, 0.9), (2.0, 0.9), (2.0, 2.35), (1.0, 2.35)], uv1=(R.random(), 1.0)); [h.box((min(x, x + q * 0.07), y - 0.6, z + a), (max(x, x + q * 0.07), y + 0.6, z + b), DARK, (0.6, 0)) for a, b in ((-0.1, 0), (1.45, 1.57))]
    # what stands at the street between the shops: piers of stone, and doors to the stairs
    for i in range(n + 1):
        if i == 0 or i == n or (i - (1 if 0 in doors else 0)) % 2 == 0 or i in doors or i - 1 in doors:
            x = -W / 2 + 3 * i; a = 0.20 if 0 < i < n else 0.30; x += 0.15 if i == 0 else -0.15 if i == n else 0; h.box((x - a / 2, -0.10, 0), (x + a / 2, 0.30, G), (0.105, 0.10, 0.098), (0.62, 0), bev=0.02); h.box((x - a / 2 - 0.05, -0.15, 0), (x + a / 2 + 0.05, 0.25, 0.55), (0.085, 0.082, 0.08), (0.6, 0), bev=0.02); h.box((x - a / 2 - 0.05, -0.16, G - 0.30), (x + a / 2 + 0.05, 0.25, G - 0.06), (0.10, 0.095, 0.09), (0.6, 0), bev=0.02)
    for i in doors:
        x = -W / 2 + 3 * (i + 1); q = 'wall_door_centered_large_01' if i % 2 == 0 else 'wall_door_centered_small_01'; h.piece(q, x, 0.36); h.piece(q[5:], x, 0.36); h.box((x - 3, -0.02, 3.36), (x, 0.3, G), (0.105, 0.10, 0.098), (0.62, 0)); h.box((x - 3, -0.02, 0), (x, 0.3, 0.36), (0.105, 0.10, 0.098), (0.62, 0)); [h.box((x - 2.55, -0.32 * (k + 1), 0), (x - 0.45, 0, 0.36 - 0.12 * k), (0.15, 0.145, 0.14), (0.7, 0), bev=0.012) for k in range(3)]
        for q in (-2.32, -0.68): h.box((x + q - 0.07, -0.30, 2.2), (x + q + 0.07, -0.12, 2.55), (1.0, 0.70, 0.38), (0.4, 0.6)); h.box((x + q - 0.09, -0.32, 2.55), (x + q + 0.09, 0.0, 2.60), IRON, (0.5, 0))
    for i in esc: escape(h, -W / 2 + 3 * i, floors, G + 0.35, 3.0, lod)
    h.tube((W / 2 - 0.25, -0.09, 0.2), (W / 2 - 0.25, -0.09, H - 0.35), 0.05, DARK, (0.5, 0), 7 if lod == 0 else 4, caps=False)
    roof(h, W, D, H, lod, R, tnk, sky); o = h.make(f'{name}_{lod}'); o['w'] = W; o['h'] = H; return o
# ---------- the gatehouse: an office built across the street, with a steel roller gate. info code 6: lights that come on when it opens
STONE, STONE2 = (0.115, 0.110, 0.104), (0.085, 0.082, 0.078)
def gatehouse(lod):
    R = random.Random(31); h = House(lod); W, D, A, Z = 24.0, 7.0, 7.7, 6.2; n = 8; e = 0.03 if lod == 0 else 0; H = Z + 1.0 + 6.0
    for front in (0, 1):
        g = House(lod); g.id = 40 * front
        for f in range(2):
            for i, c in enumerate('SLLDDLLS'): g.bay(KIND[c], 2 if f == 0 else 3, -W / 2 + 3 * (i + 1), Z + 1.0 + 3 * f)
        for i in range(n): x = -W / 2 + 3 * (i + 1); g.piece('cornice_standard_standard_01', x, Z + 1.0); g.piece('crown_standard_standard_01', x, H - 0.30)
        # stone below: two massive piers, each with a steel door for people, and a beam with a stepped edge
        for q in (-1, 1):
            a, b = (A, W / 2) if q > 0 else (-W / 2, -A); g.box((a, -0.45, 0), (b, 0.6, 0.7), STONE2, (0.6, 0), bev=e); m = (a + b) / 2
            for x0, x1 in ((a, m - 0.62), (m + 0.62, b)): g.box((x0, -0.30, 0.7), (x1, 0.6, Z), STONE, (0.66, 0), bev=e); [g.box((x0 + 0.05, -0.34, z), (x1 - 0.05, -0.28, z + 0.68), STONE, (0.68, 0), bev=0.02) for z in ([0.76 + 0.75 * i for i in range(7)] if lod == 0 else [])]
            g.box((m - 0.62, -0.30, 2.55), (m + 0.62, 0.6, Z), STONE, (0.66, 0), bev=e); g.box((m - 0.60, -0.02, 0.10), (m + 0.60, 0.05, 2.5), (0.035, 0.05, 0.052), (0.42, 0), bev=0.01); g.box((m + 0.42, -0.06, 1.0), (m + 0.47, -0.02, 1.25), STEEL, (0.25, 0)); g.box((m - 0.75, -0.50, 2.62), (m + 0.75, -0.28, 2.72), STONE2, (0.6, 0)); g.box((m - 0.10, -0.42, 2.86), (m + 0.10, -0.30, 3.14), (1.0, 0.80, 0.55), (0.4, 0.55)); g.box((m - 0.13, -0.44, 3.14), (m + 0.13, -0.28, 3.19), IRON, (0.4, 0))
            g.box((q * A - 0.22 if q > 0 else -A - 0.04, -0.52, 0), (q * A + 0.04 if q > 0 else -A + 0.22, 0.75, Z), (0.055, 0.057, 0.060), (0.38, 0), bev=0.012)            # rails of the gate
            for z in range(4): g.box((q * A - 0.23 if q > 0 else -A + 0.0, -0.53, 0.25 + z * 0.36), (q * A - 0.0 if q > 0 else -A + 0.23, -0.518, 0.43 + z * 0.36), (0.62, 0.40, 0.03), (0.5, 0))
        g.box((-W / 2, -0.42, Z), (W / 2, 0.6, Z + 0.62), STONE, (0.66, 0), bev=e); g.box((-W / 2, -0.58, Z + 0.62), (W / 2, 0.6, Z + 0.80), STONE2, (0.6, 0), bev=e); g.box((-W / 2, -0.50, Z + 0.80), (W / 2, 0.6, Z + 1.0), STONE, (0.66, 0), bev=e); g.box((-A, -0.60, Z - 0.75), (A, 0.55, Z + 0.02), (0.060, 0.062, 0.066), (0.40, 0), bev=0.03)
        for k in range(9 if lod == 0 else 0): g.box((-A + 0.9 + k * 1.7, -0.615, Z - 0.70), (-A + 0.96 + k * 1.7, -0.598, Z - 0.03), (0.045, 0.046, 0.05), (0.4, 0))
        M = Matrix.Identity(4) if not front else T(0, D, 0, rz=math.pi)
        for m, L in g.b.items():
            for P, N, U, V, C in L: X = np.array(M); h.tri(m, P @ X[:3, :3].T + X[:3, 3], N @ X[:3, :3].T, U, V, C)
    # the way through, with its lamps
    for q in (-1, 1): x = q * (A + 0.0); P = [(x, 0.6, 0), (x, D - 0.6, 0), (x, D - 0.6, Z), (x, 0.6, Z)]; h.poly('paint', P if q < 0 else P[::-1], (0.20, 0.195, 0.185), (0.55, 7.0)); [h.box((x - 0.16 if q > 0 else x, y - 0.3, 0), (x if q > 0 else x + 0.16, y + 0.3, Z), (0.17, 0.165, 0.158), (0.6, 7.0)) for y in (1.6, 3.5, 5.4)]
    h.poly('paint', [(-A, D - 0.6, Z - 0.02), (A, D - 0.6, Z - 0.02), (A, 0.6, Z - 0.02), (-A, 0.6, Z - 0.02)], (0.24, 0.235, 0.225), (0.6, 7.0)); [h.box((-A, y - 0.14, Z - 0.34), (A, y + 0.14, Z - 0.02), (0.06, 0.062, 0.066), (0.4, 7.0)) for y in (1.7, 3.5, 5.3)]; [h.box((x - 0.55, y - 0.07, Z - 0.30), (x + 0.55, y + 0.07, Z - 0.24), (1.0, 0.86, 0.66), (0.3, 6.0)) for x in (-6, -3.6, -1.2, 1.2, 3.6, 6) for y in (2.6, 4.4)]
    for q in (-1, 1): P = [(q * W / 2, 0, 0), (q * W / 2, D, 0), (q * W / 2, D, H + 0.2), (q * W / 2, 0, H + 0.2)]; h.poly('wall', P if q > 0 else P[::-1], uv=[(0, 0), (D / 3, 0), (D / 3, H / 3), (0, H / 3)] if q > 0 else [(0, H / 3), (D / 3, H / 3), (D / 3, 0), (0, 0)])
    h.poly('paint', [(-W / 2, 0.3, H), (W / 2, 0.3, H), (W / 2, D - 0.3, H), (-W / 2, D - 0.3, H)], TAR, (0.85, 0)); [h.box((-W / 2, y, H - 0.1), (W / 2, y + 0.3, H + 0.52), (0.17, 0.15, 0.14), (0.9, 0)) for y in (0, D - 0.3)]
    for i in range(3): a = -7 + i * 6.5; h.box((a - 0.9, 2.6, H + 0.15), (a + 0.9, 4.2, H + 1.2), (0.33, 0.33, 0.32), (0.5, 0), bev=0.03 if lod == 0 else 0)
    o = h.make(f'gate_{lod}'); return o
def shutter(lod):
    """the steel curtain: ribs, a heavy bottom bar with black and yellow stripes"""
    h = Heap(); A, Z = 7.62, 5.5; n = 46 if lod == 0 else 23; k = Z / n; c, r = (0.155, 0.160, 0.165), (0.36, 0)
    for i in range(n):
        z = 0.22 + (Z - 0.22) * i / n; t = (Z - 0.22) / n
        for sg in (-1, 1): p = [(z, 0.0), (z + t * 0.32, 0.045), (z + t * 0.68, 0.045), (z + t, 0.0)]; [h.poly('paint', [(-A * sg * -1 if 0 else -A, sg * (0.02 + d0), z0), (A, sg * (0.02 + d0), z0), (A, sg * (0.02 + d1), z1), (-A, sg * (0.02 + d1), z1)][::-1 if sg > 0 else 1], c, r) for (z0, d0), (z1, d1) in zip(p, p[1:])]
    h.box((-A, -0.09, 0.0), (A, 0.09, 0.26), (0.05, 0.05, 0.052), (0.4, 0), bev=0.01)
    for i in range(26): x = -A + 0.05 + i * (2 * A - 0.1) / 26; w = (2 * A - 0.1) / 52; [h.poly('paint', [(x, y, 0.03), (x + w, y, 0.03), (x + w + 0.12, y, 0.23), (x + 0.12, y, 0.23)][::1 if y < 0 else -1], (0.72, 0.47, 0.03), (0.45, 0)) for y in (-0.092, 0.092)]
    for x in (-4.6, 4.6): h.box((x - 0.25, -0.12, 1.0), (x + 0.25, -0.06, 1.08), STEEL, (0.3, 0), bev=0.01)
    return h.make(f'shutter_{lod}')
def sign(name, s, col):
    h = Heap(); h.box((-1.75, -0.10, -0.42), (1.75, 0.10, 0.42), (0.035, 0.036, 0.04), (0.35, 0), bev=0.03); h.poly('paint', [(-1.66, -0.104, -0.33), (1.66, -0.104, -0.33), (1.66, -0.104, 0.33), (-1.66, -0.104, 0.33)], tuple(v * 0.10 for v in col), (0.25, 0.35)); text(h, s, T(0, -0.112, -0.01), 0.58, 'arialbd.ttf', col, 0.85, fill=True, res=3); return h.make(name + '_0')
def plate(name, s): h = Heap(); text(h, s, T(0, -0.06, 0), 0.50, 'georgiab.ttf', (0.62, 0.47, 0.26), 0.20, fill=True, depth=0.04, res=3); return h.make(name + '_0')
OUT = []
SET = {'A': ('SDDS', 4, 12, 3, (2,), True, False, (3,), ()), 'B': ('LLLLL', 3, 12, 5, (), False, True, (1, 2), (2,)), 'C': ('OSO', 3, 11, 9, (), False, False, (2,), (0,)), 'D': ('SDLLDS', 4, 13, 12, (), True, True, (1, 3), ()), 'E': ('DLLD', 2, 12, 17, (), False, True, (), ()), 'F': ('LSSL', 4, 12, 21, (3,), False, False, (1,), (0, 3))}
for k, (c, f, d, sd, esc, tk, sk, bands, doors) in SET.items():
    for lod in (0, 1, 2): OUT.append(house(k, c, f, d, lod, sd, esc, tk, sk, bands, 'shop', doors))
for lod in (0, 1): OUT += [gatehouse(lod), shutter(lod)]
OUT += [sign('closed', 'CLOSED', (1.0, 0.10, 0.05)), sign('open', 'OPEN', (0.25, 1.0, 0.50)), plate('forms', 'OFFICE OF FORMS'), plate('permits', 'OFFICE OF PERMITS'), plate('records', 'OFFICE OF RECORDS')]
export('E:/portfolio/valley/public/models/city_houses.glb', OUT, 50)
