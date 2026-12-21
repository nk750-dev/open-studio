# Trilha original "Pulso" — eletrônica leve e animada para anúncios (sem direitos autorais)
import numpy as np, soundfile as sf
from scipy.signal import lfilter
SR=48000; BPM=112; beat=60/BPM; DUR=64; n=int(SR*DUR); L=np.zeros(n); R=np.zeros(n)
def nota(m): return 440*2**((m-69)/12)
def add(sig, t0, pan=.5, g=1.0):
    a=int(t0*SR); b=min(n,a+len(sig)); s=sig[:b-a]*g; L[a:b]+=s*(1-pan); R[a:b]+=s*pan
tt=lambda d: np.arange(int(d*SR))/SR
# bumbo
k=tt(.35); kick=np.sin(2*np.pi*(45+90*np.exp(-k*28))*k)*np.exp(-k*9)
# chimbal (ruído filtrado)
rng=np.random.default_rng(1); h=tt(.06); hat=lfilter([1,-1],[1],rng.standard_normal(len(h)))*np.exp(-h*60)*.18
# progressão C - G - Am - F (2 compassos cada)
prog=[[48,55,60,64],[43,55,59,62],[45,57,60,64],[41,53,57,60]]
nb=int(DUR/beat)
for i in range(nb):
    t0=i*beat; comp=(i//8)%4
    if i>=8 or True: add(kick, t0, .5, .9 if i>=4 else .0)
    for h8 in (0,.5): add(hat, t0+h8*beat, .65, 1 if i>=4 else .4)
    # baixo em colcheias
    f=nota(prog[comp][0]-12); d=tt(beat*.45); add(np.sin(2*np.pi*f*d)*np.exp(-d*5)*.5 + np.sin(2*np.pi*2*f*d)*np.exp(-d*8)*.15, t0+.5*beat, .5)
    # arpejo
    m=prog[comp][1+(i%3)]+12; d=tt(beat*.5); add((np.sin(2*np.pi*nota(m)*d)+.3*np.sin(2*np.pi*nota(m)*2*d))*np.exp(-d*7)*.12, t0, .3+.4*(i%2))
for c in range(int(DUR/(beat*8))+1):
    t0=c*beat*8; d=tt(beat*8); env=np.minimum(1,d/.8)*np.minimum(1,(beat*8-d)/.8)
    pad=sum(np.sin(2*np.pi*nota(m)*(1+dt)*d) for m in prog[c%4] for dt in (-.002,.002))*env*.05
    add(pad, t0, .5)
fade=np.minimum(1,np.minimum(np.arange(n)/SR/1.5,(DUR-np.arange(n)/SR)/3))
st=np.stack([L*fade,R*fade],1); st=st/np.abs(st).max()*.85
sf.write('pulso-bruta.wav', st.astype(np.float32), SR); print('ok')
