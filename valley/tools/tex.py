# Scans and sky as compact web pictures.
import numpy as np, os, sys
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
S,O='source/polyhaven','public/tex'
def tex(a):
    n,f,k,size,q=a; d=f'{S}/{f}/textures'; g=next(x for x in os.listdir(d) if any(t in x for t in k)); im=Image.open(f'{d}/{g}').convert('RGB').resize((size,size),Image.LANCZOS); im.save(f'{O}/{n}.webp',quality=q,method=5); return n,os.path.getsize(f'{O}/{n}.webp')//1024
if len(sys.argv)<2: pass
D,N=('_diff','_albedo'),('_nor_gl',)
J=[]
for n,f,s in (('stone','medieval_blocks_02',1024),('roof','grey_roof_tiles_02',1024),('slate','castle_wall_slates',1024),('clay','clay_roof_tiles_02',1024),('wood','medieval_wood',1024),('leather','brown_leather',512),('bark','bark_brown_02',512),('cliff','cliff_side',2048),('ground','forrest_ground_01',1024),('path','grass_path_2',2048),('scan','rock_moss_set_01',1024)): J+=[(n,f,D,s,82),(n+'_n',f,N,s,80)]
if 'sky' not in sys.argv:
  with ThreadPoolExecutor(8) as ex: r=list(ex.map(tex,J)); print(r,sum(x[1] for x in r),'KB')
a=np.nan_to_num(np.load('source/out/sky.npy').astype(np.float32),posinf=6e4); a=np.minimum(a,400); h,w,_=a.shape; a=a[:int(h*0.53)]
L=a@np.array([.2126,.7152,.0722],np.float32); y,x=np.unravel_index(np.argmax(L),L.shape); print('sun azimuth',x/w*360,'elevation',90-y/h*180,'median',np.median(L),'p95',np.percentile(L,95))
k=0.62/np.percentile(L,95); b=a*k; b=b/(1+np.maximum(0,b-0.55)*0.75)
sat=b@np.array([.2126,.7152,.0722],np.float32); blue=np.clip((b[...,2]-b[...,0])/(b[...,2]+1e-4),0,1)[...,None]
t=np.linspace(1,0,b.shape[0])[:,None,None]        # up .. horizon
sky=np.array([.055,.30,.86])*t+np.array([.36,.70,.97])*(1-t)      # a clear storybook blue instead of the dark original
v=np.clip(sat[...,None]*1.0,0,1); b=b*(1-blue*.80)+sky*(.62+.75*v)*blue*.80
s=np.clip(b,0,1)**(1/2.2); im=Image.fromarray((s*255).astype(np.uint8)); im=im.resize((8192,int(im.height*2)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(3,70,2)); im=im.crop((0,0,8192,2160)); im.save('public/tex/sky.webp',quality=86,method=5); print(im.size,os.path.getsize('public/tex/sky.webp')//1024,'KB'); im.resize((2048,540)).save('source/out/sky.jpg')
