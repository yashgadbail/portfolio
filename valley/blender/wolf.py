# The grey wolf for the page.   python -I blender/wolf.py      (plain Python with numpy and Pillow; from Blender only the Draco library is used)
# Source: "Gray Wolf (Northwestern Wolf) Rigged, Animated" by Animal Animator, CC BY 4.0, https://sketchfab.com/3d-models/gray-wolf-northwestern-wolf-rigged-animated-747ff8f2e4ca4a4c8df2ae315db97c7b
# Out comes public/models/wolf.glb: one skeleton, a near and a far wolf (fur cards chosen evenly and made wider), smaller pictures, and the clips Stand, Sit, Howl and HowlStand.
import sys, site; sys.path.append(site.getusersitepackages())
import json, struct, io, os, ctypes, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import gaussian_filter
V = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); OUT = V + '/public/models/wolf.glb'
DLL = r'E:\tools\blender\blender-5.3.1-windows-x64\blender.shared'
Image.MAX_IMAGE_PIXELS = None
d = open(V + '/source/models/sketchfab/gray_wolf.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); B0 = 20 + n + 8
TY = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}; CN = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = B0 + v.get('byteOffset', 0) + a.get('byteOffset', 0); c = CN[a['type']]; dt = np.dtype('<' + TY[a['componentType']]); st = v.get('byteStride') or dt.itemsize * c
    return np.ndarray((a['count'], c), dt, d, o, (st, dt.itemsize)).copy()
def picture(i):
    v = J['bufferViews'][J['images'][i]['bufferView']]; o = B0 + v.get('byteOffset', 0); return Image.open(io.BytesIO(d[o:o + v['byteLength']]))
def load(ids):
    parts, idx, at = [], [], 0
    for k in ids:
        p = J['meshes'][k]['primitives'][0]; A = p['attributes']; q = {a: acc(A[a]) for a in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}
        q['C'] = acc(A['COLOR_0'])[:, :3] if 'COLOR_0' in A else np.ones((len(q['POSITION']), 3), 'f'); idx.append(acc(p['indices']).reshape(-1, 3).astype(np.int64) + at); at += len(q['POSITION']); parts.append(q)
    return {a: np.concatenate([p[a] for p in parts]) for a in parts[0]}, np.concatenate(idx)
# ---- the solid parts, thinned
PART = {'skin': [3], 'head': [5], 'mouth': [2, 4], 'eye': [0, 1]}
WANT = {'near': {'skin': 5800, 'head': 8200, 'mouth': 3200, 'eye': 800}, 'far': {'skin': 2600, 'head': 2600, 'mouth': 700, 'eye': 160}}
tmp = tempfile.mkdtemp(); G = {}; jobs = []
for name, ids in PART.items():
    q, I = load(ids); G[name] = (q, I); q['POSITION'].astype('<f4').tofile(f'{tmp}/{name}.p'); np.hstack([q['NORMAL'], q['TEXCOORD_0']]).astype('<f4').tofile(f'{tmp}/{name}.a'); I.astype('<u4').tofile(f'{tmp}/{name}.i')
    jobs += [{'part': name, 'out': l, 'tris': WANT[l][name]} for l in WANT]
json.dump(jobs, open(tmp + '/jobs.json', 'w')); subprocess.run(['node', V + '/blender/wolf_thin.mjs', tmp], check=True)
def take(q, I):
    u, inv = np.unique(I, return_inverse=True); return {a: x[u] for a, x in q.items()}, inv.reshape(-1, 3)
MESH = {l: {name: take(G[name][0], np.fromfile(f'{tmp}/{name}.{l}', '<u4').reshape(-1, 3)) for name in PART} for l in WANT}
# ---- the fur: whole cards are left out, evenly over the body, and those that stay become wider
q, I = load([6, 7, 8, 9]); N = len(q['POSITION']); e = np.vstack([I[:, [0, 1]], I[:, [1, 2]]]); cards, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (N, N)), False)
P, U = q['POSITION'], q['TEXCOORD_0']; tl = lab[I[:, 0]]; nt = np.bincount(tl, minlength=cards); mid = np.stack([np.bincount(lab, P[:, k], cards) / np.bincount(lab, minlength=cards) for k in range(3)], 1)
ar = np.bincount(tl, np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) / 2, cards); print('cards', cards, 'triangles', len(I))
def spread(m):                                                        # a number that runs along a curve through space: neighbours on it are neighbours on the wolf
    g = ((m - m.min(0)) / (m.max(0) - m.min(0)).max() * 1023).astype(np.int64); k = np.zeros(len(m), np.int64)
    for b in range(10):
        for a in range(3): k |= ((g[:, a] >> b) & 1) << (3 * b + a)
    return k
# every card is a strip of two rows of corners from root to tip; a strip of three or four pieces does with two (near) or one (far), which leaves room for more cards
o4 = np.lexsort((U[:, 0], np.round(U[:, 1] * 1000), lab)); nv = np.bincount(lab, minlength=cards); st = np.concatenate([[0], np.cumsum(nv)[:-1]])
fine = (nv % 2 == 0) & (nt == nv - 2); chk = np.round(U[o4, 1] * 1000).reshape(-1) ; ev = np.arange(N) - st[lab[o4]]; bad = np.zeros(cards, bool); pr_ = np.where((ev % 2 == 1) & (np.abs(chk - np.roll(chk, 1)) > 1.5))[0]; bad[lab[o4][pr_]] = True; fine &= ~bad; print('clean strips', fine.sum(), 'of', cards)
# what the painted coat under a card looks like: on face and legs, where the hair is short, the cards take its colour, so that no blotches appear
from scipy.spatial import cKDTree
def under(im, uv): x = np.asarray(im.convert('RGB').resize((512, 512), Image.LANCZOS), np.float32) / 255; x = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4); return x[np.clip((uv[:, 1] * 512).astype(int), 0, 511), np.clip((uv[:, 0] * 512).astype(int), 0, 511)]
sk, hd = G['skin'][0], G['head'][0]; _, near_ = cKDTree(np.vstack([sk['POSITION'], hd['POSITION']])).query(mid); below = np.vstack([under(picture(6), sk['TEXCOORD_0']), under(picture(9), hd['TEXCOORD_0'])])[near_]
vlo, vhi = np.full(cards, 9.0), np.full(cards, -9.0); np.minimum.at(vlo, lab, U[:, 1]); np.maximum.at(vhi, lab, U[:, 1]); end = lambda k: np.stack([np.bincount(lab[k], P[k][:, a], cards) for a in range(3)], 1) / np.maximum(np.bincount(lab[k], minlength=cards), 1)[:, None]
hair = np.linalg.norm(end(U[:, 1] < vlo[lab] + 0.004) - end(U[:, 1] > vhi[lab] - 0.004), axis=1); short = 1 - np.clip((hair - 0.013) / 0.017, 0, 1)         # how long the hairs of a card are
face = (near_ >= len(sk['POSITION'])) & (hair < 0.022); legs = (near_ < len(sk['POSITION'])) & (mid[:, 1] < 0.33) & (mid[:, 2] > -0.72) & (hair < 0.03); rest_ = ~face & ~legs; blend = (0.12 + 0.70 * short)[lab][:, None]; q['C'] = (q['C'] * (1 - blend) + np.clip(below[lab] * 1.20, 0, 1) * blend).astype('f')
def join(*L):
    at_ = np.cumsum([0] + [len(x['POSITION']) for x, _ in L]); return {a: np.concatenate([x[a] for x, _ in L]) for a in L[0][0]}, np.concatenate([F + at_[i] for i, (_, F) in enumerate(L)])
def fur(where_, budget, wide, longer, seed, rows, thick):
    r = np.random.default_rng(seed); o = np.argsort(spread(mid), kind='stable'); o = o[fine[o] & where_[o]]; w = np.sqrt(ar[o]) * np.where(mid[o, 2] > 0.30, 0.85, 1.0); w = np.clip(w, np.percentile(w, 8), np.percentile(w, 90)); T = budget // (2 * (rows - 1))
    lo, hi = 0.0, 1e6                                                   # large cards stay more often than small ones
    for _ in range(50): s = (lo + hi) / 2; pr = np.minimum(1, w * s); lo, hi = (s, hi) if pr.sum() < T else (lo, s)
    c = np.cumsum(pr) + r.random(); k = np.floor(c) > np.floor(np.concatenate([[c[0] - pr[0]], c[:-1]])); q_ = o[k]; pk = pr[k]; R = nv[q_] // 2; pick = np.round(np.linspace(0, 1, rows)[None] * (R[:, None] - 1)).astype(int)
    ids = np.stack([o4[st[q_][:, None] + pick * 2], o4[st[q_][:, None] + pick * 2 + 1]], 2)                     # card, row (tip first), side
    X = {a: x[ids.ravel()] for a, x in q.items()}; p = X['POSITION'].reshape(-1, rows, 2, 3); m = p.mean(2, keepdims=True); g = np.clip(pk ** -wide, 1, thick)[:, None, None, None]; p = m + (p - m) * g; b = p[:, -1:, :, :].mean(2, keepdims=True); X['POSITION'] = (b + (p - b) * longer).reshape(-1, 3).astype('f')
    base = np.arange(len(q_))[:, None] * rows * 2 + np.arange(rows - 1)[None] * 2; F = np.stack([base, base + 1, base + 2, base + 1, base + 3, base + 2], -1).reshape(-1, 3)
    f_ = X['POSITION'][F]; nn = np.cross(f_[:, 1] - f_[:, 0], f_[:, 2] - f_[:, 0]); turn = (nn * X['NORMAL'][F[:, 0]]).sum(1) < 0; F[turn] = F[turn][:, [0, 2, 1]]
    print('fur', len(F), 'triangles', len(q_), 'cards, wider by', np.percentile(g, [5, 50, 95]).round(2)); return X, F
MESH['near']['fur'] = join(fur(rest_, 34500, 0.62, 1.03, 5, 3, 2.1), fur(legs, 5000, 0.25, 1.0, 7, 2, 1.25), fur(face, 2800, 0.10, 1.0, 8, 2, 1.1)); MESH['far']['fur'] = join(fur(rest_, 6600, 0.50, 1.06, 6, 2, 2.5), fur(legs, 1000, 0.3, 1.0, 9, 2, 1.6))
# ---- pictures
def webp(im, size, q=86, alpha=False):
    im = im.convert('RGBA' if alpha else 'RGB'); im = im.resize((size, size), Image.LANCZOS) if im.size[0] != size else im; b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, **({'alpha_quality': 90, 'exact': True} if alpha else {})); return b.getvalue()
f = np.asarray(picture(13).convert('RGBA').resize((2048, 2048), Image.LANCZOS), np.float32) / 255; tcell = (np.arange(2048) % 256 + 0.5) / 256; soft = 0.08 + 0.26 * np.random.default_rng(3).random(2048 // 4).repeat(4); f[..., 3] *= np.clip((1 - tcell[:, None]) / soft[None], 0, 1)      # the hairs begin softly, each at its own height, so that no row of roots shows where the neck bends
a = f[..., 3:]; g = gaussian_filter(f[..., :3] * a, (6, 6, 0)) / np.maximum(gaussian_filter(a, (6, 6, 0)), 1e-3); g = np.where(gaussian_filter(a, (6, 6, 0)) < 0.01, 0.82, g)
f = np.concatenate([f[..., :3] * a + g * (1 - a), a], -1); furim = Image.fromarray((np.clip(f, 0, 1) * 255 + 0.5).astype('uint8'), 'RGBA')     # the colour runs on under the clear parts, so no dark rim appears
PIC = {'skin': webp(picture(6), 2048, 84), 'skin_n': webp(picture(8), 1024, 84), 'head': webp(picture(9), 2048, 88), 'head_n': webp(picture(11), 1024, 86), 'head_r': webp(picture(10), 512, 84), 'mouth': webp(picture(3), 1024, 84), 'mouth_n': webp(picture(5), 512, 84), 'eye': webp(picture(0), 512, 90), 'fur': webp(furim, 2048, 78, True)}
print({k: len(v) // 1024 for k, v in PIC.items()}, 'KB')
# ---- movement
NO = J['nodes']; NM = {x.get('name'): i for i, x in enumerate(NO)}; JO = J['skins'][0]['joints']; FPS = 15
def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def mul(a, b): ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0); return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
inv = lambda q: q * np.array([-1, -1, -1, 1])
def rest(i, p): return np.array(NO[i].get(p, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[p]), float)
SRC = {}
for an in J['animations']:
    T = SRC[an['name']] = {}
    for c in an['channels']: s = an['samplers'][c['sampler']]; x, y = acc(s['input'])[:, 0].astype(float), acc(s['output']).astype(float); T[(c['target']['node'], c['target']['path'])] = (x, y)
def at(clip, key, t):                                                  # values of one channel at the times t
    if key not in SRC[clip]: return np.repeat(rest(*key)[None], len(t), 0)
    x, y = SRC[clip][key]; x, i = np.unique(x, return_index=True); y = y[i].copy()
    if key[1] == 'rotation':
        for k in range(1, len(y)):
            if y[k] @ y[k - 1] < 0: y[k] *= -1
    v = np.stack([np.interp(t, x, y[:, c]) for c in range(y.shape[1])], 1); return v / np.linalg.norm(v, axis=1, keepdims=True) if key[1] == 'rotation' else v
def mix(a, b, w, rot):
    if rot: b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b)
    v = a * (1 - w[:, None]) + b * w[:, None]; return v / np.linalg.norm(v, axis=1, keepdims=True) if rot else v
KEYS = sorted({k for c in ('01_Idle', '06_Sit', '08_Howl') for k in SRC[c] if k[0] in JO or k[0] in NM.values()}); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def loop(clip, t0, t1, fade):                                          # a stretch of a clip that ends as it began
    t = np.arange(0, t1 - t0 - fade + 1e-6, 1 / FPS); L = t[-1]; w = 1 - ss(0, fade, t); r = {}
    for k in KEYS: a, b = at(clip, k, t0 + t), at(clip, k, np.minimum(t0 + L + t, t1)); v = mix(a, b, w, k[1] == 'rotation'); v[-1] = v[0]; r[k] = v
    return t, r
def howl():                                                            # one long call: the head goes up, the voice holds, the head sinks again
    A = np.array([[0, 0.55], [1.55, 2.30], [2.0, 2.78], [6.1, 4.78], [6.9, 5.30]]); t = np.arange(0, 9.0 + 1e-6, 1 / FPS); s = np.interp(t, A[:, 0], A[:, 1]); s = gaussian_filter(np.concatenate([np.full(9, s[0]), s, np.full(9, s[-1])]), 3)[9:-9]; e = np.clip(8.42 + (t - 6.55) * 0.72, 8.42, 10.03); w = ss(6.35, 7.25, t)
    return t, {k: mix(at('08_Howl', k, s), at('08_Howl', k, e), w, k[1] == 'rotation') for k in KEYS}
Stand, Sit = loop('01_Idle', 0, 6.03, 0.9), loop('06_Sit', 0, 3.95, 0.8); Howl = howl()
UP = ('neck_01', 'neck_02', 'neck_03', 'head', 'jaw', 'chin', 'lip', 'ear', 'eye', 'brow', 'cheek', 'nose', 'tongue', 'throat'); upper = [i for i in range(len(NO)) if (NO[i].get('name') or '').lower().startswith(UP)]
def standing(more):                                                    # the same call on four feet: what neck and head do in the sitting one, laid over the standing wolf
    t, h = Howl; T = np.minimum(t % Stand[0][-1], Stand[0][-1]); r = {}
    for k in KEYS:
        base = np.stack([np.interp(T, Stand[0], Stand[1][k][:, c]) for c in range(Stand[1][k].shape[1])], 1)
        if k[1] == 'rotation': base /= np.linalg.norm(base, axis=1, keepdims=True)
        if k[0] in upper:
            if k[1] == 'rotation':
                de = mul(inv(np.repeat(h[k][:1], len(t), 0)), h[k]); de = np.where(de[:, 3:] < 0, -de, de); nm = NO[k[0]]['name']
                if nm.startswith('neck') or nm.startswith('head'): an = 2 * np.arccos(np.clip(de[:, 3], -1, 1)); ax = de[:, :3] / np.maximum(np.sin(an / 2), 1e-6)[:, None]; an = an * more; de = np.concatenate([ax * np.sin(an / 2)[:, None], np.cos(an / 2)[:, None]], 1)
                base = mul(base, de)
            else: base = base + (h[k] - h[k][:1])
        r[k] = base
    return t, r
par = {c: i for i, x in enumerate(NO) for c in x.get('children', [])}
def where(pose, f, name):
    M = np.eye(4); c = NM[name]; ch = []
    while c is not None: ch.append(c); c = par.get(c)
    for i in ch[::-1]:
        if 'matrix' in NO[i]: M = M @ np.array(NO[i]['matrix'], float).reshape(4, 4).T; continue
        g = lambda p: pose[(i, p)][f] if (i, p) in pose else rest(i, p); L = np.eye(4); L[:3, :3] = q2m(g('rotation')) * g('scale'); L[:3, 3] = g('translation'); M = M @ L
    return M[:3, 3]
HowlStand = standing(1.0); CLIP = {'Stand': Stand, 'Sit': Sit, 'Howl': Howl, 'HowlStand': HowlStand}
for cn, (t, r) in CLIP.items():
    o = []
    for f in np.linspace(0, len(t) - 1, 13).astype(int): h, no, ch = (where(r, f, x) for x in ('head_61', 'nose_43', 'chin_10')); v = no - h; o.append(f"{t[f]:.1f}s {np.degrees(np.arctan2(v[1], np.hypot(v[0], v[2]) * np.sign(v[2]))):.0f}/{np.linalg.norm(no - ch) * 100:.0f}")
    print(cn, 'muzzle up / mouth open cm:', ' '.join(o))
# ---- writing
os.add_dll_directory(DLL); L = ctypes.CDLL(DLL + r'\bf_intern_draco_bridge.dll'); vp, u32 = ctypes.c_void_p, ctypes.c_uint32
L.encoderCreate.restype = vp; L.encoderCreate.argtypes = [u32]; L.encoderRelease.argtypes = [vp]; L.encoderSetCompressionLevel.argtypes = [vp, u32]; L.encoderSetQuantizationBits.argtypes = [vp] + [u32] * 5; L.encoderSetIndices.argtypes = [vp, ctypes.c_size_t, u32, vp]
L.encoderSetAttribute.restype = u32; L.encoderSetAttribute.argtypes = [vp, ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p, vp, ctypes.c_bool]; L.encoderEncode.restype = ctypes.c_bool; L.encoderEncode.argtypes = [vp, ctypes.c_uint8]; L.encoderGetByteLength.restype = ctypes.c_uint64; L.encoderGetByteLength.argtypes = [vp]; L.encoderCopy.argtypes = [vp, vp]
for g in (L.encoderGetEncodedVertexCount, L.encoderGetEncodedIndexCount): g.restype = u32; g.argtypes = [vp]
bin_ = bytearray(); O = {'asset': {'version': '2.0', 'generator': 'blender/wolf.py', 'copyright': 'Gray Wolf by Animal Animator (sketchfab.com), CC BY 4.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'animations': [], 'extensionsUsed': ['KHR_draco_mesh_compression', 'EXT_texture_webp'], 'extensionsRequired': ['KHR_draco_mesh_compression', 'EXT_texture_webp']}
def view(b): bin_.extend(b'\0' * (-len(bin_) % 4)); O['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b)}); bin_.extend(b); return len(O['bufferViews']) - 1
def accessor(count, ct, ty, **k): O['accessors'].append({'componentType': ct, 'count': int(count), 'type': ty, **k}); return len(O['accessors']) - 1
def tex(name): O['images'].append({'bufferView': view(PIC[name]), 'mimeType': 'image/webp', 'name': name}); O['textures'].append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(O['images']) - 1}}}); return {'index': len(O['textures']) - 1}
MAT = {}
def mat(name, **k): MAT[name] = len(O['materials']); O['materials'].append({'name': 'wolf_' + name, **k})
mat('skin', normalTexture=tex('skin_n'), pbrMetallicRoughness={'baseColorTexture': tex('skin'), 'metallicFactor': 0, 'roughnessFactor': 0.88})
mat('head', normalTexture=tex('head_n'), pbrMetallicRoughness={'baseColorTexture': tex('head'), 'metallicRoughnessTexture': tex('head_r'), 'metallicFactor': 0, 'roughnessFactor': 1})
mat('mouth', normalTexture=tex('mouth_n'), pbrMetallicRoughness={'baseColorTexture': tex('mouth'), 'metallicFactor': 0, 'roughnessFactor': 0.38})
mat('eye', pbrMetallicRoughness={'baseColorTexture': tex('eye'), 'metallicFactor': 0, 'roughnessFactor': 0.08})
mat('fur', alphaMode='MASK', alphaCutoff=0.35, doubleSided=True, pbrMetallicRoughness={'baseColorTexture': tex('fur'), 'metallicFactor': 0, 'roughnessFactor': 0.72})
def primitive(name, q, I):
    W = q['WEIGHTS_0'].astype('<f4'); W /= W.sum(1, keepdims=True); A = {'POSITION': (q['POSITION'].astype('<f4'), 5126, 'VEC3'), 'NORMAL': (q['NORMAL'].astype('<f4'), 5126, 'VEC3'), 'TEXCOORD_0': (q['TEXCOORD_0'].astype('<f4'), 5126, 'VEC2'), 'JOINTS_0': (q['JOINTS_0'].astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': (W, 5126, 'VEC4')}
    if name == 'fur': A['COLOR_0'] = (q['C'].astype('<f4'), 5126, 'VEC3')
    e = L.encoderCreate(len(W)); ids = {}; keep = []
    for a, (x, ct, ty) in A.items(): b = x.tobytes(); keep.append(b); ids[a] = L.encoderSetAttribute(e, a.encode(), ct, ty.encode(), b, False)
    ib = I.astype('<u4').tobytes(); L.encoderSetIndices(e, 5125, I.size, ib); L.encoderSetCompressionLevel(e, 7); L.encoderSetQuantizationBits(e, 14, 9, 12, 8, 10); assert L.encoderEncode(e, 0)
    buf = ctypes.create_string_buffer(L.encoderGetByteLength(e)); L.encoderCopy(e, buf); nv, ni = L.encoderGetEncodedVertexCount(e), L.encoderGetEncodedIndexCount(e); L.encoderRelease(e)
    at_ = {a: accessor(nv, ct, ty, **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if a == 'POSITION' else {})) for a, (x, ct, ty) in A.items()}
    return {'attributes': at_, 'indices': accessor(ni, 5125, 'SCALAR'), 'material': MAT[name], 'mode': 4, 'extensions': {'KHR_draco_mesh_compression': {'bufferView': view(buf.raw), 'attributes': ids}}}
# the bones, without anything else that hung in the tree
new = {}
def bone(i):
    x = NO[i]; k = len(O['nodes']); O['nodes'].append({kk: x[kk] for kk in ('name', 'translation', 'rotation', 'scale', 'matrix') if kk in x}); new[i] = k; c = [bone(q) for q in x.get('children', []) if holds(q)]
    if c: O['nodes'][k]['children'] = c
    return k
def holds(i): return i in JO or any(holds(q) for q in NO[i].get('children', []))
bone(0); ib = acc(J['skins'][0]['inverseBindMatrices']).astype('<f4').tobytes(); im = accessor(len(JO), 5126, 'MAT4', bufferView=view(ib)); O['skins'] = [{'joints': [new[i] for i in JO], 'inverseBindMatrices': im}]
for l in MESH:
    for name in ('skin', 'head', 'mouth', 'eye', 'fur'):
        q, I = MESH[l][name]; O['meshes'].append({'name': f'{l}_{name}', 'primitives': [primitive(name, q, I)]}); O['nodes'].append({'name': f'{l}_{name}', 'mesh': len(O['meshes']) - 1, 'skin': 0}); O['nodes'][0].setdefault('children', []).append(len(O['nodes']) - 1)
    print(l, sum(len(I) for _, I in MESH[l].values()), 'triangles', sum(len(q['POSITION']) for q, _ in MESH[l].values()), 'corners')
def thin(t, v, tol):                                                   # leaves out keys that lie on the line between their neighbours
    keep = [0]; i = 0
    while i < len(t) - 1:
        j = len(t) - 1 if len(t) - 1 - i < 14 else i + 14
        while j > i + 1:
            w = ((t[i + 1:j] - t[i]) / (t[j] - t[i]))[:, None]
            if np.abs(v[i] * (1 - w) + v[j] * w - v[i + 1:j]).max() < tol: break
            j -= 1
        keep.append(j); i = j
    return np.array(keep)
for cn, (t, r) in CLIP.items():
    S, C = [], []; keys = 0
    for (i, p), v in r.items():
        if i not in new: continue
        tol = {'rotation': 0.0006, 'translation': 0.00025, 'scale': 0.002}[p]
        if p == 'rotation':
            v = v.copy()
            for k in range(1, len(v)):
                if v[k] @ v[k - 1] < 0: v[k] *= -1
        ro = rest(i, p); flat = np.abs(v - v[0]).max() < tol
        if flat and min(np.abs(v[0] - ro).max(), np.abs(v[0] + ro).max() if p == 'rotation' else 9) < tol: continue
        k = np.array([0]) if flat else thin(t, v, tol); keys += len(k); vv = v[k]
        if p == 'rotation': y = view(np.round(np.clip(vv, -1, 1) * 32767).astype('<i2').tobytes()); y = accessor(len(k), 5122, 'VEC4', bufferView=y, normalized=True)
        else: y = accessor(len(k), 5126, 'VEC3', bufferView=view(vv.astype('<f4').tobytes()))
        x = t[k].astype('<f4'); x = accessor(len(k), 5126, 'SCALAR', bufferView=view(x.tobytes()), min=[float(x[0])], max=[float(x[-1])]); S.append({'input': x, 'output': y, 'interpolation': 'LINEAR'}); C.append({'sampler': len(S) - 1, 'target': {'node': new[i], 'path': p}})
    O['animations'].append({'name': cn, 'samplers': S, 'channels': C}); print(cn, round(float(t[-1]), 2), 's', len(C), 'channels', keys, 'keys')
O['buffers'] = [{'byteLength': len(bin_)}]; js = json.dumps(O, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bin_.extend(b'\0' * (-len(bin_) % 4))
with open(OUT + '.new', 'wb') as fo: fo.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
os.replace(OUT + '.new', OUT); print('SAVED', round(os.path.getsize(OUT) / 1e6, 2), 'MB')
