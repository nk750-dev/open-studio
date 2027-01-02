import json
import sys
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÁÂÃÀÉÊÍÓÔÕÚÇ0123456789!?%+$.,- '


class Caneta(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.o = []

    def _moveTo(self, p):
        self.o += ['m', *map(round, p)]

    def _lineTo(self, p):
        self.o += ['l', *map(round, p)]

    def _qCurveToOne(self, c, p):
        self.o += ['q', *map(round, p), *map(round, c)]

    def _curveToOne(self, a, b, p):
        self.o += ['b', *map(round, p), *map(round, a), *map(round, b)]

    def _closePath(self):
        pass


f = TTFont(sys.argv[1])
gs, mapa = f.getGlyphSet(), f.getBestCmap()
glifos = {}
for ch in LETRAS:
    nome = mapa.get(ord(ch))
    if nome:
        c = Caneta(gs)
        gs[nome].draw(c)
        glifos[ch] = {'ha': gs[nome].width, 'o': ' '.join(map(str, c.o))}
h = f['head']
json.dump({'glyphs': glifos, 'familyName': 'Bricolage Grotesque', 'ascender': f['hhea'].ascent, 'descender': f['hhea'].descent, 'underlineThickness': 50,
           'boundingBox': {'yMin': h.yMin, 'yMax': h.yMax}, 'resolution': h.unitsPerEm}, open(sys.argv[2], 'w'))
print(len(glifos), 'letras')
