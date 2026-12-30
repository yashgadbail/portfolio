# Seven shops with real depth for the ground floors, a rolled-down one, and their signs of bent glass tubes. The names are made up.
import sys, math, random; sys.path.insert(0, 'E:/portfolio/valley/blender'); from city_lib import *
PL = 'source/magic/cityplain/'
bpy.ops.wm.read_factory_settings(use_empty=True)
PX, N = 1024, 4; ATLAS = np.zeros((PX, PX, 4), np.float32); ATLAS[..., 3] = 1; CELL = {}; GOOD = {}
def cell(im):
    if im.name in CELL: return CELL[im.name]
    px = PX // N; j = im.copy(); j.scale(px, px); a = np.array(j.pixels[:], np.float32).reshape(px, px, 4); key = round(float(a[..., :3].mean()), 4)
    if key in CELL: CELL[im.name] = CELL[key]; return CELL[key]
    c = len(set(CELL.values())); assert c < N * N, 'atlas full'; CELL[key] = c; y, x = divmod(c, N); ATLAS[y * px:(y + 1) * px, x * px:(x + 1) * px, :3] = a[..., :3]; CELL[im.name] = c; return c
def good(slug, tris, pick=None):
    good_(slug, tris, pick, slug); good_(slug, max(120, tris * (0.12 if 'guitar' in slug or 'drum' in slug else 0.24)), pick, slug + ":")
def good_(slug, tris, pick, key):
    """a real model, thinned, with its picture moved into the shared one"""
    out = []; ms = [(n, me) for n, me in load(PL + slug + '.glb', slug) if not pick or pick(n)]; tot = sum(len(m.polygons) for _, m in ms)
    for n, me in ms:
        q = thinner(me, max(0.05, tris / tot), key + n + 'thin') if tris < tot else me; A = arrays(q)
        for k, (P, Nn, U, C) in A.items():
            mt = bpy.data.materials.get(k); im = next((x.image for x in mt.node_tree.nodes if x.type == 'TEX_IMAGE' and x.image and any(l.to_socket.name != 'Emission Color' for l in x.outputs[0].links)), None) if mt and mt.use_nodes else None; b = mt.node_tree.nodes.get('Principled BSDF') if mt and mt.use_nodes else None; col = tuple(b.inputs['Base Color'].default_value[:3]) if b and not im else (1, 1, 1); u = U % 1.0001
            if im: c = cell(im); y, x = divmod(c, N); u = (np.clip(u, 0.004, 0.996) + (x, y)) / N
            out.append(('goods' if im else 'paint', P, Nn, u, col, k))
    P = np.concatenate([o[1] for o in out]).reshape(-1, 3); GOOD[key] = out; print('GOOD', slug, sum(len(o[1]) for o in out), 'low', P.min(0).round(2), 'high', P.max(0).round(2), [o[5] for o in out][:6])
IN = 2.0                                                                 # code: lit by the lamps inside the shop
def place(h, slug, M, code=IN, tint=1.0):
    X = np.array(M); R = np.linalg.inv(X[:3, :3]).T
    for m, P, Nn, U, col, k in GOOD[slug if h.lod == 0 else slug + ':']:
        n = Nn @ R.T; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9); q = len(P); glow = 0.8 if 'flame' in k or 'bulb' in k else code; h.tri(m, P @ X[:3, :3].T + X[:3, 3], n, U, np.broadcast_to(np.array((0.45, glow)), (q, 3, 2)).copy(), np.broadcast_to(np.array(col) * tint, (q, 3, 3)).copy())
good('acoustic-guitar', 1000); good('drum-kit', 4200); good('electric-guitar-set', 2400); good('microphone-set', 1400); good('split-leaf-monstera', 1400); good('elephant-ear-plant', 1000); good('banana-plant', 1800, lambda n: 'fruit' not in n); good('tree-philodendron', 1500); good('wooden-chair', 700); good('camera-tripod', 1000); good('digital-camera', 700, lambda n: 'strap' not in n); good('storm-lantern', 900)
W2, HT, DP = 2.9, 3.92, 4.4
def front(h, col, R, door=0, awn=None, riser=0.5, lod=0, gold=(0.75, 0.52, 0.22)):
    """timber shop front: door 0 middle, -1 left, 1 right"""
    e = 0.014 if lod == 0 else 0; P = lambda a, b, c=col, r=0.38, bv=e: h.box(a, b, c, (r, 0), bev=bv); dk = tuple(c * 0.7 for c in col)
    dx = {0: 0.0, -1: -2.15, 1: 2.15}[door]; d0, d1 = dx - 0.5, dx + 0.5; x0, x1 = -W2, W2
    for q in (x0, x1 - 0.16): P((q, -0.07, 0), (q + 0.16, 0.12, 3.2)); P((q - 0.02, -0.10, 0), (q + 0.18, 0.12, 0.22), dk); P((q - 0.02, -0.10, 3.02), (q + 0.18, 0.12, 3.2), dk)
    spans = [(a, b) for a, b in ((x0 + 0.16, d0 - 0.07), (d1 + 0.07, x1 - 0.16)) if b - a > 0.3]
    for a, b in spans:
        P((a, 0.0, 0.02), (b, 0.10, riser)); P((a - 0.01, -0.05, riser), (b + 0.01, 0.12, riser + 0.06), dk); k = max(1, round((b - a) / 1.15)); w = (b - a) / k
        for i in range(k): P((a + i * w + 0.10, -0.018, 0.10), (a + (i + 1) * w - 0.10, 0.02, riser - 0.08), dk)
        for i in range(k + 1): q = a + i * w; P((q - 0.022, 0.0, riser + 0.06), (q + 0.022, 0.08, 3.05))
        P((a, 0.0, 2.52), (b, 0.09, 2.57)); P((a, 0.0, 3.0), (b, 0.10, 3.2)); h.poly('pane', [(a, 0.05, riser + 0.06), (b, 0.05, riser + 0.06), (b, 0.05, 3.0), (a, 0.05, 3.0)], (1, 1, 1), (0.05, 0))
    # the door stands back in a small porch
    y = 0.85; [P((q - 0.035, 0.0, 0), (q + 0.035, 0.08, 3.1)) for q in (d0 - 0.035, d1 + 0.035)]
    for q, s in ((d0 - 0.03, 1), (d1 + 0.03, -1)): P((q - 0.02, 0.05, 0.02), (q + 0.02, y, riser)); P((q - 0.02, 0.05, riser), (q + 0.02, y, riser + 0.05), dk); g = [(q, 0.05, riser + 0.05), (q, y, riser + 0.05), (q, y, 2.6), (q, 0.05, 2.6)]; h.poly('pane', g if s < 0 else g[::-1], (1, 1, 1), (0.05, 0)); P((q - 0.02, 0.05, 2.6), (q + 0.02, y, 3.05))
    h.poly('paint', [(d0, 0.0, 0.03), (d1, 0.0, 0.03), (d1, y, 0.03), (d0, y, 0.03)], (0.20, 0.19, 0.18), (0.5, 0)); h.poly('paint', [(d1, 0.0, 2.95), (d0, 0.0, 2.95), (d0, y, 2.95), (d1, y, 2.95)], (0.32, 0.30, 0.27), (0.7, 0)); h.tube((dx, 0.42, 2.93), (dx, 0.42, 2.945), 0.09, (1.0, 0.78, 0.50), (0.5, 0.9), 12)
    for a, b in (((d0, y, 0.03), (d0 + 0.10, y + 0.045, 2.35)), ((d1 - 0.10, y, 0.03), (d1, y + 0.045, 2.35)), ((d0 + 0.10, y, 0.03), (d1 - 0.10, y + 0.045, 0.36)), ((d0 + 0.10, y, 2.23), (d1 - 0.10, y + 0.045, 2.35)), ((d0, y, 2.35), (d1, y + 0.06, 2.42)), ((d0, y, 2.88), (d1, y + 0.06, 3.1))): P(a, b)
    h.poly('pane', [(d0 + 0.10, y + 0.02, 0.36), (d1 - 0.10, y + 0.02, 0.36), (d1 - 0.10, y + 0.02, 2.23), (d0 + 0.10, y + 0.02, 2.23)], (1, 1, 1), (0.05, 0)); h.poly('pane', [(d0, y + 0.02, 2.42), (d1, y + 0.02, 2.42), (d1, y + 0.02, 2.88), (d0, y + 0.02, 2.88)], (1, 1, 1), (0.05, 0)); h.tube((d1 - 0.15, y - 0.05, 0.95), (d1 - 0.15, y - 0.05, 1.35), 0.013, gold, (0.25, 0), 6)
    # the board above, with its mouldings
    P((x0, -0.10, 3.2), (x1, 0.12, 3.76)); P((x0 - 0.03, -0.17, 3.76), (x1 + 0.03, 0.12, 3.83), dk); P((x0 - 0.06, -0.24, 3.83), (x1 + 0.06, 0.12, HT), col); P((x0 - 0.02, -0.13, 3.17), (x1 + 0.02, 0.12, 3.215), dk)
    if awn:
        c1, c2, out, z0, z1 = awn[0], awn[1], 1.25, 3.16, 2.52; n = 14 if lod == 0 else 7; w = (x1 - x0) / n
        for i in range(n):
            c = c1 if i % 2 == 0 else c2; a, b = x0 + i * w, x0 + (i + 1) * w; sg = 0.05; mid = [( -0.10 - out * 0.5, (z0 + z1) / 2 - sg)]
            pts = [(-0.10, z0), (-0.10 - out * 0.5, (z0 + z1) / 2 - sg), (-0.10 - out, z1)]
            for (y0, q0), (y1, q1) in zip(pts, pts[1:]): h.poly('paint', [(a, y1, q1), (b, y1, q1), (b, y0, q0), (a, y0, q0)], c, (0.85, 3.0)); h.poly('paint', [(b, y1, q1 - 0.004), (a, y1, q1 - 0.004), (a, y0, q0 - 0.004), (b, y0, q0 - 0.004)], c, (0.85, 3.0))
            h.poly('paint', [(a, -0.10 - out, z1 - 0.20), (b, -0.10 - out, z1 - 0.20), (b, -0.10 - out, z1), (a, -0.10 - out, z1)], c, (0.85, 3.0)); h.poly('paint', [(b, -0.095 - out, z1 - 0.20), (a, -0.095 - out, z1 - 0.20), (a, -0.095 - out, z1), (b, -0.095 - out, z1)], c, (0.85, 3.0))
        for q in (x0 + 0.05, x1 - 0.05): h.tube((q, -0.05, 2.45), (q, -0.10 - out, z1 + 0.0), 0.014, (0.05, 0.05, 0.05), (0.4, 0), 5)
        h.tube((x0, -0.10 - out, z1), (x1, -0.10 - out, z1), 0.018, (0.06, 0.06, 0.06), (0.4, 0), 5)
def hall(h, floor, wall, ceil=(0.62, 0.60, 0.56), tiles=None):
    x0, x1, y0, y1, z0, z1 = -W2 + 0.02, W2 - 0.02, 0.10, DP, 0.04, 3.12; C = (0.7, IN)
    if tiles:
        n, m = 12, 9
        for i in range(n):
            for j in range(m): a, b = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m; h.poly('paint', [(a, b, z0), (a + (x1 - x0) / n, b, z0), (a + (x1 - x0) / n, b + (y1 - y0) / m, z0), (a, b + (y1 - y0) / m, z0)], tiles[(i + j) % 2], (0.3, IN))
    else: h.poly('paint', [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], floor, (0.4, IN))
    h.poly('paint', [(x0, y1, z1), (x1, y1, z1), (x1, y0, z1), (x0, y0, z1)], ceil, C); h.poly('paint', [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], wall, C); h.poly('paint', [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], wall, C); h.poly('paint', [(x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, y1, z1)], wall, C); h.box((x0, y1 - 0.02, z0), (x1, y1, z0 + 0.14), tuple(c * 0.5 for c in wall), C, skip='b')
def pendant(h, x, y, z, r=0.13, col=(1.0, 0.74, 0.42), g=0.9, lod=0): n = 12 if lod == 0 else 6; h.tube((x, y, z + r), (x, y, 3.1), 0.006, (0.02, 0.02, 0.02), (0.5, IN), 4, caps=False); [h.tube((x, y, z + r * a), (x, y, z + r * b), r * p, col, (0.4, g), n, r2=r * q, caps=False) for a, b, p, q in ((-1, -0.7, 0.05, 0.71), (-0.7, 0, 0.71, 1.0), (0, 0.7, 1.0, 0.71), (0.7, 1, 0.71, 0.1))]
def tubelight(h, x, y, L, col=(0.80, 0.92, 1.0), g=0.9): h.box((x - L / 2, y - 0.06, 3.04), (x + L / 2, y + 0.06, 3.12), (0.7, 0.7, 0.7), (0.5, IN)); h.tube((x - L / 2 + 0.04, y, 3.02), (x + L / 2 - 0.04, y, 3.02), 0.018, col, (0.4, g), 6)
def shelf(h, x0, x1, y, zs, d=0.3, col=(0.24, 0.14, 0.08)):
    for z in zs: h.box((x0, y - d, z), (x1, y, z + 0.028), col, (0.6, IN))
    for q in (x0, x1 - 0.03): h.box((q, y - d, zs[0]), (q + 0.03, y, zs[-1] + 0.45), col, (0.6, IN))
def books(h, x0, x1, y, z, R, top=0.32, depth=0.2, lod=0):
    x = x0 + 0.04; pal = [(0.42, 0.06, 0.05), (0.06, 0.12, 0.26), (0.10, 0.22, 0.13), (0.62, 0.50, 0.30), (0.12, 0.10, 0.09), (0.50, 0.26, 0.08), (0.70, 0.66, 0.56), (0.20, 0.28, 0.32), (0.34, 0.10, 0.18)]
    while x < x1 - 0.07:
        w = R.uniform(0.02, 0.055) * (1 if lod == 0 else 3); hh = R.uniform(0.17, top - 0.06)
        if R.random() < 0.05: x += R.uniform(0.05, 0.2); continue
        c = R.choice(pal); f = R.uniform(0.7, 1.25); h.box((x, y - depth + R.uniform(0, 0.03), z), (x + w - 0.003, y - 0.03, z + hh), tuple(v * f for v in c), (0.6, IN), skip='b,k'); x += w
def counter(h, x0, x1, y0, y1, z=1.02, col=(0.20, 0.12, 0.075), top=(0.34, 0.33, 0.31)): h.box((x0, y0, 0.04), (x1, y1, z), col, (0.5, IN), bev=0.01); h.box((x0 - 0.04, y0 - 0.05, z), (x1 + 0.04, y1 + 0.03, z + 0.045), top, (0.2, IN), bev=0.01)
def bottles(h, x0, x1, y, z, R, lod): 
    x = x0 + 0.07
    while x < x1 - 0.05: c = R.choice([(0.05, 0.16, 0.07), (0.32, 0.14, 0.03), (0.55, 0.50, 0.42), (0.10, 0.10, 0.14), (0.40, 0.05, 0.03)]); hh = R.uniform(0.18, 0.27); n = 7 if lod == 0 else 4; h.tube((x, y - 0.12, z), (x, y - 0.12, z + hh * 0.65), 0.036, c, (0.15, IN), n); h.tube((x, y - 0.12, z + hh * 0.65), (x, y - 0.12, z + hh), 0.030, c, (0.15, IN), n, r2=0.012); x += R.uniform(0.085, 0.13)
def picture(h, x, z, w, t, y, R, frame=(0.03, 0.03, 0.03)):
    h.box((x - w / 2 - 0.02, y - 0.025, z - 0.02), (x + w / 2 + 0.02, y, z + t + 0.02), frame, (0.4, IN)); k = 4; a = (R.uniform(0.1, 0.5), R.uniform(0.1, 0.5), R.uniform(0.1, 0.5)); b = (R.uniform(0.2, 0.8), R.uniform(0.15, 0.6), R.uniform(0.1, 0.5))
    for i in range(k): f = i / (k - 1); h.poly('paint', [(x - w / 2, y - 0.027, z + t * i / k), (x + w / 2, y - 0.027, z + t * i / k), (x + w / 2, y - 0.027, z + t * (i + 1) / k), (x - w / 2, y - 0.027, z + t * (i + 1) / k)], tuple(p * (1 - f) + q * f for p, q in zip(a, b)), (0.3, IN))
SG = T(0, -0.135, 3.48)
def photo(h, i, x, z, w, t, y, frame):
    """a printed picture of the ride itself behind glass, with a white border"""
    h.box((x - w / 2 - 0.05, y - 0.03, z - 0.05), (x + w / 2 + 0.05, y, z + t + 0.05), frame, (0.35, IN)); h.poly('paint', [(x - w / 2 - 0.025, y - 0.032, z - 0.025), (x + w / 2 + 0.025, y - 0.032, z - 0.025), (x + w / 2 + 0.025, y - 0.032, z + t + 0.025), (x - w / 2 - 0.025, y - 0.032, z + t + 0.025)], (0.62, 0.61, 0.58), (0.4, IN))
    im = bpy.data.images.get(f'city-photo{i}.png') or bpy.data.images.load(f'E:/portfolio/valley/source/bake/city-photo{i}.png'); c = cell(im); cy, cx = divmod(c, N); a = min(1, w / t), min(1, t / w); u0, u1, v0, v1 = 0.5 - a[0] / 2 + 0.01, 0.5 + a[0] / 2 - 0.01, 0.5 - a[1] / 2 + 0.01, 0.5 + a[1] / 2 - 0.01; k = 0.045
    h.poly('goods', [(x - w / 2 + k, y - 0.034, z + k), (x + w / 2 - k, y - 0.034, z + k), (x + w / 2 - k, y - 0.034, z + t - k), (x - w / 2 + k, y - 0.034, z + t - k)], (1, 1, 1), (0.3, IN), uv=[((cx + u0) / N, (cy + v0) / N), ((cx + u1) / N, (cy + v0) / N), ((cx + u1) / N, (cy + v1) / N), ((cx + u0) / N, (cy + v1) / N)])
def shop(kind, lod):
    R = random.Random(kind + 'x'); h = Heap(); h.lod = lod; near = lod == 0; tr = 1 if near else 0
    if kind == 'music':
        front(h, (0.028, 0.045, 0.040), R, 0, None, 0.45, lod); hall(h, (0.22, 0.12, 0.065), (0.30, 0.13, 0.10)); text(h, 'Ondolay Strings', SG, 0.44, 'segoesc.ttf', (1.0, 0.50, 0.16), 3.0 if 0 else 1.0, 0.013, res=2 if near else 1)
        for i, x in enumerate((-2.45, -1.95, -1.45, 1.35, 1.85, 2.35)): place(h, 'acoustic-guitar', T(x, DP - 0.14, 1.35 + 0.12 * (i % 2), rx=0.06)); 
        if near:
            for i, x in enumerate((-2.2, -1.7, 1.6, 2.1)): place(h, 'acoustic-guitar', T(x, DP - 0.14, 0.32, rx=0.06))
        place(h, 'drum-kit', T(-1.65, 1.35, 0.045, rz=0.25)); place(h, 'electric-guitar-set', T(1.55, 1.0, 0.045, rz=-0.3)); place(h, 'microphone-set', T(1.35, 2.6, 0.045)); counter(h, -0.9, 0.9, 3.2, 3.7); [pendant(h, x, 1.6, 2.35, lod=lod) for x in (-1.7, 0, 1.7)]; [picture(h, x, 1.75, 0.5, 0.65, DP, R) for x in (-0.55, 0.15)] if near else 0
    if kind == 'plants':
        front(h, (0.055, 0.085, 0.060), R, 1, ((0.10, 0.17, 0.12), (0.62, 0.60, 0.52)), 0.45, lod); hall(h, (0.30, 0.28, 0.25), (0.42, 0.44, 0.38)); text(h, 'Sorrelwick', SG, 0.42, 'georgiai.ttf', (0.72, 1.0, 0.62), 0.8, 0.013, res=2 if near else 1)
        pot = lambda x, y, z, r, c=(0.42, 0.18, 0.10): (h.tube((x, y, z), (x, y, z + r * 1.5), r * 0.72, c, (0.8, IN), 12 if near else 6, r2=r), h.tube((x, y, z + r * 1.32), (x, y, z + r * 1.5), r * 1.08, c, (0.8, IN), 12 if near else 6))
        for s, x, y, z, k in (('split-leaf-monstera', -1.9, 1.05, 0.55, 0.55), ('elephant-ear-plant', -0.6, 0.95, 0.50, 0.50), ('banana-plant', -2.3, 2.9, 0.05, 0.50), ('tree-philodendron', 0.55, 1.1, 0.50, 0.42), ('split-leaf-monstera', 0.3, 3.2, 1.35, 0.40), ('tree-philodendron', -1.0, 3.4, 1.35, 0.35), ('elephant-ear-plant', 1.6, 3.5, 1.35, 0.42), ('elephant-ear-plant', -1.35, 2.2, 0.25, 0.42)):
            if near or k > 0.45: pot(x, y, max(0.05, z - 0.30), 0.21, R.choice([(0.42, 0.18, 0.10), (0.55, 0.53, 0.48), (0.10, 0.16, 0.18)])); place(h, s, T(x, y, z, rz=R.uniform(0, 6), k=k))
        h.box((-2.5, 0.55, 0.04), (1.2, 1.45, 0.24), (0.25, 0.16, 0.10), (0.7, IN)); shelf(h, -2.6, 2.6, DP - 0.05, (1.02, 2.0), 0.45)
        for i in range(9 if near else 4): x = -2.4 + i * 0.58; pot(x, DP - 0.28, 2.03, 0.10, (0.45, 0.2, 0.12)); place(h, 'elephant-ear-plant', T(x, DP - 0.28, 2.17, rz=i, k=0.14))
        [pendant(h, x, 1.8, 2.45, 0.15, (1.0, 0.80, 0.55), lod=lod) for x in (-1.6, 0.4)]
    if kind == 'cafe':
        front(h, (0.075, 0.030, 0.024), R, -1, ((0.26, 0.045, 0.035), (0.26, 0.045, 0.035)), 0.62, lod); hall(h, (0.18, 0.10, 0.055), (0.30, 0.24, 0.17), tiles=((0.05, 0.05, 0.05), (0.52, 0.50, 0.46))); text(h, 'TAMBERRY', SG, 0.36, 'BRITANIC.TTF' if os.path.exists('C:/Windows/Fonts/BRITANIC.TTF') else 'seguisb.ttf', (1.0, 0.30, 0.20), 1.0, 0.013, res=2 if near else 1)
        for x, y in ((-0.6, 1.0), (1.0, 1.0), (2.3, 1.1), (0.2, 2.4)):
            h.tube((x, y, 0.05), (x, y, 0.08), 0.22, (0.03, 0.03, 0.03), (0.4, IN), 12); h.tube((x, y, 0.08), (x, y, 0.74), 0.03, (0.03, 0.03, 0.03), (0.4, IN), 6); h.tube((x, y, 0.74), (x, y, 0.77), 0.34, (0.45, 0.42, 0.38), (0.2, IN), 18 if near else 8)
            if near: h.tube((x + 0.1, y - 0.05, 0.77), (x + 0.1, y - 0.05, 0.85), 0.032, (0.75, 0.73, 0.68), (0.2, IN), 8, r2=0.042); h.tube((x - 0.08, y + 0.08, 0.77), (x - 0.08, y + 0.08, 0.86), 0.03, (0.9, 0.45, 0.12), (0.3, 0.5), 7)
            for q in (-1, 1): place(h, 'wooden-chair', T(x + q * 0.52, y, 0.045, rz=q * math.pi / 2 + R.uniform(-0.3, 0.3)))
        counter(h, -1.0, 2.7, 3.15, 3.6, 1.08); shelf(h, -1.0, 2.7, DP - 0.03, (1.3, 1.72, 2.14), 0.24); [bottles(h, -0.95, 2.65, DP - 0.03, z, R, lod) for z in ((1.328, 1.748, 2.168) if near else (1.328, 1.748))]; [pendant(h, x, 1.05, 1.95, 0.15, (1.0, 0.62, 0.28), 0.9, lod) for x in (-0.6, 1.0, 2.3)]; [pendant(h, x, 3.3, 2.2, 0.09, (1.0, 0.66, 0.33), 0.9, lod) for x in (-0.4, 0.6, 1.6, 2.4)]
    if kind == 'photo':
        front(h, (0.022, 0.022, 0.024), R, 1, None, 0.55, lod); hall(h, (0.16, 0.12, 0.09), (0.30, 0.30, 0.31)); text(h, 'MIRAVANT', T(-0.6, -0.135, 3.48), 0.34, 'seguisb.ttf', (0.80, 0.93, 1.0), 0.8, fill=True, depth=0.02, res=2 if near else 1)
        for x in (-1.9, -0.4): place(h, 'camera-tripod', T(x, 1.0, 0.045, rz=x)); place(h, 'digital-camera', T(x, 1.0, 1.38, rz=math.pi * 0 + 0.3 * x, k=1.25))
        h.box((-2.6, 0.18, 0.56), (1.35, 0.55, 0.60), (0.6, 0.58, 0.55), (0.3, IN))
        for i in range(8 if near else 3): place(h, 'digital-camera', T(-2.35 + i * 0.48 * (1 if near else 2.4), 0.36, 0.605, rz=R.uniform(-0.5, 0.5), k=1.2))
        for i, (x, z, w, t) in enumerate(((-2.1, 1.25, 0.95, 1.25), (-0.95, 1.25, 0.8, 0.55), (-0.95, 1.95, 0.8, 0.55), (0.25, 1.25, 1.1, 1.25), (1.5, 1.4, 0.7, 0.95))): photo(h, (0, 1, 2, 3, 1)[i], x, z, w, t, DP, (0.02, 0.02, 0.02) if i % 2 else (0.16, 0.10, 0.06))
        counter(h, -1.6, 1.0, 2.9, 3.35, 1.0, (0.20, 0.17, 0.14)); [tubelight(h, x, y, 1.5, (0.95, 0.96, 1.0)) for x in (-1.4, 0.6) for y in (1.0, 3.0)]
    if kind == 'books':
        front(h, (0.030, 0.042, 0.080), R, -1, ((0.045, 0.060, 0.12), (0.045, 0.060, 0.12)), 0.5, lod); hall(h, (0.20, 0.12, 0.07), (0.24, 0.20, 0.15)); text(h, 'Pellamere Books', T(0.0, -0.135, 3.48), 0.36, 'georgiab.ttf', (1.0, 0.76, 0.42), 0.7, fill=True, depth=0.02, res=2 if near else 1)
        zs = (0.08, 0.50, 0.92, 1.34, 1.76, 2.18)
        for a, b in ((-2.75, -1.45), (-1.40, -0.05), (0.0, 1.35), (1.40, 2.75)): shelf(h, a, b, DP - 0.03, zs, 0.27); [books(h, a, b, DP - 0.03, z + 0.03, R, 0.40, lod=lod) for z in zs]
        h.box((-1.45, 0.16, 0.56), (2.70, 0.75, 0.62), (0.22, 0.13, 0.08), (0.5, IN))
        for i in range(7 if near else 4): x = -1.2 + i * 0.6 * (1 if near else 1.8); c = R.choice([(0.5, 0.08, 0.05), (0.08, 0.2, 0.32), (0.65, 0.5, 0.2), (0.12, 0.25, 0.16)]); h.box((-0.11, -0.014, 0), (0.11, 0.014, 0.32), c, (0.4, IN), M=T(x, 0.45, 0.63, rx=-0.28, rz=R.uniform(-0.25, 0.25))); [h.box((x + 0.17, 0.32, 0.62 + k * 0.035), (x + 0.36, 0.58, 0.652 + k * 0.035), tuple(v * R.uniform(0.6, 1.2) for v in R.choice([(0.5, 0.08, 0.05), (0.08, 0.2, 0.32), (0.65, 0.5, 0.2)])), (0.5, IN)) for k in range(R.randint(1, 5))]
        for x, y in ((0.4, 2.0), (1.8, 2.0)): h.box((x - 0.5, y - 0.35, 0.05), (x + 0.5, y + 0.35, 0.80), (0.24, 0.14, 0.085), (0.5, IN), bev=0.01); [h.box((x - 0.45 + i * 0.3, y - 0.3, 0.80), (x - 0.22 + i * 0.3, y + 0.02, 0.80 + R.uniform(0.04, 0.22)), R.choice([(0.5, 0.08, 0.05), (0.08, 0.2, 0.32), (0.65, 0.5, 0.2)]), (0.5, IN)) for i in range(3)]
        place(h, 'wooden-chair', T(-0.7, 2.2, 0.045, rz=2.4)); [pendant(h, x, 1.7, 2.3, 0.16, (1.0, 0.70, 0.36), 0.9, lod) for x in (-1.0, 0.7, 2.1)]
    if kind == 'arcade':
        front(h, (0.040, 0.022, 0.060), R, 1, ((0.055, 0.030, 0.095), (0.055, 0.030, 0.095)), 0.35, lod); hall(h, (0.05, 0.045, 0.07), (0.10, 0.06, 0.14), (0.06, 0.05, 0.08)); text(h, 'ARCADINE', T(-0.3, -0.135, 3.48), 0.46, 'impact.ttf', (1.0, 0.16, 0.45), 1.2, 0.014, res=2 if near else 1); h.tube((-2.7, -0.14, 3.24), (2.7, -0.14, 3.24), 0.011, (0.10, 0.75, 1.0), (0.3, 1.0), 6); h.tube((-2.7, -0.14, 3.72), (2.7, -0.14, 3.72), 0.011, (0.10, 0.75, 1.0), (0.3, 1.0), 6)
        for i in range(6):                                           # a row of machines at the back, seen as shapes with lit screens
            x = -2.45 + i * 0.86; c = R.choice([(0.05, 0.06, 0.16), (0.16, 0.03, 0.05), (0.03, 0.10, 0.10)]); y = 3.35; h.box((x - 0.33, y, 0.05), (x + 0.33, y + 0.8, 1.0), c, (0.35, IN), bev=0.015); h.box((x - 0.33, y + 0.28, 1.0), (x + 0.33, y + 0.8, 1.82), c, (0.35, IN), bev=0.015); h.box((x - 0.33, y + 0.06, 1.62), (x + 0.33, y + 0.4, 1.84), c, (0.35, IN), bev=0.015); g = [(0.15, 0.8, 1.0), (1.0, 0.3, 0.6), (0.3, 1.0, 0.45), (1.0, 0.75, 0.2)][i % 4]; h.poly('screen', [(x - 0.26, y + 0.20, 1.06), (x + 0.26, y + 0.20, 1.06), (x + 0.26, y + 0.272, 1.52), (x - 0.26, y + 0.272, 1.52)], g, (0.2, 0.25), uv=[(i % 3 * 0.25, 1.0 - 0.10), (i % 3 * 0.25 + 0.5, 1.0 - 0.10), (i % 3 * 0.25 + 0.5, 0.36), (i % 3 * 0.25, 0.36)]); h.poly('paint', [(x - 0.29, y + 0.055, 1.65), (x + 0.29, y + 0.055, 1.65), (x + 0.29, y + 0.055, 1.81), (x - 0.29, y + 0.055, 1.81)], (g[2], g[0], g[1]), (0.2, 0.35)); h.box((x - 0.33, y - 0.10, 0.92), (x + 0.33, y + 0.2, 1.0), (0.03, 0.03, 0.03), (0.4, IN))
        for y in (1.2, 2.4): h.tube((-2.7, y, 3.05), (2.7, y, 3.05), 0.014, (1.0, 0.22, 0.65) if y < 2 else (0.15, 0.6, 1.0), (0.4, 1.0), 6)
    if kind == 'laundry':
        front(h, (0.30, 0.33, 0.34), R, 0, None, 0.35, lod); hall(h, (0.3, 0.3, 0.3), (0.50, 0.58, 0.58), tiles=((0.40, 0.44, 0.44), (0.62, 0.65, 0.64))); text(h, 'WASHADAY', SG, 0.40, 'arialbd.ttf', (0.35, 0.85, 1.0), 0.9, fill=True, depth=0.02, res=2 if near else 1)
        for i in range(7):
            for z in (0.05, 1.05): x = -2.35 + i * 0.78; h.box((x - 0.36, 3.55, z), (x + 0.36, DP, z + 0.96), (0.55, 0.57, 0.58), (0.3, IN), bev=0.015 if near else 0); h.tube((x, 3.55, z + 0.45), (x, 3.49, z + 0.45), 0.25, (0.62, 0.64, 0.66), (0.18, IN), 18 if near else 9); h.tube((x, 3.49, z + 0.45), (x, 3.485, z + 0.45), 0.19, (0.03, 0.05, 0.06), (0.08, IN), 18 if near else 9); h.box((x - 0.30, 3.535, z + 0.80), (x + 0.10, 3.55, z + 0.90), (0.08, 0.10, 0.11), (0.3, IN)); h.box((x + 0.18, 3.535, z + 0.82), (x + 0.24, 3.55, z + 0.88), (0.3, 1.0, 0.5), (0.3, 0.6))
        for i in range(3): place(h, 'wooden-chair', T(-2.1 + i * 0.6, 0.75, 0.045, rz=math.pi + 0.1 * i))
        counter(h, 1.0, 2.6, 1.6, 2.2, 0.9, (0.5, 0.5, 0.48), (0.6, 0.6, 0.58)); [tubelight(h, x, y, 1.6) for x in (-1.5, 1.4) for y in (1.0, 2.6)]
    if kind == 'shut':
        c = (0.17, 0.18, 0.18); n = 34 if near else 12
        for i in range(n): a, b = 0.03 + 3.12 * i / n, 0.03 + 3.12 * (i + 1) / n; m = (a + b) / 2; h.poly('paint', [(-W2, 0.10, a), (W2, 0.10, a), (W2, 0.065, m), (-W2, 0.065, m)], c, (0.42, 0)); h.poly('paint', [(-W2, 0.065, m), (W2, 0.065, m), (W2, 0.10, b), (-W2, 0.10, b)], c, (0.42, 0))
        for q in (-W2, W2 - 0.12): h.box((q, 0.0, 0), (q + 0.12, 0.14, 3.2), (0.10, 0.10, 0.10), (0.4, 0), bev=0.01)
        h.box((-W2, -0.18, 3.15), (W2, 0.14, 3.62), (0.12, 0.125, 0.125), (0.45, 0), bev=0.02); h.box((-W2, 0.0, 3.62), (W2, 0.14, HT), (0.10, 0.10, 0.10), (0.5, 0)); h.box((-0.12, 0.03, 0.1), (0.12, 0.07, 0.2), (0.06, 0.06, 0.06), (0.4, 0)); h.box((-W2, 0.12, 0), (W2, 0.2, HT), (0.03, 0.03, 0.03), (0.8, 0), skip='f')
    return h.make(f'{kind}_{lod}')
OUT = [shop(k, l) for k in ('music', 'plants', 'cafe', 'photo', 'books', 'arcade', 'laundry', 'shut') for l in (0, 1)]
im = bpy.data.images.new('goods', PX, PX); im.pixels = ATLAS.reshape(-1).tolist(); im.pack(); mat('goods'); m = MATS['goods']; m.node_tree.links.clear(); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = im; b = t.nodes['Principled BSDF']; o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); t.links.new(i.outputs[0], b.inputs['Base Color']); t.links.new(b.outputs[0], o.inputs[0]); print('cells', len(set(CELL.values())))
export('E:/portfolio/valley/public/models/city_shops.glb', OUT, 58)
