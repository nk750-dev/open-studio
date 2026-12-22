# ============================================================
# mix2.py — Trilha + efeitos + vozes do episódio (15 s)
# Uso: python3 mix2.py saida/ep01.json -> saida/ep01_audio.wav
# Reaproveita a música e os efeitos sintetizados do audio.py (sem direitos de terceiros).
# ============================================================
import json, sys, wave, numpy as np, soundfile as sf
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'mundo-blokito'))
import audio as A  # musica(), sfx(), por()
SR = A.SR; DUR = 15.0; N = int(SR * DUR)

def main(caminho):
    info = json.load(open(caminho)); base = caminho[:-5]
    mus = np.zeros(N); fx = np.zeros(N)
    cortes = [0] + info['planos']
    climas = info.get('climas') or ['aventura', 'misterio', 'susto', 'misterio', 'susto', 'misterio']
    for i in range(len(cortes) - 1):
        a, b = cortes[i], cortes[i + 1]
        m = A.musica(climas[min(i, len(climas) - 1)], b - a + 0.3, i)
        m[:int(SR * 0.05)] *= np.linspace(0, 1, int(SR * 0.05)); m[-int(SR * 0.25):] *= np.linspace(1, 0, int(SR * 0.25))
        A.por(mus, m, a)
    for t, nome in info['sons']: A.por(fx, A.sfx(nome), t, 0.8)
    voz, sr = sf.read(base + '_voz.wav')
    voz = np.interp(np.arange(N) / SR, np.arange(len(voz)) / sr, voz)  # 24 kHz -> 44,1 kHz
    from scipy.ndimage import uniform_filter1d
    nivel = uniform_filter1d(np.abs(voz), int(SR * 0.25))
    mix = mus * (1 - 0.6 * np.clip(nivel * 5, 0, 1)) * 0.8 + fx * 0.75 + voz * 1.3
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.9
    sf.write(base + '_audio.wav', np.stack([mix, mix], 1), SR)
    print('ok', base + '_audio.wav')

if __name__ == '__main__':
    for c in sys.argv[1:]: main(c)
