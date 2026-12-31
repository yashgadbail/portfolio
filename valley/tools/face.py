"""The painted face of the hiker is too red at the nose and the cheeks. Brings it near the tone of the rest of his skin: face.py in.glb out.glb"""
import sys, json, struct, io
import numpy as np
from PIL import Image
from scipy.ndimage import grey_closing, gaussian_filter
src, dst = sys.argv[1:3]; b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); body = b[20 + n + 8:]
def view(i): v = j['bufferViews'][i]; o = v.get('byteOffset', 0); return body[o:o + v['byteLength']]
k = next(i for i in j['images'] if i.get('name') == 'rig_basecolor'); im = Image.open(io.BytesIO(view(k['bufferView']))); mode = im.mode; a = np.asarray(im.convert('RGB')).astype(np.float32); S = a.shape[0] / 2048
st = lambda lo, hi, x: np.clip((x - lo) / (hi - lo), 0, 1) ** 2 * (3 - 2 * np.clip((x - lo) / (hi - lo), 0, 1))
for x0, y0, x1, y1 in [(1400, 1110, 1600, 1400), (1730, 1640, 1910, 1810)]:
    x0, y0, x1, y1 = (round(v * S) for v in (x0, y0, x1, y1)); p = a[y0:y1, x0:x1]; r, g, c = p[..., 0], p[..., 1], p[..., 2]; q = g / (r + 1); w = c / (r + 1)
    skin = st(0.27, 0.35, q) * st(0.20, 0.32, w) * st(90, 130, r); d = max(3, round(17 * S)); skin = gaussian_filter(grey_closing(skin, (d, d)) * (1 - st(0.15, 0.25, q - w)), 0.8 * S); G = q + np.maximum(0, 0.635 - q) * 0.76 * skin; B = w + np.maximum(0, 0.500 - w) * 0.68 * skin
    old = r * 0.30 + g * 0.59 + c * 0.11; R = r.copy(); g2, c2 = R * G, R * B; f = old / (R * 0.30 + g2 * 0.59 + c2 * 0.11 + 1e-3); f = 1 + (f - 1) * 0.35 * skin; p[..., 0], p[..., 1], p[..., 2] = R * f, np.where(skin > 0, g2 + q * 0, g) * f, np.where(skin > 0, c2, c) * f
out = io.BytesIO(); Image.fromarray(np.clip(a + 0.5, 0, 255).astype('uint8')).save(out, 'WEBP', quality=88, method=6); new = out.getvalue()
parts = []; at = 0
for i, v in enumerate(j['bufferViews']):
    d = new if i == k['bufferView'] else view(i); v['byteOffset'] = at; v['byteLength'] = len(d); d += b'\0' * (-len(d) % 4); parts.append(d); at += len(d)
body = b''.join(parts); j['buffers'][0]['byteLength'] = len(body); h = json.dumps(j, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(body)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(body), b'BIN\0') + body); print(dst, len(b), '->', 28 + len(h) + len(body), im.size, mode)
if len(sys.argv) > 3: Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(sys.argv[3])
