# ============================================================
# audio.py — trilha, efeitos e "vozinhas" do Mundo Blokito
# Uso: python3 audio.py raw/ep01.json  -> raw/ep01.wav e raw/ep01.srt
# Tudo sintetizado aqui (sem bancos de som de terceiros = sem problema de direitos).
# ============================================================
import json, sys, wave
import numpy as np

SR = 44100
DUR = 60.0
N = int(SR * DUR)
rng = np.random.default_rng(7)

def t_(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, r=0.08, total=None):
    e = np.ones(n)
    na, nr = max(1, int(SR * a)), max(1, int(SR * r))
    e[:na] = np.linspace(0, 1, na)
    if nr < n: e[-nr:] *= np.linspace(1, 0, nr)
    return e
def nota(f): return 440.0 * 2 ** ((f - 69) / 12)
def quad(f, d, duty=0.5):
    t = t_(d); return np.where((t * f) % 1 < duty, 1.0, -1.0)
def tri(f, d):
    t = t_(d); return 2 * np.abs(2 * ((t * f) % 1) - 1) - 1
def sen(f, d):
    return np.sin(2 * np.pi * f * t_(d))
def ruido(d): return rng.uniform(-1, 1, int(SR * d))
def passa_baixa(x, k=0.1):
    # filtro simples de 1 polo (suaviza o som)
    from scipy.signal import lfilter
    return lfilter([k], [1, k - 1], x)
def varre(f0, f1, d, forma='sen'):
    t = t_(d); f = np.linspace(f0, f1, len(t)); fase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(fase) if forma == 'sen' else np.sign(np.sin(fase)) * 0.6
def por(buf, x, em, vol=1.0):
    i = int(em * SR)
    if i >= len(buf) or i + len(x) <= 0: return
    if i < 0: x = x[-i:]; i = 0
    j = min(len(buf), i + len(x)); buf[i:j] += x[: j - i] * vol

# ---------------- EFEITOS ----------------
def sfx(nome):
    if nome == 'clique': return quad(1800, 0.03) * env(int(SR * 0.03), 0.001, 0.02) * 0.5
    if nome == 'susto':
        d = 0.9; x = sum(quad(nota(n), d, 0.3) for n in (48, 51, 54, 57)) / 4
        return passa_baixa(x, 0.25) * env(len(x), 0.005, 0.7) * 1.1
    if nome == 'pulo': return varre(300, 900, 0.18, 'q') * env(int(SR * 0.18), 0.002, 0.08)
    if nome == 'lanterna': return np.concatenate([sfx('clique'), sen(120, 0.3) * env(int(SR * 0.3), 0.02, 0.2) * 0.2])
    if nome == 'toc': return passa_baixa(ruido(0.09), 0.08) * env(int(SR * 0.09), 0.001, 0.07) * 3
    if nome in ('porta', 'madeira', 'corda'):
        d = 0.7; t = t_(d); f = 180 + 60 * np.sin(t * 9) + (80 if nome == 'madeira' else 0)
        x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (rng.uniform(0.6, 1, len(t)))
        return passa_baixa(x, 0.15) * env(len(t), 0.05, 0.3) * 0.35
    if nome == 'pop': return varre(500, 1200, 0.08) * env(int(SR * 0.08), 0.001, 0.05) * 0.8
    if nome == 'boing':
        d = 0.45; t = t_(d); f = 220 + 160 * np.sin(t * 40) * np.exp(-t * 6)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.002, 0.2) * 0.7
    if nome == 'passos':
        b = np.zeros(int(SR * 1.2))
        for k in range(5): por(b, sfx('toc') * 0.5, k * 0.22)
        return b
    if nome in ('brilho', 'ideia', 'magico'):
        notas = [84, 88, 91, 96] if nome != 'ideia' else [88, 96]
        if nome == 'magico': notas = [72, 76, 79, 84, 88, 91, 96, 100]
        b = np.zeros(int(SR * 1.4))
        for k, n in enumerate(notas): por(b, sen(nota(n), 0.5) * env(int(SR * 0.5), 0.002, 0.45) * 0.35, k * 0.07)
        return b
    if nome == 'misterio':
        d = 2.2; x = sum(tri(nota(n) * np.linspace(1, 0.97, 1)[0], d) for n in (45, 48, 52)) / 3
        return x * env(len(x), 0.6, 1.0) * 0.5
    if nome == 'whoosh':
        d = 0.5; x = ruido(d); k = np.linspace(0.02, 0.4, len(x)) ** 1.5
        from scipy.signal import lfilter
        y = np.zeros_like(x); s = 0
        for i in range(len(x)): s += k[i] * (x[i] - s); y[i] = s
        return y * np.sin(np.linspace(0, np.pi, len(x))) * 1.6
    if nome in ('tremor', 'rolando', 'trovao'):
        d = {'tremor': 1.6, 'rolando': 1.8, 'trovao': 2.4}[nome]; x = passa_baixa(ruido(d), 0.02) * 8
        if nome == 'rolando': x *= 0.6 + 0.4 * np.sin(t_(d) * 30)
        return x * env(len(x), 0.01 if nome == 'trovao' else 0.2, d * 0.7)
    if nome in ('queda', 'tropeco'):
        return (sen(70, 0.3) + passa_baixa(ruido(0.3), 0.05) * 3) * env(int(SR * 0.3), 0.001, 0.25) * 0.9
    if nome == 'vento':
        d = 2.5; x = passa_baixa(ruido(d), 0.03) * 5 * (0.5 + 0.5 * np.sin(t_(d) * 2))
        return x * env(len(x), 0.5, 1.0) * 0.6
    if nome == 'tique': return sen(2500, 0.03) * env(int(SR * 0.03), 0.001, 0.02) * 0.4
    if nome == 'engrenagem':
        b = np.zeros(int(SR * 1.5))
        for k in range(6): por(b, (quad(300, 0.05, 0.2) + ruido(0.05) * 0.5) * env(int(SR * 0.05), 0.001, 0.04) * 0.3, k * 0.25)
        return b
    if nome == 'faisca': return ruido(0.4) * (rng.uniform(0, 1, int(SR * 0.4)) > 0.9) * 0.6
    if nome in ('vitoria', 'festa'):
        b = np.zeros(int(SR * 1.6))
        for k, n in enumerate([72, 76, 79, 84]): por(b, quad(nota(n), 0.22, 0.25) * env(int(SR * 0.22), 0.002, 0.1) * 0.25, k * 0.11)
        por(b, quad(nota(84), 0.6, 0.25) * env(int(SR * 0.6), 0.002, 0.4) * 0.25, 0.44)
        if nome == 'festa':
            for k in range(8): por(b, sfx('pop') * 0.4, 0.5 + k * 0.12)
        return b
    if nome == 'hum': return voz('vigia', 2, base=0.9) * 0.8
    if nome == 'atchim': return np.concatenate([varre(400, 700, 0.25) * 0.3 * env(int(SR * 0.25), 0.05, 0.05), passa_baixa(ruido(0.3), 0.3) * env(int(SR * 0.3), 0.001, 0.25) * 1.2])
    if nome == 'risada':
        b = np.zeros(int(SR * 1.2))
        for k in range(5): por(b, varre(700, 500, 0.1, 'q') * env(int(SR * 0.1), 0.005, 0.05) * 0.3, k * 0.15)
        return b
    if nome == 'triste':
        b = np.zeros(int(SR * 1.8))
        for k, n in enumerate([67, 65, 64, 60]): por(b, tri(nota(n), 0.45) * env(int(SR * 0.45), 0.02, 0.3) * 0.3, k * 0.35)
        return b
    if nome == 'motor':
        d = 2.5; t = t_(d); f = 60 + 30 * np.minimum(t, 1.5)
        return passa_baixa(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 0.1) * env(len(t), 0.2, 0.6) * 0.5
    if nome in ('freio', 'pneu'):
        d = 0.9; return varre(2400, 1900, d) * (0.6 + 0.4 * ruido(d)) * env(int(SR * d), 0.02, 0.3) * 0.25
    if nome == 'asas':
        b = np.zeros(int(SR * 1.2))
        for k in range(6): por(b, passa_baixa(ruido(0.08), 0.1) * 2 * env(int(SR * 0.08), 0.01, 0.05), k * 0.18)
        return b
    if nome == 'corvo':
        d = 0.4; t = t_(d); f = 700 + 80 * np.sin(t * 60)
        return passa_baixa(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 0.3) * env(len(t), 0.01, 0.2) * 0.35
    if nome in ('papel', 'giz', 'arrasta', 'chacoalha'):
        d = {'papel': 0.35, 'giz': 0.6, 'arrasta': 0.8, 'chacoalha': 0.8}[nome]
        x = ruido(d) * (0.5 + 0.5 * np.sign(np.sin(t_(d) * (60 if nome == 'chacoalha' else 25))))
        k = {'papel': 0.5, 'giz': 0.8, 'arrasta': 0.1, 'chacoalha': 0.4}[nome]
        return passa_baixa(x, k) * env(len(x), 0.01, 0.1) * 0.35
    if nome in ('grito', 'eco'): return varre(400, 900, 0.5, 'q') * env(int(SR * 0.5), 0.02, 0.2) * (0.3 if nome == 'grito' else 0.12)
    if nome == 'caixinha':
        b = np.zeros(int(SR * 5))
        for k, n in enumerate([84, 88, 91, 88, 86, 89, 93, 89, 84, 91, 96, 91]):
            por(b, (sen(nota(n), 0.6) + 0.3 * sen(nota(n) * 3, 0.6)) * env(int(SR * 0.6), 0.001, 0.55) * 0.25, k * 0.38)
        return b
    if nome == 'apagou': return varre(800, 120, 0.5, 'q') * env(int(SR * 0.5), 0.002, 0.2) * 0.3
    if nome == 'miau':
        d = 0.5; t = t_(d); f = 600 + 400 * np.sin(t / d * np.pi)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.03, 0.2) * 0.25
    if nome == 'explosao': return np.concatenate([sfx('trovao')[: int(SR * 1.0)] * 1.2]) + np.pad(sfx('magico'), (0, max(0, int(SR * 1.0) - len(sfx('magico')))))[: int(SR * 1.0)]
    if nome == 'esforco': return voz('blokito', 3, base=0.8) * 0.7
    return sfx('pop')

# ---------------- VOZINHAS (estilo desenho de jogo) ----------------
VOZ = {'blokito': (420, 'q', 0.35), 'luna': (620, 'tri', 0.45), 'vigia': (190, 'sen', 0.5)}
def voz(quem, silabas, base=1.0):
    f0, forma, vol = VOZ.get(quem, VOZ['blokito'])
    b = np.zeros(int(SR * (silabas * 0.085 + 0.2)))
    for k in range(silabas):
        f = f0 * base * 2 ** (rng.integers(-3, 5) / 12)
        d = 0.07
        x = quad(f, d, 0.35) if forma == 'q' else tri(f, d) if forma == 'tri' else sen(f, d)
        por(b, passa_baixa(x, 0.35) * env(len(x), 0.005, 0.03) * vol * 0.5, k * 0.085)
    return b

# ---------------- MÚSICA ----------------
BPM = 112; BEAT = 60 / BPM
# progressões (graus em semitons a partir de Dó) por clima
CLIMAS = {
  'misterio': dict(acordes=[(57, 60, 64), (53, 57, 60), (55, 59, 62), (52, 55, 59)], bateria=False, lead=False, vol=0.6),
  'aventura': dict(acordes=[(60, 64, 67), (57, 60, 64), (53, 57, 60), (55, 59, 62)], bateria=True, lead=True, vol=0.75),
  'pista':    dict(acordes=[(57, 60, 64), (57, 60, 64), (53, 57, 60), (52, 56, 59)], bateria=False, lead=True, vol=0.6),
  'susto':    dict(acordes=[(45, 48, 51), (44, 47, 50)], bateria=False, lead=False, vol=0.7),
  'corrida':  dict(acordes=[(57, 60, 64), (53, 57, 60), (55, 59, 62), (57, 60, 64)], bateria=True, lead=True, vol=0.85, rapido=True),
  'final':    dict(acordes=[(53, 57, 60), (55, 59, 62), (60, 64, 67), (57, 60, 64)], bateria=False, lead=True, vol=0.65),
  'festa':    dict(acordes=[(60, 64, 67), (65, 69, 72), (67, 71, 74), (60, 64, 67)], bateria=True, lead=True, vol=0.85, rapido=True),
  'triste':   dict(acordes=[(57, 60, 64), (53, 57, 60), (50, 53, 57), (52, 56, 59)], bateria=False, lead=False, vol=0.55),
}
TEMA = [0, 4, 7, 9, 7, 4, 2, 4]  # motivo do tema do Mundo Blokito (sempre o mesmo)
def musica(clima, d=10.0, semente=0):
    c = CLIMAS[clima]; b = np.zeros(int(SR * d)); r = np.random.default_rng(semente)
    beat = BEAT * (0.5 if c.get('rapido') else 1)
    nbar = int(d / (beat * 4)) + 1
    for bar in range(nbar):
        ac = c['acordes'][bar % len(c['acordes'])]; t0 = bar * beat * 4
        # pad suave
        pad = sum(tri(nota(n), beat * 4) for n in ac) / 3
        por(b, passa_baixa(pad, 0.06) * env(len(pad), 0.3, 0.4) * 0.22, t0)
        # baixo
        for k in range(4):
            n = ac[0] - 12 if k % 2 == 0 else ac[2] - 12
            x = tri(nota(n), beat * 0.9); por(b, x * env(len(x), 0.005, 0.1) * 0.35, t0 + k * beat)
        if c['bateria']:
            for k in range(4):
                bumbo = sen(60, 0.15) * np.exp(-t_(0.15) * 25); por(b, bumbo * 0.8, t0 + k * beat)
                ch = passa_baixa(ruido(0.04), 0.9) * env(int(SR * 0.04), 0.001, 0.03); por(b, ch * 0.15, t0 + k * beat + beat / 2)
        if c['lead'] and bar % 2 == 0:
            for k, g in enumerate(TEMA):
                n = 72 + g + (ac[0] - 60 if clima in ('misterio', 'pista', 'triste') else 0)
                x = quad(nota(n), beat * 0.45, 0.25); por(b, passa_baixa(x, 0.3) * env(len(x), 0.005, 0.08) * 0.12, t0 + k * beat / 2)
    if clima == 'susto':
        por(b, sfx('misterio') * 0.6, 0)
    return b * c['vol']

def clima_da_cena(ep, i):
    base = ['misterio', 'aventura', 'pista', 'susto', 'corrida', 'final'][i]
    especiais = {(7, 4): 'aventura', (7, 5): 'triste', (11, 4): 'festa', (12, 5): 'triste', (14, 0): 'festa', (14, 1): 'festa', (14, 2): 'triste', (14, 3): 'aventura', (14, 4): 'festa', (13, 0): 'susto'}
    return especiais.get((ep, i), base)

def srt_tempo(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); se, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{se:02},{ms:03}'

def main(caminho):
    info = json.load(open(caminho)); ep = int(caminho.split('ep')[-1][:2])
    mus = np.zeros(N); fx = np.zeros(N); vz = np.zeros(N)
    srt = []
    for i, c in enumerate(info['cenas']):
        t0 = i * 10
        m = musica(clima_da_cena(ep, i), 10.4, ep * 10 + i)
        m[: int(SR * 0.3)] *= np.linspace(0, 1, int(SR * 0.3)); m[-int(SR * 0.4):] *= np.linspace(1, 0, int(SR * 0.4))
        por(mus, m, t0)
        if i > 0: por(fx, sfx('whoosh') * 0.35, t0 - 0.25)
        for em, nome in c['sons']: por(fx, sfx(nome), t0 + em, 0.8)
        a, z = c['leg']
        silabas = min(10, max(2, len(c['legenda'].split()) * 2))
        por(vz, voz(c['quem'], silabas), t0 + a + 0.05)
        srt.append((t0 + a, t0 + z, c['legenda']))
    # música abaixa um pouco quando há fala/efeito (ducking simples)
    from scipy.ndimage import uniform_filter1d
    nivel = uniform_filter1d(np.abs(fx + vz), int(SR * 0.3))
    mix = mus * (1 - 0.45 * np.clip(nivel * 4, 0, 1)) + fx + vz
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.9
    est = np.stack([mix, mix], 1)
    saida = caminho.replace('.json', '.wav')
    with wave.open(saida, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((est * 32767).astype('<i2').tobytes())
    with open(caminho.replace('.json', '.srt'), 'w', encoding='utf-8') as f:
        for k, (a, z, txt) in enumerate(srt, 1): f.write(f'{k}\n{srt_tempo(a)} --> {srt_tempo(z)}\n{txt}\n\n')
    print('ok', saida)

if __name__ == '__main__':
    for c in sys.argv[1:]: main(c)
