# Weathered boards for the fence: eight narrow strips out of the plank scan, laid with their grain along the rail.
import numpy as np, glob
from PIL import Image
S = 'source/polyhaven/medieval_wood/textures/medieval_wood_'; W = [(84, 134), (178, 222), (262, 302), (343, 397), (480, 538), (588, 626), (674, 716), (762, 806)]
a, n, r = (np.asarray(Image.open(S + k + '_2k.jpg').convert('RGB')).astype(np.float32) for k in ('diff', 'nor_gl', 'rough'))
def lay(im, normal=False):
    out = []
    for x0, x1 in W:
        s = np.rot90(im[:, x0:x1], 1).copy()                       # up becomes left: the grain now runs from left to right
        if normal: v = s - 127.5; s = np.stack([-v[..., 1], v[..., 0], v[..., 2]], -1) + 127.5
        s = np.asarray(Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).resize((2048, 64), Image.LANCZOS)).astype(np.float32); out.append(s)
    return np.concatenate(out)
c = lay(a); l = c.mean(-1, keepdims=True); rows = c.reshape(8, 64, 2048, 3)
k = (rows.mean((1, 2, 3)).mean() / rows.mean((1, 2, 3)))[:, None, None, None]; c = (rows * k).reshape(512, 2048, 3)          # all boards about equally light
for m, nme, q in ((c, 'fence', 84), (lay(n, True), 'fence_n', 82)): Image.fromarray(np.clip(m, 0, 255).astype(np.uint8)).save(f'public/tex/{nme}.webp', quality=q, method=5)
print(c.mean((0, 1)))
