"""Joins the downloaded elevation and satellite tiles to one height field (metres) and one picture per place."""
import glob, os, re, sys, numpy as np
from PIL import Image
S = 'E:/portfolio/valley/source/'
for n in ('dolomites', 'wadirum'):
    T = {tuple(map(int, re.findall(r'_(\d+)', os.path.basename(f)))): f for f in glob.glob(S + f'terrain/{n}/h_*.png')}
    X, Y = sorted({k[0] for k in T}), sorted({k[1] for k in T}); H = np.zeros((len(Y) * 256, len(X) * 256), np.float32)
    for (x, y), f in T.items():
        a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32); H[(y - Y[0]) * 256:(y - Y[0] + 1) * 256, (x - X[0]) * 256:(x - X[0] + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    T = {tuple(map(int, re.findall(r'_(\d+)', os.path.basename(f)))): f for f in glob.glob(S + f'terrain/{n}/s_*.jpg')}
    A, B = min(k[0] for k in T), min(k[1] for k in T); P = Image.new('RGB', (4096, 4096))
    for (x, y), f in T.items(): P.paste(Image.open(f).convert('RGB'), ((x - A) * 256, (y - B) * 256))
    np.save(S + f'bake/{n}_h.npy', H); P.save(S + f'bake/{n}_s.png'); print(n, H.shape, 'height', H.min(), H.max(), 'tiles', len(T), 'gaps', int((np.abs(np.diff(H, axis=1)) > 400).sum()))
    h = np.clip((H - np.percentile(H, 1)) / (np.percentile(H, 99.7) - np.percentile(H, 1)), 0, 1); gy, gx = np.gradient(H, 13.2); sh = np.clip(0.55 + (gx * -0.6 + gy * -0.6) * 0.6, 0, 1)
    v = Image.new('RGB', (1600, 800)); v.paste(Image.fromarray((sh * (0.35 + 0.65 * h) * 255).astype(np.uint8)).convert('RGB').resize((800, 800)), (0, 0)); v.paste(P.resize((800, 800)), (800, 0)); v.save(S + f'bake/{n}_look.jpg', quality=90)
