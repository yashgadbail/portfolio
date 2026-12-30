# the four tiles become one neutral atlas: the trees bring the colour, the twigs bring the leaves and their shade
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import distance_transform_edt
import cv2
D = 'source/twig/'
if sys.argv[1] == 'cut':
    a = np.asarray(Image.open('source/polyhaven/island_tree_02/textures/island_tree_02_leaves_diff_2k.jpg').convert('RGB')).astype(np.float32); m = cv2.GaussianBlur(a.max(-1), (0, 0), 1.2); al = np.clip((m - 34) / 22, 0, 1)
    al[int(360 / 900 * 2048):int(505 / 900 * 2048), :int(140 / 900 * 2048)] = 0
    i = distance_transform_edt(al < .9, return_distances=False, return_indices=True); Image.fromarray(np.dstack([a[i[0], i[1]], al * 255]).astype(np.uint8)).save(D + 'leaves.png'); sys.exit()
A = np.zeros((1024, 1024, 4), np.float32)
for t in range(4):
    a = cv2.imread(f'{D}t{t}.png', cv2.IMREAD_UNCHANGED).astype(np.float32)[..., [2, 1, 0, 3]] / 65535; al = a[..., 3]; rgb = a[..., :3]
    w = al > .9; mean = rgb[w].mean(0); lum = rgb[w].mean(); rgb = rgb / mean if t < 2 else rgb / lum; i = distance_transform_edt(al < .85, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]] * 0.42
    q = np.dstack([rgb, al]); q = cv2.resize(q, (512, 512), interpolation=cv2.INTER_AREA); y, x = t // 2 * 512, t % 2 * 512; A[y:y + 512, x:x + 512] = q; print(t, 'covers', round(float((al > .5).mean()), 3), 'mean', mean.round(3))
c = np.clip(A[..., :3], 0, 1); c = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); im = Image.fromarray((np.dstack([c, np.clip(A[..., 3] * 1.1, 0, 1)]) * 255).astype(np.uint8), 'RGBA'); im.save('public/tex/twig.webp', quality=88, method=6, exact=True); print(os.path.getsize('public/tex/twig.webp') // 1000, 'kB')
b = Image.new('RGBA', im.size, (120, 150, 190, 255)); b.alpha_composite(im); b.convert('RGB').save(D + 'look.jpg', quality=90)
