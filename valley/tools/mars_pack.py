"""Copies of the red desert's models with smaller pictures: python tools/mars_pack.py  (geometry stays as it is, the originals are not touched)"""
import json, struct, io, os
from PIL import Image
P = 'public/models/'
def pack(src, dst, size, normal):
    d = open(P + src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); B = d[20 + n + 8:]
    V = J['bufferViews']; pic = {}
    norm = set()
    for m in J.get('materials', []):
        t = m.get('normalTexture')
        if t: T = J['textures'][t['index']]; norm.add(T.get('extensions', {}).get('EXT_texture_webp', {}).get('source', T.get('source')))
    for i, im in enumerate(J.get('images', [])):
        v = V[im['bufferView']]; raw = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; a = Image.open(io.BytesIO(raw)); k = normal if i in norm else size
        if max(a.size) > k: a = a.resize((max(1, a.width * k // max(a.size)), max(1, a.height * k // max(a.size))), Image.LANCZOS)
        o = io.BytesIO(); a.save(o, 'WEBP', quality=80 if i in norm else 78, method=5); o = o.getvalue()
        if im.get('mimeType') == 'image/webp' and len(o) < len(raw): pic[im['bufferView']] = o
        elif im.get('mimeType') != 'image/webp': print('  not webp', src, i, im.get('mimeType'))
    out = bytearray()
    def add(b):
        while len(out) % 8: out.append(0)
        o = len(out); out.extend(b); return o
    for i, v in enumerate(V):
        e = v.get('extensions', {}).get('EXT_meshopt_compression') or v.get('extensions', {}).get('KHR_meshopt_compression')
        if e: assert e.get('buffer', 0) == 0; e['byteOffset'] = add(B[e.get('byteOffset', 0):e.get('byteOffset', 0) + e['byteLength']]); continue
        assert v.get('buffer', 0) == 0, src; b = pic.get(i, B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); v['byteOffset'] = add(b); v['byteLength'] = len(b)
    while len(out) % 4: out.append(0)
    J['buffers'][0]['byteLength'] = len(out); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(P + dst + '.tmp', 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); os.replace(P + dst + '.tmp', P + dst); print(src, len(d) // 1000, '->', os.path.getsize(P + dst) // 1000, 'kB')
pack('dryrocks.glb', 'mars-rocks.glb', 1024, 1024)   # lander, habitat, rover, satellite and rocket are already loaded by the ocean from the same addresses
