# Own artwork for the arcade cabinet, laid over its original wear. Run with plain Python before city_props.py.
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
MG = 'source/magic/'
S = 2048; D = MG + 'arc/'; A = np.stack([np.array(Image.open(D + k + '_BaseColor.png').convert('RGB').resize((S, S), 3)).astype(np.float32) for k in ('Blender_Image_3', 'Defender_Image_6', 'Galaxian_Image_9', 'Missle_Image_12', 'Multi_Image_15', 'PacMan_Image_18', 'Street_Image_19', 'Tron_Image_20')]); show = np.clip(A.std(0).max(-1) / 26, 0, 1) ** 0.6; med = np.median(A, 0)
u = lambda v: int(v * S / 1000); art = Image.new('RGB', (S, S), (14, 40, 52)); d = ImageDraw.Draw(art); cols = [(226, 82, 34), (240, 150, 46), (238, 214, 160), (40, 120, 128)]
for x0, x1, fx in ((22, 176, 0), (176, 330, 1), (338, 490, 1), (76, 212, 0)):                      # sweeping stripes on the side panels
    y0, y1 = (16, 418) if x0 != 76 else (538, 918); W, H = u(x1 - x0), u(y1 - y0); t = Image.new('RGB', (W, H), (14, 40, 52)); q = ImageDraw.Draw(t)
    for i, c in enumerate(cols):
        w = u(11); r = u(120) - i * u(15); cx, cy = u(20), u(40); q.arc((cx - r, cy - r, cx + r, cy + r), 0, 90, fill=c, width=w); q.line([(cx, cy + r - w // 2), (-10, cy + r - w // 2)], fill=c, width=w); q.line([(cx + r - w // 2, cy), (cx + r - w // 2, -10)], fill=c, width=w); q.line([(-10, u(250) + i * u(15)), (W, u(214) + i * u(15))], fill=c, width=w)
    q.ellipse((u(24), u(34), u(66), u(76)), fill=(240, 214, 150)); [q.ellipse((x, y, x + 5, y + 5), fill=(230, 226, 210)) for x, y in [(random.Random(i).randrange(W), random.Random(i + 99).randrange(u(200))) for i in range(40)]]; t = t.transpose(1); art.paste(t if not fx else t.transpose(0), (u(x0), u(y0)))
def strip(y0, y1, draw):                                                                          # the front strip runs upside down
    W, H = u(498) - u(371), u(y1) - u(y0); t = Image.new('RGB', (W, H), (14, 40, 52)); draw(ImageDraw.Draw(t), W, H); art.paste(t.transpose(1), (u(371), u(y0)))
F = lambda s: ImageFont.truetype('C:/Windows/Fonts/impact.ttf', s)
def marq(q, W, H): q.rectangle((0, 0, W, H), fill=(10, 14, 34)); [q.line((0, H * (0.72 + 0.07 * i), W, H * (0.72 + 0.07 * i)), fill=c, width=3) for i, c in enumerate(cols)]; q.text((W / 2, H * 0.40), 'NIGHT COURIER', font=F(int(H * 0.52)), fill=(255, 208, 120), anchor='mm', stroke_width=2, stroke_fill=(200, 50, 24))
def control(q, W, H): q.rectangle((0, 0, W, H), fill=(16, 16, 20)); [q.line((0, H * 0.12 + i * 9, W, H * 0.12 + i * 9), fill=c, width=6) for i, c in enumerate(cols)]
strip(938, 977, marq); strip(700, 776, control); strip(522, 640, lambda q, W, H: [q.line((0, u(16) + i * u(9), W, u(16) + i * u(9)), fill=c, width=u(7)) for i, c in enumerate(cols)])
w = np.array(art).astype(np.float32); G = np.array(Image.fromarray((show * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32)[..., None] / 255; keep = np.clip(G * 1.25 + 0.30, 0, 1); body = np.zeros((S, S, 1), np.float32); body[:u(500), :u(500)] = 1; body[u(500):, :u(500)] = 1; body[u(716):u(776), u(371):u(498)] *= 0.55; col = med * (1 - keep * body) + w * (0.82 + 0.18 * G) * keep * body
for x0, x1, y0, y1 in ((730, 850, 865, 992),): col[u(y0):u(y1), u(x0):u(x1)] = med[u(y0):u(y1), u(x0):u(x1)]
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).resize((1024, 1024), 1).save(MG + 'arc/own.png')
