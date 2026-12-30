# skeleton, smooth skin weights and a gliding pose for the wyvern (Blender axes: nose to -y, up +z)
import numpy as np,time
from scipy.sparse import coo_matrix,diags
from scipy.sparse.csgraph import dijkstra
from scipy.sparse.linalg import splu
t0=time.time(); D=np.load('thin.npz'); V,E,F,NV=D['V'],D['E'],D['F'],D['N']; n=len(V); u=lambda v: np.asarray(v,float)/np.linalg.norm(v)
i,j=np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]]; ln=np.linalg.norm(V[i]-V[j],axis=1); G=coo_matrix((ln,(i,j)),shape=(n,n)).tocsr()
near=lambda p: int(np.argmin(np.linalg.norm(V-np.array(p),axis=1)))
# ridges: where the surface bends sharply (fingers) paths are cheap, flat skin is dear
A=coo_matrix((np.ones(len(i)),(i,j)),shape=(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel(); avg=diags(1/deg)@A
nn=NV.copy()
for _ in range(3): nn=avg@nn
bend=1-np.linalg.norm(nn,axis=1)
for _ in range(2): bend=avg@bend
c=0.12+np.exp(-bend/np.percentile(bend,70)); R=coo_matrix((ln*(c[i]+c[j])/2,(i,j)),shape=(n,n)).tocsr()
def seg(P,a,b): ab=b-a; t=np.clip((P-a)@ab/(ab@ab),0,1); return np.linalg.norm(P-a-t[:,None]*ab,axis=1)
J={}; bones=[]  # name, parent, head, tail
def add(name,parent,h,t): bones.append((name,parent,np.array(h,float),np.array(t,float)))
# tail: the middle of rings around it, counted from its tip
g=dijkstra(G,indices=near((1.99,2.99,1.79))); ring=lambda q,e=0.05: V[np.abs(g-q)<e].mean(0)
tp=[np.array([0,-1.12,2.05])]+[ring(q) for q in (5.2,4.5,3.8,3.1,2.4,1.7,0.95)]+[V[near((1.99,2.99,1.79))]]
print('TAIL',[p.round(2).tolist() for p in tp])
add('hips',None,(0,-1.30,2.15),(0,-1.65,2.75)); add('chest','hips',(0,-1.65,2.75),(0,-1.95,3.35))
NK=np.array([[0,-1.95,3.28],[0,-1.91,3.56],[0,-1.84,3.84],[0,-1.77,4.10],[0,-1.75,4.35],[0,-1.84,4.58]])   # the middle of the neck, from the chest to the skull
for k in range(5): add(f'neck{k+1}',f'neck{k}' if k else 'chest',NK[k],NK[k+1])
add('head','neck5',NK[5],(0,-2.75,4.42))
for k in range(8): add(f'tail{k+1}','hips' if k==0 else f'tail{k}',tp[k],tp[k+1])
W={'R':dict(sh=(-.62,-1.90,3.22),el=(-1.17,-1.60,2.74),wr=(-1.38,-2.00,3.66),tips=[(-2.07,-2.87,.88),(-2.46,-1.57,.48),(-2.31,-.59,.23),(-1.71,-.66,1.12)],hip=(-.45,-1.35,2.02),kn=(-.72,-1.85,1.28),hk=(-.80,-1.33,.80),ft=(-.98,-1.68,.16),toe=(-1.05,-2.2,.05)),
   'L':dict(sh=(.64,-1.74,3.20),el=(1.00,-1.34,2.74),wr=(1.28,-1.78,3.64),tips=[(2.19,-1.85,1.43),(2.27,-1.0,.44),(2.4,-.37,0.),(1.54,-.4,.15)],hip=(.45,-1.20,2.02),kn=(.72,-1.45,1.28),hk=(.90,-.98,.80),ft=(1.05,-1.15,.16),toe=(1.2,-1.6,.05))}
paths={}
for s,w in W.items():
    for q in ('el','wr'):                                   # pull the guess to the middle of the limb
        for _ in range(3): d=np.linalg.norm(V-np.array(w[q]),axis=1); w[q]=V[d<0.19].mean(0)
    add('wingA'+s,'chest',w['sh'],w['el']); add('wingB'+s,'wingA'+s,w['el'],w['wr'])
    st=near(np.array(w['wr'])+[0,0,-.12])
    for k,t in enumerate(w['tips']):
        q=near(t); off=seg(V,V[st],np.array(t,float)); cc=c*(1+(off/0.38)**4); Rk=coo_matrix((ln*(cc[i]+cc[j])/2,(i,j)),shape=(n,n)).tocsr(); dd,pr=dijkstra(Rk,indices=st,return_predecessors=True); P=[q]
        while P[-1]!=st: P.append(pr[P[-1]])
        P=V[P[::-1]]; P=np.array([P[max(0,q-4):q+5].mean(0) if 0<q<len(P)-1 else P[q] for q in range(len(P))]); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; at=lambda f: np.array([np.interp(f*L[-1],L,P[:,a]) for a in range(3)])
        m=at(0.48); paths[f'{s}{k}']=np.array([at(f) for f in np.linspace(0,1,24)]); straight=np.linalg.norm(P[-1]-P[0])/L[-1]; print('FINGER',s,k,'length',L[-1].round(2),'straightness',straight.round(2),'mid',m.round(2).tolist())
        add(f'fin{k}a{s}','wingB'+s,w['wr'],m); add(f'fin{k}b{s}',f'fin{k}a{s}',m,P[-1])
    add('thigh'+s,'hips',w['hip'],w['kn']); add('shin'+s,'thigh'+s,w['kn'],w['hk']); add('foot'+s,'shin'+s,w['hk'],w['ft']); add('toes'+s,'foot'+s,w['ft'],w['toe'])
B={b[0]:k for k,b in enumerate(bones)}; m=len(bones)
def poly(P,Q): return np.min([seg(P,Q[k],Q[k+1]) for k in range(len(Q)-1)],0)
# seeds: flesh that surely belongs to one bone; everything between is solved as a smooth stretch over the surface
rad={'hips':.42,'chest':.46,'neck1':.42,'neck2':.38,'neck3':.36,'neck4':.34,'neck5':.34,'head':.9}
dist=np.full((n,m),9.0)
for k,(a,p,h,t) in enumerate(bones):
    r=rad.get(a, .30 if a.startswith('tail') else .20 if a[:5]=='wingA' else .15 if a[:5]=='wingB' else .055 if a.startswith('fin') else .20 if a.startswith('thigh') else .16)
    d=poly(V,paths[a[-1]+a[3]][(slice(0,12) if a[4]=='a' else slice(11,24))]) if a.startswith('fin') else seg(V,h,t)
    dist[:,k]=d/r
hd=(V[:,2]>4.55)|((V[:,1]<-2.15)&(V[:,2]>4.0)); dist[hd]=9; dist[hd,B['head']]=0
for s,sg in (('L',1),('R',-1)):
    for a in B:
        if a[-1]==s and a[:3] in('win','fin','thi','shi','foo','toe'): dist[V[:,0]*sg<0.05,B[a]]=9
best=dist.argmin(1); fixed=dist.min(1)<0.85
# near a joint nothing is certain, so bends stay soft
for a,p,h,t in bones:
    if p and not a.startswith('fin') : fixed&=~(np.linalg.norm(V-h,axis=1)<(.16 if a[:5] in('wingB','shinL','shinR','footL','footR','toesL','toesR') else .22))
for s in 'LR': 
    for k in range(4): fixed&=~(np.linalg.norm(V-bones[B[f'fin{k}b{s}']][2],axis=1)<.16)
    fixed&=~(np.linalg.norm(V-np.array(W[s]['wr']),axis=1)<.18)
print('seeds',int(fixed.sum()),'of',n,{b[0]:int((fixed&(best==k)).sum()) for k,b in enumerate(bones)})
wt=1/np.maximum(ln,1e-4); Lp=coo_matrix((wt,(i,j)),shape=(n,n)).tocsr(); Lp=diags(np.asarray(Lp.sum(1)).ravel())-Lp; fr=np.where(~fixed)[0]; fx=np.where(fixed)[0]
Y=np.zeros((n,m)); Y[fx,best[fx]]=1; lu=splu(Lp[fr][:,fr].tocsc()); Y[fr]=lu.solve(-(Lp[fr][:,fx]@Y[fx])); Y=np.clip(Y,0,1)
# four bones at most per point
o=np.argsort(-Y,1)[:,4:]; np.put_along_axis(Y,o,0,1); Y/=Y.sum(1,keepdims=True)
np.savez('skin.npz',Y=Y,names=np.array([b[0] for b in bones]),parents=np.array([b[1] or '' for b in bones]),H=np.array([b[2] for b in bones]),T=np.array([b[3] for b in bones])); print(round(time.time()-t0),'s')

# ---- the gliding pose: every bone gets a direction to point in and a side to turn there
H,T,PA,N_=[b[2] for b in bones],[b[3] for b in bones],[b[1] for b in bones],[b[0] for b in bones]
def fr3(d,sd): d=u(d); x=u(np.asarray(sd,float)-d*np.dot(sd,d)); return np.stack([d,x,np.cross(d,x)],1)
R3={}; pos={}
def put(a,d,sd0,sd1):                                        # rest frame -> goal frame
    k=B[a]; p=PA[k]; R3[a]=fr3(d,sd1)@fr3(T[k]-H[k],sd0).T; pos[a]=pos[p]+R3[p]@(H[k]-H[B[p]]) if p else np.array(H[k])
X=np.array([1.,0,0])
# The neck is not bent at joints but along its whole length: every place on it has its own angle, and the skin round it turns with that place.
from scipy.interpolate import PchipInterpolator as Pc
def turn(a): c,s_=np.cos(a),np.sin(a); return np.stack([np.stack([c*0+1,c*0,c*0],-1),np.stack([c*0,c,-s_],-1),np.stack([c*0,s_,c],-1)],-2)
Lk=np.r_[0,np.cumsum(np.linalg.norm(np.diff(NK,axis=0),axis=1))]; Lk/=Lk[-1]; mid=lambda q: np.stack([Pc(Lk,NK[:,a])(q) for a in range(3)],-1)
def neck():
    global TH,CN,SS
    chest=np.arctan2(R3['chest'][2,1],R3['chest'][1,1]); D_=np.radians
    TH=Pc([-.25,0,.2,.42,.64,.84,1,1.25],[chest,chest,D_(56),D_(58),D_(53),D_(36),D_(6),D_(6)]) if chest>0 else None; assert TH is not None,chest
    g_=np.linspace(0,1,401); c0=mid(g_); st=np.diff(c0,axis=0); go=np.einsum('kab,kb->ka',turn(TH((g_[1:]+g_[:-1])/2)),st); base=pos['chest']+R3['chest']@(NK[0]-H[B['chest']]); CN=np.stack([Pc(g_,(base+np.r_[np.zeros((1,3)),np.cumsum(go,0)])[:,a])(g_) for a in range(3)],-1); SS=g_
    for k in range(5): q=(Lk[k]+Lk[k+1])/2; R3[f'neck{k+1}']=turn(np.array(float(TH(q)))); pos[f'neck{k+1}']=np.array([np.interp(Lk[k],SS,CN[:,a]) for a in range(3)])
    R3['head']=turn(np.array(float(TH(1.1)))); pos['head']=CN[-1].copy()
put('hips',(0,-1,.12),X,X); put('chest',(0,-1,.16),X,X); neck()
for k in range(8): put(f'tail{k+1}',(0,1,(-.10,-.12,-.10,-.06,0,.05,.08,.10)[k]),X if k<4 else (T[B[f'tail{k+1}']]-H[B[f'tail{k+1}']])@np.array([[0,-1,0],[1,0,0],[0,0,1]]),X)
for s,sg in (('L',1),('R',-1)):
    w=W[s]; tr=np.array([-.0*sg,.75,-.65])
    put('wingA'+s,(sg*.80,.42,.20),(0,.7,-.7),(0,1,-.1)); put('wingB'+s,(sg*.93,-.36,.06),(0,1,0),(0,1,0))
    ang=[8,34,62,98]                                          # how far each finger points back, from straight out
    for k in range(4):
        an=np.radians(ang[k]); d=np.array([sg*np.cos(an),np.sin(an),(-.02,-.04,-.07,-.10)[k]]); d2=np.array([sg*np.cos(an+.12),np.sin(an+.12),-.10-.02*k])
        out=np.array([sg,0,0.]); a0=T[B[f'fin{k}a{s}']]-H[B[f'fin{k}a{s}']]
        put(f'fin{k}a{s}',d,out+np.array([0,-.35*(k-1.5)*-1*0,0]),(0,0,1)); put(f'fin{k}b{s}',d2,out,(0,0,1))
    put('thigh'+s,(sg*.20,.80,-.45),X,X); put('shin'+s,(sg*.05,.96,.12),X,X); put('foot'+s,(sg*.03,.98,-.22),X,X); put('toes'+s,(0,.98,-.30),X,X)
# where along the neck is every point? Close to the middle line it is measured; spikes take the place of the skin they grow from, the skull is the end
KN=[B['chest']]+[B[f'neck{k+1}'] for k in range(5)]+[B['head']]; gq=np.linspace(0,1,201); cq=mid(gq); dq=np.linalg.norm(V[:,None,1:]-cq[None,:,1:],axis=2); s0=gq[dq.argmin(1)]; off=np.hypot(dq.min(1),V[:,0])
skull=((V[:,1]<-2.16)&(V[:,2]>4.02))|((V[:,1]<-1.95)&(V[:,2]>4.62)); low=V[:,2]<3.22; col=(off<.345)&~skull&~low&(s0>.02)&(s0<.98); own=Y[:,KN].sum(1); far=own<.02
val=np.where(skull,1.12,np.where(low|far,-.12,s0)); fx=np.where(skull|low|far|col)[0]; fr=np.setdiff1d(np.arange(n),fx); along=val.copy(); along[fr]=splu(Lp[fr][:,fr].tocsc()).solve(-(Lp[fr][:,fx]@val[fx]))
for _ in range(14): along=np.where(skull|low,along,.35*along+.65*(avg@along))
print('NECK',int(col.sum()),'measured',int(len(fr)),'solved; spread',np.percentile(along[col],[2,50,98]).round(2))
at=np.array([-.12]+[(Lk[k]+Lk[k+1])/2 for k in range(5)]+[1.08]); Y[:,KN]=0
for q in range(7): Y[:,KN[q]]=own*np.interp(along,at,np.eye(7)[q])
Q=np.zeros_like(V); Yn=np.zeros_like(V)
for k,a in enumerate(N_):
    if k in KN: continue
    Q+=Y[:,k:k+1]*((V-H[k])@R3[a].T+pos[a]); Yn+=Y[:,k:k+1]*(NV@R3[a].T)
sc=np.clip(along,0,1); Rn=turn(TH(np.clip(along,-.2,1.2))); C1=np.stack([np.interp(sc,SS,CN[:,a]) for a in range(3)],-1); Q+=own[:,None]*(C1+np.einsum('kab,kb->ka',Rn,V-mid(sc))); Yn+=own[:,None]*np.einsum('kab,kb->ka',Rn,NV)
H2=np.array([pos[a] for a in N_]); T2=np.array([pos[a]+R3[a]@(T[k]-H[k]) for k,a in enumerate(N_)])
np.savez('fly.npz',Q=Q,H=H2,T=T2,Y=Y,names=np.array(N_),parents=np.array([p or '' for p in PA])); print('FLY',Q.min(0).round(2),Q.max(0).round(2))
