import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { criarEstudio } from './kit.js';

const Passo = createContext(1);
export const Prova = ({ passo = 10, children }) => <Passo.Provider value={passo}>{children}</Passo.Provider>;
const useQuadro = () => useCurrentFrame() * useContext(Passo);

export function Mundo({ montar, rapido = () => 0 }) {
  const f = useQuadro();
  const { width, height } = useVideoConfig();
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
    const n = Math.max(1, Math.round(rapido(f)));
    for (let i = 0; i < n; i++) {
      mundo.atualizar(f + (n > 1 ? (i / n - 0.5) * 0.7 : 0));
      mundo.render();
      ctx.globalAlpha = 1 / (i + 1);
      ctx.drawImage(mundo.tela, 0, 0);
    }
    ctx.globalAlpha = 1;
    continueRender(espera);
  }, [mundo, f, espera, rapido]);
  return <canvas ref={alvo} width={width} height={height} style={{ position: 'absolute', inset: 0, width, height }} />;
}

export function LegendaFalada({ frases, topo = 250, tam = 92 }) {
  const f = useQuadro();
  const frase = [...frases].reverse().find((x) => f >= x.palavras[0][1]);
  if (!frase || f >= frase.ate) return null;
  const some = interpolate(f, [frase.ate - 5, frase.ate], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const agora = frase.palavras.filter(([, t]) => f >= t).length - 1;
  return (
    <AbsoluteFill style={{ opacity: some }}>
      <div style={{ position: 'absolute', top: topo, left: 70, right: 70, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '4px 24px', textShadow: '0 6px 40px rgba(11,13,18,.9)' }}>
        {frase.palavras.map(([texto, t], i) => {
          const forte = texto.startsWith('*');
          const k = interpolate(f, [t, t + 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          const pulo = 1 - (1 - k) ** 3;
          return (
            <span key={i} style={{
              fontFamily: '"Bricolage Grotesque"', fontWeight: 800, fontSize: forte ? tam * 1.16 : tam, lineHeight: 1.08, letterSpacing: -2,
              color: forte || i === agora ? '#fff' : '#a7a9b1', opacity: k > 0 ? 0.25 + 0.75 * pulo : 0, filter: k < 1 ? `blur(${(1 - pulo) * 16}px)` : 'none',
              transform: `translateY(${(1 - pulo) * 46}px) rotate(${forte ? (1 - pulo) * -8 : 0}deg)`, background: forte ? '#ff4a1c' : 'none', padding: forte ? '0 24px 10px' : 0, borderRadius: 20, textShadow: forte ? 'none' : undefined,
            }}>{forte ? texto.slice(1) : texto}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
