# ground scans for the later worlds, as compact web pictures
import os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
S, O = 'source/polyhaven', 'public/tex'
def one(a):
    n, f = a; d = f'{S}/{f}/textures'; L = os.listdir(d); pick = lambda k: Image.open(f'{d}/' + next(x for x in L if k in x)).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    pick('_diff').save(f'{O}/{n}.webp', quality=82, method=5); pick('_nor_gl').save(f'{O}/{n}_n.webp', quality=80, method=5); r = pick('_rough') if any('_rough' in x for x in L) else pick('_arm'); r.getchannel('G').resize((512, 512)).save(f'{O}/{n}_r.webp', quality=74, method=5)
    return n, [os.path.getsize(f'{O}/{n}{x}.webp') // 1024 for x in ('', '_n', '_r')], [round(v) for v in Image.open(f'{O}/{n}.webp').resize((1, 1)).getpixel((0, 0))]
with ThreadPoolExecutor(4) as ex: print(list(ex.map(one, [('sand', 'red_sand'), ('mud', 'brown_mud_leaves_01'), ('asphalt', 'asphalt_02'), ('face', 'rock_face_02')])))
