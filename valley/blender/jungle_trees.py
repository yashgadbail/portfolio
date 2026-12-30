# Giant trunks for the jungle: a swollen foot with plank-like buttress roots that run out into the ground, a fluted stem that leans and branches high up.
# blender -b --factory-startup -P jungle_trees.py -- out.glb
import bpy, sys, os, numpy as np
dst = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; mat = bpy.data.materials.new('trunk'); out = []
def noise(seed):
    r = np.random.default_rng(seed); K = r.normal(size=(26, 3)); P = r.uniform(0, 6.28, 26); A = 1 / np.linalg.norm(K, axis=1).clip(.5); A /= A.sum(); return lambda q, f: (np.sin((q * f) @ K.T + P) * A).sum(-1)
def add(name, V, F, U):
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel()); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(mat); me.shade_smooth(); out.append(o); return o
def tube(C, R, na, wob=None, u0=0.0):
    """a tube along points C with radii R(i, angle); returns V, F, U"""
    n = len(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; X = np.array([1., 0, 0]); fr = []
    for t in T: X = X - t * (X @ t); X /= np.linalg.norm(X); fr.append((X.copy(), np.cross(t, X)))
    th = np.linspace(0, 2 * np.pi, na + 1); V, U = [], []; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; r0 = max(1, round(2 * np.pi * np.mean([R(i, th).mean() for i in range(n)]) / 1.6))
    for i in range(n): r = R(i, th); x, y = fr[i]; V.append(C[i] + np.outer(np.cos(th) * r, x) + np.outer(np.sin(th) * r, y)); U.append(np.c_[th / (2 * np.pi) * r0 + u0, np.full(na + 1, l[i] / 1.6)])
    V, U = np.concatenate(V), np.concatenate(U); a = np.arange(na); q = np.concatenate([np.c_[i * (na + 1) + a, i * (na + 1) + a + 1, (i + 1) * (na + 1) + a + 1, (i + 1) * (na + 1) + a] for i in range(n - 1)]); return V, q, U[q]
for k, (H, r, nb, lean, seed) in enumerate([(27, .62, 6, 1.6, 3), (30, .80, 7, -1.0, 8), (24, .42, 5, 2.4, 14), (28, .55, 0, 2.0, 21)]):
    rg = np.random.default_rng(seed); nz = noise(seed); ang = np.sort(rg.uniform(0, 2 * np.pi, nb)) if nb else np.array([]); ang = (np.arange(nb) / max(nb, 1) * 2 * np.pi + rg.uniform(-.35, .35, nb)) if nb else ang; amp = rg.uniform(1.0, 2.1, nb) * r / .62; hgt = rg.uniform(1.1, 2.4, nb) * (r / .62) ** .5; bend = rg.uniform(-.5, .5, nb)
    for L, (na, nzs) in enumerate(((84, 58), (24, 16))):
        t = np.linspace(0, 1, nzs) ** 1.9; z = t * H - .5; C = np.c_[lean * (z / H) ** 2 + .22 * np.sin(z * .23 + seed), .8 * np.sin(z * .11 + seed) - .8 * np.sin(-.05 + seed) + .1 * np.sin(z * .5), z]
        def R(i, th):
            zz = max(z[i], -.5); s = r * (1.0 - .42 * (zz / H)) + .10 * r * np.exp(-max(zz, 0) / 3); a = np.c_[np.cos(th), np.sin(th), np.full_like(th, zz * .35)]; v = s * (1 + .16 * nz(a, 1.6) + .06 * nz(a * [1, 1, .5], 5))
            for a0, am, h, b in zip(ang, amp, hgt, bend):
                f = np.clip(1 - zz / (h * 2.0), 0, 1) ** 2.4; d = np.angle(np.exp(1j * (th - a0 - b * f * .5))); w = .13 + .16 * (1 - f); v = v + am * f * np.exp(-(np.abs(d) / w) ** 1.6)
            return v
        V, F, U = tube(C, R, na); add(f'trunk{k}_{L}', V, F, U)
        # boughs near the top
        for j in range(5 if k != 3 else 4):
            z0 = H * rg.uniform(.50, .93) if L == 0 else BR[k][j][0]; az = rg.uniform(0, 6.28) if L == 0 else BR[k][j][1]; ln = rg.uniform(4.0, 7.5) if L == 0 else BR[k][j][2]
            if L == 0: BR = globals().setdefault('BR', {}); BR.setdefault(k, []).append((z0, az, ln))
            m = 14 if L == 0 else 6; tt = np.linspace(0, 1, m); base = np.array([np.interp(z0, z, C[:, i]) for i in range(3)]); d = np.array([np.cos(az), np.sin(az), 0]); P = base + np.outer(tt * ln, d) + np.c_[.3 * np.sin(tt * 5 + az), .3 * np.cos(tt * 4 + az), tt ** 1.4 * ln * .42]; rr = r * .34
            V, F, U = tube(P, lambda i, th: rr * (1 - .75 * tt[i]) * (1 + .1 * np.sin(th * 3 + i)) + .012, 12 if L == 0 else 6); add(f'trunk{k}_{L}_bough{j}', V, F, U)
    print('BOUGHS', k, [[round(float(np.interp(b[0], z, C[:, 0]) + np.cos(b[1]) * b[2]), 2), round(float(np.interp(b[0], z, C[:, 1]) + np.sin(b[1]) * b[2]), 2), round(b[0] + b[2] * .42, 2)] for b in BR[k]], 'top', C[-1].round(2).tolist())
# join boughs to their stem
for k in range(4):
    for L in range(2):
        g = sorted([o for o in S.objects if o.name.startswith(f'trunk{k}_{L}')], key=lambda o: len(o.name)); bpy.ops.object.select_all(action='DESELECT')
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join(); print('TRUNK', g[0].name, len(g[0].data.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_image_format='NONE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('SAVED', round(os.path.getsize(dst) / 1e6, 2), 'MB')
