import sys
import wave
import numpy as np

SR = 44100
BPM = 120
B = 60 / BPM
DUR = 20.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
L = np.zeros(N + SR * 2)
R = np.zeros(N + SR * 2)


def por(s, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    j = min(len(L), i + len(s))
    L[i:j] += s[: j - i] * g * (1 - max(0, pan))
    R[i:j] += s[: j - i] * g * (1 + min(0, pan))


def tempo(d):
    return np.arange(int(d * SR)) / SR


def filtro(x, corte, tipo='baixa'):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    r = 1 / (1 + (f / corte) ** 4)
    return np.fft.irfft(X * (r if tipo == 'baixa' else 1 - r), len(x))


def bumbo():
    t = tempo(0.34)
    return np.sin(2 * np.pi * (46 * t + 26 * (1 - np.exp(-t * 34)) / 6)) * np.exp(-t * 9) + rng.normal(0, 0.25, len(t)) * np.exp(-t * 260)


def palma():
    t = tempo(0.22)
    e = sum(np.exp(-np.maximum(0, t - a) * 60) * (t >= a) for a in (0, 0.011, 0.023))
    return filtro(rng.normal(0, 1, len(t)) * e, 1100, 'alta') * 0.34


def chimbal(d=0.05):
    t = tempo(d * 3)
    return filtro(rng.normal(0, 1, len(t)) * np.exp(-t / d * 2.4), 7200, 'alta') * 0.3


def baixo(m, d):
    t = tempo(d)
    f = 440 * 2 ** ((m - 69) / 12)
    s = np.tanh(2.4 * (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) + 0.18 * np.sin(6 * np.pi * f * t)))
    return s * np.minimum(1, t * 200) * np.exp(-t * 3.2)


def toque(notas, d=0.32):
    t = tempo(d)
    s = sum(np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * t + 1.8 * np.sin(2 * np.pi * 880 * 2 ** ((m - 69) / 12) * t) * np.exp(-t * 16)) for m in notas)
    return s / len(notas) * np.exp(-t * 11) * np.minimum(1, t * 400)


def vento(d, sobe=True):
    t = tempo(d)
    k = t / d
    r = rng.normal(0, 1, len(t))
    s = filtro(r, 900, 'alta') * k + filtro(r, 900) * (1 - k) if sobe else filtro(r, 900) * k + filtro(r, 2400, 'alta') * (1 - k)
    return s * (k ** 2.2 if sobe else (1 - k) ** 2) * 0.32


def impacto():
    t = tempo(0.9)
    return np.sin(2 * np.pi * (34 * t + 70 * (1 - np.exp(-t * 12)) / 12)) * np.exp(-t * 4.2) + filtro(rng.normal(0, 1, len(t)), 1800) * np.exp(-t * 13) * 0.5


def clique(f=1900):
    t = tempo(0.05)
    return (np.sin(2 * np.pi * f * t) + 0.4 * rng.normal(0, 1, len(t))) * np.exp(-t * 120)


def mola(f):
    t = tempo(0.16)
    return np.sin(2 * np.pi * f * t * (1 + 0.9 * t / 0.16)) * np.exp(-t * 22)


PROG = [(33, (57, 60, 64, 67)), (29, (57, 60, 65, 69)), (36, (55, 60, 64, 67)), (31, (55, 59, 62, 67))]
RITMO = (0, 0.75, 1.5, 2.5, 3.25)
INICIO, FIM = 6, 36

for b in range(0, INICIO):
    por(bumbo(), b * B, 0.5 if b < 4 else 0.62)
    for m in (0.5,):
        por(chimbal(), (b + m) * B, 0.7, 0.3)
por(vento(1.5), 1.5, 1.1)

for b in range(INICIO, FIM):
    t = b * B
    c = (b - INICIO) // 4
    raiz, acorde = PROG[c % 4]
    k = (b - INICIO) % 4
    por(bumbo(), t, 1.0)
    if k in (1, 3):
        por(palma(), t, 1.0)
    for q in range(4):
        por(chimbal(0.035 if q != 2 else 0.1), t + q * B / 4, 0.75 if q == 2 else 0.4, 0.35 if q % 2 else -0.25)
    for q, o in ((0.5, 0), (0.75, 12)):
        por(baixo(raiz + o, B * 0.42), t + q * B, 0.42)
    for r in RITMO:
        if int(r) == k:
            por(toque(acorde), t + (r - k) * B, 0.34, 0.25 if k % 2 else -0.25)

for b in (20, 23, 26):
    por(vento(0.25), b * B - 0.25, 0.7)
for b in (6, 20, 23, 27, 30, 33, 36):
    por(impacto(), b * B, 0.5)
for b in range(7, 36):
    por(vento(0.12), b * B - 0.12, 0.28, -0.4 if b % 2 else 0.4)
for i in range(9):
    por(mola(520 + 70 * i), 23 * B + i * B / 3, 0.24, (i % 3 - 1) * 0.4)
for i, f in enumerate((620, 700, 560, 760, 660)):
    por(mola(f), 0.34 + i * 0.27, 0.2, (i - 2) * 0.25)
por(clique(), 58 / 30, 0.5)
por(clique(1500), 82 / 30, 0.6)
por(toque((57, 64, 69, 72, 76), 2.4) * 1.0, FIM * B, 0.6)
for i, m in enumerate((69, 72, 76, 81)):
    por(toque((m,), 0.5), (FIM + 0.5 * i) * B, 0.24, 0.3 * (-1) ** i)
por(vento(0.6), DUR - 0.6, 0.9)

mix = np.stack([L[:N], R[:N]], 1)
mix = np.tanh(mix * 1.15)
mix *= 0.89 / np.max(np.abs(mix))
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', DUR)
