"""Wind ripples grown grain by grain: sand hops with the wind, rolls down where it lies too steep, and rows with forks in them appear by themselves.
python tools/mars_ripples.py [size] [rounds] <out folder>  -> height as a seamless picture"""
import sys, time, numpy as np
from scipy import fft
from scipy.ndimage import map_coordinates
from PIL import Image
N = int(sys.argv[1]); T = int(sys.argv[2]); OUT = sys.argv[3]; R = np.random.default_rng(5); t0 = time.time(); f = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]; k2 = (f[0] ** 2 + f[1] ** 2) * (2 * np.pi) ** 2
low = lambda a, s: fft.irfft2(fft.rfft2(a, workers=8) * np.exp(-k2 * s * s / 2), s=(N, N), workers=8)
h = R.normal(size=(N, N)) * 0.05; wob = low(R.normal(size=(N, N)), 60); wob *= 0.05 / wob.std(); lam = low(R.normal(size=(N, N)), 90); lam *= 0.035 / lam.std()
yy, xx = np.meshgrid(np.arange(N, dtype=float), np.arange(N, dtype=float), indexing='ij'); ii = yy.astype(int)
def spread(q, X, Y):                                                      # drops what was carried at its new place, shared between four neighbours
    i, j = np.floor(Y).astype(int), np.floor(X).astype(int); u, v = X - j, Y - i; o = np.zeros(N * N)
    for a, b, w in ((0, 0, (1 - u) * (1 - v)), (0, 1, u * (1 - v)), (1, 0, (1 - u) * v), (1, 1, u * v)): o += np.bincount((((i + a) % N) * N + (j + b) % N).ravel(), (q * w).ravel(), N * N)
    return o.reshape(N, N)
L0, b, q0 = 13.0, 3.2, 0.055
for t in range(T):
    L = (L0 * (1 + lam) + b * h * 2.2); L = np.clip(L, 2, 40); slope = np.roll(h, -1, 1) - np.roll(h, 1, 1); q = q0 * np.clip(1 - 0.9 * slope, 0.15, 1.9)         # more is torn off the side that faces the wind
    h = h - q + spread(q, xx + L, yy + L * wob + R.normal(size=(N, N)) * 0.7)
    for _ in range(2): h = h + 0.13 * (np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1) - 4 * h)
    for ax in (0, 1):                                                     # nothing stands steeper than sand can
        d = np.roll(h, -1, ax) - h; over = np.sign(d) * np.maximum(np.abs(d) - 0.55, 0) * 0.25; h = h + over - np.roll(over, 1, ax)
    if t % 100 == 0: print(t, 'height', round(h.std(), 3), round(time.time() - t0), 's', flush=True)
h -= low(h, 40); h /= np.sqrt(low(h * h, 38)) + 0.15 * h.std(); lo, hi = np.percentile(h, [0.3, 99.7]); g = np.clip((h - lo) / (hi - lo), 0, 1); Image.fromarray((g * 65535).astype(np.uint16)).save(f'{OUT}/ripples.png'); np.save(f'{OUT}/ripples.npy', g.astype(np.float32)); Image.fromarray((g * 255).astype(np.uint8)).save(f'{OUT}/ripples.jpg')
F = np.abs(fft.rfft2(g - g.mean())); r = np.sqrt(k2) / (2 * np.pi); b_ = np.bincount((r * N).astype(int).ravel(), F.ravel() ** 2); print('waves across', b_[2:].argmax() + 2, 'std', g.std())
