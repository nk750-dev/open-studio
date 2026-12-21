# Gera a narração (Kokoro, voz PT-BR), a legenda .srt e a linha do tempo das cenas
import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
ARQ = sys.argv[1] if len(sys.argv) > 1 else 'roteiros.json'
SAIDA = sys.argv[2] if len(sys.argv) > 2 else 'brutos'
R = json.load(open(ARQ))
k = Kokoro("modelos/kokoro-v1.0.onnx", "modelos/voices-v1.0.bin")
SR = 24000
def aparar(a, lim=0.012):
    idx = np.where(np.abs(a) > lim)[0]
    if not len(idx): return a
    return a[max(0, idx[0]-int(.03*SR)): idx[-1]+int(.06*SR)]
def ts(s):
    h=int(s//3600); m=int(s%3600//60); sec=s%60
    return f"{h:02}:{m:02}:{int(sec):02},{int(round((sec%1)*1000))%1000:03}"
import os; os.makedirs(SAIDA, exist_ok=True)
for v in R['videos']:
    nome = v['arquivo']; partes=[np.zeros(int(.35*SR), dtype=np.float32)]; t=.35
    cues=[]; cenas=[]
    for bi,b in enumerate(v['blocos']):
        ini_b = t
        for fi,(fala,texto) in enumerate(b['falas']):
            a,_ = k.create(fala, voice=R['voz'], speed=R['velocidade'], lang='pt-br')
            a = aparar(a.astype(np.float32))
            cues.append((t+.03, t+len(a)/SR-.04, texto)); partes.append(a); t += len(a)/SR
            p = .28 if fi < len(b['falas'])-1 else b.get('pausaDepois', .5)
            partes.append(np.zeros(int(p*SR), dtype=np.float32)); t += p
        cenas.append({**{k: v for k, v in b.items() if k not in ('falas', 'pausaDepois')}, 'inicio': ini_b, 'fim': t})
    partes.append(np.zeros(int(.6*SR), dtype=np.float32)); t+=.6; cenas[-1]['fim']=t
    audio = np.concatenate(partes)
    audio = audio/ max(1e-6, np.abs(audio).max()) * .89
    sf.write(f'{SAIDA}/{nome}.wav', audio, SR)
    with open(f'{SAIDA}/{nome}.srt','w') as f:
        for i,(a,b,tx) in enumerate(cues,1): f.write(f"{i}\n{ts(a)} --> {ts(b)}\n{tx}\n\n")
    json.dump({'duracao': t, 'cenas': cenas}, open(f'{SAIDA}/{nome}.json','w'), ensure_ascii=False)
    print(f"{t:6.1f}s  {len(cues)} frases  {nome}")
