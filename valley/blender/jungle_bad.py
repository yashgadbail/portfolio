# finds triangles whose picture was torn when the mesh was thinned, and gives them their own flat place in a strip above the old picture
# python jungle_bad.py name        reads name.npz, name_hi.npz (points and colours of the scan); writes name_uv.npz
import sys, numpy as np; from PIL import Image; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
n = sys.argv[1]; D = 'E:/portfolio/valley/source/jungle/'; z = np.load(D + n + '.npz'); V, F, U = z['V'], z['F'], z['U']; h = np.load(D + n + '_hi.npz'); T = np.asarray(Image.open(D + n + '_c.png').convert('RGB')).astype(float) / 255; H_, W_ = T.shape[:2]
P = V[F]; e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; N = np.cross(e1, e2); A = np.linalg.norm(N, axis=1) + 1e-12; Nn = N / A[:, None]
x = e1 / (np.linalg.norm(e1, axis=1)[:, None] + 1e-12); y = np.cross(Nn, x); M = np.stack([np.stack([(e1 * x).sum(1), (e2 * x).sum(1)], -1), np.stack([(e1 * y).sum(1), (e2 * y).sum(1)], -1)], 1); M += np.eye(2) * 1e-9; B = np.stack([U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]], -1); J = B @ np.linalg.inv(M); s = np.linalg.svd(J, compute_uv=False); d = np.median(np.sqrt(s[:, 0] * s[:, 1])); det = np.linalg.det(J)
print(n, 'density', d, 'mirrored', (det < 0).mean().round(4))
tree = cKDTree(h['P']); err = np.zeros(len(F)); 
for w in ((1/3, 1/3, 1/3), (.7, .15, .15), (.15, .7, .15), (.15, .15, .7)):
    w = np.array(w)[:, None]; p = (P * w[None]).sum(1); u = (U * w[None]).sum(1); _, i = tree.query(p, k=6, workers=-1); C = h['C'][i]; t = T[np.clip(((1 - u[:, 1] % 1) * H_).astype(int), 0, H_ - 1), np.clip((u[:, 0] % 1 * W_).astype(int), 0, W_ - 1)]; err += np.abs(C - t[:, None]).mean(-1).min(1) / 4
flip = (det < 0) != (np.median(np.sign(det)) < 0); bad = (s[:, 0] > 2.6 * d) | (s[:, 1] < d / 6) | (err > .075) | flip
E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); _, k = np.unique(E, axis=0, return_inverse=True); fi = np.tile(np.arange(len(F)), 3); o = np.argsort(k.ravel(), kind='stable'); ks, fs = k.ravel()[o], fi[o]; same = ks[1:] == ks[:-1]; Q = np.stack([fs[:-1][same], fs[1:][same]], 1)
# a good triangle among bad neighbours joins them
for _ in range(2):
    c = np.zeros(len(F)); np.add.at(c, Q[:, 0], bad[Q[:, 1]]); np.add.at(c, Q[:, 1], bad[Q[:, 0]]); bad |= c >= 2
print('bad', bad.sum(), 'stretched', (s[:, 0] > 2.6 * d).sum(), 'thin', (s[:, 1] < d / 6).sum(), 'colour', (err > .075).sum(), 'flipped', flip.sum())
nb = [[] for _ in range(len(F))]
for a, b in Q[bad[Q].all(1)]: nb[a].append(b); nb[b].append(a)
left = set(np.where(bad)[0].tolist()); isl = []
for f0 in np.where(bad)[0][np.argsort(-A[bad])]:
    if f0 not in left: continue
    left.discard(f0); L = [f0]; st = [f0]; ref = Nn[f0]
    while st:
        f = st.pop()
        for g in nb[f]:
            if g in left and Nn[g] @ ref > .62 and len(L) < 900: left.discard(g); L.append(g); st.append(g)
    isl.append(np.array(L))
print('islands', len(isl)); R = []
for L in isl:
    m = N[L].sum(0); m /= np.linalg.norm(m) + 1e-12; a = np.cross(m, [0, 0, 1.0] if abs(m[2]) < .9 else [0, 1.0, 0]); a /= np.linalg.norm(a); b = np.cross(m, a); q = np.stack([P[L] @ a, P[L] @ b], -1) * d; lo = q.reshape(-1, 2).min(0); R.append([L, q - lo, *(q - lo).reshape(-1, 2).max(0)])
R.sort(key=lambda r: -r[3]); g = 5 / 2048
def pack(k):
    x = y = g; row = 0; out = []
    for L, q, w, hh in R:
        w, hh = w * k, hh * k
        if x + w + g > 1: x = g; y += row + g; row = 0
        out.append((x, y)); x += w + g; row = max(row, hh)
    return out, y + row + g
k = 1.0; pos, top = pack(k)
while top > .22: k *= .93; pos, top = pack(k)
top = np.ceil(top * 64) / 64; k2 = 1 / (1 + top); U2 = U % 1.0 if U.max() > 1.001 or U.min() < -.001 else U.copy(); U2[..., 1] *= k2
for (L, q, _, _), (x, y) in zip(R, pos): U2[L] = np.stack([x + q[..., 0] * k, (1 + y + q[..., 1] * k) * k2], -1)
np.savez(D + n + '_uv.npz', U=U2, bad=bad, k=k2); print('strip', top, 'scale', round(k, 2), 'uv max', U2.max())
