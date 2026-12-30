# Bones and skin weights for the three dinosaurs (plain Python: numpy, scipy). Reads what jungle_thin.py wrote, writes <name>_rig.npz for jungle_build.py.
# The T-rex gets its mouth cut open along the lips with gums, teeth, tongue and throat; the raptor's turned neck is set straight.
import sys, numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.sparse.csgraph import maximum_flow, breadth_first_order, connected_components
D = 'E:/portfolio/valley/source/jungle/'; name = sys.argv[1]
z = np.load(D + name + '.npz'); V, F, U = z['V'].astype(float), z['F'], z['U'].astype(float); C = None
# name: (parent, head, tail, radius)
T = {
 'rex': {
  'hips': (None, (0, .55, 3.75), (0, -.35, 3.8), 1.15), 'belly': ('hips', (0, -.35, 3.8), (0, -1.45, 3.85), 1.15), 'chest': ('belly', (0, -1.45, 3.85), (0, -2.55, 4.05), 1.1),
  'neck1': ('chest', (0, -2.55, 4.2), (0, -3.05, 4.62), .85), 'neck2': ('neck1', (0, -3.05, 4.62), (0, -3.5, 4.95), .8), 'neck3': ('neck2', (0, -3.5, 4.95), (0, -3.95, 5.15), .8), 'head': ('neck3', (0, -3.95, 5.15), (0, -5.8, 4.95), .75),
  'tail1': ('hips', (0, .55, 3.75), (0, 1.5, 3.75), .95), 'tail2': ('tail1', (0, 1.5, 3.75), (0, 2.4, 3.85), .75), 'tail3': ('tail2', (0, 2.4, 3.85), (.05, 3.3, 4.0), .6), 'tail4': ('tail3', (.05, 3.3, 4.0), (.2, 4.2, 4.15), .45), 'tail5': ('tail4', (.2, 4.2, 4.15), (.5, 5.05, 4.2), .35), 'tail6': ('tail5', (.5, 5.05, 4.2), (1.05, 5.95, 4.0), .25),
  'thighL': ('hips', (.72, -.25, 3.55), (.82, -.32, 2.05), .72), 'shinL': ('thighL', (.82, -.32, 2.05), (.55, 1.18, 1.25), .42), 'metaL': ('shinL', (.55, 1.18, 1.25), (.72, 1.28, .34), .30), 'toesL': ('metaL', (.72, 1.28, .34), (1.12, .62, .12), .30),
  'thighR': ('hips', (-.72, -.25, 3.55), (-.94, -1.12, 2.0), .72), 'shinR': ('thighR', (-.94, -1.12, 2.0), (-.79, -.66, 1.08), .42), 'metaR': ('shinR', (-.79, -.66, 1.08), (-.82, -1.0, .32), .30), 'toesR': ('metaR', (-.82, -1.0, .32), (-.95, -2.05, .12), .30),
  'armL': ('chest', (.84, -2.45, 3.55), (.95, -2.62, 3.0), .26), 'handL': ('armL', (.95, -2.62, 3.0), (.9, -2.75, 2.25), .2), 'armR': ('chest', (-.84, -2.45, 3.55), (-.95, -2.62, 3.0), .26), 'handR': ('armR', (-.95, -2.62, 3.0), (-.9, -2.75, 2.25), .2)},
 'trice': {
  'hips': (None, (0, 1.15, 2.2), (0, .3, 2.25), 1.0), 'belly': ('hips', (0, .3, 2.25), (0, -.6, 2.2), 1.05), 'chest': ('belly', (0, -.6, 2.2), (0, -1.5, 2.1), .98), 'neck': ('chest', (0, -1.5, 2.1), (0, -2.15, 2.2), .92), 'head': ('neck', (0, -2.15, 2.2), (0, -3.75, 2.0), .85),
  'jaw': ('head', (0, -2.6, 1.82), (0, -3.6, 1.48), .32),
  'tail1': ('hips', (0, 1.15, 2.1), (.03, 1.9, 1.95), .8), 'tail2': ('tail1', (.03, 1.9, 1.95), (.2, 2.6, 1.7), .5), 'tail3': ('tail2', (.2, 2.6, 1.7), (.55, 3.25, 1.5), .35), 'tail4': ('tail3', (.55, 3.25, 1.5), (1.4, 4.22, 1.33), .25),
  'thighL': ('hips', (.66, .55, 2.15), (.78, .4, 1.25), .62), 'shinL': ('thighL', (.78, .4, 1.25), (.74, 1.2, .68), .34), 'metaL': ('shinL', (.74, 1.2, .68), (.8, 1.08, .2), .30), 'toesL': ('metaL', (.8, 1.08, .2), (.85, .66, .08), .28),
  'thighR': ('hips', (-.7, .55, 2.15), (-.95, .52, 1.25), .62), 'shinR': ('thighR', (-.95, .52, 1.25), (-.98, 1.32, .68), .34), 'metaR': ('shinR', (-.98, 1.32, .68), (-1.03, 1.2, .2), .30), 'toesR': ('metaR', (-1.03, 1.2, .2), (-1.08, .78, .08), .28),
  'upperL': ('chest', (.62, -1.3, 1.95), (.66, -1.02, 1.12), .52), 'foreL': ('upperL', (.66, -1.02, 1.12), (.65, -1.42, .5), .30), 'handL': ('foreL', (.65, -1.42, .5), (.67, -1.62, .17), .28), 'fingL': ('handL', (.67, -1.62, .17), (.7, -1.95, .07), .26),
  'upperR': ('chest', (-.62, -1.3, 1.95), (-.64, -1.35, 1.12), .52), 'foreR': ('upperR', (-.64, -1.35, 1.12), (-.68, -1.88, .5), .30), 'handR': ('foreR', (-.68, -1.88, .5), (-.64, -2.15, .17), .28), 'fingR': ('handR', (-.64, -2.15, .17), (-.62, -2.5, .07), .26)},
 'raptor': {
  'hips': (None, (-.03, -.24, .61), (-.04, -.42, .62), .12), 'chest': ('hips', (-.04, -.42, .62), (-.02, -.66, .66), .135), 'neck1': ('chest', (-.02, -.66, .66), (-.05, -.77, .74), .085), 'neck2': ('neck1', (-.05, -.77, .74), (-.065, -.82, .82), .06), 'neck3': ('neck2', (-.065, -.82, .82), (-.07, -.83, .90), .055), 'neck4': ('neck3', (-.07, -.83, .90), (-.06, -.835, .965), .062), 'head': ('neck4', (-.06, -.835, .965), (.17, -.715, .95), .055),
  'tail1': ('hips', (-.03, -.24, .61), (-.02, -.04, .62), .085), 'tail2': ('tail1', (-.02, -.04, .62), (0, .2, .63), .06), 'tail3': ('tail2', (0, .2, .63), (.06, .45, .66), .055), 'tail4': ('tail3', (.06, .45, .66), (.13, .68, .69), .05), 'tail5': ('tail4', (.13, .68, .69), (.26, .89, .70), .04),
  'thighL': ('hips', (.045, -.37, .57), (.10, -.44, .375), .075), 'shinL': ('thighL', (.10, -.44, .375), (.078, -.243, .20), .04), 'metaL': ('shinL', (.078, -.243, .20), (.092, -.268, .055), .028), 'toesL': ('metaL', (.092, -.268, .055), (.18, -.40, .015), .03),
  'thighR': ('hips', (-.125, -.37, .57), (-.195, -.55, .375), .075), 'shinR': ('thighR', (-.195, -.55, .375), (-.18, -.425, .19), .04), 'metaR': ('shinR', (-.18, -.425, .19), (-.165, -.49, .055), .028), 'toesR': ('metaR', (-.165, -.49, .055), (-.21, -.68, .015), .03),
  'wingL': ('chest', (.10, -.72, .60), (.165, -.70, .49), .05), 'fanL': ('wingL', (.165, -.70, .49), (.13, -.60, .28), .06), 'wingR': ('chest', (-.14, -.72, .60), (-.215, -.70, .49), .05), 'fanR': ('wingR', (-.215, -.70, .49), (-.19, -.60, .28), .06)},
}[name]
names = list(T); parents = [T[n][0] or '' for n in names]; H = np.array([T[n][1] for n in names], float); Tl = np.array([T[n][2] for n in names], float); R = np.array([T[n][3] for n in names], float)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def normals(V, F):
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
def lap(V, F):
    E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1), axis=0); l = np.maximum(np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1), 1e-4); n = len(V); k = np.bincount(E.ravel(), minlength=n); w = 2 / (l * l) / np.sqrt(k[E[:, 0]] * k[E[:, 1]]) * 2
    A = sp.coo_matrix((np.r_[w, w], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); return sp.diags(np.asarray(A.sum(1)).ravel()) - A
mouth = None
if name == 'rex':
    # ---- find the crease between the lips: the cheapest cut through the faces of the head, cheap where the skin folds in
    corner = -3.90; lx = np.array([-6.0, -5.8, -5.55, -5.3, -5.05, -4.85, -4.6, -4.3, -4.05, -3.88]); lz = np.array([4.52, 4.49, 4.48, 4.52, 4.66, 4.77, 4.80, 4.83, 4.91, 4.94]); lip = lambda y: np.interp(y, lx, lz)
    c = V[F].mean(1); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]; inh = np.where((c[:, 1] < corner) & (c[:, 2] > 4.0) & (c[:, 2] < 5.35))[0]; ix = -np.ones(len(F), int); ix[inh] = np.arange(len(inh))
    ed = {}; pairs = []
    for f in inh:
        for a, b in ((0, 1), (1, 2), (2, 0)):
            k = (min(F[f, a], F[f, b]), max(F[f, a], F[f, b]))
            if k in ed: pairs.append((ed[k], f, *k))
            else: ed[k] = f
    P = np.array(pairs); ln = np.linalg.norm(V[P[:, 2]] - V[P[:, 3]], axis=1); conc = np.einsum('ij,ij->i', fn[P[:, 0]], c[P[:, 1]] - c[P[:, 0]]) / np.maximum(np.linalg.norm(c[P[:, 1]] - c[P[:, 0]], axis=1), 1e-9)      # > 0: folds in
    off = np.abs(c[P[:, 0], 2] - lip(c[P[:, 0], 1])); cap = np.maximum(1, (ln * 2e4 * np.where(conc > .08, np.exp(-conc * 7), 1.6) * (1 + 6 * off ** 1.0))).astype(np.int32); n = len(inh); s, t = n, n + 1
    dz = c[inh, 2] - lip(c[inh, 1]); up = np.where(dz > .13)[0]; dn = np.where(dz < np.where(c[inh, 1] < -4.95, -.20, -.13))[0]; big = 10 ** 8
    G = sp.coo_matrix((np.r_[cap, cap, np.full(len(up), big), np.full(len(dn), big)].astype(np.int32), (np.r_[ix[P[:, 0]], ix[P[:, 1]], np.full(len(up), s), dn], np.r_[ix[P[:, 1]], ix[P[:, 0]], up, np.full(len(dn), t)])), (n + 2, n + 2)).tocsr(); fl = maximum_flow(G, s, t); res = (G - fl.flow).tocsr(); res.data[res.data < 0] = 0; res.eliminate_zeros(); reach = breadth_first_order(res, s, return_predecessors=False); upper = np.zeros(n + 2, bool); upper[reach] = True
    side = np.zeros(len(F), int); side[inh] = np.where(upper[:n], 1, -1); cutE = P[side[P[:, 0]] != side[P[:, 1]]][:, 2:]; print('cut edges', len(cutE))
    # keep the one long seam (from cheek to cheek)
    k, lab = connected_components(sp.coo_matrix((np.ones(len(cutE)), (cutE[:, 0], cutE[:, 1])), (len(V), len(V)))); cnt = np.bincount(lab[cutE[:, 0]], minlength=k); main = cnt.argmax(); keepE = cutE[lab[cutE[:, 0]] == main]; print('pieces', np.sort(cnt[cnt > 0])[::-1][:6])
    adj = {}
    for a, b in keepE: adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    deg = {a: len(b) for a, b in adj.items()}; ends = [a for a, d in deg.items() if d == 1]; print('ends', [V[a].round(2).tolist() for a in ends], 'branch', sum(d > 2 for d in deg.values()))
    import heapq
    st = max(ends, key=lambda a: V[a, 0] + 3 * (V[a, 1] > -4.1)); en = min(ends, key=lambda a: V[a, 0] - 3 * (V[a, 1] > -4.1)); q = [(0, st, -1)]; pre = {}
    while q:
        d, a, b = heapq.heappop(q)
        if a in pre: continue
        pre[a] = b
        if a == en: break
        for e in adj[a]: heapq.heappush(q, (d + np.linalg.norm(V[a] - V[e]), e, a))
    path = [en]
    while pre[path[-1]] != -1: path.append(pre[path[-1]])
    path = np.array(path[::-1]); print('seam', len(path), V[path[0]].round(2), V[path[len(path) // 2]].round(2), V[path[-1]].round(2))
    # calm the zigzag of the seam, then open it: the faces under it get their own copy of its points
    W0 = V[path].copy()
    for _ in range(3): V[path[1:-1]] = V[path[1:-1]] * .5 + (V[path[:-2]] + V[path[2:]]) * .25
    V[path] = np.clip(V[path], W0 - .03, W0 + .03)
    # which faces around the seam lie below: grow from the lower side without crossing the seam
    seam = set(map(tuple, np.sort(np.c_[path[:-1], path[1:]], axis=1))); inn = path[1:-1]; isP = np.zeros(len(V), bool); isP[inn] = True; touch = np.where(isP[F].any(1))[0]; em = {}
    for f in touch:
        for a, b in ((0, 1), (1, 2), (2, 0)): em.setdefault(tuple(sorted((F[f, a], F[f, b]))), []).append(f)
    ti = {f: i for i, f in enumerate(touch)}; I = [(ti[a[0]], ti[a[1]]) for e, a in em.items() if len(a) == 2 and e not in seam]; k, lab = connected_components(sp.coo_matrix((np.ones(len(I)), tuple(np.array(I).T)), (len(touch), len(touch)))); low = np.zeros(k, bool)
    for j in range(k): low[j] = side[touch[lab == j]].sum() < 0 if np.any(side[touch[lab == j]]) else c[touch[lab == j], 2].mean() < 4.9
    print('fans', k, [int((lab == j).sum()) for j in range(k)], low); new = {a: len(V) + i for i, a in enumerate(inn)}; V = np.r_[V, V[inn]]
    for f in touch[low[lab]]:
        for a in range(3): F[f, a] = new.get(F[f, a], F[f, a])
    upL = path; loL = np.array([new.get(a, a) for a in path]); mouth = (upL, loL)

L = lap(V, F); n = len(V)
def seg(P, a, b): d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - (a + t[:, None] * d), axis=1)
Dm = np.stack([seg(V, H[i], Tl[i]) / R[i] for i in range(len(names))], 1)
# a leg never takes skin of the other side, the wings none of the legs
for i, m in enumerate(names):
    if m[-1] == 'L' and m[:-1] not in ('wing', 'fan'): Dm[:, i] += np.where(V[:, 0] < (-.03 if name == 'raptor' else 0), 9, 0)
    if m[-1] == 'R' and m[:-1] not in ('wing', 'fan'): Dm[:, i] += np.where(V[:, 0] > (-.03 if name == 'raptor' else 0), 9, 0)
    if m[:-1] in ('shin', 'meta', 'toes', 'fore', 'hand', 'fing') and name == 'trice': Dm[:, i] += np.where(V[:, 2] > 1.5, 9, 0)
if name == 'raptor':
    k = names.index('head'); Dm[:, k] = np.where(V[:, 2] < .9, 9, Dm[:, k])
near = Dm.argmin(1); dist = np.maximum((Dm.min(1) * R[near]), .25 * R[near]); hc = {'rex': .55, 'trice': .55, 'raptor': .8}[name] / dist ** 2; A = (L + sp.diags(hc)).tocsc(); lu = sl.splu(A); Wt = np.stack([lu.solve(hc * (near == i)) for i in range(len(names))], 1); Wt = np.clip(Wt, 0, 1); Wt /= Wt.sum(1, keepdims=True)
print('regions', {m: int((near == i).sum()) for i, m in enumerate(names)})

if name == 'rex':
    # the jaw: 0 above the lips, 1 below, flowing into each other behind the corner of the mouth
    names.append('jaw'); parents.append('head'); H = np.r_[H, [[0, -3.98, 4.90]]]; Tl = np.r_[Tl, [[0, -5.7, 4.42]]]; cv = V[upL[[0, -1]]]; up1 = np.zeros(n, bool); lo1 = np.zeros(n, bool); y, zz = V[:, 1], V[:, 2]; li = lip(y); front = y < -4.12; isLo = np.zeros(n, bool); isLo[loL[1:-1]] = True; isUp = np.zeros(n, bool); isUp[upL[1:-1]] = True
    cn = np.zeros(n, bool); G2 = sp.coo_matrix((np.ones(len(F) * 3), (F.ravel(), np.roll(F, 1, axis=1).ravel())), (n, n)).tocsr(); hd = np.where(y < corner - .05)[0]; k, lab = connected_components(G2[hd][:, hd], directed=False); lc = np.bincount(lab[isLo[hd]], minlength=k).argmax(); cn[hd[lab == lc]] = True; print('jaw piece', cn.sum(), 'pieces', k)
    lo1 = cn & front; up1 = (~cn) & front; far_ = np.minimum(np.linalg.norm(V - cv[0], axis=1), np.linalg.norm(V - cv[1], axis=1)) ; back = (y > -3.32) | ((zz > 5.05) & ~cn) | ((y > -3.7) & (zz < 4.0)); fixed = lo1 | up1 | back; val = lo1.astype(float); fr = np.where(~fixed)[0]; fi = np.where(fixed)[0]; J = val.copy(); J[fr] = sl.spsolve(L[fr][:, fr].tocsc(), -L[fr][:, fi] @ val[fi]); J = np.clip(J, 0, 1); print('soft skin', len(fr)); Wt = np.c_[Wt * (1 - J)[:, None], J]
    # ---- the inside of the mouth
    ring = V[upL]; ns = len(ring); A0, B0 = np.array([0, -5.45]), np.array([0, -3.95]); MV, MF, MC, MW = [], [], [], []; hi, ji = names.index('head'), names.index('jaw'); base = 0
    arc = np.array([ring[-1] * (1 - t) + ring[0] * t + np.array([0, .30, -.02]) * np.sin(np.pi * t) for t in np.linspace(0, 1, 14)[1:-1]]); loop = np.r_[ring, arc]; isB = np.r_[np.zeros(ns), np.sin(np.pi * np.linspace(0, 1, 14)[1:-1]) ** .5]; m = len(loop)
    dseg = lambda p: A0 + np.clip(((p - A0) @ (B0 - A0)) / ((B0 - A0) @ (B0 - A0)), 0, 1)[:, None] * (B0 - A0)
    mid = np.c_[dseg(loop[:, :2]), lip(np.clip(dseg(loop[:, :2])[:, 1], -5.9, -3.9)) + .02]; endK = np.clip((-4.0 - loop[:, 1]) / .5, 0, 1)
    fr_ = [0, .07, .15, .30, .55, .80, 1.0]
    for up_, rise in ((1, [0, .02, .05, .13, .20, .23, .24]), (0, [0, -.015, -.05, -.11, -.13, -.135, -.135])):
        P0 = V[upL] if up_ else V[loL]; lp = np.r_[P0, arc]; rows = []
        for f, r in zip(fr_, rise):
            p = lp + (mid - lp) * f; p[:, 2] = lp[:, 2] * (1 - f) + mid[:, 2] * f + r * (endK * .85 + .15) * (1 - isB * .8); rows.append(p); dark = np.clip(1 - isB * 1.0, .06, 1) * np.clip((-3.9 - p[:, 1]) / .7 + .10, .08, 1); col = np.array([.30, .105, .095]) if f < .2 else np.array([.23, .06, .055]); col = col * (1 + .25 * (np.sin(p[:, 1] * 46) > .2)[:, None] * (up_ and f > .3)); MC.append(col * dark[:, None]); jw = np.where(isB > 0, .5 + (.5 if not up_ else -.5) * (1 - isB), 0 if up_ else 1.0); cK = np.clip((-4.0 - p[:, 1]) / .25, 0, 1); jw = jw * cK + .5 * (1 - cK) if True else jw; MW.append(jw)
        MV.append(np.concatenate(rows)); K = len(fr_)
        for a in range(K - 1):
            for i in range(m): j = (i + 1) % m; q = (base + a * m + i, base + a * m + j, base + (a + 1) * m + j, base + (a + 1) * m + i); q = q if not up_ else q[::-1]; MF += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
        base += m * K
    # first ring follows exactly the skin's own weights, so nothing opens between them
    MW = np.concatenate(MW); MW[:ns] = J[upL]; MW[m * len(fr_):m * len(fr_) + ns] = J[loL]
    def tooth(p, d, h, r, jw, lean):
        global base; d = d / np.linalg.norm(d); a = np.cross(d, [0, 1, .01]); a /= np.linalg.norm(a); b = np.cross(d, a); S = 7; pts = []; cols = []
        for t, rr in ((-.25, 1.05), (0, 1.0), (.35, .78), (.7, .42), (1, .04)):
            ce = p + d * h * t + lean * h * .30 * max(t, 0) ** 2
            for k in range(S): g = k / S * 2 * np.pi; pts.append(ce + (a * np.cos(g) * .8 + b * np.sin(g) * 1.15) * r * rr); cols.append(np.array([.62, .50, .33]) * (.55 + .55 * max(t, 0)) if t < .5 else np.array([.74, .66, .50]))
        for t in range(4):
            for k in range(S): j = (k + 1) % S; q = (base + t * S + k, base + t * S + j, base + (t + 1) * S + j, base + (t + 1) * S + k); MF.extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])])
        MV.append(np.array(pts)); MC.append(np.array(cols)); tw.append(np.full(len(pts), jw)); base += len(pts)
    tw = []; rnd = np.random.default_rng(4)
    for jw, LP, sgn in ((0., V[upL], -1), (1., V[loL], 1)):
        dl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(LP, axis=0), axis=1))]; x = .30
        while x < dl[-1] - .30:
            p = np.array([np.interp(x, dl, LP[:, k]) for k in range(3)]); mm = dseg(p[None, :2])[0]; inward = np.r_[mm - p[:2], 0]; il = np.linalg.norm(inward); inward /= max(il, 1e-6); f = np.clip((-4.15 - p[1]) / 1.0, .25, 1); h = (.235 if sgn < 0 else .165) * (.5 + .5 * f) * rnd.uniform(.62, 1.12); p = p + inward * min(.085, il * .3) + np.array([0, 0, .035 * -sgn]); tooth(p, np.array([0, 0, sgn]) + inward * .12, h, (.040 if sgn < 0 else .034) * (.65 + .4 * f), jw, inward * .5 + np.array([0, .35, 0])); x += rnd.uniform(.105, .15)
    # tongue
    ny, nx = 26, 12; pts = []; cols = []
    for i in range(ny):
        t = i / (ny - 1); yy = -4.12 - 1.28 * t; wdt = .23 * (1 - .35 * t) * np.sqrt(max(1 - t ** 6, 0.0)) + .004; zc = lip(yy) - .10 + .045 * np.sin(t * 3.0) - .02 * t
        for k in range(nx): g = k / nx * 2 * np.pi; pts.append((np.cos(g) * wdt, yy, zc + np.sin(g) * .05 * (1 - .5 * t) - .012 * np.exp(-(np.cos(g) * 5) ** 2) * (np.sin(g) > 0))); cols.append(np.array([.36, .115, .105]) * np.clip(.12 + t * 1.3, 0, 1))
    for i in range(ny - 1):
        for k in range(nx): j = (k + 1) % nx; q = (base + i * nx + k, base + i * nx + j, base + (i + 1) * nx + j, base + (i + 1) * nx + k); MF += [(q[0], q[2], q[1]), (q[0], q[3], q[2])]
    MV.append(np.array(pts)); MC.append(np.array(cols)); tw.append(np.ones(len(pts))); base += len(pts)
    MV = np.concatenate(MV); MC = np.concatenate(MC); MW = np.r_[MW, np.concatenate(tw)]; MF = np.array(MF); Wm = np.zeros((len(MV), len(names))); Wm[:, hi] = 1 - MW; Wm[:, ji] = MW
    # the lips' own first ring shares also the neck part of the skin weights
    np.savez(D + 'rex_mouth.npz', V=MV, F=MF, C=np.clip(MC, 0, 1), W=Wm); print('mouth', len(MV), len(MF))

if name == 'raptor':
    # set the turned neck straight: every neck bone takes a share, blended with dual quaternions so nothing pinches
    def quat(axis, deg): a = np.radians(deg) / 2; axis = np.array(axis, float) / np.linalg.norm(axis); return np.r_[np.cos(a), axis * np.sin(a)]
    def qm(a, b): a, b = np.broadcast_arrays(a, b); w1, x1, y1, z1 = np.moveaxis(a, -1, 0); w2, x2, y2, z2 = np.moveaxis(b, -1, 0); return np.stack([w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2, w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2], -1)
    cj = lambda q: q * np.array([1, -1, -1, -1]); rot = lambda q, v: qm(qm(q, np.concatenate([np.zeros(v.shape[:-1] + (1,)), v], -1)), cj(q))[..., 1:]
    yaw = {'neck1': -10, 'neck2': -36, 'neck3': -66, 'neck4': -95, 'head': -117.5}; pitch = {'neck1': 14, 'neck2': 30, 'neck3': 42, 'neck4': 40, 'head': 14}; roll = {'neck1': -6, 'neck2': -8, 'neck3': -4, 'neck4': 0, 'head': 0}   # each in full, not relative to the bone before it
    qs, hs = {}, {}; Q0 = []; Hn = H.copy(); Tn = Tl.copy()
    for i, b in enumerate(names):
        par = parents[i]; qp = qs.get(par, np.array([1., 0, 0, 0])); hp = hs.get(par, np.zeros(3)); lh = rot(qp, H[i] - (H[names.index(par)] if par else 0)) + hp if par else H[i]
        ql = np.array([1., 0, 0, 0])
        if b in yaw: ql = qm(quat((0, 1, 0), roll[b]), qm(quat((1, 0, 0), pitch[b]), quat((0, 0, 1), yaw[b])))
        else: ql = qp
        qs[b] = ql; hs[b] = lh; Hn[i] = lh; Tn[i] = lh + rot(ql, Tl[i] - H[i])
    q = np.array([qs[b] for b in names]); t = np.array([hs[b] - rot(qs[b], H[i]) for i, b in enumerate(names)]); d = .5 * qm(np.c_[np.zeros(len(t)), t], q); sg = np.sign(q @ q[0]); q = q * sg[:, None]; d = d * sg[:, None]; qv = Wt @ q; dv = Wt @ d; ln = np.linalg.norm(qv, axis=1)[:, None]; qv /= ln; dv /= ln; tr = 2 * qm(dv, cj(qv))[:, 1:]; V = rot(qv, V) + tr; H, Tl = Hn, Tn; print('head now', H[names.index('head')].round(3), 'tip', Tl[names.index('head')].round(3))
# at most four bones hold a point
s4 = np.argsort(-Wt, axis=1)[:, 4:]; np.put_along_axis(Wt, s4, 0, 1); Wt /= Wt.sum(1, keepdims=True)
np.savez(D + name + '_rig.npz', V=V, F=F, U=U, W=Wt, H=H, T=Tl, names=np.array(names), parents=np.array(parents)); print('RIG', name, len(V), len(F), len(names))
