"""Puts pictures side by side: sheet.py out.jpg columns file label file label ..."""
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, rest = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
L = [(rest[i], rest[i + 1]) for i in range(0, len(rest), 2)]; cols = min(cols, len(L))
a = Image.open(L[0][0]).size; w = min(a[0], 1920 // cols); h = round(a[1] * w / a[0]); rows = -(-len(L) // cols)
S = Image.new('RGB', (cols * (w + 4), rows * (h + 4)), 'white'); d = ImageDraw.Draw(S)
try: f = ImageFont.truetype('arial.ttf', 20)
except OSError: f = ImageFont.load_default()
for i, (p, t) in enumerate(L):
    x, y = i % cols * (w + 4), i // cols * (h + 4); S.paste(Image.open(p).convert('RGB').resize((w, h), Image.LANCZOS), (x, y)); d.rectangle((x, y, x + 12 + d.textlength(t, font=f), y + 26), fill='black'); d.text((x + 6, y + 2), t, fill='white', font=f)
S.save(out, quality=88); print(out.replace('\\', '/'), S.size)
