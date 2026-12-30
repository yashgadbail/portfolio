from PIL import Image; import numpy as np, os; from scipy.ndimage import distance_transform_edt
import sys; D='source/jungle/'+sys.argv[1]; T=sys.argv[2]; S=Image.new('RGBA',(1024,1024))
for t in range(4):
    a=np.asarray(Image.open(f'{D}{t}.png').convert('RGBA')).astype(float); al=a[...,3]/255
    if T=='jungle_herb' and t==1:
        from scipy.ndimage import binary_opening, binary_dilation; m=a[...,:3].max(-1)<34; al=al*(1-binary_dilation(binary_opening(m,iterations=3),iterations=7))
    i=distance_transform_edt(al<.6,return_distances=False,return_indices=True); rgb=a[...,:3][i[0],i[1]]
    im=Image.merge('RGBA',[*Image.fromarray(rgb.astype('uint8')).split(),Image.fromarray((np.clip(al*1.25,0,1)*255).astype('uint8'))]).resize((512,512),Image.LANCZOS); S.paste(im,(t%2*512,t//2*512)); print(t,'cover',round((al>.5).mean(),3))
S.save(f'public/tex/{T}.webp',quality=86,method=6,exact=True); print(os.path.getsize(f'public/tex/{T}.webp')//1000,'KB')
b=Image.new('RGBA',S.size,(150,165,170,255)); b.alpha_composite(S); b.convert('RGB').save('source/jungle/'+T+'.jpg',quality=88)
