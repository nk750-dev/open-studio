# Trilha original "Abismo" — ambiente sombrio para vídeos de espaço (sem direitos autorais)
import numpy as np, soundfile as sf
SR=48000; DUR=180; t=np.arange(int(SR*DUR))/SR
def nota(m): return 440*2**((m-69)/12)
rng=np.random.default_rng(3)
def pad(freqs, ini, dur):
    n=int(dur*SR); tt=np.arange(n)/SR; s=np.zeros(n)
    for f in freqs:
        for d in (-0.12,0,0.11):  # 3 osciladores levemente desafinados = som "largo"
            fase=rng.random()*6.28
            w=2*np.pi*f*(1+d/100)*tt+fase
            s+= np.sin(w)+.35*np.sin(2*w)+.12*np.sin(3*w)
    env=np.minimum(1, tt/3.5)*np.minimum(1,(dur-tt)/3.5)
    return ini, s*env/len(freqs)/3
L=np.zeros_like(t); Rr=np.zeros_like(t)
# progressão Lá menor: Am - F - C - Em (8 s cada, com sobreposição)
acordes=[[45,57,60,64],[41,53,57,60],[48,55,60,64],[40,52,55,59]]
pos=0; i=0
while pos<DUR:
    ini,s=pad([nota(m) for m in acordes[i%4]], pos, min(10, DUR-pos))
    a=int(ini*SR); pan=.5+.2*np.sin(i)
    L[a:a+len(s)]+=s*(1-pan)*1.4; Rr[a:a+len(s)]+=s*pan*1.4
    pos+=8; i+=1
# drone grave contínuo (Lá 55 Hz) pulsando devagar
drone=(np.sin(2*np.pi*55*t)+.5*np.sin(2*np.pi*82.5*t))*(.55+.45*np.sin(2*np.pi*t/16))*.35
L+=drone; Rr+=drone
# sininhos distantes (pentatônica) de vez em quando
penta=[69,72,74,76,79,81,84]
for k in range(70):
    ini=rng.uniform(2,DUR-6); f=nota(rng.choice(penta)); n=int(5*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*f*tt)*np.exp(-tt*1.1)*.10 + np.sin(2*np.pi*2.01*f*tt)*np.exp(-tt*2.2)*.03
    a=int(ini*SR); p=rng.random(); L[a:a+n]+=s*(1-p); Rr[a:a+n]+=s*p
# filtro passa-baixa suave (deixa o som "escuro") — 1 polo
def lp(x,fc):
    a=np.exp(-2*np.pi*fc/SR); y=np.empty_like(x); acc=0.0
    from scipy.signal import lfilter
    return lfilter([1-a],[1,-a],x)
try:
    L=lp(L,1800); Rr=lp(Rr,1800)
except Exception as e: print('sem scipy', e)
fade=np.minimum(1,np.minimum(t/4,(DUR-t)/6)); L*=fade; Rr*=fade
m=max(np.abs(L).max(),np.abs(Rr).max()); st=np.stack([L,Rr],1)/m*.8
sf.write('trilha-bruta.wav', st.astype(np.float32), SR)
print('ok')
