import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { criarEstudio } from './kit.js';

const Passo = createContext(1);
export const Prova = ({ passo = 10, children }) => <Passo.Provider value={passo}>{children}</Passo.Provider>;
const useQuadro = () => useCurrentFrame() * useContext(Passo);

export function Mundo({ montar, rapido = () => 0 }) {
  const f = useQuadro();
  const { width, height } = useVideoConfig();
  const passo = useContext(Passo);
  const alvo = useRef(null);
  const [mundo, setMundo] = useState(null);
  const [espera] = useState(() => delayRender('mundo-3d', { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    (async () => {
      const fontes = [['Bricolage Grotesque', 'Bricolage-ExtraBold.woff2', '800'], ['JetBrains Mono', 'JetBrainsMono.woff2', '500']];
      await Promise.all(fontes.map(([n, a, p]) => new FontFace(n, `url(${staticFile(`fontes/${a}`)})`, { weight: p }).load().then((x) => document.fonts.add(x))));
      const estudio = criarEstudio(width, height);
      setMundo({ ...estudio, atualizar: await montar(estudio) });
    })();
  }, [montar, width, height]);
  useLayoutEffect(() => {
    if (!mundo) return;
    const ctx = alvo.current.getContext('2d');
    const n = Math.min(passo > 1 ? 4 : 99, Math.max(1, Math.round(rapido(f))));
    for (let i = 0; i < n; i++) {
      mundo.atualizar(f + (n > 1 ? (i / n - 0.5) * 0.5 : 0));
      mundo.render();
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(mundo.tela, 0, 0);
    }
    ctx.globalAlpha = 1;
    continueRender(espera);
  }, [mundo, f, espera, rapido, passo]);
  return <canvas ref={alvo} width={width} height={height} style={{ position: 'absolute', inset: 0, width, height }} />;
}

export function paginar(palavras, folga = 10) {
  const paginas = [];
  for (const p of palavras) {
    const chave = `${p.cena}-${p.pagina}`;
    if (paginas.at(-1)?.chave !== chave) paginas.push({ chave, palavras: [] });
    paginas.at(-1).palavras.push(p);
  }
  return paginas.map((g, i) => ({ ...g, de: g.palavras[0].ini - 1, ate: Math.min(paginas[i + 1]?.palavras[0].ini - 1 || Infinity, g.palavras.at(-1).fim + folga) }));
}

const mola = (k) => (k <= 0 ? 0 : 1 - Math.exp(-k * 0.42) * Math.cos(k * 0.62));

export function LegendaFalada({ paginas, topo = 270, tam = 104 }) {
  const f = useQuadro();
  const i = paginas.findIndex((p) => f >= p.de && f < p.ate);
  if (i < 0) return null;
  const pg = paginas[i];
  const some = interpolate(f, [pg.ate - 3, pg.ate], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lado = i % 2 ? 1 : -1;
  const empurra = 1 + Math.min(0.06, (f - pg.de) * 0.0022);
  return (
    <AbsoluteFill style={{ opacity: some }}>
      <div style={{ position: 'absolute', top: topo, left: 70, right: 70, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 24px', textShadow: '0 6px 36px rgba(11,13,18,.95), 0 2px 8px rgba(11,13,18,.8)', transform: `translate(${Math.sin(f / 13) * 7}px, ${Math.sin(f / 9) * 6 - (1 - some) * 26}px) rotate(${lado * 1.1 + Math.sin(f / 17) * 0.7}deg) scale(${empurra})` }}>
        {pg.palavras.map((p, n) => {
          const d = f - p.ini + 1;
          const k = mola(d);
          const fala = f >= p.ini - 1 && f < (pg.palavras[n + 1]?.ini ?? p.fim) - 1;
          return (
            <span key={n} style={{
              fontFamily: '"Bricolage Grotesque"', fontWeight: 800, fontSize: p.forte ? tam * 1.14 : tam, lineHeight: 1.06, letterSpacing: -2.5, display: 'inline-block',
              color: p.forte || fala ? '#fff' : '#d3d1cc', opacity: d <= 0 ? 0 : Math.min(1, d / 2.5),
              transform: `translateY(${(1 - k) * 60}px) rotate(${(1 - k) * lado * (p.forte ? 14 : 7)}deg) scale(${(0.55 + 0.45 * k) * (fala ? 1.04 : 1)})`,
              background: p.forte ? '#ff4a1c' : 'none', padding: p.forte ? '0 24px 10px' : 0, borderRadius: 22, textShadow: p.forte ? 'none' : undefined,
            }}>{p.texto}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
