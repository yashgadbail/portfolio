"""Real skies, squeezed so that bright clouds keep their light: stored y = x/(1+x), x = colour * k. The shader turns it back."""
import numpy as np
from PIL import Image
S = 'E:/portfolio/valley/'
for src, out, k, cut, small in (('kloofendal_48d_partly_cloudy_puresky_8k', 'sky', 1.2, 0.53, 1), ('kloofendal_overcast_puresky_4k', 'sky_jungle', 0.55, 0.53, 0), ('industrial_sunset_02_puresky_4k', 'sky_scrap', 0.8, 0.53, 0), ('qwantani_dusk_2_puresky_4k', 'sky_dusk', 0.7, 0.53, 0)):
    a = np.load(S + f'source/bake/{src}.npy', mmap_mode='r'); h = int(a.shape[0] * cut); x = np.nan_to_num(np.asarray(a[:h], np.float32), nan=30, posinf=30); x = np.clip(x, 0, 30) * k; y = x / (1 + x)
    e = np.where(y < 0.0031308, y * 12.92, 1.055 * np.maximum(y, 1e-6) ** (1 / 2.4) - 0.055); im = Image.fromarray((np.clip(e, 0, 1) * 255 + 0.5).astype(np.uint8)); im.save(S + f'public/tex/{out}.webp', quality=93, method=5)
    if small: im.resize((4096, h // 2), Image.LANCZOS).save(S + f'public/tex/{out}_s.webp', quality=91, method=5)
    print(out, im.size, h / a.shape[0])
