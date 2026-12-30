# The scans the eye comes closest to, in their full size. Only strong graphics cards fetch them, once the ride has begun.
import os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
S, O = 'source/polyhaven', 'public/tex/fine'; os.makedirs(O, exist_ok=True)
def one(a):
    n, f, k, q = a; d = f'{S}/{f}/textures'; im = Image.open(f'{d}/' + next(x for x in os.listdir(d) if k in x)).convert('RGB'); im.save(f'{O}/{n}.webp', quality=q, method=5); return n, im.size[0], os.path.getsize(f'{O}/{n}.webp') // 1024
L = [(n + s, f, k, q) for n, f in (('ground', 'forrest_ground_01'), ('bark', 'bark_brown_02'), ('stone', 'medieval_blocks_02'), ('mud', 'brown_mud_leaves_01'), ('asphalt', 'asphalt_02'), ('face', 'rock_face_02')) for s, k, q in (('', '_diff', 80), ('_n', '_nor_gl', 78))]
with ThreadPoolExecutor(8) as ex: r = list(ex.map(one, L)); print(r, sum(x[2] for x in r), 'KB')
