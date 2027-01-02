import json
import subprocess
import sys
import wave
import numpy as np

VOZ = json.load(open('src/fabrica-voz.json'))
SR, B, DUR = 44100, 0.5, VOZ['total'] / 30
N = int(SR * DUR)
rng = np.random.default_rng(23)
seco = np.zeros((N + SR * 3, 2))
ritmo = np.zeros((N + SR * 3, 2))


def q(historia):
    return float(np.interp(historia, VOZ['tempo'], np.arange(len(VOZ['tempo'])))) / 30


def por(alvo, s, t, g=1.0, pan=0.0):
    i = max(0, int(round(t * SR)))
    n = min(len(alvo) - i, len(s))
    alvo[i:i + n, 0] += s[:n] * g * min(1, 1 - pan)
    alvo[i:i + n, 1] += s[:n] * g * min(1, 1 + pan)


def tempo(d):
    return np.arange(int(d * SR)) / SR


def filtra(x, baixo=None, alto=None):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    if baixo:
        X = X / (1 + (f / baixo) ** 6) ** 0.5
    if alto:
        X = X * ((f / alto) ** 3 / (1 + (f / alto) ** 6) ** 0.5)
    return np.fft.irfft(X, len(x))


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def ruido(d):
    return rng.normal(0, 1, int(d * SR))


def bumbo():
    t = tempo(0.3)
    return np.sin(2 * np.pi * (50 * t + 5.5 * (1 - np.exp(-t * 38)))) * np.exp(-t * 10)


def estalo():
    t = tempo(0.16)
    return filtra(ruido(0.16), alto=1500) * np.exp(-t * 34) * 0.3


def chiado(d=0.045):
    t = tempo(d * 2)
    return filtra(ruido(d * 2), alto=8000) * np.exp(-t / d * 3) * 0.32


def grave(m, d=0.3):
    t = tempo(d)
    return np.tanh(1.8 * np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(4 * np.pi * hz(m) * t)) * np.exp(-t * 5) * np.minimum(1, t * 300)


def marimba(m, d=0.5):
    t = tempo(d)
    f = hz(m)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 9) + 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 26)) * np.minimum(1, t * 900)


def madeira(f=900):
    t = tempo(0.09)
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.6 * t)) * np.exp(-t * 70) + filtra(ruido(0.09), alto=2500) * np.exp(-t * 160) * 0.5


def queda(d=0.62):
    t = tempo(d)
    k = t / d
    r = ruido(d)
    return (filtra(r, alto=2600) * (1 - k) + filtra(r, baixo=900, alto=120) * k) * np.sin(np.pi * k) ** 1.6 * 0.5


def pancada():
    t = tempo(0.7)
    return np.sin(2 * np.pi * (38 * t + 4.5 * (1 - np.exp(-t * 16)))) * np.exp(-t * 6) + filtra(ruido(0.7), baixo=1400) * np.exp(-t * 20) * 0.5


def mola(f=340, d=0.24, sobe=1.0):
    t = tempo(d)
    return np.sin(2 * np.pi * (f * t + sobe * f * 1.4 * t * t / d)) * np.exp(-t * 13) * np.minimum(1, t * 400)


def sino(m, d=1.1):
    t = tempo(d)
    return sum(a * np.sin(2 * np.pi * hz(m) * p * t) * np.exp(-t * q) for p, a, q in ((1, 1, 4), (2.01, 0.5, 6), (3.03, 0.25, 9))) * np.minimum(1, t * 900)


MELODIA = [69, 72, 76, 72, 74, 71, 67, 71, 72, 76, 79, 76, 74, 71, 67, 62]
RAIZES = [45, 43, 48, 43]
ABRE = int(np.ceil(q(90) / B))
TEMPOS = int(DUR / B) + 1
for b in range(TEMPOS):
    t = b * B
    if t >= DUR - 0.2:
        break
    if b >= ABRE:
        por(ritmo, bumbo(), t, 0.95)
        por(ritmo, chiado(), t + B / 2, 0.8, 0.3)
        if b % 2:
            por(ritmo, estalo(), t, 1.0)
        for k in (0.25, 0.75):
            por(ritmo, chiado(0.02), t + k * B, 0.4, -0.3)
        for k in (0.5, 0.75):
            por(ritmo, grave(RAIZES[(b - ABRE) // 4 % 4] + (12 if k > 0.5 and b % 2 else 0)), t + k * B, 0.42)
    elif b % 2 == 0:
        por(ritmo, bumbo(), t, 0.5)
    for k in range(2):
        if (b * 2 + k) % 8 not in (3, 6):
            por(ritmo, marimba(MELODIA[(b * 2 + k) % 16]), t + k * B / 2, 0.16 if b < ABRE else 0.24, 0.35 if k else -0.35)

for f in (90, 180, 360, 450, 570, 660, 769):
    por(seco, queda(), q(f) - 0.31, 0.9)
    por(seco, pancada(), q(f + 9), 0.5)
for i, f in enumerate((8, 28, 48)):
    por(seco, pancada(), q(f), 0.55)
    for n in range(7):
        por(seco, madeira(520 + 95 * n + 60 * i), q(f) + n / 15, 0.26, (n - 3) * 0.12)
por(seco, pancada(), q(68), 1.0)
for n in range(14):
    por(seco, madeira(300 + rng.integers(0, 500)), q(72 + n * 1.3), 0.3, rng.uniform(-0.6, 0.6))
for i in range(9):
    por(seco, mola(300 + 28 * i, 0.16), q(110 + i * 5), 0.24, (-1) ** i * 0.3)
    por(seco, madeira(420 + 20 * i), q(126 + i * 5), 0.22)


def faixa(a, b, s):
    d = q(b) - q(a)
    t = tempo(d)
    por(seco, s(d, t)[:len(t)] * np.sin(np.pi * t / t[-1]), q(a))


faixa(202, 240, lambda d, t: filtra(ruido(d), baixo=3200, alto=500) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * 0.35)
por(seco, sino(81), q(241), 0.3)
for i in range(8):
    por(seco, filtra(ruido(0.07), alto=900) * np.exp(-tempo(0.07) * 50), q(289 + i * 5), 0.3, (i % 3 - 1) * 0.5)
    por(seco, marimba(72 + [0, 2, 4, 7, 9, 12, 14, 16][i]), q(291 + i * 5), 0.32, (i % 3 - 1) * 0.5)
por(seco, sino(88), q(335), 0.32)
faixa(384, 432, lambda d, t: filtra(ruido(d), baixo=2500, alto=300) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 11 * t))) * 0.2)
for i, f in enumerate((391, 407, 419)):
    por(seco, mola(620, 0.22, 1.6), q(f), 0.4, (-0.5, 0.5, 0)[i])
por(seco, sino(84), q(432), 0.34)
for i in range(4):
    f = 484 + i * 15
    por(seco, mola(260 + 40 * i, 0.3, 1.3), q(f), 0.34)
    por(seco, sino((76, 79, 83, 88)[i], 0.8), q(f + 14), 0.32, (-0.6, -0.2, 0.2, 0.6)[i])
for i, f in enumerate((138, 251, 380, 394, 408, 420, 436, 472, 499, 514, 529, 546, 560, 594, 609, 624, 642, 744, 756)):
    por(seco, madeira(300 + 40 * (i % 4)), q(f), 0.34, 0.25 * (-1) ** i)
por(seco, mola(520, 0.4, -0.35), q(164), 0.34)
for i, f in enumerate((680, 706, 730)):
    por(seco, pancada(), q(f), 0.8)
    por(seco, mola(200, 0.34, 1.2), q(f + 2), 0.34)
    for m in (69, 76, 81):
        por(seco, sino(m + (0, 3, 7)[i]), q(f + 1), 0.13)

env = np.ones(len(ritmo))
for b in range(ABRE, TEMPOS):
    i = int(b * B * SR)
    n = int(0.16 * SR)
    env[i:i + n] *= 0.62 + 0.38 * np.linspace(0, 1, n)
voz = np.zeros(N)
if len(sys.argv) > 2:
    filtros = 'highpass=f=75,equalizer=f=190:t=q:w=1:g=2,equalizer=f=3400:t=q:w=1.2:g=1.5,deesser=i=0.35,acompressor=threshold=-20dB:ratio=2.6:attack=12:release=140:makeup=1.6,aecho=0.95:0.9:13|23|37:0.07|0.05|0.03'
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{sys.argv[2]}/voz.wav', '-af', filtros, '-f', 's16le', '-ar', str(SR), '-ac', '1', '-'], stdout=subprocess.PIPE, check=True).stdout, '<i2') / 32768
    voz[:len(a)] = a[:N] / np.abs(a).max()
jan = int(0.18 * SR)
presente = np.minimum(1, np.convolve(np.abs(voz), np.ones(jan) / jan, 'same') * 7)
fundo = np.tanh((ritmo * env[:, None] * 0.85 + seco * 0.9)[:N] * 0.6)
mix = fundo * (0.62 * (1 - 0.6 * presente))[:, None] + voz[:, None] * 0.82
mix *= 0.89 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok')
