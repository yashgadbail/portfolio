"""For the red desert the mountains keep only what cannot change: where the sun's rays are blocked, how open every place is to the sky, how the ground varies. Colour and light are then worked out on the page, so evening can fall.
Uses the very same rock as tools/range.py, so its shape file fits. python tools/mars_light.py"""
import sys, shutil; sys.argv = ['range.py', 'wadirum']; P_ = 'E:/portfolio/valley/'; src = open(P_ + 'tools/range.py', encoding='utf8').read()
CUT = [src.index(q) for q in ('# ---- the shape', 'fv = cv2.resize(np.concatenate', '# ---- what covers it', 'VOL = np.random')]
for FROM_, TO_ in ((0, CUT[0]), (CUT[1], CUT[2]), (CUT[2], CUT[3])): exec(compile(src[FROM_:TO_], 'range', 'exec'))
sh_ = on(sh, 0.6); pic = np.stack([sh_, np.clip(ao / 1.25, 0, 1), np.clip((var - 0.5) / 1.2, 0, 1)], -1); from PIL import Image
im = Image.fromarray((np.clip(pic, 0, 1) * 255 + 0.5).astype(np.uint8)); im.save(P_ + 'public/tex/mars-range.webp', quality=80, method=5); im.resize((4096, 512), Image.LANCZOS).save(P_ + 'public/tex/mars-range_s.webp', quality=78, method=5)
for q in ('', '_s'): shutil.copyfile(P_ + f'public/tex/mars{q}.bin', P_ + f'public/tex/mars-range{q}.bin')
im.resize((2048, 256)).save('source/bake/range-look.jpg'); print('done', time.time() - t0)
