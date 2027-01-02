import React, { useMemo, useState, useEffect } from 'react';
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, random, staticFile, useCurrentFrame,
} from 'remotion';

export const DURACAO_REEL = 600;
const B = 15;
const LARANJA = '#ff4a1c';
const TINTA = '#0b0d12';
const CREME = '#f4efe6';
const TITULO = '"Bricolage Grotesque", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const trava = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const sai = Easing.bezier(0.16, 1, 0.3, 1);
const mola = Easing.bezier(0.34, 1.56, 0.64, 1);
const entre = (f, a, b, de, para, easing = sai) => interpolate(f, [a, b], [de, para], { ...trava, easing });

function useFontes() {
  const [pronta, setPronta] = useState(false);
  const [espera] = useState(() => delayRender('fontes-reel'));
  useEffect(() => {
    Promise.all([['Bricolage Grotesque', 'Bricolage-ExtraBold.woff2', '800'], ['JetBrains Mono', 'JetBrainsMono.woff2', '500']]
      .map(([n, a, p]) => new FontFace(n, `url(${staticFile(`fontes/${a}`)})`, { weight: p }).load().then((x) => document.fonts.add(x))))
      .then(() => { setPronta(true); continueRender(espera); });
  }, [espera]);
  return pronta;
}

const LINHAS = ['OLHA O QUE', 'EU FIZ', 'COM O', 'CLAUDE'];
const LARGURAS = [860, 660, 580, 900];
const CLIQUE = 58;
const ARRASTO = [66, 80];
const EXPLODE = 82;
const CRESCE = 1.12;
const caixaDe = (letras) => {
  const c = letras.filter((l) => l.destaque);
  const { tam, y } = c[0];
  return { x0: c[0].x - c[0].w / 2 - 14, x1: c.at(-1).x + c.at(-1).w / 2 + 14, y0: y - tam * 0.4, y1: y + tam * 0.4 };
};
function caminhoDe(letras) {
  const c = caixaDe(letras);
  const mx = (c.x0 + c.x1) / 2;
  const my = (c.y0 + c.y1) / 2;
  const alca = (k) => [mx + ((c.x1 - c.x0) / 2) * k, my + ((c.y1 - c.y0) / 2) * k];
  return [[0, 1180, 360], [8, 900, 600], [18, 190, 720], [30, 900, 860], [42, 200, 1010], [56, mx, my + 30], [60, mx, my + 30], [66, ...alca(1)], [80, ...alca(CRESCE)], [90, ...alca(CRESCE)]];
}
let CAMINHO = null;
const posCursor = (f) => [1, 2].map((k) => interpolate(f, CAMINHO.map((c) => c[0]), CAMINHO.map((c) => c[k]), { ...trava, easing: Easing.inOut(Easing.cubic) }));

function montarLetras() {
  const ctx = document.createElement('canvas').getContext('2d');
  const letras = [];
  let y = 500;
  LINHAS.forEach((texto, linha) => {
    ctx.font = `800 100px ${TITULO}`;
    const tam = (LARGURAS[linha] / ctx.measureText(texto).width) * 100;
    ctx.font = `800 ${tam}px ${TITULO}`;
    const total = ctx.measureText(texto).width;
    [...texto].forEach((ch, i) => {
      if (ch === ' ') return;
      const x = (1080 - total) / 2 + ctx.measureText(texto.slice(0, i)).width;
      letras.push({ ch, tam, w: ctx.measureText(ch).width, x: x + ctx.measureText(ch).width / 2, y: y + tam * 0.5, destaque: linha === 3 });
    });
    y += tam * 0.84;
  });
  CAMINHO = caminhoDe(letras);
  return letras;
}

function simular(letras) {
  const quadros = [];
  const est = letras.map(() => ({ x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, calor: 0 }));
  const SUB = 4;
  for (let f = 0; f <= 90; f++) {
    quadros.push(est.map((e) => ({ ...e })));
    for (let s = 0; s < SUB; s++) {
      const [cx, cy] = posCursor(f + s / SUB);
      letras.forEach((l, i) => {
        const e = est[i];
        if (f >= EXPLODE) {
          if (f === EXPLODE && s === 0) {
            const a = Math.atan2(l.y - 1180, l.x - 540) + (random(`a${i}`) - 0.5) * 0.5;
            const v = 95 + random(`v${i}`) * 75;
            Object.assign(e, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, vr: (random(`r${i}`) - 0.5) * 50 });
          }
        } else {
          const dx = l.x + e.x - cx;
          const dy = l.y + e.y - cy;
          const d = Math.hypot(dx, dy) || 1;
          const raio = f < CLIQUE - 6 ? 230 : 0;
          const forca = d < raio ? ((1 - d / raio) ** 2) * 62 : 0;
          e.vx += ((dx / d) * forca - e.x * 0.16 - e.vx * 0.19) / SUB;
          e.vy += ((dy / d) * forca - e.y * 0.16 - e.vy * 0.19) / SUB;
          e.vr += ((dx / d) * forca * 0.42 - e.r * 0.15 - e.vr * 0.17) / SUB;
          e.calor += ((forca > 2 ? 1 : 0) - e.calor) * (forca > 2 ? 0.25 : 0.035);
        }
        e.x += e.vx / SUB;
        e.y += e.vy / SUB;
        e.r += e.vr / SUB;
      });
    }
  }
  return quadros;
}

const Cursor = ({ x, y, aperto = 1 }) => (
  <svg width="120" height="120" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 18, top: y - 10, transform: `scale(${aperto})`, transformOrigin: '18px 10px' }}>
    <path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#fff" stroke={TINTA} strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const Gancho = ({ letras, quadros, f }) => {
  const [cx, cy] = posCursor(f);
  const q = quadros[Math.min(90, Math.max(0, f))];
  const caixa = caixaDe(letras);
  const cresce = entre(f, ARRASTO[0], ARRASTO[1], 1, CRESCE, Easing.inOut(Easing.cubic));
  const selecionado = f >= CLIQUE && f < EXPLODE;
  const meio = [(caixa.x0 + caixa.x1) / 2, (caixa.y0 + caixa.y1) / 2];
  const cam = entre(f, 0, 82, 1, 1.05, Easing.linear) * entre(f, EXPLODE, 90, 1, 1.5, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill style={{ background: LARANJA, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${cam})`, transformOrigin: '50% 60%' }}>
        {letras.map((l, i) => {
          const e = q[i];
          const k = l.destaque ? cresce : 1;
          const px = (l.destaque ? meio[0] + (l.x - meio[0]) * k : l.x) + e.x;
          const py = (l.destaque ? meio[1] + (l.y - meio[1]) * k : l.y) + e.y;
          const afunda = l.destaque && f >= CLIQUE && f < CLIQUE + 5 ? 0.95 : 1;
          return (
            <span key={i} style={{
              position: 'absolute', left: px, top: py, fontFamily: TITULO, fontWeight: 800, fontSize: l.tam, lineHeight: 1,
              color: l.destaque || e.calor > 0.45 ? CREME : TINTA, transform: `translate(-50%,-50%) rotate(${e.r}deg) scale(${k * afunda * (1 + e.calor * 0.07)})`,
            }}>{l.ch}</span>
          );
        })}
        {selecionado && (
          <div style={{ position: 'absolute', left: meio[0], top: meio[1], width: caixa.x1 - caixa.x0, height: caixa.y1 - caixa.y0, transform: `translate(-50%,-50%) scale(${cresce})`, border: `6px solid ${TINTA}` }}>
            {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => <i key={`${a}${b}`} style={{ position: 'absolute', left: `${a * 100}%`, top: `${b * 100}%`, width: 38, height: 38, borderRadius: '50%', background: CREME, border: `6px solid ${TINTA}`, transform: 'translate(-50%,-50%)' }} />)}
          </div>
        )}
      </AbsoluteFill>
      <Cursor x={cx} y={cy} aperto={(f >= CLIQUE && f < CLIQUE + 5) || (f >= ARRASTO[0] && f < ARRASTO[1]) ? 0.86 : 1} />
    </AbsoluteFill>
  );
};

const Soco = ({ children, de = 1.14, lado = 0, dur = 30 }) => {
  const f = useCurrentFrame();
  const s = entre(f, 0, 9, de, 1) + entre(f, 9, dur, 0, 0.035, Easing.linear);
  return <AbsoluteFill style={{ transform: `translateX(${entre(f, 0, 8, lado * 260, 0)}px) scale(${s})` }}>{children}</AbsoluteFill>;
};
const Gravacao = ({ src, inicio = 0, vel = 1, x = 0, y = 0, w, h, larguraFonte, alturaFonte }) => {
  const k = Math.max(1080 / w, 1920 / h);
  return (
    <AbsoluteFill style={{ background: TINTA, overflow: 'hidden' }}>
      <OffthreadVideo src={staticFile(src)} startFrom={Math.round(inicio * 30)} playbackRate={vel} muted style={{ position: 'absolute', width: larguraFonte * k, height: alturaFonte * k, maxWidth: 'none', left: 540 - (x + w / 2) * k, top: 960 - (y + h / 2) * k }} />
    </AbsoluteFill>
  );
};
const Celular = ({ desce = 0, ...p }) => (
  <AbsoluteFill>
    <Gravacao {...p} x={0} y={-desce} w={1080} h={1920} larguraFonte={1080} alturaFonte={1920} />
    {desce > 0 && <AbsoluteFill style={{ background: `linear-gradient(rgba(11,13,18,0) 78%, ${TINTA} 90%)` }} />}
  </AbsoluteFill>
);
const Janela = ({ src, inicio, vel = 1, foco = [0, 0, 2560, 1600], topo = 700 }) => {
  const f = useCurrentFrame();
  const [x, y, w, h] = foco;
  const k = 1020 / w;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(900px 900px at 80% 20%, #47190c, ${TINTA} 70%)`, perspective: 2200 }}>
      <div style={{ position: 'absolute', left: 30, top: topo, width: 1020, height: h * k, overflow: 'hidden', borderRadius: 34, boxShadow: '0 0 0 2px rgba(255,255,255,.14), 0 70px 120px rgba(0,0,0,.6)', transform: `rotateY(${entre(f, 0, 30, -16, -4)}deg) rotateX(${entre(f, 0, 30, 9, 3)}deg)` }}>
        <OffthreadVideo src={staticFile(src)} startFrom={Math.round(inicio * 30)} playbackRate={vel} muted style={{ position: 'absolute', width: 2560 * k, height: 1600 * k, maxWidth: 'none', left: -x * k, top: -y * k }} />
      </div>
    </AbsoluteFill>
  );
};

const Legenda = ({ palavras, numero, topo = 290, passo = 5, tam = 128, sombra = true }) => {
  const f = useCurrentFrame();
  return (
    <>
      {sombra && <AbsoluteFill style={{ background: `linear-gradient(${TINTA} 0%, rgba(11,13,18,.9) 26%, rgba(11,13,18,0) 44%)` }} />}
      <div style={{ position: 'absolute', top: topo, left: 64, right: 64, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 26px' }}>
        {numero && <span style={{ fontFamily: MONO, fontSize: 40, color: CREME, width: '100%', marginBottom: 6 }}>{numero}/7</span>}
        {palavras.map((p, i) => {
          const forte = p.startsWith('*');
          const s = entre(f, i * passo, i * passo + 7, 0.4, 1, mola);
          return (
            <span key={i} style={{
              fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.04, color: CREME, opacity: f >= i * passo ? 1 : 0,
              transform: `scale(${s}) rotate(${(1 - s) * (i % 2 ? 9 : -9)}deg)`, background: forte ? LARANJA : 'none', padding: forte ? '0 22px 10px' : 0, borderRadius: 18,
            }}>{forte ? p.slice(1) : p}</span>
          );
        })}
      </div>
    </>
  );
};

const Grade = ({ fase }) => {
  const f = useCurrentFrame();
  const folga = 18;
  const w = 320;
  const h = 390;
  const x0 = (1080 - 3 * w - 2 * folga) / 2;
  const y0 = 690;
  const abre = fase === 'modelo' ? 0 : entre(f, 0, 9, 0, 1);
  return (
    <AbsoluteFill style={{ background: TINTA }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => {
          const virou = i === 0 || (fase === 'todos' && f >= i * 5);
          const pop = i === 0 ? 1 : entre(f, i * 5, i * 5 + 8, fase === 'todos' ? 1.16 : 1, 1, mola);
          const gx = x0 + (i % 3) * (w + folga);
          const gy = y0 + Math.floor(i / 3) * (h + folga);
          const grande = i === 0 ? 1 - abre : 0;
          if (i > 0 && abre === 0) return null;
          const X = gx + (90 - gx) * grande;
          const Y = gy + (560 - gy) * grande;
          const W = w + (900 - w) * grande;
          const H = h + (1240 - h) * grande;
          return (
            <div key={n} style={{ position: 'absolute', left: X, top: Y, width: W, height: H, borderRadius: 30, overflow: 'hidden', zIndex: i === 0 ? 2 : 1, transform: `scale(${(i === 0 ? 1 : abre) * pop})`, boxShadow: virou ? `0 0 0 6px ${LARANJA}` : '0 0 0 2px rgba(255,255,255,.18)' }}>
              {fase === 'modelo' && i === 0
                ? <>
                  <Img src={staticFile('reel/antes-1.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }} />
                  <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - entre(f, 10, 28, 0, 100, Easing.inOut(Easing.cubic))}% 0 0)` }}><Img src={staticFile('reel/depois-1.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }} /></div>
                  {f > 9 && f < 30 && <i style={{ position: 'absolute', top: 0, bottom: 0, left: `${entre(f, 10, 28, 0, 100, Easing.inOut(Easing.cubic))}%`, width: 10, marginLeft: -5, background: CREME }} />}
                </>
                : <Img src={staticFile(`reel/${virou ? 'depois' : 'antes'}-${n}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const DADOS = [['local', '-23.5505, -46.6333'], ['aparelho', 'iPhone 15 Pro'], ['gravado em', '20/12 às 18:42'], ['programa', 'Lavf60.16']];
const Metadados = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: TINTA }}>
      <Img src={staticFile('reel/antes-4.jpg')} style={{ position: 'absolute', left: 90, top: 640, width: 900, height: 1120, objectFit: 'cover', borderRadius: 44 }} />
      {DADOS.map(([k, v], i) => {
        const risco = entre(f, 14 + i * 5, 20 + i * 5, 0, 1);
        const some = entre(f, 20 + i * 5, 28 + i * 5, 0, 1, Easing.in(Easing.cubic));
        return (
          <div key={k} style={{ position: 'absolute', left: 140, top: 900 + i * 150, background: CREME, color: TINTA, borderRadius: 24, padding: '20px 32px', fontFamily: MONO, fontSize: 42, transform: `translateX(${some * 1100 + entre(f, i * 2, i * 2 + 8, -90, 0)}px) rotate(${some * 14}deg)`, opacity: f >= i * 2 ? 1 - some * 0.4 : 0 }}>
            <span style={{ opacity: 0.6, fontSize: 30, display: 'block' }}>{k}</span>{v}
            <i style={{ position: 'absolute', left: 20, right: 20, top: '66%', height: 9, background: LARANJA, transform: `scaleX(${risco})`, transformOrigin: 'left' }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Versao3d = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1000px 1000px at 50% 60%, #6a2410, ${TINTA} 72%)`, perspective: 1600 }}>
      <div style={{ position: 'absolute', left: 190, top: 590, width: 700, height: 1200, borderRadius: 84, background: '#07080b', padding: 20, boxShadow: '0 0 0 3px rgba(255,255,255,.16), 0 90px 150px rgba(0,0,0,.7)', transform: `rotateY(${entre(f, 0, 45, -38, 16)}deg) rotateZ(${entre(f, 0, 45, 5, -2)}deg)` }}>
        <OffthreadVideo src={staticFile('reel/sol3d.mp4')} startFrom={20} muted style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 66 }} />
      </div>
    </AbsoluteFill>
  );
};

const Final = ({ letras, quadros }) => {
  const f = useCurrentFrame();
  const chama = entre(f, 14, 24, 0, 1, mola);
  const volta = f >= 52;
  if (volta) return <Gancho letras={letras} quadros={quadros} f={0} />;
  const aperta = f >= 34 && f < 39 ? 0.93 : 1;
  return (
    <AbsoluteFill style={{ background: LARANJA, alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 400, left: 60, right: 60, textAlign: 'center', fontFamily: TITULO, fontWeight: 800, fontSize: 150, lineHeight: 1, color: TINTA }}>
        {['QUER', 'TESTAR?'].map((p, i) => <div key={p} style={{ transform: `scale(${entre(f, i * 5, i * 5 + 8, 0.3, 1, mola)})`, opacity: f >= i * 5 ? 1 : 0 }}>{p}</div>)}
      </div>
      <div style={{ position: 'absolute', top: 860, transform: `scale(${chama * aperta})`, background: TINTA, color: CREME, borderRadius: 60, padding: '42px 76px 54px', textAlign: 'center', fontFamily: TITULO, fontWeight: 800, lineHeight: 1 }}>
        <div style={{ fontSize: 66 }}>comenta</div><div style={{ fontSize: 250, color: '#fff' }}>APP</div>
      </div>
      <Cursor x={interpolate(f, [20, 33], [1150, 640], { ...trava, easing: sai })} y={interpolate(f, [20, 33], [1700, 1190], { ...trava, easing: sai })} aperto={aperta === 1 ? 1 : 0.86} />
    </AbsoluteFill>
  );
};

const CORTES = [
  [90, 15, () => <Soco de={1.3}><Janela src="cenas/p-inicio.mp4" inicio={10.6} foco={[1060, 60, 1500, 1540]} topo={600} /></Soco>],
  [105, 15, () => <Soco lado={1}><Janela src="reel/editor.mp4" inicio={6.2} foco={[900, 150, 1500, 1400]} topo={640} /></Soco>],
  [120, 15, () => <Soco lado={-1}><Celular src="reel/pasta.mp4" inicio={2.5} /></Soco>],
  [135, 15, () => <Soco lado={1}><Celular src="reel/painel.mp4" inicio={2.2} desce={540} /></Soco>],
  [150, 30, () => <Soco><Janela src="reel/editor.mp4" inicio={3.05} vel={1.7} foco={[1060, 150, 1480, 1300]} topo={710} /></Soco>],
  [180, 30, () => <Soco lado={-1}><Janela src="reel/editor.mp4" inicio={5.5} vel={1.6} foco={[620, 300, 1440, 1300]} topo={710} /></Soco>],
  [210, 45, () => <Soco lado={1}><Gravacao src="cenas/legendas.mp4" inicio={3.4} vel={1.1} x={1074} y={118} w={388} h={690} larguraFonte={2560} alturaFonte={1600} /></Soco>],
  [255, 45, () => <Soco><Versao3d /></Soco>],
  [300, 45, () => <Soco><Grade fase="modelo" /></Soco>],
  [345, 60, () => <Grade fase="todos" />],
  [405, 45, () => <Soco lado={-1}><Metadados /></Soco>],
  [450, 45, () => <Soco lado={1}><Celular src="reel/contas.mp4" inicio={0} vel={2} desce={540} /></Soco>],
  [495, 45, () => <Soco><Celular src="reel/painel.mp4" inicio={1.75} vel={0.8} desce={470} /></Soco>],
];
const LEGENDAS = [
  [90, 60, { palavras: ['UM', 'APP', 'DE', '*VÍDEO', 'INTEIRO'], passo: 11 }],
  [150, 60, { numero: 1, palavras: ['EDITA', 'NO', '*NAVEGADOR'], passo: 8 }],
  [210, 45, { numero: 2, palavras: ['*LEGENDA', 'SOZINHO'], passo: 8 }],
  [255, 45, { numero: 3, palavras: ['GIRA', 'EM', '*3D'], passo: 7 }],
  [300, 45, { numero: 4, palavras: ['EDITA', '*UM…'], passo: 8, sombra: false }],
  [345, 60, { numero: 4, palavras: ['…E', 'REPETE', 'EM', '*TODOS'], passo: 6, sombra: false }],
  [405, 45, { numero: 5, palavras: ['APAGA', 'O', '*GPS'], passo: 7, sombra: false }],
  [450, 45, { numero: 6, palavras: ['POSTA', 'EM', '*4', 'CONTAS'], passo: 6 }],
  [495, 45, { numero: 7, palavras: ['MOSTRA', 'OS', '*NÚMEROS'], passo: 7 }],
];

export const Reel = () => {
  const pronta = useFontes();
  const f = useCurrentFrame();
  const letras = useMemo(() => (pronta ? montarLetras() : null), [pronta]);
  const quadros = useMemo(() => (letras ? simular(letras) : null), [letras]);
  if (!quadros) return null;
  return (
    <AbsoluteFill style={{ background: TINTA }}>
      {f < 90 && <Gancho letras={letras} quadros={quadros} f={f} />}
      {CORTES.map(([de, dur, el]) => <Sequence key={de} from={de} durationInFrames={dur}>{el()}</Sequence>)}
      {LEGENDAS.map(([de, dur, p]) => <Sequence key={`l${de}`} from={de} durationInFrames={dur}><Legenda {...p} /></Sequence>)}
      <Sequence from={540}><Final letras={letras} quadros={quadros} /></Sequence>
      <Audio src={staticFile('trilha-reel.wav')} />
    </AbsoluteFill>
  );
};
