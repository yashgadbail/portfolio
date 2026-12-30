# Drops the sharpest one or two steps of the pictures inside a downloaded GLB (KTX2, every step packed on its own), nothing else changes.
# python cinema_slim.py in.glb out.glb largest [largest for colour]
import struct, json, sys
src, dst, big = sys.argv[1], sys.argv[2], int(sys.argv[3]); col = int(sys.argv[4]) if len(sys.argv) > 4 else big
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
def halve(d, top):
    vk, ts, w, h, dep, lay, fac, lev, sup = struct.unpack('<9I', d[12:48])
    if d[1:4] != b'KTX' or sup != 2: return d
    dfo, dfl, kvo, kvl = struct.unpack('<4I', d[48:64]); L = [struct.unpack('<3Q', d[80 + i * 24:104 + i * 24]) for i in range(lev)]
    while max(w, h) > top and len(L) > 1: L = L[1:]; w = max(1, w // 2); h = max(1, h // 2)
    if len(L) == lev: return d
    o = 80 + 24 * len(L); dfd, kvd = d[dfo:dfo + dfl], d[kvo:kvo + kvl]; ndf = o; o += len(dfd); o += -o % 4; nkv = o if kvl else 0; o += len(kvd); pos = [0] * len(L); body = b''
    for i in reversed(range(len(L))): pos[i] = o + len(body); body += d[L[i][0]:L[i][0] + L[i][1]]
    out = d[:12] + struct.pack('<9I', vk, ts, w, h, dep, lay, fac, len(L), sup) + struct.pack('<4I2Q', ndf, dfl, nkv, kvl, 0, 0) + b''.join(struct.pack('<3Q', pos[i], L[i][1], L[i][2]) for i in range(len(L))) + dfd
    out += b'\0' * (-len(out) % 4) + kvd; return out + body
new = {}
for i in j.get('images', []):
    v = j['bufferViews'][i['bufferView']]; d = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; new[i['bufferView']] = halve(d, col if 'color' in i.get('name', '') else big)
out = bytearray()
for k, v in enumerate(j['bufferViews']):
    x = v.get('extensions', {}).get('EXT_meshopt_compression') or v.get('extensions', {}).get('KHR_meshopt_compression'); t = x or v
    if x is None and v.get('buffer', 0) != 0: continue
    d = new.get(k) or B[t.get('byteOffset', 0):t.get('byteOffset', 0) + t['byteLength']]; out += b'\0' * (-len(out) % 16); t['byteOffset'] = len(out); t['byteLength'] = len(d); out += d
j['buffers'][0]['byteLength'] = len(out); out += b'\0' * (-len(out) % 4); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(J) + 8 + len(out)) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(out)) + b'BIN\0' + bytes(out)); print(dst.split('/')[-1], len(b) // 1000, '->', (28 + len(J) + len(out)) // 1000, 'kB')
