// ============================================================
// marketing/src/plataforma.jsx — Comercial da PLATAFORMA (v2): Editor PRO · Open Studio
// ------------------------------------------------------------
// Dois formatos com o MESMO roteiro (o layout se adapta sozinho):
//   "Plataforma"      1080×1920 (Reels, TikTok, Shorts)
//   "PlataformaWide"  1920×1080 (YouTube, página de vendas)
// As telas são gravações REAIS da plataforma (capturar-plataforma.mjs), mostradas
// INTEIRAS e rolando de cima a baixo. A batida da trilha entra aos 4,3 s.
// ============================================================
import React from 'react';
import {
  AbsoluteFill, Sequence, OffthreadVideo, Audio, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring,
  Easing, delayRender, continueRender,
} from 'remotion';

const COR = { fundo: '#0b0d12', painel: '#1b1e25', linha: 'rgba(255,255,255,.09)', texto: '#eeeae3', texto2: '#9aa1ae', laranja: '#ff6a2c', claro: '#ff8a3d', verde: '#36c5b0' };
const DEGRADE = 'linear-gradient(135deg, #ff4a1c, #ff8a3d)';
const TITULO = '"Bricolage Grotesque", sans-serif';
const CORPO = 'Manrope, sans-serif';
const MONO = '"JetBrains Mono", monospace';

// ---------- Fontes (espera carregar antes do 1º quadro) ----------
const fontes = [
  ['Bricolage Grotesque', 'Bricolage-ExtraBold.woff2', '800'], ['Bricolage Grotesque', 'Bricolage-Bold.woff2', '700'],
  ['Manrope', 'Manrope-Medium.woff2', '500'], ['Manrope', 'Manrope-Bold.woff2', '700'], ['JetBrains Mono', 'JetBrainsMono.woff2', '500'],
];
if (typeof window !== 'undefined' && typeof FontFace !== 'undefined') {
  const espera = delayRender('fontes-plataforma');
  Promise.all(fontes.map(([familia, arq, peso]) => new FontFace(familia, `url(${staticFile(`fontes/${arq}`)})`, { weight: peso }).load().then((f) => document.fonts.add(f))))
    .then(() => continueRender(espera)).catch(() => continueRender(espera));
}

// ---------- Ajudantes ----------
const suave = Easing.bezier(0.22, 1, 0.36, 1);
const useVertical = () => { const { width, height } = useVideoConfig(); return height > width; };
function useEntrada(atraso = 0, amortecimento = 15) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - atraso, fps, config: { damping: amortecimento, mass: 0.7 } });
}
function useSaida(duracao, quadros = 8) {
  const f = useCurrentFrame();
  return interpolate(f, [duracao - quadros, duracao], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}
const Palavra = ({ children, atraso, cor }) => {
  const e = useEntrada(atraso);
  return (
    <span style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.08em', marginRight: '0.22em' }}>
      <span style={{ display: 'inline-block', transform: `translateY(${(1 - e) * 105}%)`, ...(cor ? { background: DEGRADE, WebkitBackgroundClip: 'text', color: 'transparent' } : {}) }}>{children}</span>
    </span>
  );
};
const Palavras = ({ texto, atraso = 0, passo = 3, destaque = [] }) => (
  <span>{texto.split(' ').map((p, i) => <Palavra key={i} atraso={atraso + i * passo} cor={destaque.includes(i)}>{p}</Palavra>)}</span>
);

// ---------- Fundo: profundo, com brilhos que respiram ----------
const Fundo = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: COR.fundo, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: width * 0.75 - 800, top: -700 + 40 * Math.sin(f / 40), width: 1600, height: 1600, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,74,28,${0.2 + 0.05 * Math.sin(f / 22)}) 0%, rgba(255,74,28,0) 60%)` }} />
      <div style={{ position: 'absolute', left: -600, top: height - 700 + 40 * Math.cos(f / 50), width: 1300, height: 1300, borderRadius: '50%', background: 'radial-gradient(circle, rgba(109,124,255,.14) 0%, rgba(109,124,255,0) 60%)' }} />
    </AbsoluteFill>
  );
};

// ---------- Janela com a gravação INTEIRA (a página rola dentro dela) ----------
const Janela = ({ cena, inicio = 0, velocidade = 1, largura, atraso = 0 }) => {
  const f = useCurrentFrame();
  const e = useEntrada(atraso, 18);
  const altura = Math.round(largura * 0.625); // 2560×1600
  const inclina = interpolate(f, [0, 40], [16, 0], { extrapolateRight: 'clamp', easing: suave });
  return (
    <div style={{ perspective: 2200 }}>
      <div style={{
        width: largura, height: altura + 44, borderRadius: 26, overflow: 'hidden', background: '#101217',
        boxShadow: '0 0 0 1.5px rgba(255,255,255,.1), 0 50px 110px -20px rgba(0,0,0,.8), 0 0 120px -40px rgba(255,106,44,.45)',
        transform: `translateY(${(1 - e) * 160}px) rotateX(${inclina}deg) scale(${0.92 + 0.08 * e})`, transformOrigin: '50% 100%', opacity: e,
      }}>
        {/* barra de navegador */}
        <div style={{ height: 44, display: 'flex', alignItems: 'center', gap: 9, padding: '0 18px', background: '#16181e', borderBottom: '1px solid rgba(255,255,255,.06)' }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: '50%', background: c }} />)}
          <span style={{ marginLeft: 16, fontFamily: MONO, fontSize: 17, color: COR.texto2, background: 'rgba(255,255,255,.05)', padding: '5px 16px', borderRadius: 999 }}>localhost:3001</span>
        </div>
        <OffthreadVideo src={staticFile(`cenas/${cena}.mp4`)} startFrom={Math.round(inicio * 30)} playbackRate={velocidade} muted style={{ width: largura, height: altura, display: 'block' }} />
      </div>
    </div>
  );
};

// ---------- Celular com a Versão 3D real ----------
const Celular = ({ largura = 300, atraso = 0, inclinar = 0 }) => {
  const e = useEntrada(atraso, 14);
  const f = useCurrentFrame();
  return (
    <div style={{
      width: largura, height: largura * 16 / 9 + 24, borderRadius: largura * 0.13, padding: 12, background: '#07080b',
      boxShadow: '0 0 0 2px rgba(255,255,255,.12), 0 40px 90px rgba(0,0,0,.7), 0 0 90px -20px rgba(255,106,44,.6)',
      transform: `translateY(${(1 - e) * 260}px) rotate(${inclinar + (1 - e) * 10 + Math.sin(f / 30) * 1.2}deg)`, opacity: e,
    }}>
      <div style={{ width: '100%', height: '100%', borderRadius: largura * 0.1, overflow: 'hidden' }}>
        <OffthreadVideo src={staticFile('versao3d.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    </div>
  );
};

// ---------- Cena de recurso (layout muda com o formato) ----------
const Recurso = ({ numero, total = '05', titulo, destaque, apoio, duracao, janela, extra }) => {
  const vertical = useVertical();
  const saida = useSaida(duracao);
  const eNum = useEntrada(0);
  const eApoio = useEntrada(16);
  const cabecalho = (
    <>
      <div style={{ fontFamily: MONO, fontSize: vertical ? 32 : 26, color: COR.claro, letterSpacing: 3, opacity: eNum, transform: `translateX(${(1 - eNum) * -30}px)` }}>{numero} / {total}</div>
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: vertical ? 86 : 74, lineHeight: 1.02, color: COR.texto, marginTop: 16, letterSpacing: -2 }}>
        <Palavras texto={titulo} atraso={3} destaque={destaque} />
      </div>
      <div style={{ fontFamily: CORPO, fontWeight: 500, fontSize: vertical ? 38 : 30, lineHeight: 1.4, color: COR.texto2, marginTop: vertical ? 0 : 26, opacity: eApoio, transform: `translateY(${(1 - eApoio) * 24}px)` }}>{vertical ? null : apoio}</div>
    </>
  );
  if (vertical) {
    return (
      <AbsoluteFill style={{ opacity: saida }}>
        <div style={{ position: 'absolute', top: 150, left: 70, right: 70 }}>{cabecalho}</div>
        <div style={{ position: 'absolute', top: 640, left: 40 }}>{janela(1000)}</div>
        {extra ? <div style={{ position: 'absolute', top: 1060, right: 60 }}>{extra(250)}</div> : null}
        <div style={{ position: 'absolute', top: 1420, left: 70, right: extra ? 360 : 70, fontFamily: CORPO, fontWeight: 500, fontSize: 40, lineHeight: 1.38, color: COR.texto2, opacity: eApoio, transform: `translateY(${(1 - eApoio) * 24}px)` }}>{apoio}</div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ opacity: saida }}>
      <div style={{ position: 'absolute', top: 200, left: 100, width: 560 }}>{cabecalho}</div>
      <div style={{ position: 'absolute', top: 150, left: 720 }}>{janela(1120)}</div>
      {extra ? <div style={{ position: 'absolute', top: 520, left: 1580 }}>{extra(250)}</div> : null}
    </AbsoluteFill>
  );
};

// ---------- 1) GANCHO ----------
const Gancho = () => {
  const vertical = useVertical();
  const f = useCurrentFrame();
  const risco = interpolate(f, [86, 98], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: suave });
  const saida = useSaida(122, 6);
  const tam = vertical ? 104 : 96;
  return (
    <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? '0 80px' : '0 220px', opacity: saida }}>
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.05, color: COR.texto, letterSpacing: -2 }}>
        <Palavras texto="Editar. Limpar. Postar em 4 contas." atraso={4} passo={4} />
      </div>
      <Sequence from={46} layout="none">
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.05, color: COR.texto2, letterSpacing: -2, marginTop: 34 }}>
          <Palavras texto="Em" passo={4} />
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <Palavras texto="7 abas diferentes?" atraso={4} passo={4} />
            <span style={{ position: 'absolute', left: 0, top: '50%', height: 12, borderRadius: 6, background: DEGRADE, width: `${risco * 96}%` }} />
          </span>
        </div>
      </Sequence>
    </AbsoluteFill>
  );
};

// ---------- 2) REVELAÇÃO + página inicial rolando ----------
const Logo = ({ tamanho = 120 }) => (
  <div style={{ width: tamanho, height: tamanho, borderRadius: '50%', background: DEGRADE, position: 'relative', boxShadow: `0 0 0 ${tamanho * 0.08}px rgba(255,106,44,.18), 0 20px 50px -10px rgba(255,74,28,.8)` }}>
    <div style={{ position: 'absolute', left: tamanho * 0.4, top: tamanho * 0.28, borderTop: `${tamanho * 0.22}px solid transparent`, borderBottom: `${tamanho * 0.22}px solid transparent`, borderLeft: `${tamanho * 0.32}px solid #fff` }} />
  </div>
);
const Revelacao = ({ duracao }) => {
  const vertical = useVertical();
  const f = useCurrentFrame();
  const eLogo = useEntrada(0, 11);
  const saida = useSaida(duracao);
  const flash = interpolate(f, [0, 7], [0.5, 0], { extrapolateRight: 'clamp' });
  const marca = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 28, transform: `scale(${0.6 + 0.4 * eLogo})`, opacity: eLogo }}>
      <Logo tamanho={vertical ? 120 : 84} />
      <div>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: vertical ? 112 : 78, color: COR.texto, letterSpacing: -3, lineHeight: 1 }}>Editor <span style={{ background: DEGRADE, WebkitBackgroundClip: 'text', color: 'transparent' }}>PRO</span></div>
        <div style={{ fontFamily: MONO, fontSize: vertical ? 30 : 26, color: COR.texto2, letterSpacing: 6, marginTop: 8 }}>· OPEN STUDIO ·</div>
      </div>
    </div>
  );
  const frase = <div style={{ fontFamily: CORPO, fontWeight: 500, fontSize: vertical ? 46 : 40, lineHeight: 1.3, color: COR.texto2 }}><Palavras texto="Sua operação de conteúdo inteira, num lugar só." atraso={10} passo={2} destaque={[5, 6, 7]} /></div>;
  return (
    <AbsoluteFill style={{ opacity: saida }}>
      {vertical ? (
        <>
          <div style={{ position: 'absolute', top: 200, left: 70 }}>{marca}</div>
          <div style={{ position: 'absolute', top: 480, left: 70, right: 70 }}>{frase}</div>
          <div style={{ position: 'absolute', top: 820, left: 40 }}><Janela cena="p-inicio" inicio={8.3} velocidade={1.3} largura={1000} atraso={14} /></div>
        </>
      ) : (
        <>
          <div style={{ position: 'absolute', top: 260, left: 100 }}>{marca}</div>
          <div style={{ position: 'absolute', top: 560, left: 100, width: 560 }}>{frase}</div>
          <div style={{ position: 'absolute', top: 150, left: 720 }}><Janela cena="p-inicio" inicio={8.3} velocidade={1.3} largura={1120} atraso={14} /></div>
        </>
      )}
      <AbsoluteFill style={{ background: DEGRADE, opacity: flash }} />
    </AbsoluteFill>
  );
};

// ---------- 3) FINAL ----------
const Final = () => {
  const vertical = useVertical();
  const f = useCurrentFrame();
  const eTxt = useEntrada(14);
  const eSelos = useEntrada(30);
  const brilho = 0.5 + 0.5 * Math.sin(f / 9);
  const selos = (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: vertical ? 'center' : 'flex-start', opacity: eSelos, transform: `translateY(${(1 - eSelos) * 30}px)` }}>
      {['APIs oficiais', 'Várias contas', 'Roda no seu computador'].map((t) => (
        <div key={t} style={{ fontFamily: CORPO, fontWeight: 700, fontSize: vertical ? 32 : 28, color: COR.texto, padding: '13px 26px', borderRadius: 999, border: '1.5px solid rgba(255,255,255,.12)', background: 'rgba(255,255,255,.05)' }}>{t}</div>
      ))}
    </div>
  );
  const titulo = (
    <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: vertical ? 98 : 92, lineHeight: 1.02, color: COR.texto, letterSpacing: -2.5 }}>
      <Palavras texto="Do bruto ao post. Em todas as contas." atraso={10} passo={3} destaque={[5, 6]} />
    </div>
  );
  const assinatura = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, opacity: eSelos }}>
      <div style={{ filter: `drop-shadow(0 0 ${20 + brilho * 30}px rgba(255,106,44,${0.4 + brilho * 0.3}))` }}><Logo tamanho={68} /></div>
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 56, color: COR.texto }}>Editor <span style={{ background: DEGRADE, WebkitBackgroundClip: 'text', color: 'transparent' }}>PRO</span> <span style={{ fontWeight: 700, color: COR.texto2, fontSize: 40 }}>· Open Studio</span></div>
    </div>
  );
  if (vertical) {
    return (
      <AbsoluteFill style={{ alignItems: 'center' }}>
        <div style={{ position: 'absolute', top: 110 }}><Celular largura={410} /></div>
        <div style={{ position: 'absolute', top: 900, fontFamily: MONO, fontSize: 28, color: COR.texto2, opacity: eTxt }}>↑ versão 3D gerada pela plataforma</div>
        <div style={{ position: 'absolute', top: 980, left: 70, right: 70, textAlign: 'center' }}>{titulo}</div>
        <div style={{ position: 'absolute', top: 1360, left: 60, right: 60 }}>{selos}</div>
        <div style={{ position: 'absolute', top: 1620 }}>{assinatura}</div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 210, left: 110, width: 1060 }}>{titulo}</div>
      <div style={{ position: 'absolute', top: 600, left: 110 }}>{selos}</div>
      <div style={{ position: 'absolute', top: 820, left: 110 }}>{assinatura}</div>
      <div style={{ position: 'absolute', top: 90, left: 1400 }}><Celular largura={440} inclinar={4} /></div>
    </AbsoluteFill>
  );
};

// ---------- MONTAGEM ----------
const CENAS = [
  { dur: 124, el: () => <Gancho /> },
  { dur: 270, el: (d) => <Revelacao duracao={d} /> },
  { dur: 270, el: (d) => <Recurso numero="01" duracao={d} titulo="Um painel com tudo que importa." destaque={[2]} apoio="Posts por dia e por rede, cliques nos links, contas e próximos posts. Role e veja tudo."
      janela={(l) => <Janela cena="p-painel" inicio={0.2} velocidade={1.25} largura={l} />} /> },
  { dur: 160, el: (d) => <Recurso numero="02" duracao={d} titulo="Um vídeo. Várias contas. Ao mesmo tempo." destaque={[3, 4, 5]} apoio="Marque as contas e publique em paralelo no Instagram, TikTok e YouTube."
      janela={(l) => <Janela cena="p-contas" inicio={3.6} velocidade={2.3} largura={l} />} /> },
  { dur: 210, el: (d) => <Recurso numero="03" duracao={d} titulo="Metadados limpos em massa." destaque={[1]} apoio="GPS, modelo do celular e data somem de todos os vídeos de uma vez, sem perder qualidade."
      janela={(l) => <Janela cena="p-limpeza" inicio={0.8} velocidade={1.85} largura={l} />} /> },
  { dur: 250, el: (d) => <Recurso numero="04" duracao={d} titulo="Versões 3D para cada conta." destaque={[1]} apoio="Câmera na mão, aproximação lenta e cartão 3D, com cor e acabamento de cinema."
      janela={(l) => <Janela cena="p-versoes" inicio={1.4} velocidade={2.4} largura={l} />} extra={(l) => <Celular largura={l} atraso={40} inclinar={5} />} /> },
  { dur: 210, el: (d) => <Recurso numero="05" duracao={d} titulo="Seu Instagram, baixado em segundos." destaque={[0, 1]} apoio="Reels, posts e carrosséis do seu perfil direto para a biblioteca do editor."
      janela={(l) => <Janela cena="p-instagram" inicio={0.3} velocidade={2.1} largura={l} />} /> },
  { dur: 141, el: () => <Final /> },
];
let acumulado = 0;
const LINHA = CENAS.map((c, i) => { const de = acumulado; acumulado += c.dur - (i < CENAS.length - 1 ? 2 : 0); return { ...c, de }; });
export const DURACAO_PLATAFORMA = acumulado;

export const Plataforma = () => (
  <AbsoluteFill>
    <Fundo />
    {LINHA.map((c, i) => <Sequence key={i} from={c.de} durationInFrames={c.dur}>{c.el(c.dur)}</Sequence>)}
    <Audio src={staticFile('trilha-plataforma.wav')} />
  </AbsoluteFill>
);
