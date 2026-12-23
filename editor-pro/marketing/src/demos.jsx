// ============================================================
// marketing/src/demos.jsx — Cenas de demonstração (as "filmagens" usadas no editor)
// Desenhadas com código: nada de banco de imagens nem direitos autorais de terceiros.
// ============================================================
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, random } from 'remotion';

// ---------- AURORA (16:9) ----------
export const Aurora = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const estrelas = new Array(140).fill(0).map((_, i) => ({
    x: random(`x${i}`) * width, y: random(`y${i}`) * height * 0.7, r: 0.6 + random(`r${i}`) * 1.8, fase: random(`f${i}`) * 6.28,
  }));
  const faixa = (k, cor1, cor2, alt, vel) => {
    const pts = [];
    for (let x = -100; x <= width + 100; x += 40) {
      const y = height * alt + Math.sin(x / 260 + f / vel + k) * 70 + Math.sin(x / 120 - f / (vel * 1.7)) * 25;
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return (
      <g key={k} style={{ filter: 'blur(28px)', mixBlendMode: 'screen' }}>
        <defs>
          <linearGradient id={`g${k}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={cor1} stopOpacity="0" />
            <stop offset="0.6" stopColor={cor1} stopOpacity="0.85" />
            <stop offset="1" stopColor={cor2} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`${pts.join(' ')} ${width + 100},${height * alt + 260} -100,${height * alt + 260}`} fill={`url(#g${k})`} transform={`translate(0 ${-140})`} />
      </g>
    );
  };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#030712 0%, #0b1a3a 55%, #10284a 100%)' }}>
      <svg width={width} height={height}>
        {estrelas.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={0.35 + 0.65 * Math.abs(Math.sin(f / 18 + s.fase))} />)}
        {faixa(0, '#3cf5b0', '#2b7bff', 0.42, 40)}
        {faixa(1, '#8a5cff', '#3cf5b0', 0.36, 55)}
        {faixa(2, '#2bd9ff', '#8a5cff', 0.5, 70)}
        <path d={`M0 ${height} L0 ${height * 0.78} L${width * 0.12} ${height * 0.7} L${width * 0.25} ${height * 0.79} L${width * 0.4} ${height * 0.66} L${width * 0.55} ${height * 0.8} L${width * 0.7} ${height * 0.69} L${width * 0.86} ${height * 0.78} L${width} ${height * 0.72} L${width} ${height} Z`} fill="#050a14" />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- LUZES DESFOCADAS (9:16) ----------
export const Bokeh = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cores = ['#ffb347', '#ff6f91', '#ffd23f', '#ff8a3d', '#c779ff', '#ffe7b0'];
  const luzes = new Array(46).fill(0).map((_, i) => {
    const r = 30 + random(`br${i}`) * 140;
    return {
      x: (random(`bx${i}`) * width + f * (0.3 + random(`bv${i}`)) * (i % 2 ? 1 : -1) + width) % width,
      y: (random(`by${i}`) * height - f * (0.6 + random(`bw${i}`) * 1.2) + height * 4) % height,
      r, cor: cores[i % cores.length], op: 0.25 + random(`bo${i}`) * 0.55, blur: r > 110 ? 14 : 4,
    };
  });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #2a1638 0%, #0d0712 70%)' }}>
      {luzes.map((l, i) => (
        <div key={i} style={{
          position: 'absolute', left: l.x - l.r, top: l.y - l.r, width: l.r * 2, height: l.r * 2, borderRadius: '50%',
          background: `radial-gradient(circle, ${l.cor} 0%, ${l.cor} 55%, transparent 72%)`, opacity: l.op, filter: `blur(${l.blur}px)`,
        }} />
      ))}
    </AbsoluteFill>
  );
};

// ---------- PÔR DO SOL NO MAR (9:16) ----------
export const PorDoSol = () => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const solY = interpolate(f, [0, durationInFrames], [height * 0.47, height * 0.56]);
  const onda = (base, amp, comp, vel, cor, op) => {
    let d = `M0 ${height}`;
    for (let x = 0; x <= width; x += 20) d += ` L${x} ${(base + Math.sin(x / comp + f / vel) * amp + Math.sin(x / (comp * 0.45) - f / (vel * 1.3)) * amp * 0.35).toFixed(1)}`;
    return <path d={`${d} L${width} ${height} Z`} fill={cor} opacity={op} />;
  };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#20124d 0%, #7b2ff7 26%, #ff6b4a 52%, #ffb347 62%, #ffd9a0 66%)' }}>
      <svg width={width} height={height}>
        <defs>
          <radialGradient id="sol"><stop offset="0" stopColor="#fff6d8" /><stop offset="0.55" stopColor="#ffd36e" /><stop offset="1" stopColor="#ff8a3d" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={width / 2} cy={solY} r={250} fill="url(#sol)" />
        <circle cx={width / 2} cy={solY} r={140} fill="#fff1c4" />
        {onda(height * 0.62, 10, 140, 22, '#ff8a5c', 0.9)}
        {onda(height * 0.67, 16, 180, 18, '#c2456b', 0.95)}
        {onda(height * 0.75, 22, 220, 15, '#5a2a7a', 1)}
        {onda(height * 0.86, 28, 260, 12, '#2a1440', 1)}
        {new Array(14).fill(0).map((_, i) => (
          <rect key={i} x={width / 2 - (120 - i * 7) + Math.sin(f / 9 + i) * 18} y={height * 0.63 + i * 26} width={(120 - i * 7) * 2} height={5} rx={3} fill="#ffe3a3" opacity={0.75 - i * 0.05} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
