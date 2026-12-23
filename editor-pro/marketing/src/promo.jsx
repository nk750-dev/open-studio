// ============================================================
// marketing/src/promo.jsx — O comercial do Editor PRO (Reels/TikTok/Shorts, 9:16, 32 s)
// ------------------------------------------------------------
// Roteiro (a batida da trilha "entra" aos 4,3 s, junto com a revelação):
//   0,0 s  Gancho: "Gravou em 1 minuto. Vai editar por 1 hora?"
//   4,3 s  Revelação: Editor PRO
//   7,5 s  1 Monte  · 12,5 s 2 Transições e textos · 17 s 3 Cor · 20,5 s 4 Legendas · 24,5 s 5 Poste
//   28 s   Resultado (vídeo feito no próprio editor) + chamada final
// As telas são gravações REAIS do editor (capturar.mjs). Nada é simulado.
// ============================================================
import React from 'react';
import {
  AbsoluteFill, Sequence, OffthreadVideo, Audio, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring,
  Easing, delayRender, continueRender,
} from 'remotion';

export const DURACAO_PROMO = 975; // 32,5 s a 30 qps

const COR = { carvao: '#14161b', painel: '#1b1e25', linha: '#2f3440', texto: '#ece7de', texto2: '#9aa1ae', ambar: '#ffb347', video: '#6d7cff', sobre: '#b07cff', rosa: '#ff6f91', audio: '#36c5b0' };
const TITULO = '"Bricolage Grotesque", sans-serif';
const CORPO = 'Manrope, sans-serif';
const MONO = '"JetBrains Mono", monospace';

// ---------- Fontes (espera carregar antes de desenhar o 1º quadro) ----------
const fontes = [
  ['Bricolage Grotesque', 'Bricolage-ExtraBold.woff2', '800'], ['Bricolage Grotesque', 'Bricolage-Bold.woff2', '700'],
  ['Manrope', 'Manrope-Medium.woff2', '500'], ['Manrope', 'Manrope-Bold.woff2', '700'], ['JetBrains Mono', 'JetBrainsMono.woff2', '500'],
];
if (typeof window !== 'undefined' && typeof FontFace !== 'undefined') {
  const espera = delayRender('fontes');
  Promise.all(fontes.map(([familia, arq, peso]) => new FontFace(familia, `url(${staticFile(`fontes/${arq}`)})`, { weight: peso }).load().then((f) => document.fonts.add(f))))
    .then(() => continueRender(espera)).catch(() => continueRender(espera));
}

// ---------- Ajudantes de animação ----------
const suave = Easing.bezier(0.22, 1, 0.36, 1);
function useEntrada(atraso = 0, { amortecimento = 15 } = {}) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - atraso, fps, config: { damping: amortecimento, mass: 0.7 } });
}
// Some nos últimos quadros da cena
function useSaida(duracao, quadros = 8) {
  const f = useCurrentFrame();
  return interpolate(f, [duracao - quadros, duracao], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

// Palavras que sobem uma a uma
const Palavras = ({ texto, atraso = 0, passo = 3, estilo, destaque = [] }) => (
  <span style={{ display: 'inline' }}>
    {texto.split(' ').map((p, i) => <Palavra key={i} atraso={atraso + i * passo} estilo={estilo} cor={destaque.includes(i) ? COR.ambar : undefined}>{p}</Palavra>)}
  </span>
);
const Palavra = ({ children, atraso, estilo, cor }) => {
  const e = useEntrada(atraso);
  return (
    <span style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.06em', marginRight: '0.22em' }}>
      <span style={{ display: 'inline-block', transform: `translateY(${(1 - e) * 105}%)`, color: cor, ...estilo }}>{children}</span>
    </span>
  );
};

// ---------- Fundo comum: grafite com um brilho âmbar que "respira" e blocos da linha do tempo passando ----------
const Fundo = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const blocos = [
    { y: 0.12, w: 380, cor: COR.video, v: 1.2, x0: -200 }, { y: 0.17, w: 240, cor: COR.rosa, v: 0.8, x0: 500 },
    { y: 0.86, w: 300, cor: COR.audio, v: 1.0, x0: 200 }, { y: 0.91, w: 460, cor: COR.sobre, v: 0.7, x0: -400 },
  ];
  return (
    <AbsoluteFill style={{ background: COR.carvao, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: width / 2 - 700, top: height * 0.42 - 700, width: 1400, height: 1400, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,179,71,${0.14 + 0.04 * Math.sin(f / 20)}) 0%, rgba(255,179,71,0) 62%)` }} />
      {blocos.map((b, i) => (
        <div key={i} style={{ position: 'absolute', top: b.y * height, left: ((b.x0 + f * b.v * 2) % (width + 600)) - 300, width: b.w, height: 30, borderRadius: 8, background: b.cor, opacity: 0.16 }} />
      ))}
    </AbsoluteFill>
  );
};

// ---------- Janela com a gravação real e uma "câmera" que passeia pela tela ----------
// pontos: [{ q: quadro, r: [x, y, largura, altura] }] em pixels da gravação (2560×1600)
const Tela = ({ cena, inicio = 0, velocidade = 1, pontos, largura = 1000, altura = 980, atraso = 0 }) => {
  const f = useCurrentFrame();
  const e = useEntrada(atraso, { amortecimento: 18 });
  const qs = pontos.map((p) => p.q);
  const rect = [0, 1, 2, 3].map((k) => (pontos.length === 1 ? pontos[0].r[k] : interpolate(f, qs, pontos.map((p) => p.r[k]), { easing: suave, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const [rx, ry, rw, rh] = rect;
  const s = Math.max(largura / rw, altura / rh);
  const tx = largura / 2 - (rx + rw / 2) * s;
  const ty = altura / 2 - (ry + rh / 2) * s;
  return (
    <div style={{
      width: largura, height: altura, borderRadius: 34, overflow: 'hidden', position: 'relative', background: '#0f1115',
      boxShadow: `0 0 0 2px ${COR.linha}, 0 40px 90px rgba(0,0,0,.55)`, transform: `translateY(${(1 - e) * 140}px) scale(${0.94 + 0.06 * e})`, opacity: e,
    }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 2560, height: 1600, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
        <OffthreadVideo src={staticFile(`cenas/${cena}.mp4`)} startFrom={Math.round(inicio * 30)} playbackRate={velocidade} muted style={{ width: 2560, height: 1600 }} />
      </div>
    </div>
  );
};

// ---------- Cena de recurso: número + título + tela + frase de apoio ----------
const Recurso = ({ numero, titulo, destaque, apoio, duracao, tela }) => {
  const saida = useSaida(duracao);
  const eNum = useEntrada(0);
  const eApoio = useEntrada(14);
  return (
    <AbsoluteFill style={{ opacity: saida, alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 150, left: 80, right: 80 }}>
        <div style={{ fontFamily: MONO, fontSize: 34, color: COR.ambar, letterSpacing: 2, opacity: eNum, transform: `translateX(${(1 - eNum) * -30}px)` }}>{numero} / 05</div>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 92, lineHeight: 1.02, color: COR.texto, marginTop: 18, letterSpacing: -1.5 }}>
          <Palavras texto={titulo} atraso={3} destaque={destaque} />
        </div>
      </div>
      <div style={{ position: 'absolute', top: 560 }}>{tela}</div>
      <div style={{ position: 'absolute', top: 1600, left: 80, right: 80, fontFamily: CORPO, fontWeight: 500, fontSize: 42, lineHeight: 1.35, color: COR.texto2, opacity: eApoio, transform: `translateY(${(1 - eApoio) * 24}px)` }}>{apoio}</div>
    </AbsoluteFill>
  );
};

// ---------- 1) GANCHO ----------
const Gancho = () => {
  const f = useCurrentFrame();
  const risco = interpolate(f, [92, 104], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: suave });
  const tremor = f > 104 && f < 116 ? Math.sin(f * 2.2) * 6 : 0;
  const saida = useSaida(130, 6);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', padding: '0 90px', opacity: saida }}>
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 118, lineHeight: 1.04, color: COR.texto, letterSpacing: -2 }}>
        <Palavras texto="Gravou em 1 minuto." atraso={4} passo={4} />
      </div>
      <Sequence from={50} layout="none">
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 118, lineHeight: 1.04, color: COR.texto, letterSpacing: -2, marginTop: 40, transform: `translateX(${tremor}px)` }}>
          <Palavras texto="Vai editar por" passo={4} />
          <span style={{ position: 'relative', display: 'inline-block', color: COR.ambar }}>
            <Palavras texto="1 hora?" atraso={12} passo={4} />
            <span style={{ position: 'absolute', left: 0, top: '52%', height: 12, borderRadius: 6, background: COR.ambar, width: `${risco * 100}%` }} />
          </span>
        </div>
      </Sequence>
    </AbsoluteFill>
  );
};

// ---------- 2) REVELAÇÃO ----------
const Revelacao = () => {
  const f = useCurrentFrame();
  const eLogo = useEntrada(0, { amortecimento: 11 });
  const eTela = useEntrada(10, { amortecimento: 20 });
  const saida = useSaida(98);
  const flash = interpolate(f, [0, 6], [0.55, 0], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: saida, alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 260, display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${0.6 + 0.4 * eLogo})`, opacity: eLogo }}>
        <div style={{ width: 132, height: 132, borderRadius: 34, background: COR.ambar, position: 'relative', transform: `rotate(${(1 - eLogo) * -90}deg)` }}>
          <div style={{ position: 'absolute', left: 50, top: 33, width: 0, height: 0, borderTop: '33px solid transparent', borderBottom: '33px solid transparent', borderLeft: `50px solid ${COR.carvao}` }} />
        </div>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 132, color: COR.texto, letterSpacing: -3 }}>Editor <span style={{ color: COR.ambar }}>PRO</span></div>
      </div>
      <div style={{ position: 'absolute', top: 470, left: 90, right: 90, textAlign: 'center', fontFamily: CORPO, fontWeight: 500, fontSize: 48, lineHeight: 1.3, color: COR.texto2 }}>
        <Palavras texto="O editor que faz o trabalho pesado por você." atraso={8} passo={2} />
      </div>
      <div style={{ position: 'absolute', top: 760, perspective: 1600 }}>
        <div style={{ transform: `rotateX(${(1 - eTela) * 38}deg) translateY(${(1 - eTela) * 300}px)`, transformOrigin: '50% 100%', opacity: eTela }}>
          <Tela cena="transicao-texto" inicio={10.5} pontos={[{ q: 0, r: [0, 0, 2560, 1600] }]} largura={980} altura={613} />
        </div>
      </div>
      <AbsoluteFill style={{ background: COR.ambar, opacity: flash }} />
    </AbsoluteFill>
  );
};

// Regiões da gravação (2560×1600): biblioteca, prévia, inspetor, linha do tempo
const R = {
  tudo: [0, 0, 2560, 1600], biblioteca: [0, 104, 600, 860], linhaTempo: [0, 960, 2560, 640], principal: [280, 1280, 1500, 260],
  previaCelular: [1000, 100, 520, 780], inspetor: [1900, 100, 660, 880], filtros: [1920, 260, 640, 520], meio: [560, 60, 1440, 980],
  modal: [700, 40, 1160, 900], fila: [0, 104, 600, 520],
};

// ---------- 3) CHAMADA FINAL ----------
const Final = () => {
  const f = useCurrentFrame();
  const eCel = useEntrada(0, { amortecimento: 16 });
  const eTxt = useEntrada(16);
  const eSelos = useEntrada(34);
  const brilho = 0.5 + 0.5 * Math.sin(f / 9);
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 120, width: 470, height: 836, borderRadius: 58, padding: 14, background: '#0b0c0f', boxShadow: `0 0 0 3px ${COR.linha}, 0 50px 100px rgba(0,0,0,.6)`, transform: `translateY(${(1 - eCel) * 400}px) rotate(${(1 - eCel) * 8}deg)`, opacity: eCel }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 46, overflow: 'hidden' }}>
          <OffthreadVideo src={staticFile('resultado.mp4')} startFrom={30} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      </div>
      <div style={{ position: 'absolute', top: 1010, fontFamily: MONO, fontSize: 30, color: COR.texto2, opacity: eTxt }}>↑ feito 100% no Editor PRO</div>
      <div style={{ position: 'absolute', top: 1090, left: 70, right: 70, textAlign: 'center', fontFamily: TITULO, fontWeight: 800, fontSize: 104, lineHeight: 1.02, color: COR.texto, letterSpacing: -2 }}>
        <Palavras texto="Do bruto ao post em minutos." atraso={14} passo={3} destaque={[4, 5]} />
      </div>
      <div style={{ position: 'absolute', top: 1400, display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', padding: '0 70px', opacity: eSelos, transform: `translateY(${(1 - eSelos) * 30}px)` }}>
        {['Grátis', 'Roda no seu computador', 'Posta no TikTok, Reels e Shorts'].map((t) => (
          <div key={t} style={{ fontFamily: CORPO, fontWeight: 700, fontSize: 34, color: COR.texto, padding: '14px 26px', borderRadius: 999, border: `2px solid ${COR.linha}`, background: COR.painel }}>{t}</div>
        ))}
      </div>
      <div style={{ position: 'absolute', top: 1640, display: 'flex', alignItems: 'center', gap: 20, opacity: eSelos }}>
        <div style={{ width: 64, height: 64, borderRadius: 17, background: COR.ambar, position: 'relative', boxShadow: `0 0 ${30 + brilho * 30}px rgba(255,179,71,${0.35 + brilho * 0.3})` }}>
          <div style={{ position: 'absolute', left: 24, top: 16, borderTop: '16px solid transparent', borderBottom: '16px solid transparent', borderLeft: `24px solid ${COR.carvao}` }} />
        </div>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 60, color: COR.texto }}>Editor <span style={{ color: COR.ambar }}>PRO</span> <span style={{ fontWeight: 700, color: COR.texto2, fontSize: 44 }}>· Open Studio</span></div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- MONTAGEM ----------
const CENAS = [
  { de: 0, dur: 130, el: () => <Gancho /> },
  { de: 128, dur: 98, el: () => <Revelacao /> },
  { de: 224, dur: 150, el: (d) => <Recurso numero="01" duracao={d} titulo="Arraste. Solte. Está montado." destaque={[2, 3]} apoio="Vídeos, fotos e música entram na linha do tempo em segundos, já no formato certo para Reels."
      tela={<Tela cena="montar" inicio={1.0} velocidade={1.9} pontos={[{ q: 0, r: R.biblioteca }, { q: 45, r: R.biblioteca }, { q: 85, r: [0, 240, 1360, 1335] }, { q: 150, r: [0, 240, 1360, 1335] }]} />} /> },
  { de: 374, dur: 136, el: (d) => <Recurso numero="02" duracao={d} titulo="Transições e textos que prendem." destaque={[3, 4]} apoio="Dissolver, flash, zoom e títulos animados. Um clique em cada corte."
      tela={<Tela cena="transicao-texto" inicio={0.3} velocidade={1.8} pontos={[{ q: 0, r: R.linhaTempo }, { q: 40, r: R.inspetor }, { q: 75, r: R.meio }, { q: 136, r: R.meio }]} />} /> },
  { de: 510, dur: 104, el: (d) => <Recurso numero="03" duracao={d} titulo="Cor de cinema num clique." destaque={[1, 2]} apoio="Filtros prontos e ajustes finos de brilho, contraste e temperatura."
      tela={<Tela cena="cor" inicio={2.3} velocidade={1.6} pontos={[{ q: 0, r: [1880, 100, 680, 666] }, { q: 34, r: [1040, 100, 1520, 1490] }, { q: 104, r: [1040, 100, 1520, 1490] }]} />} /> },
  { de: 614, dur: 120, el: (d) => <Recurso numero="04" duracao={d} titulo="Legendas que acompanham a fala." destaque={[0]} apoio="A palavra falada acende na hora certa. O estilo que mais segura gente no vídeo."
      tela={<Tela cena="legendas" inicio={3.2} velocidade={1.1} pontos={[{ q: 0, r: R.previaCelular }]} largura={760} altura={1000} />} /> },
  { de: 734, dur: 106, el: (d) => <Recurso numero="05" duracao={d} titulo="Agende e poste em todas as redes." destaque={[3, 4, 5]} apoio="Automático com n8n no TikTok, Instagram e YouTube, ou no modo assistido, com tudo pronto."
      tela={<Tela cena="publicar" inicio={0.4} velocidade={2.1} pontos={[{ q: 0, r: [680, 30, 1200, 1176] }]} />} /> },
  { de: 838, dur: 137, el: () => <Final /> },
];

export const Promo = () => (
  <AbsoluteFill>
    <Fundo />
    {CENAS.map((c, i) => (
      <Sequence key={i} from={c.de} durationInFrames={c.dur}>{c.el(c.dur)}</Sequence>
    ))}
    <Audio src={staticFile('trilha.wav')} />
  </AbsoluteFill>
);
