// ============================================================
// Reel.tsx — Vídeo vertical em motion graphics (Remotion)
// Fundo animado + cena da vez + legenda palavra por palavra + barra de progresso.
// Cada cena vem do roteiro (props/dN.json), com início e fim tirados da narração.
// ============================================================
import React from 'react';
import { AbsoluteFill, Sequence, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring, Easing } from 'remotion';
import { loadFont } from '@remotion/fonts';

// fonte local (Montserrat, licença OFL): não depende de internet na hora de renderizar
const fontFamily = 'Montserrat';
for (const w of ['500', '600', '700', '800', '900']) for (const sub of ['latin', 'latin-ext']) {
  loadFont({ family: fontFamily, url: staticFile(`fontes/montserrat-${sub}-${w}-normal.woff2`), weight: w, unicodeRange: sub === 'latin' ? 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' : 'U+0100-024F, U+0259, U+1E00-1EFF, U+2020, U+20A0-20AB, U+20AD-20CF, U+2113, U+2C60-2C7F, U+A720-A7FF' });
}

export type Cena = { tipo: string; inicio: number; fim: number; [k: string]: any };
export type Props = { dia: number; titulo: string; cor: string; duracao: number; cenas: Cena[]; palavras: { w: string; t0: number; t1: number }[] };

const BRANCO = '#F7F7FB';
const CINZA = 'rgba(235,235,255,0.72)';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// entrada com mola (passa um pouco do ponto e volta, parece "vivo")
function useEntrada(atraso = 0, dur = 22) {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: f - atraso, fps, config: { damping: 13, stiffness: 140, mass: 0.7 }, durationInFrames: dur });
}
const Emoji: React.FC<{ cod: string; tam: number; style?: React.CSSProperties }> = ({ cod, tam, style }) => (
  <Img src={staticFile(`emoji/${cod}.svg`)} style={{ width: tam, height: tam, filter: 'drop-shadow(0 14px 30px rgba(0,0,0,.45))', ...style }} />
);

// ---------------- FUNDO: bolhas de luz se movendo + grade + grão ----------------
const Fundo: React.FC<{ cor: string }> = ({ cor }) => {
  const f = useCurrentFrame();
  const bolha = (x: number, y: number, r: number, c: string, v: number, fase: number) => (
    <div style={{ position: 'absolute', left: x + Math.sin(f / 60 * v + fase) * 120, top: y + Math.cos(f / 70 * v + fase) * 140, width: r, height: r, borderRadius: '50%', background: `radial-gradient(circle, ${c} 0%, transparent 65%)`, filter: 'blur(40px)', opacity: 0.55 }} />
  );
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(165deg, #0d0b1f 0%, #090913 55%, #07070d 100%)', overflow: 'hidden' }}>
      {bolha(-250, 150, 1100, cor, 1, 0)}
      {bolha(400, 900, 1200, '#5b3cff', 0.8, 2)}
      {bolha(-300, 1300, 1000, '#00b3ff', 0.6, 4)}
      {/* grade sutil em perspectiva */}
      <AbsoluteFill style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)', backgroundSize: '90px 90px', backgroundPosition: `0 ${(f * 0.6) % 90}px`, maskImage: 'radial-gradient(ellipse at 50% 45%, black 20%, transparent 75%)', WebkitMaskImage: 'radial-gradient(ellipse at 50% 45%, black 20%, transparent 75%)' }} />
      {/* vinheta */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(0,0,0,.65) 100%)' }} />
      {/* grão de filme (muda a cada quadro) */}
      <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: 'overlay' }}>
        <svg width="1080" height="1920"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 30} /></filter><rect width="100%" height="100%" filter="url(#g)" /></svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// cartão de vidro (glassmorphism)
const Vidro: React.FC<{ style?: React.CSSProperties; cor?: string; children: React.ReactNode }> = ({ style, cor, children }) => (
  <div style={{ background: 'linear-gradient(145deg, rgba(255,255,255,.13), rgba(255,255,255,.04))', border: '2px solid rgba(255,255,255,.16)', borderRadius: 48, boxShadow: `0 40px 90px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.25)${cor ? `, 0 0 80px ${cor}33` : ''}`, backdropFilter: 'blur(24px)', ...style }}>{children}</div>
);
const Pilula: React.FC<{ cor: string; children: React.ReactNode; a?: number }> = ({ cor, children, a = 1 }) => (
  <div style={{ display: 'inline-block', padding: '14px 34px', borderRadius: 999, background: cor, color: '#0a0a12', fontWeight: 900, fontSize: 40, letterSpacing: 3, transform: `scale(${a})`, boxShadow: `0 10px 40px ${cor}66` }}>{children}</div>
);
// texto com palavra em destaque colorida
const ComDestaque: React.FC<{ texto: string; destaque?: string; cor: string; tam: number; atraso?: number }> = ({ texto, destaque, cor, tam, atraso = 4 }) => {
  const f = useCurrentFrame();
  const ws = texto.split(' ');
  const alvo = (destaque || '').split(' ');
  return (
    <div style={{ fontSize: tam, fontWeight: 900, lineHeight: 1.08, color: BRANCO, textAlign: 'center', letterSpacing: -1 }}>
      {ws.map((w, i) => {
        const k = interpolate(f, [atraso + i * 3, atraso + i * 3 + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
        const on = alvo.includes(w);
        return <span key={i} style={{ display: 'inline-block', marginRight: tam * 0.25, opacity: k, transform: `translateY(${(1 - k) * 40}px) scale(${0.8 + 0.2 * k})`, color: on ? cor : BRANCO, textShadow: on ? `0 0 40px ${cor}aa` : '0 6px 30px rgba(0,0,0,.5)' }}>{w}</span>;
      })}
    </div>
  );
};

// ---------------- CENAS ----------------
const Gancho: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const f = useCurrentFrame(); const e = useEntrada(0);
  const zoom = interpolate(f, [0, 90], [1.0, 1.07], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 380, transform: `scale(${zoom})` }}>
      <div style={{ transform: `scale(${e}) rotate(${(1 - e) * -20 + Math.sin(f / 9) * 4}deg)`, marginBottom: 50 }}><Emoji cod={c.emoji} tam={250} /></div>
      {c.texto.map((linha: string, i: number) => {
        const k = useEntrada(4 + i * 5);
        const meio = i === 1;
        return (
          <div key={i} style={{ fontSize: meio ? 150 : 84, fontWeight: 900, color: meio ? cor : BRANCO, lineHeight: 1.02, letterSpacing: meio ? -3 : -1, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 60}px) scale(${0.85 + 0.15 * k})`, textShadow: meio ? `0 0 60px ${cor}99, 0 10px 0 rgba(0,0,0,.25)` : '0 8px 30px rgba(0,0,0,.6)', padding: '0 50px' }}>{linha}</div>
        );
      })}
    </AbsoluteFill>
  );
};

const Item: React.FC<{ c: Cena; cor: string; total: number }> = ({ c, cor, total }) => {
  const f = useCurrentFrame(); const e = useEntrada(0); const e2 = useEntrada(6);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 360 }}>
      {/* pontinhos: em qual item estamos */}
      <div style={{ display: 'flex', gap: 18, marginBottom: 60 }}>
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} style={{ width: i + 1 === c.n ? 70 : 22, height: 22, borderRadius: 11, background: i + 1 <= c.n ? cor : 'rgba(255,255,255,.2)', transition: 'none' }} />
        ))}
      </div>
      <div style={{ position: 'relative', width: 900 }}>
        <div style={{ position: 'absolute', top: -95, left: -10, fontSize: 260, fontWeight: 900, color: cor, opacity: 0.95 * e, transform: `scale(${0.6 + 0.4 * e})`, textShadow: `0 0 70px ${cor}aa`, zIndex: 2, lineHeight: 1 }}>{c.n}</div>
        <Vidro cor={cor} style={{ padding: '150px 60px 70px', transform: `translateX(${(1 - e2) * 500}px) rotate(${(1 - e2) * 8}deg)`, opacity: e2 }}>
          <div style={{ position: 'absolute', right: 50, top: 50, transform: `scale(${e2}) rotate(${Math.sin(f / 12) * 6}deg)` }}><Emoji cod={c.emoji} tam={170} /></div>
          <div style={{ fontSize: 92, fontWeight: 900, color: BRANCO, lineHeight: 1.02, letterSpacing: -1.5, maxWidth: 590 }}>{c.nome}</div>
          <div style={{ marginTop: 26, height: 8, width: interpolate(f, [10, 30], [0, 200], clamp), background: cor, borderRadius: 4 }} />
          <div style={{ marginTop: 30, fontSize: 50, fontWeight: 600, color: CINZA, lineHeight: 1.25 }}>{c.desc}</div>
        </Vidro>
      </div>
    </AbsoluteFill>
  );
};

const Frase: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const e = useEntrada(0);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 380, padding: '0 70px 380px' }}>
      <div style={{ marginBottom: 60, opacity: e }}><Pilula cor={cor} a={e}>{c.rotulo}</Pilula></div>
      <ComDestaque texto={c.texto} destaque={c.destaque} cor={cor} tam={118} />
    </AbsoluteFill>
  );
};

const Comparar: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const f = useCurrentFrame(); const e1 = useEntrada(0); const e2 = useEntrada(14);
  const risco = interpolate(f, [10, 24], [0, 100], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 50, paddingBottom: 380 }}>
      <Vidro style={{ width: 880, padding: '50px 60px', transform: `translateY(${(1 - e1) * -200}px)`, opacity: e1 * 0.85, borderColor: 'rgba(255,90,110,.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}><Emoji cod="274c" tam={90} /><span style={{ fontSize: 40, fontWeight: 800, color: '#ff6b81', letterSpacing: 3 }}>GENÉRICO</span></div>
        <div style={{ position: 'relative', fontSize: 78, fontWeight: 800, color: CINZA, marginTop: 20 }}>{c.ruim}
          <div style={{ position: 'absolute', left: 0, top: '52%', height: 10, width: `${risco}%`, background: '#ff5c7a', borderRadius: 5 }} /></div>
      </Vidro>
      <Vidro cor={cor} style={{ width: 880, padding: '50px 60px', transform: `translateY(${(1 - e2) * 200}px) scale(${0.9 + 0.1 * e2})`, opacity: e2, borderColor: cor }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}><Emoji cod="2705" tam={90} /><span style={{ fontSize: 40, fontWeight: 800, color: cor, letterSpacing: 3 }}>ESPECÍFICO</span></div>
        <div style={{ fontSize: 84, fontWeight: 900, color: BRANCO, marginTop: 20, lineHeight: 1.05 }}>{c.bom}</div>
      </Vidro>
    </AbsoluteFill>
  );
};

const Passos: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const e = useEntrada(0);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 380 }}>
      <div style={{ marginBottom: 60 }}><Pilula cor={cor} a={e}>{c.titulo.toUpperCase()}</Pilula></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34, width: 860 }}>
        {c.passos.map((p: string, i: number) => {
          const k = useEntrada(8 + i * 9);
          return (
            <Vidro key={i} cor={cor} style={{ display: 'flex', alignItems: 'center', gap: 36, padding: '40px 50px', opacity: k, transform: `translateX(${(1 - k) * (i % 2 ? 300 : -300)}px)` }}>
              <div style={{ width: 96, height: 96, borderRadius: 48, background: cor, color: '#0a0a12', fontSize: 54, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transform: `scale(${k})` }}>{c.passos.length > 1 ? i + 1 : '✓'}</div>
              <div style={{ fontSize: 72, fontWeight: 900, color: BRANCO, lineHeight: 1.05 }}>{p}</div>
            </Vidro>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Chat: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const e = useEntrada(0);
  const dur = (c.fim - c.inicio) * fps;
  // pergunta digitando (0–32%), "digitando..." (34–42%), resposta (42–70%) e fica parada para ler
  const nPerg = Math.floor(interpolate(f, [6, dur * 0.32], [0, c.pergunta.length], clamp));
  const digitando = f > dur * 0.34 && f < dur * 0.42;
  const nResp = Math.floor(interpolate(f, [dur * 0.42, dur * 0.7], [0, c.resposta.length], clamp));
  const bal = (txt: string, eu: boolean, k = 1) => (
    <div style={{ alignSelf: eu ? 'flex-end' : 'flex-start', maxWidth: 600, padding: '26px 32px', borderRadius: 36, borderBottomRightRadius: eu ? 8 : 36, borderBottomLeftRadius: eu ? 36 : 8, background: eu ? cor : 'rgba(255,255,255,.12)', color: eu ? '#0a0a12' : BRANCO, fontSize: 34, fontWeight: eu ? 700 : 600, lineHeight: 1.3, opacity: k }}>{txt}</div>
  );
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 360 }}>
      <div style={{ width: 760, height: 1180, borderRadius: 90, background: '#0b0b14', border: '14px solid #22222e', boxShadow: `0 50px 120px rgba(0,0,0,.6), 0 0 100px ${cor}33`, transform: `translateY(${(1 - e) * 600}px) rotate(${(1 - e) * -6}deg)`, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ height: 150, display: 'flex', alignItems: 'center', gap: 24, padding: '40px 40px 0', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: `linear-gradient(135deg, ${cor}, #5b3cff)` }} />
          <div style={{ color: BRANCO, fontSize: 38, fontWeight: 800 }}>Assistente de IA</div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 30, padding: 36, justifyContent: 'flex-end' }}>
          {bal(c.pergunta.slice(0, nPerg) + (nPerg < c.pergunta.length && nPerg > 0 ? '▍' : ''), true)}
          {digitando && <div style={{ alignSelf: 'flex-start', padding: '24px 32px', borderRadius: 36, background: 'rgba(255,255,255,.12)', display: 'flex', gap: 12 }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: 18, height: 18, borderRadius: 9, background: BRANCO, opacity: 0.4 + 0.6 * Math.abs(Math.sin(f / 5 + i)) }} />)}</div>}
          {nResp > 0 && bal(c.resposta.slice(0, nResp), false)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Mito: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const dur = (c.fim - c.inicio) * fps;
  const e1 = useEntrada(0); const e2 = useEntrada(Math.round(dur * 0.42));
  const risco = interpolate(f, [dur * 0.3, dur * 0.42], [0, 100], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 50, paddingBottom: 380 }}>
      <Vidro style={{ width: 880, padding: '50px 60px', opacity: e1 * (1 - 0.35 * (risco / 100)), transform: `scale(${0.9 + 0.1 * e1})`, borderColor: 'rgba(255,90,110,.6)' }}>
        <Pilula cor="#ff5c7a">MITO</Pilula>
        <div style={{ position: 'relative', fontSize: 70, fontWeight: 800, color: BRANCO, marginTop: 30, lineHeight: 1.1 }}>{c.mito}
          <div style={{ position: 'absolute', left: 0, top: '50%', height: 10, width: `${risco}%`, background: '#ff5c7a', borderRadius: 5, transform: 'rotate(-3deg)' }} /></div>
      </Vidro>
      <Vidro cor={cor} style={{ width: 880, padding: '50px 60px', opacity: e2, transform: `translateY(${(1 - e2) * 200}px) scale(${0.9 + 0.1 * e2})`, borderColor: cor }}>
        <Pilula cor={cor}>VERDADE</Pilula>
        <div style={{ marginTop: 30 }}><ComDestaque texto={c.verdade} destaque="TAREFAS" cor={cor} tam={76} atraso={Math.round(dur * 0.45)} /></div>
      </Vidro>
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ c: Cena; cor: string }> = ({ c, cor }) => {
  const f = useCurrentFrame(); const e = useEntrada(0);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 380 }}>
      <div style={{ display: 'flex', gap: 60, marginBottom: 70 }}>
        {['2764', '1f4be', '1f514'].map((cod, i) => {
          const k = useEntrada(4 + i * 5);
          return <div key={cod} style={{ width: 190, height: 190, borderRadius: 60, background: 'rgba(255,255,255,.1)', border: '2px solid rgba(255,255,255,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${k}) translateY(${Math.sin(f / 8 + i) * 10}px)` }}><Emoji cod={cod} tam={110} /></div>;
        })}
      </div>
      <div style={{ fontSize: 112, fontWeight: 900, color: BRANCO, textAlign: 'center', lineHeight: 1.02, padding: '0 60px', transform: `scale(${0.8 + 0.2 * e})`, opacity: e, letterSpacing: -2 }}>{c.texto}</div>
      <div style={{ marginTop: 40, opacity: e }}><Pilula cor={cor}>{c.sub.toUpperCase()}</Pilula></div>
      <div style={{ marginTop: 60, transform: `translateY(${Math.abs(Math.sin(f / 6)) * 24}px)` }}><Emoji cod="1f447" tam={120} /></div>
    </AbsoluteFill>
  );
};

// ---------------- LEGENDA palavra por palavra ----------------
const Legenda: React.FC<{ palavras: Props['palavras']; cor: string }> = ({ palavras, cor }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const t = f / fps;
  // grupos de até 3 palavras (quebra também em pausas)
  const grupos: { ini: number; fim: number; ps: typeof palavras }[] = [];
  palavras.forEach((p, i) => {
    const g = grupos[grupos.length - 1];
    if (!g || g.ps.length >= 3 || p.t0 - g.fim > 0.17 || /[.!?:,]$/.test(palavras[i - 1]?.w || '')) grupos.push({ ini: p.t0, fim: p.t1, ps: [p] });
    else { g.ps.push(p); g.fim = p.t1; }
  });
  const g = grupos.find((x, i) => t >= x.ini - 0.05 && t < (grupos[i + 1]?.ini ?? x.fim + 0.6) - 0.02);
  if (!g) return null;
  const entrada = interpolate(t, [g.ini - 0.05, g.ini + 0.08], [0.85, 1], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 330 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px 40px', padding: '0 70px', transform: `scale(${entrada})` }}>
        {g.ps.map((p, i) => {
          const prox = g.ps[i + 1];
          const ativa = t >= p.t0 - 0.03 && (prox ? t < prox.t0 - 0.03 : t < p.t1 + 0.25);
          return <span key={i} style={{ fontSize: 86, fontWeight: 900, color: ativa ? cor : BRANCO, textTransform: 'uppercase', letterSpacing: -1, transform: `scale(${ativa ? 1.1 : 1})`, display: 'inline-block', WebkitTextStroke: '3px rgba(0,0,0,.85)', paintOrder: 'stroke fill', textShadow: '0 8px 0 rgba(0,0,0,.55), 0 0 30px rgba(0,0,0,.5)' }}>{p.w.replace(/[.,!?:;]+$/, '')}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------------- VÍDEO ----------------
export const Reel: React.FC<Props> = ({ cor, cenas, palavras, duracao }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const total = cenas.filter((c) => c.tipo === 'item').length;
  return (
    <AbsoluteFill style={{ fontFamily, backgroundColor: '#07070d' }}>
      <Fundo cor={cor} />
      {cenas.map((c, i) => {
        const de = Math.round(c.inicio * fps), ate = Math.round(c.fim * fps);
        const Comp: any = { gancho: Gancho, item: Item, frase: Frase, comparar: Comparar, passos: Passos, chat: Chat, mito: Mito, cta: Cta }[c.tipo];
        return (
          <Sequence key={i} from={de} durationInFrames={Math.max(1, ate - de)}>
            <Saida dur={ate - de}><Comp c={c} cor={cor} total={total} /></Saida>
          </Sequence>
        );
      })}
      <Legenda palavras={palavras} cor={cor} />
      {/* barra de progresso + assinatura */}
      <div style={{ position: 'absolute', top: 0, left: 0, height: 12, width: `${(f / (duracao * fps)) * 100}%`, background: cor, boxShadow: `0 0 30px ${cor}` }} />
      <div style={{ position: 'absolute', top: 70, width: '100%', textAlign: 'center', fontSize: 34, fontWeight: 700, color: 'rgba(255,255,255,.55)', letterSpacing: 4 }}>IA & RENDA ONLINE</div>
    </AbsoluteFill>
  );
};
// saída rápida de cada cena (some com zoom e desfoque nos últimos quadros)
const Saida: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [dur - 7, dur], [0, 1], clamp);
  return <AbsoluteFill style={{ opacity: 1 - k, transform: `scale(${1 + k * 0.12})`, filter: `blur(${k * 16}px)` }}>{children}</AbsoluteFill>;
};
