import os
# Cars, bus, lamps, signals, street furniture and the arcade cabinet of the rainy city.
import sys, math, random; sys.path.insert(0, 'E:/portfolio/valley/blender'); from city_lib import *
MG = 'source/magic/'; PL = MG + 'cityplain/'
bpy.ops.wm.read_factory_settings(use_empty=True); OUT = []
# ---------- vehicles: info = (roughness, code): 4 paint to tint, 5 wheel (uv = its axle), 10 head lamp, 11 tail lamp, 12 roof sign, 13 lit cabin, 14 glass
def vehicle(slug, name, tris, plain=False, tint=False):
    ms = load(PL + slug + '.glb', name); tot = sum(len(m.polygons) for _, m in ms); allp = np.concatenate([np.array([v.co[:] for v in m.vertices]) for _, m in ms]); zc = allp[:, 2].min(); hubs = []
    for n, me in ms:
        if any('tire' in (m.name if m else '') for m in me.materials):
            for k, (P, N, U, C) in arrays(me).items():
                if 'tire' in k:
                    q = P.reshape(-1, 3); 
                    for s in (q[:, 1] < q[:, 1].mean(), q[:, 1] >= q[:, 1].mean()) if np.ptp(q[:, 1]) > 1.5 else (np.ones(len(q), bool),): r = q[s]; hubs.append(((r[:, 1].min() + r[:, 1].max()) / 2, (r[:, 2].min() + r[:, 2].max()) / 2, np.ptp(r[:, 2]) / 2))
    print('CAR', name, tot, 'box', allp.min(0).round(2), allp.max(0).round(2), 'hubs', [tuple(round(v, 3) for v in h) for h in hubs])
    for lod, want in enumerate(tris):
        h = Heap()
        for n, me in ms:
            if plain and any(k in (m.name if m else '') for m in me.materials for k in ('sign_', 'door_panel')) : 
                if len(me.materials) == 1: continue
            q = thinner(me, max(0.03, want / tot), f'{name}{n}{lod}') if want < tot and len(me.polygons) > (320 if lod == 0 else 130) else me
            for k, (P, N, U, C) in arrays(q).items():
                if lod and any(k.startswith(v) for v in (('leather', 'interior', 'screen', 'caliper', 'brake', 'mirror_glass') if slug != 'city-bus' else ('screen', 'driver', 'pole', 'hub'))): continue
                b = bpy.data.materials[k].node_tree.nodes['Principled BSDF']; c = tuple(b.inputs['Base Color'].default_value[:3]); r = b.inputs['Roughness'].default_value; g = 0.0; u = U * 0
                if k.startswith('paint') or (plain and ('checker' in k or 'door_panel' in k)): g = 4.0; c = (1, 1, 1) if tint else c
                if plain and ('sign' in k or (k.split('.')[0] == 'trim_matte' and P[..., 2].min() > 1.2)): continue
                w = k.split('.')[0].split('_'); rim = ('rim' in w or 'rims' in w) and 'body' not in w
                if lod == 0: print('MAT', name, k, len(P))
                if 'tire' in w or rim or 'caliper' in w or 'brake' in w or 'hub' in w or 'wheel' in w:
                    if 'caliper' not in k:
                        g = 5.0; m = P.reshape(-1, 3).mean(0); y = P[..., 1]; H = np.array(hubs); j = np.argmin(np.abs(y.mean(1)[:, None] - H[None, :, 0]), 1); u = np.repeat(H[j][:, None, :2], 3, 1).copy(); u[..., 0] = -u[..., 0]
                    if rim or 'brake' in w: c = tuple(v * 0.75 for v in c); r = 0.3
                if 'light_front' in k: g = 10.0; c = (1.0, 0.95, 0.86)
                if 'light_rear' in k: g = 11.0; c = (1.0, 0.045, 0.02)
                if 'sign_glow' in k: g = 12.0; c = (1.0, 0.80, 0.42)
                if 'glass' in k and 'mirror' not in k: g = 20.0 if slug == 'city-bus' else 14.0; c = (0.012, 0.014, 0.016); r = 0.04
                if 'reflector' in k or 'mirror' in k: c = (0.20, 0.205, 0.21); r = 0.42
                if slug == 'city-bus' and k.startswith(('ceiling', 'floor', 'interior', 'seat', 'pole', 'driver')): c = (0.008, 0.009, 0.010); r = 0.9
                if slug == 'city-bus' and k.startswith('roof'): c = (0.15, 0.16, 0.165); r = 0.62
                if slug == 'city-bus' and rim: c = tuple(v * 0.45 for v in c)
                h.tri('paint', P, N, u, np.broadcast_to(np.array((r, g)), (len(P), 3, 2)).copy(), np.broadcast_to(np.array(c), (len(P), 3, 3)).copy())
        if slug == 'yellow-taxi' and not plain:                      # the word on the roof
            q = np.concatenate([np.array([v.co[:] for v in m.vertices]) for n, m in ms if any('sign_glow' in (a.name if a else '') for a in m.materials) and len(m.materials) < 4]); a, b = q.min(0), q.max(0); print('SIGN', a, b); mid = (a + b) / 2
            for s in (-1, 1): text(h, 'TAXI', T(mid[0], (a[1] - 0.006) if s < 0 else (b[1] + 0.006), mid[2], rz=0 if s < 0 else math.pi), (b[2] - a[2]) * 0.92, 'arialbd.ttf', (0.012, 0.012, 0.012), 0.0, fill=True, res=2 if lod == 0 else 1)
        OUT.append(h.make(f'{name}_{lod}'))
vehicle('yellow-taxi', 'taxi', (13500, 3000)); vehicle('yellow-taxi', 'sedan', (13500, 2600), True, True); vehicle('city-bus', 'bus', (22000, 5200))
# ---------- lamp and signal
def baked(slug, name, tris, rule):
    ms = load(PL + slug + '.glb', name); tot = sum(len(m.polygons) for _, m in ms)
    for lod, want in enumerate(tris):
        h = Heap()
        for n, me in ms:
            q = thinner(me, max(0.05, want / tot), f'{name}{n}{lod}') if want < tot else me
            for k, (P, N, U, C) in arrays(q).items(): c, r, g = rule(k); h.tri('paint', P, N, U, np.broadcast_to(np.array((r, g)), (len(P), 3, 2)).copy(), np.broadcast_to(np.array(c), (len(P), 3, 3)).copy())
        OUT.append(h.make(f'{name}_{lod}'))
baked('city-street-lamp', 'lamp', (2600, 700), lambda k: ((0.86, 0.93, 1.0), 0.3, 15.0) if 'led' in k else ((0.045, 0.048, 0.052), 0.42, 0.0))
baked('traffic-light', 'signal', (2400, 700), lambda k: ((1.0, 0.06, 0.03), 0.2, 16.0) if 'red' in k else ((1.0, 0.42, 0.04), 0.2, 17.0) if 'amber' in k else ((0.10, 1.0, 0.55), 0.2, 18.0) if 'green' in k else ((0.030, 0.032, 0.034), 0.42, 0.0))
# ---------- street furniture, made by hand
IRON, STEEL = (0.022, 0.023, 0.026), (0.28, 0.29, 0.30)
def prop(name, f):
    for lod in (0, 1): h = Heap(); h.lod = lod; f(h, lod == 0); OUT.append(h.make(f'{name}_{lod}'))
def hydrant(h, n):
    s = 14 if n else 7; c = (0.30, 0.035, 0.025)
    for a, b, r, q in ((0, 0.05, 0.17, 0.17), (0.05, 0.10, 0.13, 0.12), (0.10, 0.52, 0.105, 0.10), (0.52, 0.56, 0.135, 0.135), (0.56, 0.66, 0.115, 0.08), (0.66, 0.70, 0.08, 0.03), (0.70, 0.75, 0.028, 0.028)): h.tube((0, 0, a), (0, 0, b), r, c, (0.35, 0), s, r2=q)
    for x, y, r in ((0, -1, 0.065), (1, 0, 0.05), (-1, 0, 0.05)): h.tube((0, 0, 0.42), (x * 0.17, y * 0.17, 0.42), r, c, (0.35, 0), s - 2); h.tube((x * 0.17, y * 0.17, 0.42), (x * 0.20, y * 0.20, 0.42), r * 1.2, (0.4, 0.4, 0.38), (0.35, 0), 6)
def litter(h, n):
    s = 16 if n else 8
    for i in range(24 if n else 10): a = i * 2 * math.pi / (24 if n else 10); h.box((-0.014, -0.006, 0.08), (0.014, 0.006, 0.86), IRON, (0.4, 0), M=T(math.cos(a) * 0.27, math.sin(a) * 0.27, 0, rz=a + math.pi / 2))
    for z in (0.08, 0.45, 0.86): h.tube((0, 0, z), (0, 0, z + 0.035), 0.285, IRON, (0.4, 0), s)
    h.tube((0, 0, 0.10), (0, 0, 0.84), 0.245, (0.035, 0.035, 0.037), (0.8, 0), s, caps=False); h.tube((0, 0, 0.0), (0, 0, 0.08), 0.12, IRON, (0.5, 0), s); [h.box((-0.09, -0.07, 0), (0.09, 0.07, 0.10), c, (0.7, 0), M=T(x, y, 0.80, rz=x * 9, rx=y * 4, ry=x * 3), bev=0.01) for x, y, c in ((0.05, 0.06, (0.45, 0.30, 0.16)), (-0.09, -0.05, (0.62, 0.60, 0.55)), (0.02, -0.12, (0.40, 0.06, 0.05)))]
def bags(h, n):
    R = random.Random(4)
    for x, y, z, r in ((0, 0, 0.27, 0.34), (0.52, 0.12, 0.24, 0.30), (0.24, -0.34, 0.20, 0.27), (0.20, 0.05, 0.60, 0.26)):
        u, v = (16, 10) if n else (9, 6); G = np.zeros((v + 1, u + 1, 3)); f = [R.uniform(0, 6) for _ in range(6)]
        for j in range(v + 1):
            for i in range(u + 1): a, b = i % u * 2 * math.pi / u, j * math.pi / v; k = r * (1 + 0.07 * math.sin(5 * a + f[0] + 2 * b) + 0.05 * math.sin(9 * a + f[1] - 3 * b) * math.sin(b)) * (1.0 if b > 0.6 else 0.72 + 0.4 * b); q = math.cos(b); G[j, i] = (x + k * math.sin(b) * math.cos(a), y + k * math.sin(b) * math.sin(a), max(0.0, z + k * 0.82 * q + (0.05 if j == 0 else 0)))
        h.grid(G, (0.016, 0.017, 0.019), (0.24, 0))
    for x, y, w, d, t, a in ((-0.62, 0.05, 0.42, 0.34, 0.36, 0.2), (-0.60, 0.02, 0.34, 0.28, 0.24, -0.35)): z = 0 if t > 0.3 else 0.36; h.box((-w / 2, -d / 2, z), (w / 2, d / 2, z + t), (0.33, 0.22, 0.12), (0.85, 0), M=T(x, y, 0, rz=a), bev=0.008 if n else 0); h.box((-w / 2 - 0.002, -0.03, z + 0.01), (w / 2 + 0.002, 0.03, z + t + 0.003), (0.48, 0.36, 0.22), (0.4, 0), M=T(x, y, 0, rz=a))
def post(h, n): h.box((-0.24, -0.22, 0.12), (0.24, 0.22, 1.05), (0.03, 0.05, 0.13), (0.3, 0), bev=0.03 if n else 0); k = 8 if n else 4; [h.poly('paint', [(-0.24, -0.22 * math.cos(i * math.pi / k), 1.05 + 0.22 * math.sin(i * math.pi / k)), (0.24, -0.22 * math.cos(i * math.pi / k), 1.05 + 0.22 * math.sin(i * math.pi / k)), (0.24, -0.22 * math.cos((i + 1) * math.pi / k), 1.05 + 0.22 * math.sin((i + 1) * math.pi / k)), (-0.24, -0.22 * math.cos((i + 1) * math.pi / k), 1.05 + 0.22 * math.sin((i + 1) * math.pi / k))], (0.03, 0.05, 0.13), (0.3, 0)) for i in range(k)]; [h.poly('paint', [(q * 0.24, 0.22 * math.cos(i * math.pi / k) * q, 1.05 + 0.22 * math.sin(i * math.pi / k)) for i in range(k + 1)], (0.03, 0.05, 0.13), (0.3, 0)) for q in (-1, 1)]; [h.box((x * 0.2 - 0.03, y * 0.18 - 0.03, 0), (x * 0.2 + 0.03, y * 0.18 + 0.03, 0.12), IRON, (0.5, 0)) for x in (-1, 1) for y in (-1, 1)]; h.box((-0.17, -0.235, 0.88), (0.17, -0.215, 0.98), STEEL, (0.3, 0)); h.box((-0.13, -0.226, 0.45), (0.13, -0.218, 0.72), (0.55, 0.55, 0.52), (0.5, 0))
def bollard(h, n): s = 12 if n else 6; [h.tube((0, 0, a), (0, 0, b), r, IRON, (0.4, 0), s, r2=q) for a, b, r, q in ((0, 0.08, 0.10, 0.09), (0.08, 0.80, 0.055, 0.05), (0.80, 0.86, 0.07, 0.07), (0.86, 0.95, 0.055, 0.02))]
def tub(h, n):
    h.box((-0.45, -0.25, 0), (0.45, 0.25, 0.52), (0.10, 0.105, 0.11), (0.6, 0), bev=0.02 if n else 0); h.box((-0.40, -0.20, 0.50), (0.40, 0.20, 0.525), (0.02, 0.014, 0.01), (0.9, 0)); R = random.Random(8)
    for i in range(170 if n else 60):
        a, e, l = R.uniform(0, 6.28), R.uniform(0.15, 1.45), R.uniform(0.22, 0.46); x, y = R.uniform(-0.34, 0.34), R.uniform(-0.15, 0.15); d = np.array((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))); s = np.cross(d, (0, 0, 1.0)); s /= np.linalg.norm(s); p = np.array((x, y, 0.55 + R.uniform(0, 0.28))); w = R.uniform(0.022, 0.04) * (1 if n else 1.7); c = tuple(v * R.uniform(0.6, 1.3) for v in (0.030, 0.075, 0.028)); q = p + d * l * 0.55; t = p + d * l - np.array((0, 0, l * 0.25)); h.poly('paint', [p, q + s * w, t, q - s * w], c, (0.35, 0)); h.poly('paint', [p, q - s * w, t, q + s * w], c, (0.35, 0))
def board(h, n): [h.box((-0.33, -0.012, 0.0), (0.33, 0.012, 1.0), (0.18, 0.10, 0.06), (0.5, 0), M=T(0, q * 0.21, 0, rx=q * 0.2)) for q in (-1, 1)]; h.box((-0.28, -0.016, 0.15), (0.28, -0.011, 0.93), (0.025, 0.028, 0.027), (0.8, 0), M=T(0, -0.21, 0, rx=-0.2)); R = random.Random(2); [h.box((-0.22, -0.019, 0.78 - i * 0.09), (-0.22 + R.uniform(0.15, 0.42), -0.0155, 0.795 - i * 0.09), (0.6, 0.6, 0.56), (0.9, 0), M=T(0, -0.21, 0, rx=-0.2)) for i in range(6)]
def rack(h, n):
    for x in (-0.6, 0, 0.6):
        k = 10 if n else 5; P = [(x, -0.32, 0), (x, -0.32, 0.55)] + [(x, -0.32 * math.cos(i * math.pi / k), 0.55 + 0.32 * math.sin(i * math.pi / k)) for i in range(1, k)] + [(x, 0.32, 0.55), (x, 0.32, 0)]; [h.tube(a, b, 0.024, STEEL, (0.25, 0), 7 if n else 4, caps=False) for a, b in zip(P, P[1:])]
for nm, f in (('hydrant', hydrant), ('litter', litter), ('bags', bags), ('post', post), ('bollard', bollard), ('tub', tub), ('board', board), ('rack', rack)): prop(nm, f)
# ---------- the manhole
mh = load('E:/portfolio/valley/source/polyhaven/water_manhole_cover/water_manhole_cover.gltf', 'mh'); ims = {(i.name + i.filepath): i for i in bpy.data.images}
g = lambda k: next((v for n, v in ims.items() if 'manhole' in n and k in n), None); a, b, c = g('_diff'), g('_nor'), g('_arm') or g('_rough'); [i.scale(512, 512) for i in (a, b, c)]; mat('manhole', a, b, c); h = Heap(); [h.mesh(thinner(m, min(1, 1500 / len(m.polygons)), 'mh' + n), Matrix.Identity(4), 'manhole') for n, m in mh]; o = h.make('manhole_0'); print('MANHOLE', [round(v, 3) for v in o.dimensions], [round(v, 2) for v in o.bound_box[0]]); OUT.append(o)
# ---------- the arcade cabinet, with its own artwork over the original wear
D = MG + 'arc/'                                                    # own.png comes from city_arcade_art.py
im = lambda p, px: (lambda i: (i.scale(px, px), i)[1])(bpy.data.images.load(p)); mat('arcade', im(MG + 'arc/own.png', 1024), im(D + 'Missle_Image_14_Color.png', 512), im(D + 'Missle_Image_13_Color.png', 512))
cab = [m for n, m in load('E:/portfolio/valley/source/models/sketchfab/old_arcade_cabinets.glb', 'arc') if n.endswith('Object_6')][0]; V = np.array([v.co[:] for v in cab.vertices]); K = 1.80 / np.ptp(V[:, 2]); c = (V.min(0) + V.max(0)) / 2; cab.transform(Matrix.Scale(K, 4) @ Matrix.Translation((-c[0], -c[1], -V[:, 2].min())))
for lod, r in ((0, 0.36), (1, 0.12)):
    h = Heap(); me = thinner(cab, r, f'cab{lod}')
    for k, (P, N, U, C) in arrays(me).items():
        x, y = U[..., 0].mean(1), 1 - U[..., 1].mean(1); sc = (x > 0.56) & (x < 0.95) & (y > 0.12) & (y < 0.43); GN = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); GN /= np.linalg.norm(GN, axis=1, keepdims=True) + 1e-9; mq = (x > 0.36) & (x < 0.51) & (y > 0.92) & (GN[:, 1] < -0.95); V2 = np.broadcast_to(np.array((0.6, 0.0)), (len(P), 3, 2)).copy(); C1 = np.ones((len(P), 3, 3)); r_ = ~(sc | mq); h.tri('arcade', P[r_], N[r_], U[r_], V2[r_], C1[r_]); V2[..., 1] = 1.0; h.tri('arcade', P[mq], N[mq], U[mq], V2[mq], C1[mq])
        if sc.any(): q = P[sc].reshape(-1, 3); a, b = q.min(0), q.max(0); g = np.stack([(P[sc][..., 0] - a[0]) / (b[0] - a[0]), (P[sc][..., 2] - a[2]) / (b[2] - a[2])], -1); h.tri('screen', P[sc], N[sc], g, V2[sc], C1[sc]); print('SCREEN', a.round(3), b.round(3), 'marquee', mq.sum())
    OUT.append(h.make(f'cabinet_{lod}'))
# ---------- neon signs that stand out from the walls, readable from both sides
def blade(name, word, col, col2, font, size=0.56, step=0.60):
    for lod in (0, 1):
        h = Heap(); h.lod = lod; n = len(word); H = n * step + 0.34; e = 0.02 if lod == 0 else 0; k = (0.020, 0.022, 0.028)
        h.box((-0.09, -1.16, 0.0), (0.09, -0.36, H), k, (0.32, 0), bev=e); h.box((-0.11, -1.20, -0.05), (0.11, -0.32, 0.02), (0.05, 0.05, 0.055), (0.4, 0), bev=e); h.box((-0.11, -1.20, H - 0.02), (0.11, -0.32, H + 0.05), (0.05, 0.05, 0.055), (0.4, 0), bev=e)
        for z in (0.35, H - 0.35): h.tube((0, -0.36, z), (0, 0.02, z), 0.026, IRON, (0.4, 0), 8 if lod == 0 else 4); h.box((-0.08, -0.02, z - 0.12), (0.08, 0.02, z + 0.12), IRON, (0.5, 0))
        if lod == 0: h.tube((0, -0.50, H + 0.03), (0, 0.0, H + 0.62), 0.008, IRON, (0.5, 0), 4)
        for q in (-1, 1):
            for i, c in enumerate(word): text(h, c, T(q * 0.108, -0.76, H - 0.17 - step * (i + 0.5), rz=q * math.pi / 2), size, font, col, 1.15, 0.015, res=2 if lod == 0 else 1)
            x = q * 0.108; P = [(x, -1.11, 0.06), (x, -0.41, 0.06), (x, -0.41, H - 0.06), (x, -1.11, H - 0.06)]; [h.tube(a, b, 0.010, col2, (0.3, 0.9), 6 if lod == 0 else 4) for a, b in zip(P, P[1:] + P[:1])]
        OUT.append(h.make(f'{name}_{lod}'))
blade('korvin', 'KORVIN', (1.0, 0.13, 0.05), (1.0, 0.45, 0.12), 'georgiab.ttf'); blade('opalo', 'OPALO', (0.10, 0.80, 1.0), (0.05, 0.35, 1.0), 'BRITANIC.TTF' if os.path.exists('C:/Windows/Fonts/BRITANIC.TTF') else 'arialbd.ttf'); blade('miru', 'MIRU', (1.0, 0.10, 0.42), (0.45, 0.15, 1.0), 'impact.ttf', 0.62, 0.68); blade('velle', 'VELLE', (1.0, 0.62, 0.20), (1.0, 0.25, 0.06), 'georgiai.ttf')
# ---------- adverts painted on brick long ago; code 19 wears them away
def ghost(name, rows, ground, w=7.6, t=5.4):
    for lod in (0, 1):
        h = Heap(); h.lod = lod; h.poly('paint', [(-w / 2, -0.030, -t / 2), (w / 2, -0.030, -t / 2), (w / 2, -0.030, t / 2), (-w / 2, -0.030, t / 2)], ground, (0.85, 19))
        for word, z, size, font, col in rows: text(h, word, T(0, -0.070, z), size, font, col, 19.0, fill=True, res=3 if lod == 0 else 1)
        for z in (-t / 2 + 0.16, t / 2 - 0.22): h.poly('paint', [(-w / 2 + 0.16, -0.070, z), (w / 2 - 0.16, -0.070, z), (w / 2 - 0.16, -0.070, z + 0.06), (-w / 2 + 0.16, -0.070, z + 0.06)], rows[0][4], (0.85, 19))
        OUT.append(h.make(f'{name}_{lod}'))
CREAM = (0.52, 0.46, 0.34)
ghost('ghost', (('Sorrelwick', 1.25, 1.45, 'georgiai.ttf', CREAM), ('SEEDS & BULBS', -0.25, 0.86, 'georgiab.ttf', CREAM), ('SINCE THE FIRST RAIN', -1.60, 0.46, 'georgiab.ttf', (0.46, 0.30, 0.14))), (0.050, 0.105, 0.085))
ghost('ghosta', (('PELLAMERE', 1.15, 1.18, 'georgiab.ttf', CREAM), ('Books bought & sold', -0.20, 0.72, 'georgiai.ttf', CREAM), ('OPEN LATE', -1.55, 0.66, 'georgiab.ttf', (0.50, 0.15, 0.08))), (0.045, 0.065, 0.120))
ghost('ghostb', (('TAMBERRY', 1.15, 1.22, 'georgiab.ttf', CREAM), ('Coffee', -0.35, 1.30, 'georgiai.ttf', (0.55, 0.36, 0.13)), ('ONE CUP AND ONWARD', -1.70, 0.48, 'georgiab.ttf', CREAM)), (0.150, 0.042, 0.030))
export('E:/portfolio/valley/public/models/city_props.glb', OUT, 72)
