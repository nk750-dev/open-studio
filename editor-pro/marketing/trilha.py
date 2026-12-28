# ============================================================
# marketing/trilha.py — Trilha sonora ORIGINAL do vídeo de marketing
# Sintetizada do zero (bumbo, palmas, chimbal, baixo, acordes e arpejo).
# Sem samples de ninguém = sem problema de direitos autorais.
#   python3 trilha.py public/trilha.wav
# ============================================================
import sys
import wave
import numpy as np

SR = 44100
BPM = 112
BATIDA = 60 / BPM            # duração de uma batida (s)
COMPASSO = BATIDA * 4
DURACAO = float(sys.argv[2]) if len(sys.argv) > 2 else 32.5  # segundos (2º argumento opcional)
N = int(SR * DURACAO)
rng = np.random.default_rng(7)

esq = np.zeros(N)
dir_ = np.zeros(N)


def por(sinal, inicio, ganho=1.0, pan=0.0):
    """Coloca um som na mistura a partir de 'inicio' (s). pan: -1 esquerda, 1 direita."""
    i = int(inicio * SR)
    if i >= N:
        return
    s = sinal[: N - i] * ganho
    esq[i:i + len(s)] += s * (1 - max(0, pan))
    dir_[i:i + len(s)] += s * (1 + min(0, pan))


def envelope(n, ataque=0.005, queda=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(ataque, 1e-4)) * np.exp(-t / queda)


def bumbo():
    t = np.arange(int(0.45 * SR)) / SR
    freq = 45 + 110 * np.exp(-t * 28)
    fase = 2 * np.pi * np.cumsum(freq) / SR
    return np.sin(fase) * np.exp(-t * 7) * 0.9


def palma():
    n = int(0.25 * SR)
    ruido = rng.standard_normal(n)
    ruido = np.diff(ruido, prepend=0)  # tira o grave (som mais "estalado")
    return ruido * envelope(n, 0.001, 0.07) * 0.35


def chimbal(aberto=False):
    n = int((0.18 if aberto else 0.05) * SR)
    ruido = np.diff(np.diff(rng.standard_normal(n), prepend=0), prepend=0)
    return ruido * envelope(n, 0.0005, 0.06 if aberto else 0.015) * 0.12


def nota(f, dur, forma='serra', brilho=0.5, ataque=0.01, queda=0.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if forma == 'serra':
        s = sum(np.sin(2 * np.pi * f * k * t) / k * (brilho ** (k - 1)) for k in range(1, 9))
    elif forma == 'pad':  # 3 serras levemente desafinadas = som "largo"
        s = sum(sum(np.sin(2 * np.pi * f * d * k * t) / k * (0.55 ** (k - 1)) for k in range(1, 6)) for d in (0.996, 1.0, 1.004)) / 3
    else:  # pluck
        s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return s * envelope(n, ataque, queda)


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


# Progressão: Lá menor – Fá – Dó – Sol (clássica, alegre e um pouco emocional)
ACORDES = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
compassos = int(np.ceil(DURACAO / COMPASSO))

for c in range(compassos):
    t0 = c * COMPASSO
    raiz, acorde = ACORDES[c % 4]
    intro = c < 2          # 2 compassos só com acordes e chimbal
    final = c >= compassos - 1
    # Acordes (pad)
    for m in acorde:
        por(nota(hz(m), COMPASSO, 'pad', ataque=0.25, queda=3.0), t0, 0.09, pan=(m % 3 - 1) * 0.4)
    # Bateria
    for b in range(4):
        tb = t0 + b * BATIDA
        if not intro and not final:
            por(bumbo(), tb, 0.95)
            if b in (1, 3):
                por(palma(), tb, 1.0)
        for meio in (0, 0.5):
            por(chimbal(aberto=(meio == 0.5 and b == 3)), tb + meio * BATIDA, 1.0, pan=0.3)
    # Baixo em colcheias (pulsando com o bumbo)
    if not intro:
        for k in range(8):
            oit = 12 if k in (3, 7) else 0
            por(nota(hz(raiz - 24 + oit), BATIDA / 2 * 0.95, 'serra', brilho=0.35, ataque=0.005, queda=0.18), t0 + k * BATIDA / 2, 0.22)
    # Arpejo brilhante na segunda metade
    if c >= 6 and not final:
        seq = [acorde[0] + 12, acorde[1] + 12, acorde[2] + 12, acorde[1] + 24]
        for k in range(8):
            por(nota(hz(seq[k % 4]), 0.4, 'pluck', ataque=0.002, queda=0.12), t0 + k * BATIDA / 2, 0.08, pan=0.5 if k % 2 else -0.5)

# Final: acorde longo de Lá menor que vai sumindo
for m in (57, 60, 64, 69):
    por(nota(hz(m), 3.0, 'pad', ataque=0.02, queda=1.2), (compassos - 1) * COMPASSO, 0.12)

# Mixagem: fade de entrada/saída e normalização em −1 dB
mix = np.stack([esq, dir_], axis=1)
fade = np.ones(N)
fade[: int(0.3 * SR)] = np.linspace(0, 1, int(0.3 * SR))
fade[-int(1.5 * SR):] = np.linspace(1, 0, int(1.5 * SR))
mix *= fade[:, None]
mix = np.tanh(mix * 1.2)  # leve saturação = som mais "cheio"
mix /= np.max(np.abs(mix)) / 0.89

with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'trilha.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('Trilha pronta:', DURACAO, 's')
