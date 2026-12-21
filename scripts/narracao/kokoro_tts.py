# ============================================================
# kokoro_tts.py — Narração grátis com o Kokoro (roda no seu PC)
# O Open Studio chama este script. Ele recebe as falas (JSON pela entrada padrão),
# gera um .wav e devolve o horário de cada fala (JSON na saída padrão).
# Instalar uma vez:  pip install kokoro-onnx soundfile numpy
# Os arquivos da voz (~350 MB) são baixados sozinhos no primeiro uso.
# ============================================================
import json, os, sys, urllib.request

def baixar(url, destino):
    if os.path.exists(destino) and os.path.getsize(destino) > 1000:
        return
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = destino + '.parcial'
    print(f'baixando {os.path.basename(destino)}…', file=sys.stderr, flush=True)
    urllib.request.urlretrieve(url, tmp)
    os.replace(tmp, destino)

def main():
    pedido = json.load(sys.stdin)
    pasta = pedido['modelos']
    base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
    modelo, vozes = os.path.join(pasta, 'kokoro-v1.0.onnx'), os.path.join(pasta, 'voices-v1.0.bin')
    baixar(base + 'kokoro-v1.0.onnx', modelo)
    baixar(base + 'voices-v1.0.bin', vozes)

    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(modelo, vozes)
    SR = 24000

    def aparar(a, lim=0.012):  # tira o silêncio do começo e do fim de cada frase
        idx = np.where(np.abs(a) > lim)[0]
        return a if not len(idx) else a[max(0, idx[0] - int(.03 * SR)): idx[-1] + int(.06 * SR)]

    partes, falas, t = [np.zeros(int(.3 * SR), dtype=np.float32)], [], .3
    total = len(pedido['falas'])
    for i, f in enumerate(pedido['falas']):
        audio, _ = k.create(f.get('fala') or f['texto'], voice=pedido.get('voz', 'pm_alex'), speed=float(pedido.get('velocidade', 1.05)), lang=pedido.get('idioma', 'pt-br'))
        audio = aparar(audio.astype(np.float32))
        falas.append({'inicio': round(t + .03, 3), 'fim': round(t + len(audio) / SR - .04, 3), 'texto': f['texto']})
        partes.append(audio); t += len(audio) / SR
        pausa = float(f.get('pausa', .3))
        partes.append(np.zeros(int(pausa * SR), dtype=np.float32)); t += pausa
        print(f'progresso {int((i + 1) / total * 100)}', file=sys.stderr, flush=True)
    partes.append(np.zeros(int(.4 * SR), dtype=np.float32)); t += .4
    audio = np.concatenate(partes)
    audio = audio / max(1e-6, float(np.abs(audio).max())) * .89
    sf.write(pedido['saida'], audio, SR)
    print(json.dumps({'duracao': round(t, 3), 'falas': falas}))

if __name__ == '__main__':
    main()
