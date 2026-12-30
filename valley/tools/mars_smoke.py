"""Dust and smoke that was really simulated: one burst, 64 moments, lit from six sides, so that the page can light it from anywhere.
python tools/mars_smoke.py [N] [out folder]  -> two sheets of 8 x 8 pictures: a (right, top, back, thickness), b (left, bottom, front)"""
import sys, time, os, numpy as np
from scipy import fft
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
N = int(sys.argv[1]) if len(sys.argv) > 1 else 160; OUT = sys.argv[2] if len(sys.argv) > 2 else '.'; W = 12; ex = ThreadPoolExecutor(W); t0 = time.time(); R = np.random.default_rng(11); f32 = np.float32
z, y, x = np.meshgrid(*[np.arange(N, dtype=f32)] * 3, indexing='ij'); parts = [slice(i, i + N // W + 1) for i in range(0, N, N // W + 1)]
def noise(cells, seed):                                                 # smooth, periodic
    a = np.random.default_rng(seed).normal(size=(N, N, N)).astype(f32); k = np.sqrt(sum(np.meshgrid(*[(np.fft.fftfreq(N) * N) ** 2, (np.fft.fftfreq(N) * N) ** 2, (np.fft.rfftfreq(N) * N) ** 2], indexing='ij'))).astype(f32); F = fft.rfftn(a, workers=W) * np.exp(-((k - cells) / (cells * 0.35)) ** 2); n = fft.irfftn(F, s=(N, N, N), workers=W); return (n / n.std()).astype(f32)
def samp(f, Z, Y, X): return np.concatenate(list(ex.map(lambda s: map_coordinates(f, [Z[s], Y[s], X[s]], order=1, mode='nearest', prefilter=False), parts))).astype(f32)
kz, ky, kx = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N), np.fft.rfftfreq(N), indexing='ij'); kz, ky, kx = [a.astype(f32) * 2 * np.pi for a in (kz, ky, kx)]; k2 = kx * kx + ky * ky + kz * kz; k2[0, 0, 0] = 1; damp = np.exp(-(np.sqrt(k2) / (np.pi * 0.72)) ** 8).astype(f32); blur = np.exp(-k2 * (N / 80 * 2.6) ** 2 / 2).astype(f32)
def project(u, v, w, D=None):                                             # nothing may pile up, except where the cloud itself swells
    U, V, WW = [fft.rfftn(a, workers=W) for a in (u, v, w)]; d = (kx * U + ky * V + kz * WW) / k2
    if D is not None: d = d + 1j * fft.rfftn(D, workers=W) / k2
    return [fft.irfftn(a, s=(N, N, N), workers=W).astype(f32) for a in ((U - kx * d) * damp, (V - ky * d) * damp, (WW - kz * d) * damp)]
c = (N - 1) / 2; gx, gy, gz = (x - c) / N, (y - N * 0.42) / N, (z - c) / N                 # y goes up
n1, n2, n3 = noise(5, 1), noise(11, 2), noise(24, 3); r = np.sqrt(gx * gx + gy * gy * 1.2 + gz * gz); shell = r + 0.030 * n1 + 0.016 * n2 + 0.007 * n3
d = np.clip((0.155 - shell) / 0.02, 0, 1).astype(f32); T = d.copy()
amp = np.clip((0.26 - r) / 0.10, 0, 1); er = 1 / (r + 0.03)
u, v, w = [(g * er * (0.55 + 0.25 * n1) + 0.30 * q) * amp for g, q in ((gx, noise(7, 4)), (gy * 0.8, noise(7, 5)), (gz, noise(7, 6)))]; S_ = N / 64; u, v, w = project(*[(a * S_).astype(f32) for a in (u, v, w)]); swell = 0
FR, SUB = 64, 3; frames = []
def lap(a, ax): return (np.roll(a, -1, ax) - np.roll(a, 1, ax)) * 0.5
def pictures(d):
    s = np.clip((d - 0.02) / 0.5, 0, 1); s = s * s * (3 - 2 * s) * (0.35 + 0.65 * np.clip(d, 0, 1)) * (30.0 / N) * (160 / 160)
    def seen(axis, rev):                                                  # light through the cloud along one axis; three kinds of scattering, each softer
        q = np.flip(s, axis) if rev else s; tau = np.cumsum(q, axis) - q * 0.5; tau = np.flip(tau, axis) if rev else tau; return (0.50 * np.exp(-tau) + 0.30 * np.exp(-tau * 0.36) + 0.20 * np.exp(-tau * 0.10)).astype(f32)
    tv = np.cumsum(s, 0) - s; e = np.exp(-tv) * (1 - np.exp(-s)); al = e.sum(0); res = []                 # the eye looks along +z
    for ax, rev in ((2, True), (1, True), (0, True), (2, False), (1, False), (0, False)): res.append((seen(ax, rev) * e).sum(0) / np.maximum(al, 1e-4))          # from +x, from above, from behind, from -x, from below, from the front
    return [np.flipud(a) for a in res], np.flipud(al)
for f in range(FR):
    for _ in range(SUB):
        sp = max(np.abs(u).max(), np.abs(v).max(), np.abs(w).max()); dt = 2.0; tick = f + _ / SUB; rate = 1.75 * np.exp(-tick / 11) / 11 / SUB / dt                                 # cells a step
        Xm, Ym, Zm = x - u * dt * 0.5, y - v * dt * 0.5, z - w * dt * 0.5; um, vm, wm = samp(u, Zm, Ym, Xm), samp(v, Zm, Ym, Xm), samp(w, Zm, Ym, Xm); Xb, Yb, Zb = x - um * dt, y - vm * dt, z - wm * dt; Xf, Yf, Zf = x + um * dt, y + vm * dt, z + wm * dt
        def adv(q):
            a = samp(q, Zb, Yb, Xb); b = samp(a, Zf, Yf, Xf); o = a + 0.5 * (q - b); m = np.abs(o - a) > 0.30 * (np.abs(a) + 0.05); o[m] = a[m]; return o
        d = np.clip(adv(d), 0, 1.2); T = np.clip(adv(T), 0, 1.2) * 0.988; u, v, w = [samp(q, Zb, Yb, Xb) for q in (u, v, w)]
        ox, oy, oz = lap(w, 1) - lap(v, 0), lap(u, 0) - lap(w, 2), lap(v, 2) - lap(u, 1); m = np.sqrt(ox * ox + oy * oy + oz * oz) + 1e-6; g = [lap(m, a) for a in (2, 1, 0)]; gl = np.sqrt(sum(q * q for q in g)) + 1e-6; nx, ny, nz = [q / gl for q in g]; eps = 0.22
        u = u + eps * (ny * oz - nz * oy) * dt * 0.3; v = v + eps * (nz * ox - nx * oz) * dt * 0.3 + T * 0.0016 * S_ * dt; w = w + eps * (nx * oy - ny * ox) * dt * 0.3; u, v, w = [q * 0.990 for q in project(u, v, w, np.clip(d * 1.5, 0, 1) * rate)]
    soft = fft.irfftn(fft.rfftn(d, workers=W) * blur, s=(N, N, N), workers=W).astype(f32); q = min(1, max(0, f - 10) / 26); d = d + (soft - d) * 0.07 * q; d = np.clip(d * (1 - 0.018 * q) - 0.016 * q * np.clip(1.15 - soft, 0.12, 1.2) * np.clip(0.8 + 0.5 * n1, 0.1, 1.7), 0, 1.2); frames.append(pictures(d)); 
    if f % 8 == 0: print(f, round(time.time() - t0), 's', 'speed', round(float(sp), 2), 'mass', round(float(d.sum())), flush=True)
# every picture is cut to the cloud's own size, so nothing of the sheet is wasted; how big it was is written down
P = 256; A, B = np.zeros((P * 8, P * 8, 4), f32), np.zeros((P * 8, P * 8, 3), f32); size = []
for f, (L, al) in enumerate(frames):
    yy, xx = np.nonzero(al > 0.02); cy, cx = (yy.min() + yy.max()) / 2, (xx.min() + xx.max()) / 2; h = min(max(yy.max() - yy.min(), xx.max() - xx.min()) / 2 * 1.06, N * 0.7); size.append(round(float(h / N), 4)); g = (np.arange(P) + 0.5) / P * 2 - 1; YY, XX = np.meshgrid(cy + g * h, cx + g * h, indexing='ij'); cut = lambda a: np.clip(map_coordinates(a, [YY, XX], order=3, mode='constant'), 0, 1)
    edge = np.clip((1 - np.maximum(np.abs(g[:, None]), np.abs(g[None]))) / 0.05, 0, 1); i, j = f // 8 * P, f % 8 * P; far = [np.where(al > 0.01, a, 0) for a in L]; fill = []
    for a in L:                                                           # the light goes on a little beyond the edge, so no dark seam appears
        w_ = gaussian_filter((al > 0.02).astype(f32), 5); q = gaussian_filter(np.where(al > 0.02, a, 0), 5) / np.maximum(w_, 1e-3); fill.append(np.where(al > 0.02, a, np.where(w_ > 0.002, q, a.mean())))
    for k_, a in enumerate(fill): (A if k_ < 3 else B)[i:i + P, j:j + P, k_ % 3] = cut(a)
    A[i:i + P, j:j + P, 3] = cut(al) * edge
Image.fromarray((A * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/mars-smoke-a.png'); Image.fromarray((B * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/mars-smoke-b.png'); print('size', size, round(time.time() - t0), 's')
