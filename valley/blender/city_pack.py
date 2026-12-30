"""Re-encodes the pictures inside the city's GLB files (run with the system python after the Blender scripts): python -I blender/city_pack.py [city_props]"""
import io, json, struct, sys, site
sys.path.append(site.getusersitepackages())
from PIL import Image
D = 'E:/portfolio/valley/public/models/'
for f in sys.argv[1:] or ('city_houses', 'city_shops', 'city_props'):
    d = open(D + f + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]; V = j['bufferViews']; part = [B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in V]
    for i in j.get('images', []):
        k = i['bufferView']; im = Image.open(io.BytesIO(part[k])); nm = i.get('name', ''); nor = '_nor' in nm; top = 1024 if nm in ('goods', 'own') or 'facade' in nm and (nor or 'objects' in nm) else 512; was = len(part[k]), im.size
        im = im.convert('RGBA' if im.mode == 'RGBA' and im.getextrema()[3][0] < 250 else 'RGB'); s = min(1, top / max(im.size)); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS) if s < 1 else im
        o = io.BytesIO(); im.save(o, 'WEBP', quality=80 if nor else 78 if top == 1024 else 62, method=6); 
        if len(o.getvalue()) < was[0]: part[k] = o.getvalue()
        i['mimeType'] = 'image/webp'; print(f, nm[-34:], was, '->', len(part[k]), im.size)
    out = b''
    for v, p in zip(V, part): v['byteOffset'] = len(out); v['byteLength'] = len(p); out += p + b'\0' * (-len(p) % 4)
    j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(D + f + '.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out); print(f, len(d) // 1000, '->', (28 + len(t) + len(out)) // 1000)
