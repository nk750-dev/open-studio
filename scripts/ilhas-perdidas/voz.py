# ============================================================
# voz.py — Dublagem grátis com o Kokoro + envelope para a boca mexer
# Uso: python3 voz.py epNN.json  -> epNN_voz.wav, epNN_env.json, epNN.srt
# Cada personagem tem voz própria (voz base do Kokoro + mudança de tom).
# ============================================================
import json, sys, subprocess, os, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M = __import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'storage', 'modelos', 'kokoro', '')
VOZES = {  # voz base, velocidade, tom (1.0 = original), formante preservado?
  'kiko':   ('pm_alex', 1.12, 1.42, False),
  'mel':    ('pf_dora', 1.10, 1.22, False),
  'sombra': ('pm_santa', 0.95, 0.84, True),
}
SR, FPS, DUR = 24000, 30, 15.0

def tom(audio, fator, formante, tmp):
    sf.write(tmp + '_a.wav', audio, SR)
    f = f"rubberband=pitch={fator}" + (":formant=preserved" if formante else "")
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp + '_a.wav', '-af', f, '-ar', str(SR), tmp + '_b.wav'], check=True)
    a, _ = sf.read(tmp + '_b.wav'); return a.astype(np.float32)

def aparar(a, lim=0.01):
    i = np.where(np.abs(a) > lim)[0]
    return a if not len(i) else a[max(0, i[0] - 240): i[-1] + 600]

def srt_t(s):
    ms = int(round(s * 1000)); return f'{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}'

def main(caminho):
    info = json.load(open(caminho)); base = caminho[:-5]
    k = Kokoro(M + 'kokoro-v1.0.onnx', M + 'voices-v1.0.bin')
    N = int(DUR * SR); mix = np.zeros(N, np.float32)
    env = {q: np.zeros(int(DUR * FPS)) for q in VOZES}
    srt, avisos = [], []
    falas = info['falas']
    for n, (t0, quem, texto) in enumerate(falas):
        v, vel, fator, form = VOZES[quem]
        a, _ = k.create(texto, voice=v, speed=vel, lang='pt-br')
        a = aparar(a.astype(np.float32)); a = tom(a, fator, form, base + '_tmp')
        if quem == 'sombra':  # eco grave e misterioso
            eco = np.zeros(len(a) + int(0.18 * SR), np.float32); eco[:len(a)] += a; eco[int(0.18 * SR):] += a * 0.35; a = eco
        a = a / (np.abs(a).max() + 1e-6) * 0.8
        dur = len(a) / SR
        prox = falas[n + 1][0] if n + 1 < len(falas) else DUR
        if t0 + dur > prox + 0.15: avisos.append(f'fala {n + 1} ({quem}) dura {dur:.2f}s e invade a próxima em {t0 + dur - prox:.2f}s')
        i = int(t0 * SR); j = min(N, i + len(a)); mix[i:j] += a[:j - i]
        # envelope (RMS por quadro) -> abertura da boca 0..1
        for f in range(int(t0 * FPS), min(int(DUR * FPS), int((t0 + dur) * FPS) + 1)):
            s0 = int((f / FPS - t0) * SR); s1 = s0 + SR // FPS
            if s1 <= 0 or s0 >= len(a): continue
            rms = float(np.sqrt(np.mean(a[max(0, s0):s1] ** 2)))
            env[quem][f] = max(env[quem][f], min(1.0, rms * 5.5))
        srt.append((t0, min(t0 + dur + 0.25, prox - 0.02), texto))
    # suaviza a boca (sem tremedeira)
    for q in env:
        e = env[q]; e2 = e.copy()
        for f in range(1, len(e)): e2[f] = max(e[f], e2[f - 1] * 0.55)
        env[q] = [round(float(x), 3) for x in e2]
    sf.write(base + '_voz.wav', mix, SR)
    json.dump(env, open(base + '_env.json', 'w'))
    with open(base + '.srt', 'w', encoding='utf-8') as f:
        for n, (a, b, txt) in enumerate(srt, 1): f.write(f'{n}\n{srt_t(a)} --> {srt_t(b)}\n{txt}\n\n')
    for x in avisos: print('AVISO', x)
    for p in ('_tmp_a.wav', '_tmp_b.wav'):
        if os.path.exists(base + p): os.remove(base + p)
    print('ok', base)

if __name__ == '__main__':
    for c in sys.argv[1:]: main(c)
