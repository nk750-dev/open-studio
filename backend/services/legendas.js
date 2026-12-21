// ============================================================
// legendas.js — Legendas animadas estilo CapCut / Submagic / Opus
// Gera um arquivo .ASS (formato de legenda com animação) que o
// FFmpeg "queima" no vídeo com a biblioteca libass.
//
// Estilos:
//  • karaoke   → frase inteira, a palavra falada AGORA fica colorida e maior
//  • pop       → a palavra falada "salta" (efeito Hormozi)
//  • caixa     → texto sobre uma faixa escura (ótimo em vídeo claro)
//  • neon      → brilho colorido em volta do texto
//  • impacto   → UMA palavra por vez, gigante, no centro
//  • classico  → branco com contorno preto, sem destaque
// ============================================================

export const ESTILOS = ['karaoke', 'pop', 'caixa', 'neon', 'impacto', 'classico'];

// "#FFE14D" -> "&H004DE1FF" (o ASS usa a ordem Alfa-Azul-Verde-Vermelho)
function corASS(hex, alfa = 0) {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex || '')?.[1] || 'FFFFFF';
  const [r, g, b] = [h.slice(0, 2), h.slice(2, 4), h.slice(4, 6)];
  return `&H${alfa.toString(16).padStart(2, '0')}${b}${g}${r}`.toUpperCase();
}

// 83.456 -> "0:01:23.46" (formato de tempo do ASS)
function tempoASS(s) {
  const cs = Math.max(0, Math.round(s * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const seg = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(seg).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

// Chaves e barras têm significado especial no ASS: troca por parecidos
const limparTexto = (t) => String(t).replace(/[{}]/g, '').replace(/\\/g, '/').replace(/\s+/g, ' ').trim();

/**
 * Agrupa palavras em blocos curtos (o que aparece na tela de uma vez).
 * Quebra o bloco quando: atingiu N palavras, houve uma pausa, terminou frase.
 */
export function agruparPalavras(palavras, porBloco = 3) {
  const blocos = [];
  let atual = [];
  const fechar = () => { if (atual.length) blocos.push(atual); atual = []; };
  for (let i = 0; i < palavras.length; i++) {
    const p = palavras[i];
    const anterior = atual.at(-1);
    if (anterior && (p.inicio - anterior.fim > 0.6 || p.fim - atual[0].inicio > 2.2)) fechar();
    atual.push(p);
    if (atual.length >= porBloco || /[.!?…]$/.test(p.texto)) fechar();
  }
  fechar();
  return blocos.map((ps) => ({ palavras: ps, inicio: ps[0].inicio, fim: ps.at(-1).fim }));
}

/**
 * Cria o conteúdo do arquivo .ass
 * @param {Array}  palavras  [{ inicio, fim, texto }] já no tempo do vídeo FINAL
 * @param {object} op        { estilo, cor, posicao, porBloco, maiusculas, fonte, largura, altura, tamanho: 'p'|'m'|'g'|'gg' }
 */
export function gerarASS(palavras, op = {}) {
  const W = op.largura || 1080;
  const H = op.altura || 1920;
  const escala = Math.min(W, H) / 1080;                  // vídeo quadrado/horizontal = letras proporcionais
  const estilo = ESTILOS.includes(op.estilo) ? op.estilo : 'karaoke';
  const porBloco = estilo === 'impacto' ? 1 : Math.min(Math.max(Number(op.porBloco) || 3, 1), 5);
  const destaque = corASS(op.cor || '#FFE14D');
  const branco = corASS('#FFFFFF');
  // Tamanho escolhido pelo usuário: P, M (padrão), G ou GG
  const mult = { p: 0.82, m: 1, g: 1.28, gg: 1.55 }[op.tamanho] ?? 1;
  const tamanho = Math.round((estilo === 'impacto' ? 118 : porBloco <= 2 ? 92 : 78) * escala * mult);
  const yRel = { cima: 0.3, centro: 0.62, baixo: 0.78 }[op.posicao] ?? 0.62;
  const x = Math.round(W / 2);
  const y = Math.round(H * yRel);
  const maiusculas = op.maiusculas !== false;

  // Estilo base (contorno grosso + sombra leve = legível em qualquer vídeo)
  const caixa = estilo === 'caixa';
  const estiloBase = [
    'Base', op.fonte || 'Arial', tamanho, branco, branco,
    corASS('#000000'), caixa ? corASS('#000000', 0x40) : corASS('#000000', 0x80),
    -1, 0, 0, 0, 100, 100, 0, 0,
    caixa ? 3 : 1,                      // 3 = caixa opaca atrás do texto
    caixa ? Math.round(18 * escala) : Math.round(7 * escala),
    caixa ? 0 : Math.round(3 * escala),
    5, 60, 60, 0, 1,
  ].join(',');

  const eventos = [];
  const linha = (ini, fim, texto, camada = 0) =>
    eventos.push(`Dialogue: ${camada},${tempoASS(ini)},${tempoASS(fim)},Base,,0,0,0,,${texto}`);
  const fmt = (t) => limparTexto(maiusculas ? t.toLocaleUpperCase('pt-BR') : t);
  const posBase = `\\an5\\pos(${x},${y})`;

  const blocos = agruparPalavras(palavras.filter((p) => limparTexto(p.texto)), porBloco);
  blocos.forEach((b, iBloco) => {
    // O bloco fica na tela até o próximo começar (se a pausa for curta): sem "piscar"
    const proximo = blocos[iBloco + 1];
    const fimBloco = proximo && proximo.inicio - b.fim < 0.5 ? proximo.inicio : b.fim + 0.25;

    // Palavra longa demais (ex.: "ESPAGUETIFICAÇÃO" em letra grande)? Reduz só este bloco para caber na tela.
    // Estimativa: letra maiúscula em negrito ≈ 0,74 da altura da fonte; a palavra ativa cresce até 118%.
    const maior = Math.max(...b.palavras.map((p) => fmt(p.texto).length));
    const largura = maior * 0.74 * tamanho * (estilo === 'pop' || estilo === 'impacto' ? 1.18 : 1.08);
    const caber = Math.min(1, (W - 120 * escala) / Math.max(largura, 1));
    const pos = caber < 1 ? `${posBase}\\fs${Math.floor(tamanho * caber)}` : posBase;

    if (estilo === 'classico') {
      linha(b.inicio, fimBloco, `{${pos}\\fad(80,40)}${b.palavras.map((p) => fmt(p.texto)).join(' ')}`);
      return;
    }

    // Um evento por palavra: muda só qual palavra está em destaque
    b.palavras.forEach((ativa, i) => {
      const ini = i === 0 ? b.inicio : ativa.inicio;
      const fim = i === b.palavras.length - 1 ? fimBloco : b.palavras[i + 1].inicio;
      if (fim - ini < 0.02) return;
      const entrada = i === 0 ? '\\fad(70,0)' : ''; // o bloco surge suave; a palavra ativa faz a animação

      const partes = b.palavras.map((p) => {
        const t = fmt(p.texto);
        if (p !== ativa) return estilo === 'neon' ? `{\\alpha&H30&}${t}{\\alpha&H00&}` : t;
        switch (estilo) {
          case 'pop':
            return `{\\c${destaque}\\fscx70\\fscy70\\t(0,80,\\fscx118\\fscy118)\\t(80,160,\\fscx106\\fscy106)}${t}{\\c${branco}\\fscx100\\fscy100}`;
          case 'impacto':
            return `{\\c${iBloco % 3 === 2 ? branco : destaque}\\fscx60\\fscy60\\t(0,90,\\fscx112\\fscy112)\\t(90,170,\\fscx100\\fscy100)}${t}`;
          case 'caixa':
            return `{\\c${destaque}}${t}{\\c${branco}}`;
          default: // karaoke e neon
            return `{\\c${destaque}\\fscx108\\fscy108}${t}{\\c${branco}\\fscx100\\fscy100}`;
        }
      });

      if (estilo === 'neon') {
        // Camada de trás: o "brilho" (contorno grosso e borrado na cor de destaque)
        linha(ini, fim, `{${pos}${entrada}\\bord${Math.round(14 * escala)}\\3c${destaque}\\blur12\\1a&HFF&\\shad0}${b.palavras.map((p) => fmt(p.texto)).join(' ')}`, 0);
        linha(ini, fim, `{${pos}${entrada}\\bord${Math.round(4 * escala)}\\3c&H000000&\\shad0}${partes.join(' ')}`, 1);
      } else {
        linha(ini, fim, `{${pos}${entrada}}${partes.join(' ')}`);
      }
    });
  });

  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ${estiloBase}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${eventos.join('\n')}
`;
}

/**
 * Falas -> palavras com horário.
 * Se a transcrição tem o horário de cada palavra, usa. Se não (legenda .vtt),
 * divide o tempo da frase entre as palavras, proporcional ao tamanho de cada uma.
 */
export function palavrasDasFalas(falas) {
  const out = [];
  for (const f of falas) {
    if (f.palavras?.length) {
      out.push(...f.palavras.map((p) => ({ inicio: p.inicio, fim: p.fim, texto: p.texto })));
      continue;
    }
    // Sem horário por palavra: divide o tempo da frase pelo TAMANHO de cada palavra
    // (palavra longa demora mais para ser falada do que "e" ou "o")
    const ps = String(f.texto).split(/\s+/).filter(Boolean);
    const pesos = ps.map((t) => t.replace(/[^\p{L}\p{N}]/gu, '').length + 2);
    const total = pesos.reduce((a, b) => a + b, 0) || 1;
    let t0 = f.inicio;
    ps.forEach((t, i) => {
      const dur = ((f.fim - f.inicio) * pesos[i]) / total;
      out.push({ inicio: t0, fim: t0 + dur, texto: t });
      t0 += dur;
    });
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}
