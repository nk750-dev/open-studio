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
SR, QUADRO = 44100, 1470
PAUSA = 0.13

TOMADAS = [
    ('+6%', '+5Hz', ['gancho'], 'Gente, olha|o que eu fiz|com o *Claude!'),
    ('+9%', '+0Hz', ['pasta', 'um', 'todos'],
     'Sabe aquela *pasta|cheia de vídeo?|Você joga ela|*inteirinha aqui,'
     '# aí edita só *um,|do seu jeito,'
     '# e ó,|ele repete|em *todos os outros!'),
    ('+10%', '+2Hz', ['gps', 'contas', 'navegador'],
     'Já apaga o *GPS,|o modelo do|*celular, tudo,'
     '# posta em|*quatro=4 *contas|de uma vez,'
     '# e roda direto|no seu *navegador.'),
    ('+5%', '+4Hz', ['final'], 'Quer ver|funcionando?|Comenta *APP|que eu te *mostro!'),
]


def abrir(texto):
    itens = []
    for bloco, parte in enumerate(texto.split('#')):
        for pagina, trecho in enumerate(parte.split('|')):
            for p in trecho.split():
                forte = p.startswith('*')
                dito, _, mostra = p.lstrip('*').partition('=')
                itens.append({'bloco': bloco, 'pagina': pagina, 'dito': dito, 'mostra': mostra or dito.strip(',.'), 'forte': forte})
    return itens


async def gravar(i, rate, pitch, texto):
    itens = abrir(texto)
    mp3, tempos = b'', []
    async for p in edge_tts.Communicate(' '.join(x['dito'] for x in itens), VOZ, rate=rate, pitch=pitch, boundary='WordBoundary').stream():
        if p['type'] == 'audio':
            mp3 += p['data']
        elif p['type'] == 'WordBoundary':
            tempos.append((p['text'], p['offset'] / 1e7, (p['offset'] + p['duration']) / 1e7))
    if len(tempos) != len(itens):
        raise SystemExit(f'A tomada {i} veio com {len(tempos)} palavras e o texto tem {len(itens)}: {tempos}')
    bruto = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-'], input=mp3, stdout=subprocess.PIPE, check=True).stdout
    return itens, tempos, np.frombuffer(bruto, '<i2') / 32768


def encurtar(a, tempos):
    passo = int(0.005 * SR)
    nivel = np.array([np.sqrt(np.mean(a[k:k + passo] ** 2)) for k in range(0, len(a) - passo, passo)])
    mudo = nivel < max(0.006, np.percentile(nivel, 90) * 0.045)
    cortes, k = [], 0
    while k < len(mudo):
        if not mudo[k]:
            k += 1
            continue
        fim = k
        while fim < len(mudo) and mudo[fim]:
            fim += 1
        dur = (fim - k) * 0.005
        if k == 0:
            cortes.append((0, max(0, fim - 4) * passo))
        elif fim >= len(mudo):
            cortes.append(((k + 12) * passo, len(a)))
        elif dur > PAUSA:
            meio, tira = (k + fim) / 2, (dur - PAUSA) / 0.005 / 2
            cortes.append((int((meio - tira) * passo), int((meio + tira) * passo)))
        k = fim
    saida, pos, rampa = np.zeros(0), 0, int(0.008 * SR)
    for ini, fim in cortes + [(len(a), len(a))]:
        peca = a[pos:ini].copy()
        n = min(rampa, len(peca) // 2)
        if n:
            peca[:n] *= np.linspace(0, 1, n)
            peca[-n:] *= np.linspace(1, 0, n)
        saida = np.concatenate([saida, peca])
        pos = fim
    ajusta = lambda s: s - sum(max(0, min(s * SR, f) - i) for i, f in cortes) / SR
    return saida, [(t, ajusta(i), ajusta(f)) for t, i, f in tempos]


async def tudo():
    return await asyncio.gather(*(gravar(i, r, p, t) for i, (r, p, _, t) in enumerate(TOMADAS)))

pasta = sys.argv[1]
os.makedirs(pasta, exist_ok=True)
voz, palavras, blocos = np.zeros(int(0.1 * SR)), [], []
for (_, _, nomes, _), (itens, tempos, a) in zip(TOMADAS, asyncio.run(tudo())):
    a, tempos = encurtar(a, tempos)
    base = len(voz) / SR
    for x, (_, ini, fim) in zip(itens, tempos):
        palavras.append({'cena': nomes[x['bloco']], 'pagina': x['pagina'], 'texto': x['mostra'], 'forte': x['forte'], 'ini': round((base + ini) * 30, 2), 'fim': round((base + fim) * 30, 2)})
    voz = np.concatenate([voz, a, np.zeros(int(0.07 * SR))])
with wave.open(f'{pasta}/voz.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(voz, -1, 1) * 32767).astype('<i2').tobytes())
nivel = np.array([np.sqrt(np.mean(voz[k:k + QUADRO] ** 2)) for k in range(0, len(voz) - QUADRO, QUADRO)])
boca = np.minimum(1, nivel / np.percentile(nivel[nivel > 0.01], 85))
json.dump({'palavras': palavras, 'boca': [round(float(v), 2) for v in boca]}, open('src/fabrica-voz.json', 'w'), ensure_ascii=False)
parado = np.diff(np.flatnonzero(np.concatenate([[1], np.repeat(nivel, 1) > 0.012, [1]])))
print(f'{len(voz) / SR:.1f} s de fala, maior pausa {parado.max() / 30:.2f} s')
for c in dict.fromkeys(p['cena'] for p in palavras):
    print(c, [(p['texto'], round(p['ini'])) for p in palavras if p['cena'] == c])
