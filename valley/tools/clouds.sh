cd /e/portfolio/valley; B=/e/tools/blender/blender-5.3.1-windows-x64/blender.exe
for a in "3 tower 1536 1536" "4 bank 2048 1024" "5 bank 2048 1024" "6 tower 1536 1536" "7 small 1024 512" "8 small 1024 512"; do $B -b -P blender/clouds.py -- $a 2>&1 | grep -E "Error|CLOUD|line "; done
python - <<'P'
from PIL import Image
for i,n in enumerate((3,4,5,6,7,8)):
    a=Image.open(f'source/out/cloud_{n}.png').convert('RGBA'); a.save(f'public/tex/cloud{i}.webp',quality=88,method=5,exact=False); print(i,a.size)
P
