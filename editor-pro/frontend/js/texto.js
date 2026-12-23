// ============================================================
// texto.js — Desenha um clipe de texto numa imagem transparente
// ------------------------------------------------------------
// A MESMA função desenha o texto da prévia e o texto do vídeo final
// (na exportação, cada texto vira um PNG enviado ao servidor).
// Por isso o que você vê na tela é exatamente o que vai para o vídeo:
// mesma fonte, mesma quebra de linha, mesmo contorno, até emojis.
// ============================================================
import { FORMATOS } from '/shared/modelo.js';

// Peso de cada fonte (o arquivo que está em frontend/fontes)
export const PESO_FONTE = { Montserrat: 800, Anton: 400, 'Bebas Neue': 400, Poppins: 700, 'Bricolage Grotesque': 800, 'Permanent Marker': 400 };

// Carrega as fontes antes de desenhar (senão a primeira prévia sai com a fonte padrão)
export async function carregarFontes() {
  await Promise.all(Object.entries(PESO_FONTE).map(([f, p]) => document.fonts.load(`${p} 40px "${f}"`).catch(() => {})));
}

const cache = new Map();

/**
 * @param clip    clipe de texto
 * @param formato '9:16', '16:9'...
 * @param escala  pixels de saída por pixel "base" (1080p). Prévia: tamanho da tela; exportação: 1 ou 2/3.
 * @returns canvas com o texto (já com escala e rotação do clipe aplicadas)
 */
export function desenharTexto(clip, formato, escala) {
  const chave = JSON.stringify([clip.texto, clip.fonte, clip.tamanho, clip.cor, clip.contornoCor, clip.contornoLargura, clip.sombra,
    clip.fundoAtivo, clip.fundoCor, clip.fundoOpacidade, clip.alinhamento, clip.maiusculas, clip.larguraMax, clip.destaqueIndice,
    clip.destaqueCor, clip.escala, clip.rotacao, formato, Math.round(escala * 1000)]);
  if (cache.has(chave)) return cache.get(chave);

  const { W, H } = FORMATOS[formato] || FORMATOS['9:16'];
  const base = (Math.min(W, H) / 1080) * escala * clip.escala; // fator de tamanho
  const tam = Math.max(4, clip.tamanho * base);
  const contorno = clip.contornoLargura * base;
  const larguraMax = clip.larguraMax * W * escala;
  const fonte = `${PESO_FONTE[clip.fonte] || 700} ${tam}px "${clip.fonte}", "Noto Color Emoji", sans-serif`;
  const texto = clip.maiusculas ? clip.texto.toLocaleUpperCase('pt-BR') : clip.texto;

  // 1) Quebra em linhas (respeitando Enter e a largura máxima)
  const medidor = document.createElement('canvas').getContext('2d');
  medidor.font = fonte;
  const linhas = []; // cada linha: [{ palavra, indice }]
  let indice = 0;
  for (const paragrafo of texto.split('\n')) {
    let atual = [];
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = [...atual, { palavra, indice }];
      const largura = medidor.measureText(tentativa.map((p) => p.palavra).join(' ')).width;
      if (largura > larguraMax && atual.length) { linhas.push(atual); atual = [{ palavra, indice }]; } else atual = tentativa;
      indice++;
    }
    linhas.push(atual);
  }
  const espaco = medidor.measureText(' ').width;
  const larguras = linhas.map((l) => medidor.measureText(l.map((p) => p.palavra).join(' ')).width);
  const alturaLinha = tam * 1.16;
  const pad = clip.fundoAtivo ? tam * 0.32 : 0;
  const margem = Math.ceil(contorno + (clip.sombra ? tam * 0.18 : 0) + 2); // espaço para contorno e sombra não cortarem
  const largura = Math.max(...larguras, 1) + pad * 2;
  const altura = linhas.length * alturaLinha + pad * 2;

  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(largura + margem * 2));
  c.height = Math.max(2, Math.ceil(altura + margem * 2));
  const ctx = c.getContext('2d');
  ctx.font = fonte;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // 2) Caixa de fundo (cantos arredondados)
  if (clip.fundoAtivo) {
    ctx.save();
    ctx.globalAlpha = clip.fundoOpacidade;
    ctx.fillStyle = clip.fundoCor;
    ctx.beginPath();
    ctx.roundRect(margem, margem, largura, altura, tam * 0.28);
    ctx.fill();
    ctx.restore();
  }

  // 3) Cada palavra (para poder destacar uma delas, estilo karaokê)
  const desenharPalavras = (modo) => {
    linhas.forEach((linha, i) => {
      const y = margem + pad + alturaLinha * (i + 0.5);
      let x = margem + pad;
      if (clip.alinhamento === 'center') x += (largura - pad * 2 - larguras[i]) / 2;
      if (clip.alinhamento === 'right') x += largura - pad * 2 - larguras[i];
      for (const { palavra, indice: k } of linha) {
        const w = ctx.measureText(palavra).width;
        if (modo === 'contorno') ctx.strokeText(palavra, x, y);
        else {
          ctx.fillStyle = k === clip.destaqueIndice ? clip.destaqueCor : clip.cor;
          ctx.fillText(palavra, x, y);
        }
        x += w + espaco;
      }
    });
  };
  if (clip.sombra) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = tam * 0.12;
    ctx.shadowOffsetY = tam * 0.05;
    if (contorno > 0) { ctx.strokeStyle = clip.contornoCor; ctx.lineWidth = contorno * 2; desenharPalavras('contorno'); } else desenharPalavras('preencher');
    ctx.restore();
  }
  if (contorno > 0) { ctx.strokeStyle = clip.contornoCor; ctx.lineWidth = contorno * 2; desenharPalavras('contorno'); }
  desenharPalavras('preencher');

  // 4) Rotação: desenha numa tela maior, girada no centro
  let final = c;
  if (clip.rotacao) {
    const a = (clip.rotacao * Math.PI) / 180;
    const rw = Math.ceil(Math.abs(c.width * Math.cos(a)) + Math.abs(c.height * Math.sin(a)));
    const rh = Math.ceil(Math.abs(c.width * Math.sin(a)) + Math.abs(c.height * Math.cos(a)));
    final = document.createElement('canvas');
    final.width = rw;
    final.height = rh;
    const r = final.getContext('2d');
    r.translate(rw / 2, rh / 2);
    r.rotate(a);
    r.drawImage(c, -c.width / 2, -c.height / 2);
  }
  if (cache.size > 300) cache.delete(cache.keys().next().value); // não deixa a memória crescer sem fim
  cache.set(chave, final);
  return final;
}

// Modelos prontos de texto (aba "Textos")
export const MODELOS_TEXTO = [
  { nome: 'Título impacto', estilo: { texto: 'TÍTULO QUE PRENDE', fonte: 'Anton', tamanho: 110, cor: '#ffffff', contornoLargura: 0, sombra: true, maiusculas: true, y: 0.2, animEntrada: { tipo: 'pop', duracao: 0.4 } } },
  { nome: 'Legenda clássica', estilo: { texto: 'Legenda bem legível', fonte: 'Montserrat', tamanho: 62, cor: '#ffffff', contornoCor: '#000000', contornoLargura: 7, sombra: false, y: 0.72, animEntrada: { tipo: 'fade', duracao: 0.2 } } },
  { nome: 'Destaque amarelo', estilo: { texto: 'ISSO MUDA TUDO', fonte: 'Montserrat', tamanho: 76, cor: '#ffd23f', contornoCor: '#000000', contornoLargura: 8, maiusculas: true, y: 0.5, animEntrada: { tipo: 'pop', duracao: 0.35 } } },
  { nome: 'Caixa preta', estilo: { texto: 'Texto com fundo', fonte: 'Poppins', tamanho: 58, cor: '#ffffff', fundoAtivo: true, fundoCor: '#000000', fundoOpacidade: 0.75, sombra: false, y: 0.78, animEntrada: { tipo: 'subir', duracao: 0.35 } } },
  { nome: 'Etiqueta âmbar', estilo: { texto: 'NOVO', fonte: 'Bricolage Grotesque', tamanho: 64, cor: '#1b1305', fundoAtivo: true, fundoCor: '#ffb347', fundoOpacidade: 1, sombra: false, y: 0.15, rotacao: -4, animEntrada: { tipo: 'zoom', duracao: 0.4 } } },
  { nome: 'Cinema', estilo: { texto: 'Capítulo 1', fonte: 'Bebas Neue', tamanho: 96, cor: '#f3eee5', sombra: true, y: 0.5, animEntrada: { tipo: 'fade', duracao: 0.8 }, animSaida: { tipo: 'fade', duracao: 0.8 } } },
  { nome: 'Rabisco', estilo: { texto: 'olha isso!', fonte: 'Permanent Marker', tamanho: 78, cor: '#ff6f91', contornoCor: '#ffffff', contornoLargura: 5, sombra: true, rotacao: -6, y: 0.35, animEntrada: { tipo: 'pop', duracao: 0.4 } } },
  { nome: 'Chamada final', estilo: { texto: 'Segue para a parte 2 👉', fonte: 'Poppins', tamanho: 56, cor: '#ffffff', fundoAtivo: true, fundoCor: '#6d7cff', fundoOpacidade: 1, sombra: false, y: 0.84, animEntrada: { tipo: 'subir', duracao: 0.4 } } },
];

// Estilos para legendas automáticas
export const ESTILOS_LEGENDA = {
  karaoke: { nome: 'Karaokê amarelo', estilo: { fonte: 'Montserrat', tamanho: 70, cor: '#ffffff', destaqueCor: '#ffd23f', contornoCor: '#000000', contornoLargura: 8, maiusculas: true, sombra: true, y: 0.7, larguraMax: 0.82 } },
  verde: { nome: 'Verde viral', estilo: { fonte: 'Anton', tamanho: 84, cor: '#ffffff', destaqueCor: '#39ff88', contornoCor: '#000000', contornoLargura: 6, maiusculas: true, sombra: true, y: 0.68, larguraMax: 0.8 } },
  caixa: { nome: 'Caixa limpa', estilo: { fonte: 'Poppins', tamanho: 54, cor: '#ffffff', destaqueCor: '#ffb347', fundoAtivo: true, fundoCor: '#000000', fundoOpacidade: 0.7, sombra: false, y: 0.78, larguraMax: 0.86 } },
  classica: { nome: 'Clássica', estilo: { fonte: 'Montserrat', tamanho: 56, cor: '#ffffff', destaqueCor: '#ffffff', contornoCor: '#000000', contornoLargura: 6, sombra: false, y: 0.8, larguraMax: 0.88 } },
};
