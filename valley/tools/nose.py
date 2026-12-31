# The ready-made hiker came with a nose painted bright red. This gives it the colour of his cheeks: python tools/nose.py <list of triangles> <hiker.glb> ...
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw
T = json.loads(open(sys.argv[1]).read().split('JSON', 1)[1].split(']]')[0].replace('\\"', '"') + ']]}')
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - .055)
for f in sys.argv[2:]:
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    k = next(i for i, m in enumerate(j['images']) if 'basecolor' in (m.get('name') or '').lower()); vi = j['images'][k]['bufferView']; v = j['bufferViews'][vi]; o = v.get('byteOffset', 0)
    im = Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB'); W, H = im.size; mask = Image.new('F', im.size, 0); d = ImageDraw.Draw(mask)
    for t in T['t']:
        p = [(t[i * 3] * W, (1 - t[i * 3 + 1] if T['flip'] else t[i * 3 + 1]) * H) for i in range(3)]; w = (t[2] + t[5] + t[8]) / 3; d.polygon(p, fill=w, outline=w); d.line(p + [p[0]], fill=w, width=3)
    M = np.asarray(mask); A = lin(np.asarray(im).astype(float) / 255); r = A[..., 0] + 1e-4; gr = A[..., 1] / r
    k2 = M * np.clip((0.36 - gr) / 0.12, 0, 1) * np.clip((r - 0.10) / 0.12, 0, 1); lum = A @ np.array([.30, .59, .11]); C = np.array([1.0, .40, .245]); C = C / (C @ np.array([.30, .59, .11])); new = lum[..., None] * C * 0.98
    out = A * (1 - k2[..., None]) + new * k2[..., None]; print(f, im.size, 'texels changed', int((k2 > .05).sum()), 'of', int((M > 0).sum()))
    im2 = Image.fromarray((srgb(out) * 255 + .5).astype('uint8')); q = io.BytesIO(); im2.save(q, 'WEBP', quality=90, method=6); q = q.getvalue()
    parts = []; at = 0
    for i, w in enumerate(j['bufferViews']):
        data = q if i == vi else B[w.get('byteOffset', 0):w.get('byteOffset', 0) + w['byteLength']]; w['byteOffset'] = at; w['byteLength'] = len(data); data += b'\0' * (-len(data) % 4); parts.append(data); at += len(data)
    body = b''.join(parts); j['buffers'][0]['byteLength'] = len(body); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(J) + 8 + len(body)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(body), 0x004E4942) + body); print(' bytes', len(b), '->', 28 + len(J) + len(body))
