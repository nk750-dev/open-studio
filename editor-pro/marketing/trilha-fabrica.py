import json
import sys
import wave
import numpy as np

SR, B, DUR = 44100, 0.5, 26.0
N = int(SR * DUR)
rng = np.random.default_rng(23)
seco = np.zeros((N + SR * 3, 2))
ritmo = np.zeros((N + SR * 3, 2))
Q = 1 / 30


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
for b in range(52):
    t = b * B
    if b >= 6:
        por(ritmo, bumbo(), t, 0.95)
        por(ritmo, chiado(), t + B / 2, 0.8, 0.3)
        if b % 2:
            por(ritmo, estalo(), t, 1.0)
        for q in (0.25, 0.75):
            por(ritmo, chiado(0.02), t + q * B, 0.4, -0.3)
        for q in (0.5, 0.75):
            por(ritmo, grave(RAIZES[(b - 6) // 4 % 4] + (12 if q > 0.5 and b % 2 else 0)), t + q * B, 0.42)
    elif b in (0, 2, 4):
        por(ritmo, bumbo(), t, 0.5)
    for q in range(2):
        if (b * 2 + q) % 8 not in (3, 6):
            por(ritmo, marimba(MELODIA[(b * 2 + q) % 16]), t + q * B / 2, 0.16 if b < 6 else 0.24, 0.35 if q else -0.35)

for f in (90, 180, 360, 450, 570, 660, 769):
    por(seco, queda(), f * Q - 0.31, 0.95)
    por(seco, pancada(), (f + 9) * Q, 0.5)
for i, f in enumerate((8, 28, 48)):
    por(seco, pancada(), f * Q, 0.55)
    for n in range(7):
        por(seco, madeira(520 + 95 * n + 60 * i), (f + 2 + n * 2) * Q, 0.3, (n - 3) * 0.12)
por(seco, pancada(), 68 * Q, 1.0)
for n in range(14):
    por(seco, madeira(300 + rng.integers(0, 500)), (72 + n * 1.3) * Q, 0.3, rng.uniform(-0.6, 0.6))
for i in range(9):
    por(seco, mola(300 + 28 * i, 0.16), (110 + i * 5) * Q, 0.26, (-1) ** i * 0.3)
    por(seco, madeira(420 + 20 * i), (126 + i * 5) * Q, 0.22)
t = tempo(38 * Q)
por(seco, filtra(ruido(38 * Q), baixo=3200, alto=500) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * np.sin(np.pi * t / t[-1]) * 0.35, 202 * Q)
por(seco, sino(81), 241 * Q, 0.3)
for i in range(8):
    por(seco, filtra(ruido(0.07), alto=900) * np.exp(-tempo(0.07) * 50), (289 + i * 5) * Q, 0.3, (i % 3 - 1) * 0.5)
    por(seco, marimba(72 + [0, 2, 4, 7, 9, 12, 14, 16][i]), (291 + i * 5) * Q, 0.34, (i % 3 - 1) * 0.5)
por(seco, sino(88), 335 * Q, 0.34)
t = tempo(36 * Q)
por(seco, filtra(ruido(36 * Q), baixo=2500, alto=300) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 15 * t))) * np.sin(np.pi * t / t[-1]) * 0.28, 384 * Q)
for i in range(3):
    por(seco, mola(620, 0.22, 1.6), (392 + i * 7) * Q, 0.42, (-0.5, 0.5, 0)[i])
por(seco, sino(84), 424 * Q, 0.36)
for i in range(4):
    f = 484 + i * 15
    por(seco, mola(260 + 40 * i, 0.3, 1.3), f * Q, 0.36)
    por(seco, sino((76, 79, 83, 88)[i], 0.8), (f + 14) * Q, 0.34, (-0.6, -0.2, 0.2, 0.6)[i])
for f in (579, 624):
    por(seco, madeira(260), f * Q, 0.5)
for i, f in enumerate((680, 706, 730)):
    por(seco, pancada(), f * Q, 0.85)
    por(seco, mola(200, 0.34, 1.2), (f + 2) * Q, 0.36)
    for m in (69, 76, 81):
        por(seco, sino(m + (0, 3, 7)[i]), (f + 1) * Q, 0.14)

env = np.ones(len(ritmo))
for b in range(6, 52):
    i = int(b * B * SR)
    n = int(0.16 * SR)
    env[i:i + n] *= 0.62 + 0.38 * np.linspace(0, 1, n)
voz = np.zeros(N)
if len(sys.argv) > 2:
    for x in json.load(open(f'{sys.argv[2]}/falas.json')):
        with wave.open(f"{sys.argv[2]}/{x['i']}.wav") as w:
            a = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
        a = filtra(a, alto=90)
        a = a / np.abs(a).max()
        a = np.tanh(a * 2.2) / np.tanh(2.2)
        i = int(x['quadro'] * Q * SR)
        voz[i:i + len(a)] += a[:N - i]
jan = int(0.12 * SR)
presente = np.minimum(1, np.convolve(np.abs(voz), np.ones(jan) / jan, 'same') * 6)
abaixa = (1 - 0.62 * presente)[:, None]
fundo = (ritmo * env[:, None] * 0.85 + seco * 0.9)[:N]
mix = np.tanh(fundo * (0.55 * abaixa) + voz[:, None] * 0.62)
mix *= 0.89 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok')
