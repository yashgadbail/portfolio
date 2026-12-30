# The near side of the moon as a flat picture, seen from far away at full moon.   python tools/moon.py
# Colour and heights: NASA's Scientific Visualization Studio, CGI Moon Kit (https://svs.gsfc.nasa.gov/4720), public domain; both maps lie in source/moon.
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
C = np.asarray(Image.open(f'{D}/source/moon/lroc_color_poles_2k.tif').convert('RGB'), np.float32) / 255
H = np.asarray(Image.open(f'{D}/source/moon/ldem_4_uint.tif'), np.float32) * 0.5 / 1000          # kilometres
C = np.where(C <= 0.04045, C / 12.92, ((C + 0.055) / 1.055) ** 2.4)
N, R = 1024, 0.985                                                                              # the disc reaches almost to the edge of the picture
S = 2                                                                                           # worked out twice as fine
g = (np.arange(N * S) + 0.5) / (N * S) * 2 - 1
u, v = np.meshgrid(g, -g); u, v = u / R, v / R; r2 = u * u + v * v; z = np.sqrt(np.clip(1 - r2, 0, 1)); k = np.maximum(1, np.sqrt(r2)); u1, v1 = u / k, v / k
lat, lon = np.arcsin(np.clip(v1, -1, 1)), np.arctan2(u1, np.maximum(z, 1e-4))
def look(A):
    h, w = A.shape[:2]; y, x = (0.5 - lat / np.pi) * h - 0.5, (lon / (2 * np.pi) + 0.5) * w - 0.5
    f = lambda a: map_coordinates(a, [y, x], order=3, mode='grid-wrap').astype(np.float32)
    return f(A) if A.ndim == 2 else np.stack([f(A[..., i]) for i in range(3)], -1)
col, h = np.clip(look(C), 0, None), look(gaussian_filter(H, 0.7))
# relief: how the ground leans towards a light that stands a little to the upper left of the eye. At full moon it only shows as a faint grain near the limb
dy, dx = np.gradient(h, 2 / (N * S) * 1737.4 / R); L = np.array([-0.30, 0.16]); lean = (-dx * L[0] + dy * L[1]) * np.minimum(1 / np.maximum(z, 0.35), 2.2)
lit = 1 + np.clip(lean * 1.5, -0.16, 0.16)
# the moon is a rough ball: at full moon its rim is hardly darker than its middle
limb = 0.80 + 0.20 * np.maximum(z, 0) ** 0.55
l = col.mean(-1, keepdims=True); m = np.percentile(l[r2 < 0.9], 50); out = col / m
out = out.mean(-1, keepdims=True) + (out - out.mean(-1, keepdims=True)) * 0.8
out = np.clip(out * 0.40, 1e-4, None); out = 0.40 * (out / 0.40) ** 1.18                         # as strong as one sees it with the bare eye
out *= (lit * limb)[..., None]; out = 0.95 * (1 - np.exp(-out * 1.28))                            # the bright craters keep their drawing
out = out.reshape(N, S, N, S, 3).mean((1, 3)); out = np.clip(out, 0, 1); s = np.where(out <= 0.0031308, out * 12.92, 1.055 * out ** (1 / 2.4) - 0.055)
rr = r2.reshape(N, S, N, S).mean((1, 3)) ** 0.5
print('linear: dark plains %.3f, middle %.3f, bright rays %.3f' % tuple(np.percentile(out.mean(-1)[rr < 0.95], [5, 50, 99])))
im = Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype('uint8')); im.save(f'{D}/public/tex/moon.webp', quality=90, method=6); print(os.path.getsize(f'{D}/public/tex/moon.webp') // 1024, 'KB')
