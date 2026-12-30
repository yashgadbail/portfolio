import json, struct, sys, glob, os
import numpy as np
def info(f):
    b = open(f, 'rb').read(); 
    if b[:4] != b'glTF': return f, 'not a glb'
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n].decode('utf-8')); N = j['nodes']; A = j.get('accessors', [])
    def mat(nd):
        if 'matrix' in nd: return np.array(nd['matrix']).reshape(4, 4).T
        t = np.array(nd.get('translation', [0, 0, 0])); x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = np.array(nd.get('scale', [1, 1, 1])); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
    lo, hi, tri, parts = np.full(3, 1e9), np.full(3, -1e9), 0, []
    def walk(i, M):
        nonlocal lo, hi, tri
        nd = N[i]; M = M @ mat(nd)
        if 'mesh' in nd:
            t = 0; l2, h2 = np.full(3, 1e9), np.full(3, -1e9)
            for p in j['meshes'][nd['mesh']]['primitives']:
                a = A[p['attributes']['POSITION']]; c = np.array([[(a['min'], a['max'])[(k >> q) & 1][q] for q in range(3)] + [1] for k in range(8)]) @ M.T; l2 = np.minimum(l2, c[:, :3].min(0)); h2 = np.maximum(h2, c[:, :3].max(0)); t += A[p['indices']]['count'] // 3 if 'indices' in p else a['count'] // 3
            lo = np.minimum(lo, l2); hi = np.maximum(hi, h2); tri += t; parts.append((nd.get('name', '')[:22], t, (h2 - l2).round(1).tolist()))
        for c in nd.get('children', []): walk(c, M)
    for i in j['scenes'][j.get('scene', 0)]['nodes']: walk(i, np.eye(4))
    return os.path.basename(f)[:-4], 'size', (hi - lo).round(2).tolist(), 'low', lo.round(2).tolist(), 'tris', tri, 'img', len(j.get('images', [])), 'mats', [m.get('name', '')[:12] for m in j.get('materials', [])][:7], 'anim', [a.get('name', '')[:14] for a in j.get('animations', [])][:5], 'ext', j.get('extensionsUsed', [])[:5], 'parts', parts[:14] if len(parts) > 1 else ''
for f in sys.argv[1:]:
    for g in sorted(glob.glob(f)): print(*info(g))
