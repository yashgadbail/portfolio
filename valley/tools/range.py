"""Real mountains as a ring around a world: elevation data, roughened by running water, lit once and for all by that world's sun.
python tools/range.py <dolomites|wadirum> [preview]"""
import sys, time, numpy as np, cv2
from scipy.ndimage import gaussian_filter, map_coordinates
t0 = time.time(); S = 'E:/portfolio/valley/'; name = sys.argv[1]; look = len(sys.argv) > 2; R = np.random.default_rng(7)
P = dict(
    dolomites=dict(c=(1290, 1215), turn=2.50, k=0.60, z=1.36, base=1830, r0=590, r1=8600, sun=(-0.74, 0.44, 0.42), out='alps', sunc=(1.0, 0.77, 0.50), sunI=6.2, sky=(0.36, 0.47, 0.68), bounce=(0.10, 0.10, 0.045), exp=1.0, lift=26),
    wadirum=dict(c=(1090, 1290), turn=0.6, k=0.46, z=1.15, base=None, r0=380, r1=5600, sun=(0.62, 0.42, 0.50), out='mars', sunc=(1.0, 0.80, 0.60), sunI=4.6, sky=(0.60, 0.43, 0.28), bounce=(0.16, 0.075, 0.035), exp=1.0, lift=0),
)[name]
N = 4096; H0 = np.load(S + f'source/bake/{name}_h.npy'); sat = cv2.imread(S + f'source/bake/{name}_s.png')[..., ::-1].astype(np.float32) / 255
m = 13.17 / 2 * P['k'] * 1.0                                             # metres in the world per pixel of the fine map
H = cv2.resize(gaussian_filter(H0, 0.8), (N, N), interpolation=cv2.INTER_CUBIC); cx, cy = P['c'][0] * 2, P['c'][1] * 2
base = P['base'] or np.median(H[cy - 60:cy + 60, cx - 60:cx + 60]); H = (H - base) * P['z'] * P['k'] / 0.60
def noise(cells, seed):
    r = np.random.default_rng(seed); a = r.random((cells + 3, cells + 3), np.float32); return cv2.resize(a, None, fx=N / cells, fy=N / cells, interpolation=cv2.INTER_CUBIC)[int(N / cells):int(N / cells) + N, int(N / cells):int(N / cells) + N]
def ridged(c0, octaves, seed): return sum((1 - np.abs(noise(c0 * 2 ** i, seed + i) * 2 - 1)) * 0.5 ** i for i in range(octaves)) / 2
def slope(h): gy, gx = np.gradient(h, m); return gx, gy
gx, gy = slope(H); steep = np.clip((np.hypot(gx, gy) - 0.35) / 0.9, 0, 1); steep = gaussian_filter(steep, 2)
rock = ridged(96, 3, 11) - 0.55; H = H + rock * (6 + 58 * steep) * (P['k'] / 0.6)              # nothing finer than 40 m: on a wall it would only draw stripes
if name == 'dolomites':                                                   # the Dolomites are stacked: sheer bands with ledges between them
    q = H + 34 * noise(40, 3) + 9 * noise(150, 5); bed = 46.0; f = q / bed; s = f - np.floor(f); stair = (np.floor(f) + np.clip((s - 0.34) / 0.40, 0, 1)) * bed - 34 * noise(40, 3) - 9 * noise(150, 5); H = H * (1 - 0.62 * steep) + stair * 0.62 * steep
if name == 'wadirum':                                                     # sandstone lies in beds: ledges on every wall, sand smooth in between
    flat = 1 - np.clip((gaussian_filter(np.hypot(gx, gy), 6) - 0.10) / 0.25, 0, 1); q = H + 8 * noise(60, 3); bed = 21.0; f = q / bed; s = f - np.floor(f); stair = (np.floor(f) + np.clip((s - 0.30) / 0.42, 0, 1)) * bed - 8 * noise(60, 3); H = H * (1 - 0.72 * steep) + stair * 0.72 * steep; H = H * (1 - flat) + gaussian_filter(H, 14) * flat
def rain(h, n, steps, cap):                                               # drops that roll downhill, take rock where they are fast and leave it where they slow down
    x, y = R.random(n) * (N - 4) + 1, R.random(n) * (N - 4) + 1; dx = np.zeros(n); dy = np.zeros(n); v = np.ones(n); w = np.ones(n); sed = np.zeros(n)
    for _ in range(steps):
        i, j = x.astype(np.int64), y.astype(np.int64); u, t = x - i, y - j; k = j * N + i; F = h.ravel(); a, b, c, d = F[k], F[k + 1], F[k + N], F[k + N + 1]
        z = a * (1 - u) * (1 - t) + b * u * (1 - t) + c * (1 - u) * t + d * u * t; ax = (b - a) * (1 - t) + (d - c) * t; ay = (c - a) * (1 - u) + (d - b) * u
        dx = dx * 0.25 - ax * 0.75; dy = dy * 0.25 - ay * 0.75; l = np.hypot(dx, dy) + 1e-6; dx /= l; dy /= l; x2 = np.clip(x + dx, 1, N - 3); y2 = np.clip(y + dy, 1, N - 3)
        z2 = map_coordinates(h, [y2, x2], order=1, mode='nearest'); dz = z2 - z; room = np.maximum(-dz / m, 0.02) * v * w * cap; up = dz > 0
        put = np.where(up, np.minimum(dz, sed), np.where(sed > room, (sed - room) * 0.25, 0.0)); take = np.where(~up & (sed <= room), np.minimum((room - sed) * 0.35, -dz * 0.6), 0.0); q = put - take; sed -= q
        W = np.concatenate([q * (1 - u) * (1 - t), q * u * (1 - t), q * (1 - u) * t, q * u * t]); h = h + np.bincount(np.concatenate([k, k + 1, k + N, k + N + 1]), W, N * N).reshape(N, N).astype(np.float32); v = np.sqrt(np.maximum(v * v - dz * 0.35, 0.05)); v = np.minimum(v, 6); w *= 0.975; x, y = x2, y2
    return h
import os; CF = S + f'source/bake/{name}_wet2.npy'; before = H.copy(); rounds = 0 if os.path.exists(CF) else 5
for _ in range(rounds): H = rain(H, 420000, 42, 3.2 if name == 'dolomites' else 1.4)
cut = H - before if rounds else np.load(CF)
if rounds: np.save(CF, cut.astype(np.float32))
H = before + np.clip(cut, -52, 24); H = gaussian_filter(H, 0.9); print('water', round(time.time() - t0), 's', cut.min(), cut.max())
# ---- light
a = P['turn']; ca, sa = np.cos(a), np.sin(a)                              # world (x, z) = turned (map east, map south)
sx, sy, sz = np.array(P['sun']) / np.linalg.norm(P['sun']); me, ms = ca * sx + sa * sz, -sa * sx + ca * sz                # the sun in the map's own axes
gx, gy = slope(H); L = np.sqrt(gx * gx + gy * gy + 1); nx, ny, nz = -gx / L, 1 / L, -gy / L; NL = np.clip(nx * me + ny * sy + nz * ms, 0, 1); hl = np.hypot(me, ms); ux, uy, tanb = me / hl, ms / hl, sy / hl
h2 = cv2.resize(H, (N // 2, N // 2), interpolation=cv2.INTER_AREA); hz = np.full_like(h2, -9.0); d = 1.5
while d < 900:                                                            # how high the rock stands between here and the sun
    M = np.float32([[1, 0, -ux * d], [0, 1, -uy * d]]); hz = np.maximum(hz, (cv2.warpAffine(h2, M, (N // 2, N // 2), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - h2) / (d * m * 2)); d *= 1.035; d += 0.4
sh = np.clip((tanb + 0.02 - hz) / 0.045, 0, 1); sh = cv2.resize(sh, (N, N), interpolation=cv2.INTER_LINEAR)
h4 = cv2.resize(H, (N // 4, N // 4), interpolation=cv2.INTER_AREA); ao = 0
for i in range(12):
    t = i / 12 * 2 * np.pi; up = np.zeros_like(h4)
    for d in (1, 2, 3.5, 6, 10, 17, 28, 46): up = np.maximum(up, (cv2.warpAffine(h4, np.float32([[1, 0, -np.cos(t) * d], [0, 1, -np.sin(t) * d]]), (N // 4, N // 4), borderMode=cv2.BORDER_REPLICATE) - h4) / (d * m * 4))
    ao = ao + 1 - up / np.sqrt(1 + up * up)
ao = cv2.resize((ao / 12).astype(np.float32), (N, N), interpolation=cv2.INTER_LINEAR); ao *= np.clip(1 + (H - gaussian_filter(H, 5)) / (11 * P['k']), 0.45, 1.25); print('light', round(time.time() - t0), 's')
# ---- round the world: azimuth across, logarithm of the distance down
Na, Nr = (4096, 512) if look else (8192, 1024); Ga, Gr = 2048, 192; mir = lambda q: (N - 1) - np.abs((q % (2 * (N - 1))) - (N - 1))
def to_map(rad, th): wx, wz = np.sin(th) * rad, -np.cos(th) * rad; return cx + (ca * wx + sa * wz) / m, cy + (-sa * wx + ca * wz) / m
# rows are not spread evenly over the distance but over what an eye in the middle sees: a cliff gets many, the land hidden behind it few
M_ = 3000; fine = P['r0'] * np.exp(np.arange(M_) / (M_ - 1) * np.log(P['r1'] / P['r0'])); th = np.arange(Ga) / Ga * 2 * np.pi; X, Y = to_map(fine[:, None], th[None]); hf = map_coordinates(gaussian_filter(H, 1.2), [mir(Y), mir(X)], order=1) + P['lift']
el = np.arctan2(hf - 14, fine[:, None]); w = np.maximum(np.diff(np.maximum.accumulate(el, 0), axis=0, prepend=el[:1]), 0) + 0.30 * np.maximum(np.diff(el, axis=0, prepend=el[:1]), 0) + 0.16 / M_
top = np.maximum.accumulate(el, 0); crest = ((el[:-1] >= top[:-1] - 1e-6) & (el[1:] < top[:-1]) & (el[:-1] > 0.03)).astype(np.float32); crest /= np.maximum(crest.sum(0, keepdims=True), 1); crest = np.concatenate([crest, crest[-1:] * 0]); w = w + gaussian_filter(crest, (5, 2), mode=('nearest', 'wrap')) * 0.10      # every skyline gets rows of its own, or it frays
w = gaussian_filter(w, (4, 14), mode=('nearest', 'wrap')); cs = np.cumsum(w, 0); cs = (cs - cs[0]) / (cs[-1] - cs[0]); vi = np.stack([np.interp(np.linspace(0, 1, Gr), cs[:, i], np.arange(M_)) for i in range(Ga)], 1)          # row -> place on the fine scale
rg = P['r0'] * np.exp(vi / (M_ - 1) * np.log(P['r1'] / P['r0'])); hh = np.stack([np.interp(vi[:, i], np.arange(M_), hf[:, i]) for i in range(Ga)], 1)
# ---- the shape: triangles of many sizes, small where a ridge or a gully would otherwise show an edge, large on what stands far off or hidden
G = 4097; hw = P['r1']; st = 2 * hw / (G - 1); gxw = (np.arange(G, dtype=np.float32) - (G - 1) / 2) * st; Hs = gaussian_filter(H, 1.2)
WX, WZ = np.meshgrid(gxw, gxw); mxx = (cx + (ca * WX + sa * WZ) / m); myy = (cy + (-sa * WX + ca * WZ) / m); Z_ = cv2.remap(Hs.astype(np.float32), mir(mxx).astype(np.float32), mir(myy).astype(np.float32), cv2.INTER_LINEAR) + P['lift']; del mxx, myy
rad = np.hypot(WX, WZ); azi = (np.arctan2(WX, -WZ) / (2 * np.pi)) % 1.0; fi = np.log(np.maximum(rad, P['r0']) / P['r0']) / np.log(P['r1'] / P['r0']) * (M_ - 1)
seen = np.clip((el - top + 0.10) / 0.07, 0.03, 1).astype(np.float32); seen = np.concatenate([seen, seen[:, :1]], 1); seen = cv2.remap(cv2.GaussianBlur(seen, (0, 0), 3), (azi * Ga).astype(np.float32), np.minimum(fi, M_ - 1).astype(np.float32), cv2.INTER_LINEAR)
W_ = seen / np.maximum(rad - 330, 170); W_[rad > hw * 1.02] = 0; W_[rad < P['r0'] * 0.96] = 0; del WX, WZ
E = np.zeros((G, G), np.float32); s_ = 1
def top_of(a, b): np.maximum(a, b, out=a)
while s_ < G - 1:                                                         # from the smallest triangle up: a vertex needs all that hangs from it
    o, e2, t2 = s_, 2 * s_, G
    for ax in (0, 1):                                                     # on the edges
        Zt, Et, Wt = (Z_, E, W_) if ax == 0 else (Z_.T, E.T, W_.T); q = np.abs(Zt[o::e2, ::e2] - 0.5 * (Zt[:-1:e2, ::e2] + Zt[e2::e2, ::e2])) * Wt[o::e2, ::e2]; top_of(Et[o::e2, ::e2], q)
    Zc = Z_[o::e2, o::e2]; n_ = Zc.shape[0]; ii_, jj_ = np.meshgrid(np.arange(n_), np.arange(n_), indexing='ij'); C = Z_[::e2, ::e2]; dg = np.where((ii_ + jj_) % 2 == 0, 0.5 * (C[:-1, :-1] + C[1:, 1:]), 0.5 * (C[:-1, 1:] + C[1:, :-1])); q = np.abs(Zc - dg) * W_[o::e2, o::e2]
    q = np.maximum.reduce([q, E[o::e2, ::e2][:, :-1], E[o::e2, ::e2][:, 1:], E[::e2, o::e2][:-1], E[::e2, o::e2][1:]]); top_of(E[o::e2, o::e2], q)
    if 2 * s_ < G - 1:                                                    # the coarser edges carry the centres beside them
        F_ = E[o::e2, o::e2]; k = 2 * s_; k2 = 2 * k
        for ax in (0, 1):
            Et, Ft = (E, F_) if ax == 0 else (E.T, F_.T); T_ = Et[k::k2, ::k2]; r_, c_ = T_.shape; a0, a1 = Ft[0::2][:r_], Ft[1::2][:r_]; b_ = np.maximum(a0, a1)          # rows just above and below the odd line
            left = np.concatenate([np.zeros((r_, 1), np.float32), b_[:, 1::2]], 1)[:, :c_]; right = np.concatenate([b_[:, 0::2], np.zeros((r_, 1), np.float32)], 1)[:, :c_]; top_of(T_, np.maximum(left, right))
    s_ *= 2
def cut_up(thr):
    n = G - 1; T = np.array([[0, 0, n, n, n, 0], [n, n, 0, 0, 0, n]], np.int32); bits, tris, order, ids = [], 0, [np.array([0, n * G + n, n * 1 + 0, n * G], np.int64)], None
    while len(T):
        long_ = np.maximum(np.abs(T[:, 0] - T[:, 2]), np.abs(T[:, 1] - T[:, 3])) > 1; mx, my = (T[:, 0] + T[:, 2]) // 2, (T[:, 1] + T[:, 3]) // 2; sp = long_ & (E[my, mx] > thr); bits.append(sp[long_]); tris += int((~sp).sum()); S_ = T[sp]; mx, my = mx[sp], my[sp]
        key = my.astype(np.int64) * G + mx; _, first = np.unique(key, return_index=True); order.append(key[np.sort(first)])
        T = np.stack([np.stack([S_[:, 4], S_[:, 5], S_[:, 0], S_[:, 1], mx, my], 1), np.stack([S_[:, 2], S_[:, 3], S_[:, 4], S_[:, 5], mx, my], 1)], 1).reshape(-1, 6)
    return np.concatenate(bits), np.concatenate(order), tris
def save_shape(target, fn):
    lo, hi = 1e-6, 0.05
    for _ in range(22):
        thr = (lo * hi) ** 0.5; _, _, t_ = cut_up(thr); lo, hi = (thr, hi) if t_ > target else (lo, thr)
        if abs(t_ - target) < target * 0.01: break
    bits, order, t_ = cut_up(thr); gy_, gx_ = order // G, order % G; hv = Z_[gy_, gx_]; az_ = azi[gy_, gx_] * Ga; f_ = np.minimum(fi[gy_, gx_], M_ - 1); i0 = np.floor(az_).astype(int) % Ga; i1 = (i0 + 1) % Ga; fr = az_ - np.floor(az_); vt = vi.T; row = np.zeros(len(order))
    for col, wt in ((i0, 1 - fr), (i1, fr)):                              # which line of the picture shows this place
        so = np.argsort(col, kind='stable'); cu, st_ = np.unique(col[so], return_index=True)
        for c0, b0, b1 in zip(cu, st_, np.append(st_[1:], len(so))): j_ = so[b0:b1]; row[j_] += wt[j_] * np.interp(f_[j_], vt[c0], np.arange(Gr))
    head = np.array([len(bits), len(order), G, 0], np.uint32); body = np.packbits(bits.astype(np.uint8), bitorder='little'); body = np.concatenate([body, np.zeros(-len(body) % 4, np.uint8)])
    with open(S + 'public/tex/' + fn, 'wb') as f: f.write(head.tobytes()); f.write(body.tobytes()); f.write(np.clip((hv + 400) / 3000 * 65535, 0, 65535).astype(np.uint16).tobytes()); f.write(np.clip(row / (Gr - 1) * 65535, 0, 65535).astype(np.uint16).tobytes())
    print(fn, 'triangles', t_, 'vertices', len(order), 'error', round(thr * 1000, 3), 'mrad', os.path.getsize(S + 'public/tex/' + fn) // 1000, 'kB', round(time.time() - t0), 's')
save_shape(380000, P['out'] + '.bin'); save_shape(130000, P['out'] + '_s.bin')
if 'shape' in sys.argv: sys.exit()
fv = cv2.resize(np.concatenate([vi, vi[:, :1]], 1).astype(np.float32), None, fx=1, fy=1); jj, ii = np.meshgrid(np.linspace(0, Gr - 1, Nr), (np.arange(Na) + 0.5) / Na * Ga, indexing='ij'); fv = cv2.remap(fv, ii.astype(np.float32), jj.astype(np.float32), cv2.INTER_LINEAR); rr = P['r0'] * np.exp(fv / (M_ - 1) * np.log(P['r1'] / P['r0'])); az = (np.arange(Na) + 0.5) / Na * 2 * np.pi
X, Y = to_map(rr, az[None]); MX, MY = mir(X).astype(np.float32), mir(Y).astype(np.float32); lum = sat @ np.float32([0.3, 0.59, 0.11]); on = lambda f, b=0.8: cv2.remap(gaussian_filter(f, b).astype(np.float32), MX, MY, cv2.INTER_LINEAR)
# ---- what covers it, worked out on the surface in three dimensions, so that nothing is stretched down a wall
h = on(H, 0.5); up = on(ny, 0.7); var = np.clip(on(lum) / (on(lum, 24) + 0.02), 0.5, 1.7); lit = on(NL * sh, 0.6); ao = on(ao, 0.6); wet = on(cut); dk = on(lum, 1.5); wx, wz = (np.sin(az)[None] * rr).astype(np.float32), (-np.cos(az)[None] * rr).astype(np.float32); SD = np.float32(P['sun']) / np.linalg.norm(P['sun'])
VOL = np.random.default_rng(5).random((64, 64, 64), np.float32)
from concurrent.futures import ThreadPoolExecutor
def n3d(a, b=None, seed=0, off=0.0):                                      # a: size of a lump in metres across, b: up and down
    b = b or a; f = lambda k: map_coordinates(VOL, [(wx[k] + SD[0] * off) / a + seed * 7.3, (h[k] + SD[1] * off) / b + seed * 3.1, (wz[k] + SD[2] * off) / a + seed * 5.7], order=1, mode='grid-wrap')
    with ThreadPoolExecutor(6) as ex: return np.concatenate(list(ex.map(f, [slice(i, i + 64) for i in range(0, Nr, 64)])))
def fb(a, o, b=None, seed=0, off=0.0): return sum(n3d(a / 2 ** i, (b or a) / 2 ** i, seed + i, off) * 0.5 ** i for i in range(o)) / sum(0.5 ** i for i in range(o))
A = np.zeros((Nr, Na, 3), np.float32); sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
def mix(c, w): A[...] = A * (1 - w[..., None]) + np.asarray(c, np.float32) * w[..., None]
big, mid, fin = fb(260, 2, seed=1), fb(44, 3, seed=2), fb(9, 2, seed=3); lump = fb(26, 4, 15, seed=20); bump = lump - fb(26, 4, 15, seed=20, off=5.0); crack = 1 - np.abs(fb(34, 3, 70, seed=30) * 2 - 1); crack = sm(0.90, 0.985, crack); print('noise', round(time.time() - t0), 's')
if name == 'dolomites':
    A[:] = np.float32([0.140, 0.180, 0.050]); mix(np.float32([0.245, 0.228, 0.092]), sm(0.42, 0.66, big * 0.6 + mid * 0.4) * 0.75)
    scrub = fb(58, 4, 40, seed=40); mix(np.float32([0.046, 0.072, 0.028]), sm(0.51, 0.60, scrub) * sm(640, 430, h) * 0.85); mix(np.float32([0.33, 0.29, 0.215]), sm(2.5, 9.0, -wet) * sm(0.45, 0.60, fin) * sm(0.97, 0.90, up) * 0.75)   # dwarf pine in islands, bare earth where the water runs
    A *= (0.70 + 0.60 * fin)[..., None] * var[..., None] ** 0.5
    wood = sm(0.19, 0.11, dk + 0.10 * (mid - 0.5)) * sm(700, 440, h + 190 * (big - 0.5)) * sm(0.46, 0.62, up); mix(np.float32([0.028, 0.050, 0.020]) * (0.30 + 1.7 * n3d(5.5, 7, 9))[..., None], wood * sm(0.34, 0.50, fin * 0.55 + mid * 0.45 + 0.10))
    beds = n3d(400, 5.0, 12) * 0.6 + n3d(400, 1.9, 13) * 0.4; stone = np.float32([0.50, 0.435, 0.365]) * (0.27 + 0.88 * lump + 0.58 * beds)[..., None] * var[..., None] ** 0.3; stone *= 1 - sm(0.45, 0.70, big * 0.5 + mid * 0.5)[..., None] * np.float32([0.0, 0.13, 0.28]); stone *= (1 - 0.68 * crack)[..., None]
    rocky = np.maximum(np.maximum(sm(0.80, 0.64, up + 0.22 * (mid - 0.5)), sm(0.575, 0.625, lump * 0.7 + mid * 0.3) * sm(0.95, 0.84, up)), sm(540, 740, h + 170 * (big - 0.5)) * 0.92); mix(stone, rocky); scree = sm(0.60, 0.74, up) * sm(0.92, 0.80, up) * sm(160, 330, h); mix(np.float32([0.40, 0.375, 0.33]) * (0.62 + 0.75 * n3d(4, 4, 15))[..., None], scree * 0.75 * sm(0.35, 0.6, mid))
    snow = sm(560, 690, h + 210 * (big - 0.5) + 170 * (mid - 0.5) + 150 * (fin - 0.5) + 260 * (lump - 0.5) - wet * 5) * sm(0.60, 0.74, up + 0.55 * (lump - 0.5) + 0.22 * (fin - 0.5) - 0.16 * crack); mix(np.float32([0.86, 0.90, 0.96]), snow * 0.96); rough = np.maximum(rocky * (1 - 0.7 * snow), wood * 0.8)
else:
    A[:] = np.float32([0.42, 0.170, 0.070]); mix(np.float32([0.54, 0.255, 0.115]), sm(0.38, 0.62, big)); A *= (0.86 + 0.28 * mid)[..., None]
    beds = n3d(300, 4.2, 12) * 0.6 + n3d(300, 1.7, 13) * 0.4; band = sm(0.30, 0.70, beds * 0.7 + mid * 0.3); st = np.float32([0.310, 0.122, 0.055]) * (1 - band[..., None]) + np.float32([0.530, 0.255, 0.128]) * band[..., None]; st = st * (0.55 + 0.85 * lump)[..., None] * var[..., None] ** 0.5 * (1 - 0.6 * crack)[..., None]
    rocky = sm(0.90, 0.72, up + 0.16 * (mid - 0.5)); mix(st, rocky); rough = rocky
lit = lit * np.clip(1 + bump * 5.0 * rough, 0.15, 2.0); ao = ao * np.clip(1 + (lump - 0.5) * 1.1 * rough - 0.35 * crack * rough, 0.3, 1.5)
E_ = np.float32(P['sunc']) * P['sunI'] / np.pi * lit[..., None] + np.float32(P['sky']) * (ao * (0.55 + 0.45 * up))[..., None] * 0.95 + np.float32(P['bounce']) * ((1.25 - up) * ao)[..., None] * 1.6
pic = np.clip(A * E_, 0, 4); print('cover', round(time.time() - t0), 's', pic.mean((0, 1)))
enc = np.clip(pic / 1.6, 0, 1); enc = np.where(enc < 0.0031308, enc * 12.92, 1.055 * enc ** (1 / 2.4) - 0.055); cv2.imwrite(S + f'source/bake/{P["out"]}.png', (enc[..., ::-1] * 255 + 0.5).astype(np.uint8))
from PIL import Image
if not look: Image.fromarray((enc * 255 + 0.5).astype(np.uint8)).save(S + f'public/tex/{P["out"]}.webp', quality=86, method=5); Image.fromarray((enc * 255 + 0.5).astype(np.uint8)).resize((4096, 512), Image.LANCZOS).save(S + f'public/tex/{P["out"]}_s.webp', quality=82, method=5)
print('horizon in degrees, every 15:', np.round(np.degrees(el.max(0))[::Ga // 24], 1)); print('done', round(time.time() - t0), 's')
