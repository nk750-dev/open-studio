import json
import numpy as np

v = json.load(open('src/fabrica-voz.json'))


def quando(cena, n):
    return [p for p in v['palavras'] if p['cena'] == cena][n]['ini']


fim = v['palavras'][-1]['fim']
ANCORAS = [
    (0, 0), (quando('gancho', -1), 68), (quando('pasta', 0) - 2, 90), (quando('pasta', 6), 118), (quando('pasta', 9), 146), (quando('um', 0) - 2, 180),
    (quando('um', 1) + 5, 202), (quando('um', 4) + 6, 240), (quando('todos', 0) - 5, 262), (quando('todos', 3), 285), (quando('todos', 6) + 6, 334), (quando('gps', 0) - 2, 360),
    (quando('gps', 3), 390), (quando('gps', 5), 406), (quando('gps', 7), 418), (quando('gps', 8), 432), (quando('contas', 0) - 1, 450), (quando('contas', 2) + 4, 484),
    (quando('contas', 6) + 2, 540), (quando('navegador', 0) + 2, 570), (quando('navegador', 5), 606), (quando('final', 0) - 1, 660), (quando('final', 2) + 4, 680),
    (quando('final', 4), 706), (quando('final', 8), 730), (fim + 2, 757), (fim + 26, 780),
]
x, y = map(np.array, zip(*ANCORAS))
assert (np.diff(x) > 0).all(), ANCORAS
h, d = np.diff(x), np.diff(y) / np.diff(x)
m = np.zeros(len(x))
for i in range(1, len(x) - 1):
    a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
    m[i] = (a + b) / (a / d[i - 1] + b / d[i])
m[0], m[-1] = d[0], d[-1]
total = int(round(x[-1]))
r = np.arange(total + 1)
k = np.clip(np.searchsorted(x, r, 'right') - 1, 0, len(h) - 1)
t = np.clip((r - x[k]) / h[k], 0, 1)
hist = (2 * t**3 - 3 * t**2 + 1) * y[k] + (t**3 - 2 * t**2 + t) * h[k] * m[k] + (3 * t**2 - 2 * t**3) * y[k + 1] + (t**3 - t**2) * h[k] * m[k + 1]
v['tempo'] = [round(float(q), 3) for q in hist]
v['total'] = total
json.dump(v, open('src/fabrica-voz.json', 'w'), ensure_ascii=False)
print(total, 'quadros', round(total / 30, 1), 's; ritmo de', round(np.diff(hist).min(), 2), 'a', round(np.diff(hist).max(), 2))
