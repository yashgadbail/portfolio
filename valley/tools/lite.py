# Smaller pictures for phones: public/lite/ gets a copy of every model and picture that unpacks to a lot of memory.
# python -I tools/lite.py      Colours of what is always close (rider, vehicles, main animals, the ground) at most 1024 points wide, everything else 512. Shapes stay as they are.
import json, struct, glob, os, io, sys, site
sys.path.append(site.getusersitepackages())
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
P = 'public'; OUT = 'public/lite'
HERO = {'hiker', 'astronaut', 'roadster', 'hover', 'buggy', 'jeep', 'racer', 'car', 'keep', 'wolf', 'rex', 'wyvern', 'island'}
KEEP = {'path', 'ground', 'cliff', 'sand', 'mud', 'asphalt', 'mars-ground', 'jungle-litter', 'jungle-spray', 'jungle-herbs', 'twig', 'leaf'}     # lie right under the wheels, or are cut out: not smaller than 1024
SKY = {'sky_s', 'sky_jungle', 'sky_scrap', 'sky_dusk'}

def fit(im, cap):
    w, h = im.size; k = max(w, h) / cap
    return im if k <= 1 else im.resize((max(4, round(w / k / 4) * 4), max(4, round(h / k / 4) * 4)), Image.LANCZOS)

def webp(im, data):
    o = io.BytesIO(); im.save(o, 'WEBP', quality=86 if not data else 90, method=6, exact=data); return o.getvalue()

def ktx(x, cap):
    """leaves out the largest steps of a KTX2 picture; they lie next to each other in the file, each packed on its own"""
    w, h = struct.unpack('<II', x[20:28]); n, scheme = struct.unpack('<II', x[40:48])
    if scheme != 2: return x                     # packed together: these are small in memory anyway
    k = 0
    while max(w, h) >> k > cap and k < n - 1: k += 1
    if not k: return x
    do, dl, ko, kl, so, sl = struct.unpack('<IIIIQQ', x[48:80]); L = [struct.unpack('<QQQ', x[80 + i * 24:104 + i * 24]) for i in range(n)][k:]
    head = bytearray(x[:48]); struct.pack_into('<II', head, 20, w >> k, h >> k); struct.pack_into('<I', head, 40, n - k)
    at = 80 + 24 * len(L); body = b''; dfd = x[do:do + dl]; d2 = at + len(body); body += dfd; body += b'\0' * (-len(body) % 4); k2 = at + len(body) if kl else 0; body += x[ko:ko + kl]
    s2 = 0
    if sl: body += b'\0' * (-(at + len(body)) % 8); s2 = at + len(body); body += x[so:so + sl]
    new = [None] * len(L)
    for i in range(len(L) - 1, -1, -1):
        o, l, u = L[i]; new[i] = (at + len(body), l, u); body += x[o:o + l]
    return bytes(head) + struct.pack('<IIIIQQ', d2, dl, k2, kl, s2, sl) + b''.join(struct.pack('<QQQ', *v) for v in new) + body

def glb(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[20 + n + 8:]; T = j.get('textures', []); colour = set(); hero = os.path.basename(f)[:-4] in HERO
    src = lambda t: T[t].get('source', T[t].get('extensions', {}).get('EXT_texture_webp', T[t].get('extensions', {}).get('KHR_texture_basisu', {})).get('source') if 'source' not in T[t] else None)
    for m in j.get('materials', []):
        for t in (m.get('pbrMetallicRoughness', {}).get('baseColorTexture'), m.get('emissiveTexture')):
            if t: colour.add(src(t['index']))
    big = {}; change = False
    for i, im in enumerate(j.get('images', [])):
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); x = b[o:o + v['byteLength']]; col = i in colour
        if im['mimeType'] == 'image/ktx2': y = ktx(x, 1024 if col and hero else 512)
        else:
            p = Image.open(io.BytesIO(x)); p.load(); q = fit(p, 1024 if col and hero else 512); y = x if q is p else webp(q, not col)
        if y is not x: change = True; big[im['bufferView']] = y
    if not change: return None
    out = b''
    for i, v in enumerate(j['bufferViews']):
        # a view packed with meshopt says in its extension where its bytes are; the view itself only names the size of the unpacked ones
        e = v.get('extensions', {}).get('EXT_meshopt_compression'); w = e if e else v
        if w.get('buffer', 0) != 0: continue
        o = w.get('byteOffset', 0); x = big.get(i, b[o:o + w['byteLength']]); out += b'\0' * (-len(out) % 8); w['byteOffset'] = len(out); w['byteLength'] = len(x); out += x
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    return struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + out

def tex(f):
    n = os.path.basename(f)[:-5]; im = Image.open(f); im.load(); data = n.endswith(('_n', '_r')); q = im
    if n in SKY: q = fit(im, 3072)
    elif n == 'stars': q = fit(im, 2048)
    elif 'range' in n or 'alps' in n: return None
    else: q = fit(im, 1024 if n in KEEP and not data else 512)
    return None if q is im else webp(q, data)

def one(f):
    y = (glb if f.endswith('.glb') else tex)(f); k = f.replace('\\', '/').split('public/')[1]
    if y is None: return k, None
    o = f'{OUT}/{k}'; os.makedirs(os.path.dirname(o), exist_ok=True); open(o, 'wb').write(y); return k, (os.path.getsize(f), len(y))

if __name__ == '__main__':
    F = [f for f in sorted(glob.glob(f'{P}/models/*.glb') + glob.glob(f'{P}/tex/*.webp')) if not f.endswith(('sky.webp'))]
    with ProcessPoolExecutor(8) as p: R = list(p.map(one, F))
    L = [k for k, v in R if v]; json.dump(L, open('src/lite.json', 'w'), separators=(',', ':'))
    print(len(L), 'smaller copies:', round(sum(v[0] for _, v in R if v) / 1e6, 1), 'MB become', round(sum(v[1] for _, v in R if v) / 1e6, 1), 'MB;', len(R) - len(L), 'stay as they are')
