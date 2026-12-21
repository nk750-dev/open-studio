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
//  • emalta    → estilo dos vídeos em alta: texto natural (sem ponto final robótico),
//                palavras de impacto em MAIÚSCULAS coloridas, bloco que "pula"
//                com leve inclinação e emojis automáticos (ver emojisDaLegenda)
// ============================================================

export const ESTILOS = ['emalta', 'karaoke', 'pop', 'caixa', 'neon', 'impacto', 'classico'];

// ---------- ESTILO "EM ALTA": deixa a legenda com cara de gente, não de robô ----------
// Japonês/chinês/coreano: não tem espaço entre palavras e cada letra ocupa ~1 "quadrado"
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff66-\uff9f]/;
export const temCJK = (t) => CJK.test(String(t));

/**
 * Quebra uma frase em japonês SEM espaços em pedacinhos de até ~6 letras,
 * de preferência depois de pontuação ou de partículas (は が を に で の と も へ).
 * Frases que já têm espaços entre os trechos ficam como estão.
 */
export function quebrarCJK(texto, max = 6) {
  const t = String(texto).trim();
  if (!temCJK(t) || /\s/.test(t)) return t.split(/\s+/).filter(Boolean);
  const pedacos = [];
  let atual = '';
  for (const ch of t) {
    atual += ch;
    const quebraBoa = /[、。！？!?」』）)]/.test(ch) || (/[はがをにでのとも へ]/.test(ch) && atual.length >= 3);
    if ((quebraBoa && atual.length >= 2) || atual.length >= max) { pedacos.push(atual); atual = ''; }
  }
  if (atual) pedacos.length && atual.length < 2 ? (pedacos[pedacos.length - 1] += atual) : pedacos.push(atual);
  return pedacos;
}

const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nucleo = (t) => semAcento(t).replace(/[^a-z0-9]/g, '');

// Palavras que "pedem" destaque (as que fariam um narrador mudar o tom de voz)
const IMPACTO_PT = new Set([
  'nunca', 'ninguem', 'nenhum', 'todos', 'sempre', 'jamais', 'impossivel', 'real', 'verdade', 'segredo', 'segredos',
  'bizarro', 'incrivel', 'inacreditavel', 'absurdo', 'insano', 'gigante', 'maior', 'menor', 'unico', 'ultimas',
  'morre', 'morte', 'mortas', 'morta', 'explode', 'explosao', 'esmagado', 'esticado', 'sumir', 'eternos', 'perigo',
  'proibido', 'chocado', 'chocante', 'assustador', 'gratis', 'agora', 'hoje', 'bilhao', 'bilhoes', 'milhoes', 'milhao', 'mil', 'vidro',
  'alienigenas', 'estranho', 'cadaver', 'vezes', 'sozinha', 'sozinho', 'automatico', 'zero', 'pronto', 'prontos',
]);

// Número escrito como a gente fala: 8000 -> "8 mil", 4000000 -> "4 milhões" (anos como 1977 ficam iguais)
function numeroFalado(t) {
  const m = /^(\d{4,})([^\p{L}\d]*)$/u.exec(t); // só número puro (com pontuação); "189733b" fica igual
  if (!m) return t;
  const n = Number(m[1]);
  if (n >= 1900 && n <= 2100) return t;
  const fmt = (v, um, varios) => `${Number.isInteger(v) ? v : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${v < 2 ? um : varios}`;
  if (n >= 1e9) return fmt(n / 1e9, 'bilhão', 'bilhões') + m[2];
  if (n >= 1e6) return fmt(n / 1e6, 'milhão', 'milhões') + m[2];
  if (n % 1000 === 0) return `${n / 1000} mil${m[2]}`;
  return n.toLocaleString('pt-BR') + m[2];
}

// Texto humano: tira ponto final, vírgula e dois-pontos soltos (mantém ? ! …)
export const humanizar = (t) => (temCJK(t) ? String(t).replace(/[、。，,.]+$/, '') : numeroFalado(String(t).replace(/[.,;:]+$/, '')));

// Palavra-chave em português -> emoji (Twemoji, em backend/assets/emojis)
const EMOJIS_PT = {
  '1f525': 'fogo quente viral bomba bombando top', '1f631': 'medo assustador terror horror pavor', '1f92f': 'inacreditavel impossivel absurdo insano chocante chocado',
  '1f480': 'morre morte morreu morta mortas cadaver morrer', '1f573': 'buraco buracos abismo', '1f30c': 'universo galaxia galaxias cosmos cosmico via',
  '1fa90': 'planeta planetas saturno jupiter marte', '2b50': 'estrela estrelas', '2600': 'sol solar', '1f30d': 'terra mundo planeta-terra',
  '1f680': 'nave foguete lancada lancamento viagem viaja', '1f6f0': 'satelite gps voyager estacao', '23f3': 'tempo anos seculos', '23f0': 'relogio horas hora',
  '1f48e': 'vidro diamante cristal', '1f327': 'chuva chove chovendo', '1f4a8': 'vento ventos', '1f321': 'temperatura graus calor',
  '1f4a5': 'explode explosao supernova explodiu', '1f9e0': 'cientistas ciencia cientifico cerebro', '1f47d': 'alienigenas alienigena et homenzinhos',
  '1f4e1': 'sinal radar mensagem pulso pulsos', '1f4b0': 'dinheiro grana comissao vender vendas lucro', '1f4c8': 'crescer escala views seguidores',
  '2705': 'pronto prontos feito certo', '1f3ac': 'video videos edicao editou editar', '2702': 'cortes corte cortar', '1f4c5': 'agendados agendar agenda dias',
  '1f916': 'ia robo automatico sozinha sozinho', '1f440': 'olha veja olhar assiste repara', '1f35d': 'espaguete espaguetificacao macarrao',
  '26a0': 'cuidado perigo alerta', '1f381': 'gratis guia presente brinde', '1f52d': 'telescopio astronomos astronomia', '1f3b5': 'musica trilha sons som',
  '1f5e3': 'voz saudacoes idiomas fala', '1f3c6': 'recorde campeao', '1f447': 'comenta link bio', '1f4a1': 'ideia segredo segredos dica',
  '1f9f2': 'gravidade', '2744': 'frio gelo gelado', '1f4cd': 'posicao local', '1f62e': 'estranho bizarro', '1f30a': 'oceano mar agua',
  '1f4af': 'real verdade literalmente', '1f914': 'sera pergunta porque',
};
// Japonês: procura o pedaço DENTRO do trecho (não há espaço entre palavras)
const EMOJIS_JA = [['ブラックホール', '1f573'], ['スパゲッティ', '1f35d'], ['ボイジャー', '1f6f0'], ['探査機', '1f6f0'], ['宇宙人', '1f47d'], ['超新星', '1f4a5'],
  ['望遠鏡', '1f52d'], ['惑星', '1fa90'], ['ガラス', '1f48e'], ['雨', '1f327'], ['風', '1f4a8'], ['時間', '23f3'], ['宇宙', '1f30c'], ['地球', '1f30d'],
  ['太陽', '2600'], ['重力', '1f9f2'], ['死', '1f480'], ['爆発', '1f4a5'], ['信号', '1f4e1'], ['科学', '1f9e0'], ['音楽', '1f3b5'], ['レコード', '1f3b5'],
  ['無料', '1f381'], ['秘密', '1f4a1'], ['気温', '1f321'], ['星', '2b50'], ['GPS', '1f6f0']];
const emojiDoTrecho = (t) => (temCJK(t) ? EMOJIS_JA.find(([k]) => t.includes(k))?.[1] : MAPA_EMOJI.get(nucleo(t)));
const ehImpacto = (t) => /\d/.test(t) || (temCJK(t) ? EMOJIS_JA.some(([k]) => t.includes(k)) : IMPACTO_PT.has(nucleo(t)) || (t.length > 3 && t === t.toLocaleUpperCase('pt-BR') && /[A-ZÀ-Ý]/.test(t)));
const MAPA_EMOJI = new Map(Object.entries(EMOJIS_PT).flatMap(([cod, ps]) => ps.split(' ').map((p) => [p, cod])));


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
    const letrasCJK = atual.filter((x) => temCJK(x.texto)).reduce((n, x) => n + [...x.texto].length, 0);
    if (atual.length >= porBloco || p.fimFrase || /[.!?…。！？]$/.test(p.texto) || letrasCJK >= 8) fechar();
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
    caixa ? 0 : Math.round((estilo === 'emalta' ? 6 : 3) * escala),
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
    const cjk = b.palavras.some((p) => temCJK(p.texto));
    // CJK: o bloco inteiro precisa caber numa linha (o japonês não quebra em espaço); latino: a maior palavra
    const maior = cjk ? b.palavras.reduce((n, p) => n + [...p.texto].length, 0) / 1.35 : Math.max(...b.palavras.map((p) => fmt(p.texto).length));
    const largura = maior * 0.74 * tamanho * (estilo === 'pop' || estilo === 'impacto' ? 1.18 : 1.08);
    const caber = Math.min(1, (W - 120 * escala) / Math.max(largura, 1));
    const pos = caber < 1 ? `${posBase}\\fs${Math.floor(tamanho * caber)}` : posBase;

    if (estilo === 'emalta') {
      // Bloco "pula" ao entrar (85% -> 108% -> 100%) com inclinação leve que alterna (parece feito à mão)
      const giro = [-2, 1.5, -1, 2.2, 0][iBloco % 5];
      const entradaBloco = `\\frz${giro}\\fscx82\\fscy82\\t(0,90,\\fscx108\\fscy108)\\t(90,170,\\fscx100\\fscy100)`;
      const verde = corASS('#5CFFA8');
      b.palavras.forEach((ativa, i) => {
        const ini = i === 0 ? b.inicio : ativa.inicio;
        const fim = i === b.palavras.length - 1 ? fimBloco : b.palavras[i + 1].inicio;
        if (fim - ini < 0.02) return;
        const partes = b.palavras.map((p, k) => {
          const forte = ehImpacto(p.texto);
          let t = limparTexto(humanizar(p.texto));
          if ((forte && !/\d/.test(t)) || maiusculas) t = t.toLocaleUpperCase('pt-BR'); // "189733b" não vira "189733B"
          if (p === ativa) return `{\\c${destaque}\\fscx${forte ? 122 : 110}\\fscy${forte ? 122 : 110}}${t}{\\c${branco}\\fscx100\\fscy100}`;
          if (forte && k < i) return `{\\c${verde}}${t}{\\c${branco}}`; // impacto já falado fica verde
          return t;
        });
        linha(ini, fim, `{${pos}${i === 0 ? `\\fad(40,0)${entradaBloco}` : `\\frz${giro}`}\\shad${Math.round(5 * escala)}\\4a&H70&}${partes.join(' ')}`);
      });
      return;
    }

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
 * Emojis automáticos para o estilo "Em alta".
 * No máximo 1 por bloco e com 2,5 s de intervalo (emoji demais vira poluição).
 * @returns {Array<{ codigo, inicio, fim, x, y, tamanho }>} posições no vídeo FINAL
 */
export function emojisDaLegenda(palavras, op = {}) {
  const W = op.largura || 1080, H = op.altura || 1920, escala = Math.min(W, H) / 1080;
  const porBloco = Math.min(Math.max(Number(op.porBloco) || 3, 1), 5);
  const mult = { p: 0.82, m: 1, g: 1.28, gg: 1.55 }[op.tamanho] ?? 1;
  const tamanhoLetra = (porBloco <= 2 ? 92 : 78) * escala * mult;
  const yLegenda = H * ({ cima: 0.3, centro: 0.62, baixo: 0.78 }[op.posicao] ?? 0.62);
  const tamanho = Math.round(150 * escala);
  const blocos = agruparPalavras(palavras.filter((p) => limparTexto(p.texto)), porBloco);
  const saida = [];
  let ultimo = -99;
  let lado = 0;
  for (const b of blocos) {
    if (b.inicio - ultimo < 2.5) continue;
    const achada = b.palavras.find((p) => emojiDoTrecho(p.texto));
    if (!achada) continue;
    const fim = Math.max(achada.inicio + 1.2, b.fim + 0.2);
    // alterna um pouco para a esquerda/direita: parece colado à mão, não centralizado de robô
    const x = Math.round(W / 2 - tamanho / 2 + [-1, 1][lado++ % 2] * W * 0.16);
    saida.push({ codigo: emojiDoTrecho(achada.texto), inicio: achada.inicio, fim, x, y: Math.round(yLegenda - tamanhoLetra * 0.95 - tamanho), tamanho });
    ultimo = b.inicio;
  }
  return saida.slice(0, 20);
}

/**
 * Falas -> palavras com horário.
 * Se a transcrição tem o horário de cada palavra, usa. Se não (legenda .vtt),
 * divide o tempo da frase entre as palavras, proporcional ao tamanho de cada uma.
 */
export function palavrasDasFalas(falas) {
  const out = [];
  for (const f of falas) {
    const ini = out.length;
    if (f.palavras?.length) {
      out.push(...f.palavras.map((p) => ({ inicio: p.inicio, fim: p.fim, texto: p.texto })));
    } else {
      // Sem horário por palavra: divide o tempo da frase pelo TAMANHO de cada palavra
      // (palavra longa demora mais para ser falada do que "e" ou "o")
      const ps = quebrarCJK(f.texto);
      const pesos = ps.map((t) => t.replace(/[^\p{L}\p{N}]/gu, '').length + 2);
      const total = pesos.reduce((a, b) => a + b, 0) || 1;
      let t0 = f.inicio;
      ps.forEach((t, i) => {
        const dur = ((f.fim - f.inicio) * pesos[i]) / total;
        out.push({ inicio: t0, fim: t0 + dur, texto: t });
        t0 += dur;
      });
    }
    if (out.length > ini) out[out.length - 1].fimFrase = true; // a frase acabou: o bloco da legenda fecha aqui
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}
