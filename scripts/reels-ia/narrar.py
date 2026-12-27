# ============================================================
# narrar.py — Voz (Kokoro), tempos de cada cena e palavra, trilha lo-fi e mixagem
# Uso: python3 narrar.py 1 2 3 ...  -> public/dN/audio.wav e props/dN.json
# Tudo grátis e local: Kokoro (voz), numpy (música e efeitos).
# ============================================================
import json, os, re, sys, subprocess, numpy as np, soundfile as sf
import asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tts_edge import falar

AQUI = os.path.dirname(os.path.abspath(__file__))
MOD = ''  # (não usado: a voz agora é neural, via edge-tts)
SR = 44100
VOZ, RATE = 'pt-BR-ThalitaMultilingualNeural', '+6%'   # voz neural humanizada (Microsoft, grátis)
# como a voz deve PRONUNCIAR (a legenda continua com a grafia certa)
PRONUNCIA = {'ChatGPT': 'Chat GPT', 'CapCut': 'Cap Cát', 'Perplexity': 'Perpléksiti', 'Gemini': 'Jêmini', 'Canva': 'Cânva',
             'WhatsApp': 'Uats Ap', 'Business': 'Bíznes', 'Instagram': 'Instagrâm'}
FOLGA, INICIO, FIM = 0.18, 0.25, 0.9   # pausa entre cenas, silêncio inicial e final

def pronuncia(txt):
    for a, b in PRONUNCIA.items(): txt = txt.replace(a, b)
    return txt

def aparar(a, lim=0.012):
    i = np.where(np.abs(a) > lim)[0]
    return a if not len(i) else a[max(0, i[0] - 200): i[-1] + 900]

def reamostrar(a, de, para):
    n = int(len(a) * para / de)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)

# ---------------- trilha lo-fi (sem direitos autorais) ----------------
def nota(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, a, r):
    e = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def epiano(f, d):  # piano elétrico: senoide + harmônicos + tremolo
    t = np.arange(int(d * SR)) / SR
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 3) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 5)
    return x * np.exp(-t * 1.2) * (1 + 0.15 * np.sin(2 * np.pi * 4.5 * t)) * env(len(t), 0.005, 0.3)
def trilha(dur, semente=0):
    r = np.random.default_rng(semente)
    bpm = 92; b = 60 / bpm; N = int(dur * SR); out = np.zeros(N + SR * 2)
    acordes = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]]  # Am7 Fmaj7 Cmaj7 G7
    def por(x, t, v=1):
        i = int(t * SR)
        if i < len(out): j = min(len(out), i + len(x)); out[i:j] += x[: j - i] * v
    compasso = 0; t0 = 0.0
    while t0 < dur + 1:
        ac = acordes[compasso % 4]
        for k, m in enumerate(ac): por(epiano(nota(m), b * 4), t0 + k * 0.018, 0.16)
        tb = np.arange(int(b * 1.8 * SR)) / SR
        for bt in (0, 2.5):  # baixo
            por(np.sin(2 * np.pi * nota(ac[0] - 24) * tb) * np.exp(-tb * 1.5) * env(len(tb), 0.01, 0.2), t0 + bt * b, 0.5)
        for bt in range(4):
            tk = np.arange(int(0.25 * SR)) / SR
            if bt in (0, 2) or (bt == 3 and compasso % 2):  # bumbo
                por(np.sin(2 * np.pi * (50 + 90 * np.exp(-tk * 30)) * tk) * np.exp(-tk * 9), t0 + bt * b + (0.5 * b if bt == 3 else 0), 0.7)
            if bt in (1, 3):  # palma/caixa
                ns = r.uniform(-1, 1, int(0.18 * SR)) * np.exp(-np.arange(int(0.18 * SR)) / SR * 22)
                por(np.convolve(ns, np.ones(6) / 6, 'same'), t0 + bt * b, 0.28)
            for sw in (0, 0.58):  # chimbal com swing
                nh = r.uniform(-1, 1, int(0.05 * SR)); nh = nh - np.convolve(nh, np.ones(4) / 4, 'same')
                por(nh * np.exp(-np.arange(len(nh)) / SR * 60), t0 + (bt + sw) * b, 0.12 if sw else 0.18)
        compasso += 1; t0 += 4 * b
    out = out[:N]
    out += r.normal(0, 0.004, N) * (r.uniform(0, 1, N) > 0.9995) * 30  # estalos de vinil
    out[: int(SR * 0.6)] *= np.linspace(0, 1, int(SR * 0.6)); out[-int(SR * 1.2):] *= np.linspace(1, 0, int(SR * 1.2))
    return out

def whoosh(d=0.45, semente=1):
    r = np.random.default_rng(semente); n = int(d * SR); x = r.uniform(-1, 1, n); y = np.zeros(n); s = 0
    k = np.linspace(0.02, 0.35, n) ** 1.6
    for i in range(n): s += k[i] * (x[i] - s); y[i] = s
    return y * np.sin(np.linspace(0, np.pi, n)) * 1.4
def pop():
    t = np.arange(int(0.09 * SR)) / SR; f = np.linspace(500, 1300, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * 0.6

def palavras_da(fala, t0, dur):
    ws = fala.split(); pesos = np.array([len(re.sub(r'\W', '', w)) + 2 for w in ws], float)
    c = np.concatenate([[0], np.cumsum(pesos)]) / pesos.sum()
    return [{'w': w, 't0': round(t0 + c[i] * dur, 3), 't1': round(t0 + c[i + 1] * dur, 3)} for i, w in enumerate(ws)]

def main(dia):
    roteiros = json.load(open(os.path.join(AQUI, 'roteiros.json')))
    R = next(x for x in roteiros if x['dia'] == dia)
    partes, cenas, palavras, t = [], [], [], INICIO
    tmp = os.path.join(AQUI, '_tmp_voz')
    for n, c in enumerate(R['cenas']):
        for tentativa in range(4):  # o serviço às vezes fecha a conexão: tenta de novo
            try:
                pal = asyncio.run(falar(c['fala'], VOZ, tmp + '.mp3', RATE)); break
            except Exception as e:
                if tentativa == 3: raise
                import time; time.sleep(3)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp + '.mp3', '-ar', str(SR), '-ac', '1', tmp + '.wav'], check=True)
        a, _ = sf.read(tmp + '.wav'); a = a.astype(np.float32)
        ini = max(0, (pal[0]['t0'] if pal else 0) - 0.04)          # corta o silêncio do começo
        fim_fala = (pal[-1]['t1'] if pal else len(a) / SR) + 0.12
        a = a[int(ini * SR): int(fim_fala * SR)]
        d = len(a) / SR
        d_cena = d + float(c.get('pausa', 0))   # pausa extra: tempo para ler a tela
        cenas.append({**c, 'inicio': round(t - (0.15 if cenas else INICIO), 3), 'fim': round(t + d_cena + FOLGA * 0.5, 3)})
        palavras += [{'w': p['w'], 't0': round(t + p['t0'] - ini, 3), 't1': round(t + p['t1'] - ini, 3)} for p in pal]
        partes.append((t, a)); t += d_cena + FOLGA
    for x in ('.mp3', '.wav'):
        if os.path.exists(tmp + x): os.remove(tmp + x)
    dur = t - FOLGA + FIM
    cenas[-1]['fim'] = round(dur, 3)
    for i in range(1, len(cenas)): cenas[i - 1]['fim'] = cenas[i]['inicio']
    N = int(dur * SR)
    voz = np.zeros(N, np.float32)
    for t0, a in partes: i = int(t0 * SR); voz[i:i + len(a)] += a[: N - i]
    voz = voz / (np.abs(voz).max() + 1e-6) * 0.9
    fx = np.zeros(N)
    for i, c in enumerate(cenas):
        if i: j = int((c['inicio'] - 0.2) * SR); w = whoosh(semente=i); fx[j:j + len(w)] += w[: N - j] * 0.35
        if c['tipo'] in ('item', 'passos'): j = int((c['inicio'] + 0.25) * SR); p = pop(); fx[j:j + len(p)] += p[: N - j] * 0.4
    mus = trilha(dur, dia)
    from scipy.ndimage import uniform_filter1d
    nivel = uniform_filter1d(np.abs(voz), int(SR * 0.3))
    mix = voz * 1.0 + fx + mus * 0.55 * (1 - 0.55 * np.clip(nivel * 6, 0, 1))
    mix = mix / (np.abs(mix).max() + 1e-6) * 0.95
    pasta = os.path.join(AQUI, 'public', f'd{dia}'); os.makedirs(pasta, exist_ok=True)
    sf.write(os.path.join(pasta, 'audio.wav'), np.stack([mix, mix], 1), SR, subtype='PCM_24')
    os.makedirs(os.path.join(AQUI, 'props'), exist_ok=True)
    props = {'dia': dia, 'titulo': R['titulo'], 'cor': R['cor'], 'duracao': round(dur, 3), 'cenas': cenas, 'palavras': palavras}
    json.dump(props, open(os.path.join(AQUI, 'props', f'd{dia}.json'), 'w'), ensure_ascii=False, indent=1)
    print(f'dia {dia}: {dur:.1f}s, {len(cenas)} cenas, {len(palavras)} palavras')

if __name__ == '__main__':
    for d in sys.argv[1:]: main(int(d))
