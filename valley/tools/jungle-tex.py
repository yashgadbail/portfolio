"""Pictures for the jungle, made from the scans in source/: bark without a visible repeat, a floor of real fallen leaves, fern fronds, big leaves with veins.
python tools/jungle-tex.py bark litter frond leaf"""
import sys, os, numpy as np, cv2
S, O = 'source/polyhaven', 'public/tex'
rgb = lambda f: cv2.imread(f, cv2.IMREAD_COLOR).astype(np.float32) / 255
def save(n, a, q): a = np.clip(a * 255 + .5, 0, 255).astype(np.uint8); cv2.imwrite(f'{O}/{n}.webp', a, [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, a.shape, os.path.getsize(f'{O}/{n}.webp') // 1024, 'KB')
def wblur(a, s): p = int(min(s * 3, a.shape[0] * .9)); b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_WRAP); f = max(1, int(s // 12)); c = cv2.resize(b, None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA) if f > 1 else b; c = cv2.GaussianBlur(c, (0, 0), s / f); c = cv2.resize(c, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_CUBIC) if f > 1 else c; return c[p:-p, p:-p]
def n_of(h, k): gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.dstack([np.full_like(h, 1.0), gy * k, -gx * k]); return n / np.linalg.norm(n, axis=2, keepdims=True)      # b g r, green up
def noise(n, f, seed): r = np.random.default_rng(seed); a = r.random((f, f)).astype(np.float32); a = np.tile(a, (3, 3)); a = cv2.resize(a, (n * 3, n * 3), interpolation=cv2.INTER_CUBIC); return a[n:2 * n, n:2 * n]

def bark():
    d = f'{S}/bark_brown_02/textures/bark_brown_02_'; c = rgb(d + 'diff_2k.jpg'); n = rgb(d + 'nor_gl_2k.jpg'); lo = wblur(c, 150); m = c.mean((0, 1)); c = c * (m / np.maximum(lo, .05)) ** .82
    n[..., 1:] = np.clip((n[..., 1:] - .5) * 1.25 + .5, 0, 1); z = lambda a: cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA); save('jungle-bark', z(c), 84); save('jungle-bark_n', z(n), 82)

def litter():
    """2.6 metres of forest floor: wet mud with small stones, then some thousand real leaves, browned, one on top of the other, with twigs between"""
    N = 2048; R = np.random.default_rng(5); base = rgb(f'{S}/brown_mud_leaves_01/textures/brown_mud_leaves_01_diff_2k.jpg'); bn = rgb(f'{S}/brown_mud_leaves_01/textures/brown_mud_leaves_01_nor_gl_2k.jpg'); g = rgb(f'{S}/forrest_ground_01/textures/forrest_ground_01_diff_2k.jpg'); gn = rgb(f'{S}/forrest_ground_01/textures/forrest_ground_01_nor_gl_2k.jpg')
    # green of the scans becomes the brown of rot; the forest scan keeps its twigs
    lum = lambda a: a @ np.array([.12, .58, .30], np.float32); green = np.clip((base[..., 1] - base[..., 2]) * 6 + .3, 0, 1)[..., None]; earth = np.array([.075, .115, .165], np.float32) * (lum(base) / lum(base).mean())[..., None] ** .8; col = base * .55 * (1 - green) + earth * green
    tw = g * np.array([.50, .66, .84], np.float32) * .62; tw = tw * .6 + lum(tw)[..., None] * np.array([.62, .92, 1.22], np.float32) * .4; k = np.clip((wblur(noise(N, 7, 1), 20) - .42) * 5, 0, 1)[..., None]; col = col * (1 - k) + tw * k; nor = bn * (1 - k) + gn * k; hgt = lum(col) * .15
    P = f'{S}/island_tree_02/textures/island_tree_02_leaves_'; lc = rgb(P + 'diff_2k.jpg'); ln = rgb(P + 'nor_gl_2k.jpg'); ma = (lum(lc) > .055).astype(np.uint8); ma = cv2.morphologyEx(ma, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); cn, lab, st, _ = cv2.connectedComponentsWithStats(ma); leaves = []
    for i in range(1, cn):
        x, y, w, h, a = st[i]
        if a > 20000: leaves.append((lc[y:y + h, x:x + w], ln[y:y + h, x:x + w], cv2.erode((lab[y:y + h, x:x + w] == i).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)))
    P = f'{S}/pachira_aquatica_01/textures/pachira_aquatica_01_leaves_'; print('leaves', len(leaves), [l[0].shape for l in leaves][:9])
    tones = np.array([[.040, .072, .118], [.052, .100, .175], [.055, .125, .235], [.075, .160, .275], [.035, .055, .085], [.10, .19, .30], [.05, .135, .19], [.030, .115, .125]], np.float32); w = np.array([.24, .22, .15, .08, .18, .04, .05, .04])
    for j in range(1750):
        c, q, m = leaves[R.integers(len(leaves))]; old = 1 - j / 1750; s = R.uniform(.10, .205) * (R.uniform(.45, 1) ** .5) * 790 / c.shape[0]; a = R.uniform(0, 6.2832); ca, sa = np.cos(a), np.sin(a); squash = R.uniform(.55, 1.0); D = int(c.shape[0] * s * 1.35) + 6; M = np.array([[ca * s * squash, -sa * s, 0], [sa * s * squash, ca * s, 0]], np.float32); M[:, 2] = D / 2 - M[:, :2] @ np.array([c.shape[1] / 2, c.shape[0] / 2])
        W = lambda im: cv2.warpAffine(im, M, (D, D), flags=cv2.INTER_AREA if s > .4 else cv2.INTER_LINEAR); sm = lambda im: cv2.GaussianBlur(im, (0, 0), max(.4, .42 / s)); c2, q2, m2 = W(sm(c)), W(sm(q)), np.clip(W(sm(m)), 0, 1); t = tones[R.choice(len(tones), p=w)] * R.uniform(.7, 1.25); l = lum(c2)[..., None] / .33; own = c2 * np.array([.35, .62, .85], np.float32) * .55; cc = (t * np.clip(l, .3, 1.8) ** 1.25) * .85 + own * .15; cc *= .55 + .45 * (1 - old)
        nx, ny = q2[..., 2] * 2 - 1, q2[..., 1] * 2 - 1; r2 = np.array([ca * nx + sa * ny, -sa * nx + ca * ny]); tilt = R.normal(0, .14, 2); nn = np.dstack([np.full((D, D), .92, np.float32), np.clip(r2[1] * 1.2 + tilt[1], -1, 1) * .5 + .5, np.clip(r2[0] * 1.2 + tilt[0], -1, 1) * .5 + .5]).astype(np.float32); curl = cv2.GaussianBlur(m2, (0, 0), D * .10)
        x, y = R.integers(0, N, 2); ix = (np.arange(D) + x) % N; iy = (np.arange(D) + y) % N; G = np.ix_(iy, ix); sh = cv2.GaussianBlur(np.roll(m2, (5, 4), (0, 1)), (0, 0), 4.5)[..., None] * .62; b = col[G] * (1 - sh); al = m2[..., None]; col[G] = b * (1 - al) + cc * al; nor[G] = nor[G] * (1 - al) + nn * al; hgt[G] = hgt[G] * (1 - m2) + (.3 + .35 * (1 - curl) + .1 * R.random()) * m2
    # twigs
    for j in range(150):
        L = R.uniform(60, 330); a = R.uniform(0, 6.2832); x, y = R.uniform(0, N, 2); th = R.uniform(1.6, 5.5); p = [(x, y)]
        for i in range(9): a += R.normal(0, .16); p.append((p[-1][0] + np.cos(a) * L / 9, p[-1][1] + np.sin(a) * L / 9))
        p = np.array(p); x0, y0 = p.min(0) - 14; q = p - [x0, y0]; D = (p.max(0) - p.min(0) + 28).astype(int) + 1; mk = np.zeros((D[1], D[0]), np.float32); sk = np.zeros_like(mk); 
        for i in range(9): w_ = max(1, int(round(th * (1 - .06 * i)))); cv2.line(mk, tuple(int(v * 16) for v in q[i]), tuple(int(v * 16) for v in q[i + 1]), 1., w_, cv2.LINE_AA, 4)
        dt = cv2.GaussianBlur(mk, (0, 0), max(1., th * .33)); sh = cv2.GaussianBlur(np.roll(mk, (5, 4), (0, 1)), (0, 0), 4)[..., None] * .55; ix = (np.arange(D[0]) + int(x0)) % N; iy = (np.arange(D[1]) + int(y0)) % N; G = np.ix_(iy, ix); t = np.array([.05, .078, .115], np.float32) * R.uniform(.6, 1.9); al = np.clip(mk, 0, 1)[..., None]; tn = n_of(dt, 2.2 * th ** .5) * .5 + .5; grain = (.8 + .4 * R.random(mk.shape))[..., None]
        col[G] = col[G] * (1 - sh) * (1 - al) + t * grain * (.6 + .6 * dt[..., None]) * al; nor[G] = nor[G] * (1 - al) + tn.astype(np.float32) * al; hgt[G] = np.maximum(hgt[G], mk * .6)
    save('jungle-litter', np.clip(col, 0, 1) ** .92 * 1.12, 87); z = lambda a: cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA); n1 = z(nor); hgt = z(hgt); save('jungle-litter_n', np.dstack([np.clip(hgt * 1.3, 0, 1), n1[..., 1], n1[..., 2]]), 80)    # blue: height, for wet hollows

def frond():
    """four photographed fern fronds, side by side"""
    P = f'{S}/fern_02/textures/fern_02_'; c = rgb(P + 'diff_2k.jpg'); a = rgb(P + 'arm_2k.jpg'); n = rgb(P + 'nor_gl_2k.jpg'); m = (a[..., 1] < .90).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); cn, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8); L = sorted([i for i in range(1, cn) if st[i][4] > 12000], key=lambda i: -st[i][4])[:4]; print('fronds', [st[i].tolist() for i in L]); C = np.zeros((1024, 1024, 4), np.float32); Nn = np.full((1024, 1024, 3), .5, np.float32); Nn[..., 0] = 1
    for k, i in enumerate(L):
        x, y, w, h, _ = st[i]; mm = (lab[y:y + h, x:x + w] == i).astype(np.float32); cc = c[y:y + h, x:x + w].copy(); nn = n[y:y + h, x:x + w]; sz = (232, 1000); mean = cc[mm > .5].mean(0); inv = (mm < .5).astype(np.uint8); cc = cv2.inpaint((cc * 255).astype(np.uint8), inv, 3, cv2.INPAINT_TELEA).astype(np.float32) / 255 if False else cc * mm[..., None] + mean * (1 - mm[..., None])
        z = lambda q: cv2.resize(q, sz, interpolation=cv2.INTER_AREA); X = k * 256 + 12; C[12:1012, X:X + 232, :3] = z(cc); C[:, k * 256:k * 256 + 256, :3][C[:, k * 256:k * 256 + 256, 3] == 0] += 0; C[12:1012, X:X + 232, 3] = z(mm); Nn[12:1012, X:X + 232] = z(nn * mm[..., None] + np.array([1, .5, .5]) * (1 - mm[..., None])); q = C[:, k * 256:k * 256 + 256]; o = q[..., :3].sum(2) == 0; q[..., :3][o] = mean
    C[..., 3] = np.clip((C[..., 3] - .5) * 1.5 + .55, 0, 1); save('jungle-frond', C, 84); save('jungle-frond_n', cv2.resize(Nn, (512, 512), interpolation=cv2.INTER_AREA), 78)

def leaf():
    """the big leaves: the outline of the models' own pictures, redrawn at four times the size with ribs, veins, blemishes, and a relief to match"""
    T = sys.argv[-1]; J = [('monstera', f'{T}/jungle_plants_Image_0.png', 13, .34, (.052, .150, .062)), ('elephant', f'{T}/jungle_plants_Image_0.001.png', 15, .42, (.070, .175, .085)), ('philo', f'{T}/jungle_plants_Image_0.003.png', 12, .50, (.045, .135, .050)), ('banana', f'{T}/jungle_plants_Image_0.002.png', 46, .10, (.070, .200, .100)), ('leafy', f'{T}/jungle_plants_Image_0.004.png', 7, .5, (.050, .145, .060))]
    for name, f, ribs, slope, tone in J:
        im = cv2.imread(f, cv2.IMREAD_UNCHANGED); h0 = im.shape[0]; N = 1024; k = N / h0; al = im[..., 3].astype(np.float32) / 255; sd = cv2.distanceTransform((al > .5).astype(np.uint8), cv2.DIST_L2, 5) - cv2.distanceTransform((al <= .5).astype(np.uint8), cv2.DIST_L2, 5); sd = cv2.GaussianBlur(cv2.resize(sd, (N, N), interpolation=cv2.INTER_CUBIC), (0, 0), 1.6 * k / 2) * k; A = np.clip(sd / 1.6 + .5, 0, 1); src = cv2.GaussianBlur(cv2.resize(im[..., :3].astype(np.float32) / 255, (N, N), interpolation=cv2.INTER_CUBIC), (0, 0), 1.2)
        keep = np.zeros((N, N), bool); kx, ky0, ky1 = {'philo': (.72, .80, 1), 'banana': (.75, 0, .245), 'leafy': (.49, .90, .5)}.get(name, (2, 0, 0)); keep[int(ky0 * N):int(ky1 * N), int(min(kx, 1) * N):] = True; keep |= (name == 'leafy') & (np.mgrid[0:N, 0:N][0] < N * .5) & (np.mgrid[0:N, 0:N][0] > N * .46) & (np.mgrid[0:N, 0:N][1] > N * .49)
        out = src.copy(); H = np.zeros((N, N), np.float32); cn, lab, st, _ = cv2.connectedComponentsWithStats((sd > 0).astype(np.uint8)); yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); R = np.random.default_rng(3); fine = noise(N, 150, 4); mid = noise(N, 40, 5); big = noise(N, 9, 6)
        # cells between the smallest veins
        pts = R.random((9000, 2)).astype(np.float32) * N; sp = np.ones((N, N), np.uint8); sp[pts[:, 1].astype(int) % N, pts[:, 0].astype(int) % N] = 0; dv, lb = cv2.distanceTransformWithLabels(sp, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); edge = np.maximum(np.abs(np.roll(lb, 1, 0) - lb) > 0, np.abs(np.roll(lb, 1, 1) - lb) > 0).astype(np.float32); edge = cv2.GaussianBlur(edge, (0, 0), .8)
        for i in range(1, cn):
            x, y, w, h, a = st[i]
            if a < N * N * .010 or h < w * .55 or h < N * .12: continue
            M = (lab == i) & ~keep; ys = np.arange(y, y + h); row = M[y:y + h]; wide = row.sum(1); L_ = np.array([np.argmax(r) if r.any() else x for r in row]); Rr = np.array([N - 1 - np.argmax(r[::-1]) if r.any() else x + w for r in row]); mx = float(np.median((L_ + Rr) / 2)); hw = w / 2; dx = np.abs(xx - mx); t = (yy - y) / h; sp_ = h / ribs; ph = (yy + dx * slope * (1.0 + .35 * dx / hw)) / sp_ + .25 * (xx > mx) + .06 * (mid - .5); fr = ph - np.floor(ph); d = np.minimum(fr, 1 - fr) * sp_; taper = np.clip(1 - dx / (hw * 1.05), 0, 1); vein = np.exp(-(d / (1.1 + 1.1 * taper)) ** 2) * (.35 + .65 * taper); rib = np.exp(-(dx / (2.2 + 3.4 * np.clip(t, 0, 1))) ** 2); bulge = np.sin(np.clip(fr, 0, 1) * np.pi) ** .7; edgeD = np.clip(sd / 16, 0, 1)
            base = np.array([tone[0], tone[1], tone[2]], np.float32); own = src / np.maximum(src[M].mean(0), 1e-3); c = base * (.72 + .5 * big + .25 * (mid - .5) + .16 * (fine - .5))[..., None]; c = c * (.45 + .55 * np.clip(own, .5, 1.6)); c *= (.80 + .28 * bulge)[..., None]; c = c * (1 - .20 * edge[..., None] * edgeD[..., None]); vc = base * np.array([2.1, 1.75, 2.0], np.float32); c = c * (1 - .55 * vein[..., None]) + vc * .55 * vein[..., None]; c = c * (1 - .8 * rib[..., None]) + vc * 1.35 * .8 * rib[..., None]
            tired = np.clip((big + .35 * mid - 1.02) * 5, 0, 1) * np.clip(1.2 - sd / 60, 0, 1); c = c * (1 - .5 * tired[..., None]) + np.array([.045, .19, .23], np.float32) * .5 * tired[..., None]; rim = np.clip(1 - sd / 3.5, 0, 1) * np.clip((mid - .35) * 3, 0, 1); c = c * (1 - .7 * rim[..., None]) + np.array([.05, .12, .17], np.float32) * .7 * rim[..., None]
            for _ in range(int(4 + a / (N * N) * 60)):
                px, py = R.uniform(x, x + w), R.uniform(y, y + h); rr = R.uniform(2, 7); e = np.hypot(xx - px, yy - py) + (fine - .5) * 5; s_ = np.clip((rr - e) / 1.5, 0, 1); ring = np.clip(1 - np.abs(e - rr - 1.5) / 2.5, 0, 1); c = c * (1 - .7 * s_[..., None]) + np.array([.03, .075, .11], np.float32) * .7 * s_[..., None]; c = c * (1 - .35 * ring[..., None]) + np.array([.05, .22, .24], np.float32) * .35 * ring[..., None]
            m3 = M[..., None]; g_ = 1.55; out = np.where(m3, np.clip(c, 0, 1) ** (1 / 1.35) * 1.02, out); H = np.where(M, bulge * .55 * (sp_ / 24) ** .5 - vein * .25 + rib * 1.2 - edge * .10 * taper + .1 * fine, H)
        dil = out.copy(); W = (A > .5).astype(np.float32)
        for s in (2, 6, 18): b = cv2.GaussianBlur(out * W[..., None], (0, 0), s); q = cv2.GaussianBlur(W, (0, 0), s); f_ = b / np.maximum(q, 1e-3)[..., None]; use = (W < .5) & (q > .02) & (dil is not None); done = np.zeros_like(W) if s == 2 else done; put = use & (done < .5); dil[put] = f_[put]; done[put] = 1
        save('jungle-' + name, np.dstack([dil, A]), 82); save(f'jungle-{name}_n', cv2.resize((n_of(cv2.GaussianBlur(H, (0, 0), .7), 1.5) * .5 + .5).astype(np.float32), (1024, 1024) if name != 'leafy' else (512, 512), interpolation=cv2.INTER_AREA), 72)
def cards():
    """four sprays of treetop and four low plants (rendered by blender/jungle_sprays.py) become two sheets"""
    T = sys.argv[-1]
    def pic(n): a = cv2.imread(f'{T}/{n}.png', -1).astype(np.float32) / 255; k = cv2.imread(f'{T}/{n}_n.png', -1).astype(np.float32) / 255; return a, k
    def bleed(c, A):
        W = (A > .35).astype(np.float32); out = c * W[..., None]; done = W.copy()
        for s in (1.5, 4, 12, 40): b = cv2.GaussianBlur(c * W[..., None], (0, 0), s); q = cv2.GaussianBlur(W, (0, 0), s); put = (done < .5) & (q > .03); out[put] = (b / np.maximum(q, 1e-3)[..., None])[put]; done[put] = 1
        m = c[W > .5].mean(0); out[done < .5] = m; return out
    def tone(c, A, want, sat, k):          # the same light and green for all, each with its own range
        l = c @ np.array([.12, .60, .28], np.float32); M = A > .5; mean = c[M].mean(0); g = c / np.maximum(mean, 1e-3) * np.array(want, np.float32); l2 = g @ np.array([.12, .60, .28], np.float32); g = l2[..., None] + (g - l2[..., None]) * sat; m = want[1] * .6 + want[2] * .28 + want[0] * .12; return np.clip(m * (np.maximum(g, 0) / m) ** k, 0, 1)
    def sheet(L, w, h, name, nw, q, qn):
        C = np.zeros((h * 2, w * 2, 4), np.float32); N = np.zeros((h * 2, w * 2, 3), np.float32)
        for i, (n, crop, want, sat, k) in enumerate(L):
            a, m = pic(n); y0, y1 = int(crop[0] * a.shape[0]), int(crop[1] * a.shape[0]); a, m = a[y0:y1], m[y0:y1]; A = a[..., 3].copy(); c = a[..., :3]
            if n == 'h1':          # burnt seed heads go
                d = ((c.max(2) < .10) & (A > .5)).astype(np.uint8); d = cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); A[cv2.dilate(d, np.ones((5, 5), np.uint8)) > 0] = 0
            m[..., :3][m[..., :3].sum(2) < .75] = (1, .5, .5); x = np.arange(a.shape[1]) / a.shape[1]; r = np.random.default_rng(3).random((64, 64)).astype(np.float32); r = cv2.resize(r, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC); e = np.minimum(x, 1 - x)[None, :]; A = A * (e > .012 + (.05 * r if n[0] == 'h' else 0)); lab_n, lab, st, _ = cv2.connectedComponentsWithStats((A > .4).astype(np.uint8), connectivity=8); small = st[:, 4] < 60; A[small[lab]] = 0
            c = tone(c, A, want, sat, k); c = bleed(c, A); m = bleed(m[..., :3], A); y, x_ = i // 2 * h, i % 2 * w; C[y:y + h, x_:x_ + w] = np.dstack([cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA), cv2.resize(A, (w, h), interpolation=cv2.INTER_AREA)]); N[y:y + h, x_:x_ + w] = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA)
        save(name, np.clip(C, 0, 1), q); save(name + '_n', cv2.resize(N, (nw, int(nw * h / w)), interpolation=cv2.INTER_AREA), qn)
    G = (.10, .27, .165)
    sheet([('s0', (0, 1), G, .85, 1.0), ('s1', (0, 1), (.10, .28, .185), .95, .95), ('s2', (0, 1), (.09, .255, .155), .85, 1.0), ('s3', (0, 1), (.105, .285, .195), .95, .95)], 1024, 1024, 'jungle-spray', 1024, 80, 70)
    sheet([('h0', (.40, 1), G, .85, 1.0), ('h1', (.40, 1), (.11, .25, .185), .9, .95), ('h2', (.36, .96), (.10, .29, .19), .75, 1.0), ('h3', (.40, 1), (.10, .26, .16), .72, 1.05)], 1024, 614, 'jungle-herbs', 1024, 80, 70)
for a in sys.argv[1:]:
    if a in globals(): globals()[a]()
