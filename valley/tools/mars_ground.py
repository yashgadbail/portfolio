"""Lays wind-blown sand between the scanned stones: a tail behind each, a hollow before it. Writes public/tex/mars-ground (tone, openness, stone) and mars-ground_n (direction x, y, height), and mars-ripple (direction x, y, height).
python tools/mars_ground.py <folder with ground.npz and ripples.npy>"""
import sys, numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from PIL import Image
D, O = sys.argv[1], 'E:/portfolio/valley/public/tex/'; z = np.load(D + '/ground.npz'); g = lambda n: next(z[k] for k in z.files if k.endswith(n)).astype(np.float32)[::-1]      # first row = y 0
T, bl = 3.0, lambda a, s: gaussian_filter(a, s, mode='wrap'); Z = g('Position.Z'); N = Z.shape[0]; px = T / N; nx, ny = g('Normal.X'), g('Normal.Y'); tone = (g('Diffuse Color.R') + g('Diffuse Color.G') + g('Diffuse Color.B')) / 3
Hr = np.maximum(Z, -0.02); up = np.maximum(Hr, 0); s = up * 0.72
for i in range(260):                                                      # the sand trails off with the wind (towards +x) and spreads a little
    q = np.roll(s, 1, 1); q = q * 0.90 + 0.05 * (np.roll(q, 1, 0) + np.roll(q, -1, 0)); s = np.maximum(up * 0.72 * (up > 0.004), q * 0.988 - 0.00005)
before = np.roll(bl(up, 5), -9, 1); sand = bl(s, 1.6) - 0.35 * np.clip(before - bl(up, 6), 0, 1); rr = np.random.default_rng(3); fine = bl(rr.normal(size=(N, N)), 1.1); fine /= fine.std(); lump = bl(rr.normal(size=(N, N)), 26); lump /= lump.std(); sand = sand + fine * 0.00045 + lump * 0.0022 - 0.0015
m = np.clip((Hr - sand) / 0.0022, 0, 1); H = np.maximum(Hr, sand); dx = -(np.roll(sand, -1, 1) - np.roll(sand, 1, 1)) / (2 * px); dy = -(np.roll(sand, -1, 0) - np.roll(sand, 1, 0)) / (2 * px); l = np.sqrt(dx * dx + dy * dy + 1); X, Y = dx / l * (1 - m) + nx * m, dy / l * (1 - m) + ny * m
ao = np.clip(1 - np.maximum(bl(H, 7) - H, 0) * 38 - np.maximum(bl(H, 2.5) - H, 0) * 60, 0.15, 1); tn = np.clip(tone / np.median(tone[m > 0.5]) * 0.5, 0, 1); hh = np.clip((H + 0.01) / 0.09, 0, 1) ** 0.5
sv = lambda a, n, q=84: Image.fromarray((np.clip(np.stack(a, -1), 0, 1) * 255 + 0.5).astype(np.uint8)).save(O + n + '.webp', quality=q, method=6)
sv([tn * m + 0.5 * (1 - m), ao, m], 'mars-ground'); sv([X * 0.5 + 0.5, Y * 0.5 + 0.5, hh], 'mars-ground_n', 86); print('stone', m.mean(), 'high', H.max())
h = np.load(D + '/ripples.npy'); h = bl(h, 0.7); n = h.shape[0]; k = 3.2; dx = -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); sv([dx / l * 0.5 + 0.5, dy / l * 0.5 + 0.5, h], 'mars-ripple', 90)
import os; print({f: os.path.getsize(O + f) // 1000 for f in os.listdir(O) if f.startswith('mars')})
if len(sys.argv) > 2:                                                     # a look at it, lit from the side
    L = np.array([-0.75, 0.3, 0.55]); L /= np.linalg.norm(L); nz = np.sqrt(np.clip(1 - X * X - Y * Y, 0, 1)); lit = np.clip(X * L[0] + Y * L[1] + nz * L[2], 0, 1); c = np.array([.55, .27, .14]) * (1 - m[..., None]) + np.array([.17, .125, .10]) * m[..., None] * (tn[..., None] * 2); im = c * (lit[..., None] * 1.6 + 0.35 * ao[..., None]); Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(D + '/ground-look.jpg')
    nz = np.sqrt(np.clip(1 - (dx / l) ** 2 - (dy / l) ** 2, 0, 1)); lit = np.clip(dx / l * L[0] + dy / l * L[1] + nz * L[2], 0, 1); im = np.array([.55, .27, .14]) * (lit[..., None] * 1.6 + 0.3); im = np.tile(np.clip(im, 0, 1) ** (1 / 2.2), (2, 2, 1)); Image.fromarray((im * 255).astype(np.uint8)).save(D + '/ripple-look.jpg')
