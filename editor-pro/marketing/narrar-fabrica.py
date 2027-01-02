import asyncio
import json
import os
import subprocess
import sys
import wave
import numpy as np
import edge_tts
from edge_tts.network import SSL_CTX

VOZ = os.environ.get('VOZ', 'pt-BR-ThalitaMultilingualNeural')
if os.environ.get('SSL_CERT_FILE'):
    SSL_CTX.load_verify_locations(os.environ['SSL_CERT_FILE'])
FALAS = [
    (5, 'Olha o que eu fiz com o Claude!'),
    (98, 'Você joga uma pasta inteira,'),
    (188, 'edita só um,'),
    (274, 'e ele repete em todos.'),
    (368, 'Apaga o GPS deles,'),
    (458, 'posta em quatro contas de uma vez,'),
    (578, 'tudo no navegador.'),
    (668, 'Comenta APP, que eu te mostro!'),
]
pasta = sys.argv[1]
os.makedirs(pasta, exist_ok=True)


async def falar(i, quadro, texto):
    tempos = []
    with open(f'{pasta}/{i}.mp3', 'wb') as f:
        async for p in edge_tts.Communicate(texto, VOZ, rate='+8%', boundary='WordBoundary').stream():
            if p['type'] == 'audio':
                f.write(p['data'])
            elif p['type'] == 'WordBoundary':
                tempos.append((p['text'], p['offset'] / 1e7))
    ini = tempos[0][1]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(max(0, ini - 0.03)), '-i', f'{pasta}/{i}.mp3', '-ar', '44100', '-ac', '1', f'{pasta}/{i}.wav'], check=True)
    return {'i': i, 'quadro': quadro, 'palavras': [[t, round(quadro + (s - ini) * 30)] for t, s in tempos]}


async def tudo():
    return await asyncio.gather(*(falar(i, q, t) for i, (q, t) in enumerate(FALAS)))

r = asyncio.run(tudo())
boca = np.zeros(780)
for x in r:
    with wave.open(f"{pasta}/{x['i']}.wav") as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    for q in range(len(a) // 1470):
        if x['quadro'] + q < 780:
            boca[x['quadro'] + q] = np.sqrt(np.mean(a[q * 1470:(q + 1) * 1470] ** 2))
    print(x['quadro'], '->', round(x['quadro'] + len(a) / 1470), x['palavras'])
boca = np.minimum(1, boca / np.percentile(boca[boca > 0.01], 85))
json.dump([round(float(v), 2) for v in boca], open('src/fabrica-boca.json', 'w'))
json.dump(r, open(f'{pasta}/falas.json', 'w'), ensure_ascii=False)
