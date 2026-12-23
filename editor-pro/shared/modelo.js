// ============================================================
// shared/modelo.js — As "regras do jogo" do editor
// ------------------------------------------------------------
// Este arquivo é usado em DOIS lugares ao mesmo tempo:
//   • no navegador (prévia ao vivo, em frontend/js/previa.js)
//   • no servidor (exportação com FFmpeg, em backend/servicos/render.js)
// Por isso ele não usa nada específico de Node nem do navegador.
// Toda conta de tempo, posição, animação e transição mora aqui:
// assim a prévia e o vídeo final seguem exatamente a mesma regra.
// ============================================================

// ---------- FORMATOS DE TELA ----------
// W e H são o tamanho em pixels na qualidade máxima (1080p).
export const FORMATOS = {
  '9:16': { W: 1080, H: 1920, nome: 'Vertical', dica: 'TikTok, Reels e Shorts' },
  '4:5': { W: 1080, H: 1350, nome: 'Retrato', dica: 'Feed do Instagram' },
  '1:1': { W: 1080, H: 1080, nome: 'Quadrado', dica: 'Feed e anúncios' },
  '16:9': { W: 1920, H: 1080, nome: 'Horizontal', dica: 'YouTube' },
};

// Qualidade de exportação: fator aplicado em W e H
export const QUALIDADES = { '1080p': 1, '720p': 2 / 3 };

// Arredonda para número PAR (o codificador H.264 exige largura/altura pares)
export const par = (n) => Math.max(2, Math.round(n / 2) * 2);

// Tamanho final do vídeo (já com a qualidade escolhida)
export function tamanhoSaida(formato, qualidade = '1080p') {
  const f = FORMATOS[formato] || FORMATOS['9:16'];
  const k = QUALIDADES[qualidade] || 1;
  return { W: par(f.W * k), H: par(f.H * k) };
}

// ---------- AJUDANTES DE NÚMERO ----------
// Prende um número entre mínimo e máximo (e troca lixo pelo padrão)
export function limitar(v, min, max, padrao = min) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, n));
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const corValida = (c, padrao) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toLowerCase() : padrao);
const escolha = (v, lista, padrao) => (Object.prototype.hasOwnProperty.call(lista, v) ? v : padrao);
const sim = (v) => v === true || v === 'true' || v === 1 || v === '1';

// Identificador curto e único para clipes e trilhas
export function novoId(prefixo = 'c') {
  return `${prefixo}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

// Duração mínima de qualquer clipe (3 quadros a 30 qps)
export const DURACAO_MINIMA = 0.1;

// ---------- FILTROS DE COR PRONTOS ----------
// "ffmpeg" = filtro real usado na exportação.
// "css"    = aproximação usada na prévia (o navegador não tem os mesmos filtros).
export const FILTROS = {
  nenhum: { nome: 'Original', ffmpeg: '', css: '' },
  vivo: { nome: 'Vivo', ffmpeg: 'eq=saturation=1.35:contrast=1.06', css: 'saturate(1.35) contrast(1.06)' },
  cinema: { nome: 'Cinema', ffmpeg: 'eq=contrast=1.1:saturation=0.88,colorbalance=rs=-0.05:bs=0.06:rh=0.06:bh=-0.04', css: 'contrast(1.1) saturate(0.88) sepia(0.08)' },
  teal: { nome: 'Teal & Orange', ffmpeg: 'colorbalance=rs=-0.08:bs=0.10:rm=-0.02:bm=0.03:rh=0.10:gh=0.02:bh=-0.10,eq=saturation=1.15:contrast=1.06', css: 'saturate(1.2) contrast(1.06) sepia(0.12) hue-rotate(-6deg)' },
  filme: { nome: 'Filme antigo', ffmpeg: 'curves=preset=vintage,eq=saturation=0.92:contrast=1.04', css: 'sepia(0.35) saturate(0.9) contrast(1.04)' },
  quente: { nome: 'Quente', ffmpeg: 'colorbalance=rm=0.08:gm=0.02:bm=-0.08,eq=saturation=1.1', css: 'sepia(0.22) saturate(1.15)' },
  frio: { nome: 'Frio', ffmpeg: 'colorbalance=rm=-0.06:bm=0.08,eq=saturation=1.05', css: 'hue-rotate(12deg) saturate(1.05) brightness(1.02)' },
  sonho: { nome: 'Sonho', ffmpeg: 'eq=contrast=0.9:brightness=0.04:saturation=0.9,colorbalance=rh=0.05:bh=0.04:gm=-0.02', css: 'contrast(0.9) brightness(1.08) saturate(0.9)' },
  pb: { nome: 'Preto e branco', ffmpeg: 'hue=s=0,eq=contrast=1.15', css: 'grayscale(1) contrast(1.15)' },
  noir: { nome: 'Noir', ffmpeg: 'hue=s=0,eq=contrast=1.35:brightness=-0.03', css: 'grayscale(1) contrast(1.35) brightness(0.95)' },
};

// ---------- ANIMAÇÕES, TRANSIÇÕES E MOVIMENTOS ----------
export const ANIM_ENTRADA = {
  nenhuma: 'Nenhuma', fade: 'Aparecer', subir: 'Subir', descer: 'Descer',
  esquerda: 'Vir da esquerda', direita: 'Vir da direita', zoom: 'Aproximar', pop: 'Pop',
};
export const ANIM_SAIDA = {
  nenhuma: 'Nenhuma', fade: 'Sumir', subir: 'Subir', descer: 'Descer',
  esquerda: 'Sair pela esquerda', direita: 'Sair pela direita', zoom: 'Afastar', encolher: 'Encolher',
};
export const TRANSICOES = {
  nenhuma: 'Corte seco', dissolver: 'Dissolver', preto: 'Passar pelo preto', branco: 'Flash branco',
  'empurrar-esq': 'Empurrar ←', 'empurrar-dir': 'Empurrar →', 'empurrar-cima': 'Empurrar ↑', 'empurrar-baixo': 'Empurrar ↓',
  zoom: 'Zoom',
};
export const MOVIMENTOS = {
  nenhum: 'Parado', zoomIn: 'Aproximar devagar', zoomOut: 'Afastar devagar', panDir: 'Passear →', panEsq: 'Passear ←',
};
// Como a mídia ocupa a tela
export const AJUSTES = { encaixar: 'Inteira (com bordas)', preencher: 'Preencher a tela', desfocado: 'Inteira + fundo desfocado' };

// ---------- PADRÕES ----------
export function corPadrao() {
  return { filtro: 'nenhum', brilho: 0, contraste: 0, saturacao: 0, temperatura: 0, vinheta: 0, desfoque: 0 };
}

// Clipe de vídeo ou imagem
export function clipeVisual(midia, extra = {}) {
  return {
    id: novoId('v'), midiaId: midia.id, inicio: 0,
    entrada: 0, // em que segundo do arquivo original o clipe começa
    duracao: midia.tipo === 'imagem' ? 3 : Math.max(DURACAO_MINIMA, midia.duracao || 3),
    velocidade: 1, volume: 1, mudo: false, fadeIn: 0, fadeOut: 0, melhorarVoz: false,
    ajuste: 'encaixar', x: 0.5, y: 0.5, escala: 1, rotacao: 0, opacidade: 1, espelharH: false, espelharV: false,
    cor: corPadrao(), movimento: 'nenhum',
    animEntrada: { tipo: 'nenhuma', duracao: 0.4 }, animSaida: { tipo: 'nenhuma', duracao: 0.4 },
    transicao: { tipo: 'nenhuma', duracao: 0.5 }, // transição que LEVA a este clipe (só na trilha principal)
    chroma: { ativo: false, cor: '#00ff00', similaridade: 0.3, suavidade: 0.1 },
    ...extra,
  };
}

// Clipe de texto
export function clipeTexto(extra = {}) {
  return {
    id: novoId('t'), inicio: 0, duracao: 3,
    texto: 'Seu texto aqui', fonte: 'Montserrat', tamanho: 72, cor: '#ffffff',
    contornoCor: '#000000', contornoLargura: 0, sombra: true,
    fundoAtivo: false, fundoCor: '#000000', fundoOpacidade: 0.6,
    alinhamento: 'center', maiusculas: false, larguraMax: 0.86,
    destaqueIndice: -1, destaqueCor: '#ffd23f', // palavra destacada (legendas estilo karaokê)
    x: 0.5, y: 0.5, escala: 1, rotacao: 0, opacidade: 1,
    animEntrada: { tipo: 'pop', duracao: 0.35 }, animSaida: { tipo: 'nenhuma', duracao: 0.3 },
    ...extra,
  };
}

// Clipe de áudio (música, narração, efeito)
export function clipeAudio(midia, extra = {}) {
  return {
    id: novoId('a'), midiaId: midia.id, inicio: 0, entrada: 0,
    duracao: Math.max(DURACAO_MINIMA, midia.duracao || 3),
    velocidade: 1, volume: 1, fadeIn: 0, fadeOut: 0, melhorarVoz: false,
    abaixarSobVoz: false, // "ducking": a música abaixa sozinha quando alguém fala
    ...extra,
  };
}

// Projeto novo e vazio
export function projetoNovo(nome = 'Meu vídeo', formato = '9:16') {
  return {
    versao: 1, id: novoId('p'), nome, formato, fps: 30, fundo: '#000000',
    barraProgresso: false, corBarra: '#ffb347', normalizarAudio: true,
    trilhas: [
      { id: 'principal', tipo: 'principal', nome: 'Principal', clipes: [] },
      { id: novoId('s'), tipo: 'sobreposicao', nome: 'Sobreposição', clipes: [] },
      { id: novoId('x'), tipo: 'texto', nome: 'Texto', clipes: [] },
      { id: novoId('m'), tipo: 'audio', nome: 'Áudio', clipes: [] },
    ],
  };
}

// ---------- LIMPEZA E VALIDAÇÃO ----------
// Recebe um projeto vindo de QUALQUER lugar (navegador, arquivo antigo, internet)
// e devolve uma cópia segura: números presos em faixas válidas, escolhas só da lista,
// cores no formato #rrggbb. Nada estranho chega no FFmpeg.
// "midias" = { id: { tipo, duracao, ... } } — clipes de mídias que não existem são descartados.
export function normalizarProjeto(bruto, midias = null) {
  const p = bruto && typeof bruto === 'object' ? bruto : {};
  const saida = {
    versao: 1,
    id: /^[\w-]{1,40}$/.test(p.id || '') ? p.id : novoId('p'),
    nome: String(p.nome || 'Meu vídeo').slice(0, 80),
    formato: escolha(p.formato, FORMATOS, '9:16'),
    fps: [24, 25, 30, 60].includes(Number(p.fps)) ? Number(p.fps) : 30,
    fundo: corValida(p.fundo, '#000000'),
    barraProgresso: sim(p.barraProgresso),
    corBarra: corValida(p.corBarra, '#ffb347'),
    normalizarAudio: p.normalizarAudio === undefined ? true : sim(p.normalizarAudio),
    trilhas: [],
  };
  const trilhas = Array.isArray(p.trilhas) ? p.trilhas.slice(0, 20) : [];
  let temPrincipal = false;
  for (const t of trilhas) {
    if (!t || !['principal', 'sobreposicao', 'texto', 'audio'].includes(t.tipo)) continue;
    if (t.tipo === 'principal') { if (temPrincipal) continue; temPrincipal = true; }
    const trilha = {
      id: t.tipo === 'principal' ? 'principal' : /^[\w-]{1,40}$/.test(t.id || '') ? t.id : novoId('s'),
      tipo: t.tipo, nome: String(t.nome || '').slice(0, 30) || NOMES_TRILHA[t.tipo],
      oculta: sim(t.oculta), muda: sim(t.muda), clipes: [],
    };
    for (const c of (Array.isArray(t.clipes) ? t.clipes : []).slice(0, 2000)) {
      const limpo = normalizarClipe(c, trilha.tipo, midias);
      if (limpo) trilha.clipes.push(limpo);
    }
    saida.trilhas.push(trilha);
  }
  if (!temPrincipal) saida.trilhas.unshift({ id: 'principal', tipo: 'principal', nome: 'Principal', oculta: false, muda: false, clipes: [] });
  aplicarLayout(saida);
  return saida;
}
const NOMES_TRILHA = { principal: 'Principal', sobreposicao: 'Sobreposição', texto: 'Texto', audio: 'Áudio' };

function normalizarAnim(a, lista, padraoTipo) {
  const o = a && typeof a === 'object' ? a : {};
  return { tipo: escolha(o.tipo, lista, padraoTipo), duracao: limitar(o.duracao, 0.1, 3, 0.4) };
}

function normalizarClipe(c, tipoTrilha, midias) {
  if (!c || typeof c !== 'object') return null;
  const id = /^[\w-]{1,40}$/.test(c.id || '') ? c.id : novoId('c');
  const inicio = limitar(c.inicio, 0, 36000, 0);
  const duracao = limitar(c.duracao, DURACAO_MINIMA, 36000, 3);

  if (tipoTrilha === 'texto') {
    const base = clipeTexto();
    return {
      ...base, id, inicio, duracao,
      texto: String(c.texto ?? '').slice(0, 500),
      fonte: FONTES_TEXTO.includes(c.fonte) ? c.fonte : 'Montserrat',
      tamanho: limitar(c.tamanho, 12, 400, 72),
      cor: corValida(c.cor, '#ffffff'),
      contornoCor: corValida(c.contornoCor, '#000000'),
      contornoLargura: limitar(c.contornoLargura, 0, 30, 0),
      sombra: c.sombra === undefined ? true : sim(c.sombra),
      fundoAtivo: sim(c.fundoAtivo), fundoCor: corValida(c.fundoCor, '#000000'),
      fundoOpacidade: limitar(c.fundoOpacidade, 0, 1, 0.6),
      alinhamento: ['left', 'center', 'right'].includes(c.alinhamento) ? c.alinhamento : 'center',
      maiusculas: sim(c.maiusculas), larguraMax: limitar(c.larguraMax, 0.2, 1, 0.86),
      destaqueIndice: Math.round(limitar(c.destaqueIndice, -1, 200, -1)), destaqueCor: corValida(c.destaqueCor, '#ffd23f'),
      x: limitar(c.x, -1, 2, 0.5), y: limitar(c.y, -1, 2, 0.5), escala: limitar(c.escala, 0.05, 10, 1),
      rotacao: limitar(c.rotacao, -180, 180, 0), opacidade: limitar(c.opacidade, 0, 1, 1),
      animEntrada: normalizarAnim(c.animEntrada, ANIM_ENTRADA, 'pop'),
      animSaida: normalizarAnim(c.animSaida, ANIM_SAIDA, 'nenhuma'),
    };
  }

  // Clipes com mídia: a mídia precisa existir (quando sabemos quais existem)
  const midiaId = String(c.midiaId || '');
  if (!/^[\w-]{1,60}$/.test(midiaId)) return null;
  const midia = midias ? midias[midiaId] : null;
  if (midias && !midia) return null;
  if (midia && tipoTrilha === 'audio' && !(midia.tipo === 'audio' || (midia.tipo === 'video' && midia.temAudio))) return null;
  if (midia && tipoTrilha !== 'audio' && midia.tipo === 'audio') return null;

  const velocidade = limitar(c.velocidade, 0.25, 4, 1);
  let entrada = limitar(c.entrada, 0, 36000, 0);
  let dur = duracao;
  // Não deixa o clipe pedir mais do que o arquivo tem
  if (midia && midia.tipo !== 'imagem' && midia.duracao > 0) {
    entrada = Math.min(entrada, Math.max(0, midia.duracao - DURACAO_MINIMA * velocidade));
    dur = Math.max(DURACAO_MINIMA, Math.min(dur, (midia.duracao - entrada) / velocidade));
  }
  const comum = {
    id, midiaId, inicio, entrada, duracao: dur, velocidade,
    volume: limitar(c.volume, 0, 2, 1), fadeIn: limitar(c.fadeIn, 0, 10, 0), fadeOut: limitar(c.fadeOut, 0, 10, 0),
    melhorarVoz: sim(c.melhorarVoz),
  };
  if (tipoTrilha === 'audio') return { ...comum, abaixarSobVoz: sim(c.abaixarSobVoz) };

  const cor = c.cor && typeof c.cor === 'object' ? c.cor : {};
  const ch = c.chroma && typeof c.chroma === 'object' ? c.chroma : {};
  return {
    ...comum,
    mudo: sim(c.mudo),
    ajuste: escolha(c.ajuste, AJUSTES, 'encaixar'),
    x: limitar(c.x, -1, 2, 0.5), y: limitar(c.y, -1, 2, 0.5), escala: limitar(c.escala, 0.05, 10, 1),
    rotacao: limitar(c.rotacao, -180, 180, 0), opacidade: limitar(c.opacidade, 0, 1, 1),
    espelharH: sim(c.espelharH), espelharV: sim(c.espelharV),
    cor: {
      filtro: escolha(cor.filtro, FILTROS, 'nenhum'),
      brilho: limitar(cor.brilho, -100, 100, 0), contraste: limitar(cor.contraste, -100, 100, 0),
      saturacao: limitar(cor.saturacao, -100, 100, 0), temperatura: limitar(cor.temperatura, -100, 100, 0),
      vinheta: limitar(cor.vinheta, 0, 100, 0), desfoque: limitar(cor.desfoque, 0, 100, 0),
    },
    movimento: escolha(c.movimento, MOVIMENTOS, 'nenhum'),
    animEntrada: normalizarAnim(c.animEntrada, ANIM_ENTRADA, 'nenhuma'),
    animSaida: normalizarAnim(c.animSaida, ANIM_SAIDA, 'nenhuma'),
    transicao: { tipo: escolha(c.transicao?.tipo, TRANSICOES, 'nenhuma'), duracao: limitar(c.transicao?.duracao, 0.1, 3, 0.5) },
    chroma: {
      ativo: sim(ch.ativo), cor: corValida(ch.cor, '#00ff00'),
      similaridade: limitar(ch.similaridade, 0.01, 1, 0.3), suavidade: limitar(ch.suavidade, 0, 1, 0.1),
    },
  };
}

// Fontes disponíveis para textos (os arquivos ficam em frontend/fontes)
export const FONTES_TEXTO = ['Montserrat', 'Anton', 'Bebas Neue', 'Poppins', 'Bricolage Grotesque', 'Permanent Marker'];

// ---------- LINHA DO TEMPO ----------
export const trilhaPrincipal = (projeto) => projeto.trilhas.find((t) => t.tipo === 'principal');

// Duração real de uma transição: nunca maior que metade do clipe mais curto
export function duracaoTransicao(anterior, atual) {
  if (!anterior || !atual || atual.transicao?.tipo === 'nenhuma' || !atual.transicao) return 0;
  return Math.min(atual.transicao.duracao, anterior.duracao / 2, atual.duracao / 2);
}

/**
 * A trilha principal é "magnética" (como no CapCut): os clipes ficam colados,
 * um depois do outro. Esta função calcula onde cada um começa.
 * Com transição, o próximo clipe começa um pouco ANTES do anterior acabar (sobreposição).
 */
export function aplicarLayout(projeto) {
  const principal = trilhaPrincipal(projeto);
  if (!principal) return projeto;
  let fimAnterior = 0;
  principal.clipes.forEach((c, i) => {
    const d = duracaoTransicao(principal.clipes[i - 1], c);
    c.inicio = Math.max(0, fimAnterior - d);
    fimAnterior = c.inicio + c.duracao;
  });
  return projeto;
}

// Duração total do vídeo = onde termina o último clipe de qualquer trilha
export function duracaoTotal(projeto) {
  let fim = 0;
  for (const t of projeto.trilhas) for (const c of t.clipes) fim = Math.max(fim, c.inicio + c.duracao);
  return fim;
}

// ---------- TAMANHO E POSIÇÃO NA TELA ----------
/**
 * Tamanho (em pixels de saída) que uma mídia ocupa ANTES de girar/animar.
 * "encaixar"  → cabe inteira na tela
 * "preencher" → cobre a tela toda (o que sobra fica de fora)
 * "desfocado" → igual a encaixar (o fundo desfocado é outra camada)
 */
export function tamanhoBase(clip, midia, W, H) {
  const iw = midia?.largura || W;
  const ih = midia?.altura || H;
  const k = clip.ajuste === 'preencher' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
  return { bw: par(iw * k * clip.escala), bh: par(ih * k * clip.escala) };
}

// ---------- EASING (aceleração das animações) ----------
// Cada easing existe em JavaScript (prévia) e em expressão do FFmpeg (exportação).
const EASE_JS = {
  linear: (p) => p,
  out: (p) => 1 - Math.pow(1 - p, 3),
  in: (p) => Math.pow(p, 3),
  back: (p) => 1 + 2.70158 * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2),
};
const EASE_FF = {
  linear: (P) => `${P}`,
  out: (P) => `(1-pow(1-${P},3))`,
  in: (P) => `pow(${P},3)`,
  back: (P) => `(1+2.70158*pow(${P}-1,3)+1.70158*pow(${P}-1,2))`,
};
const f4 = (n) => (Math.round(n * 10000) / 10000).toString();

// ---------- MOVIMENTOS (dx, dy, s) ----------
// Um "segmento de movimento" muda uma propriedade de "de" até "para" entre st e st+d.
//   dx, dy → deslocamento em frações da tela (1 = largura/altura inteira). Somam-se.
//   s      → escala extra. Multiplicam-se.
const seg = (prop, de, para, st, d, ease) => ({ prop, de, para, st, d: Math.max(0.001, d), ease });

export function valorMov(segmentos, prop, t) {
  let v = prop === 's' ? 1 : 0;
  for (const m of segmentos) {
    if (m.prop !== prop) continue;
    const p = clamp01((t - m.st) / m.d);
    const x = m.de + (m.para - m.de) * EASE_JS[m.ease](p);
    v = prop === 's' ? v * x : v + x;
  }
  return v;
}

// A mesma conta, escrita como expressão do FFmpeg (variável de tempo "t")
export function exprMov(segmentos, prop) {
  const partes = segmentos.filter((m) => m.prop === prop).map((m) => {
    const P = `clip((t-${f4(m.st)})/${f4(m.d)},0,1)`;
    return `(${f4(m.de)}+${f4(m.para - m.de)}*${EASE_FF[m.ease](P)})`;
  });
  if (!partes.length) return prop === 's' ? '1' : '0';
  return partes.join(prop === 's' ? '*' : '+');
}

// Maior escala que a animação alcança (para reservar espaço na exportação)
export function escalaMaxima(segmentos) {
  const s = segmentos.filter((m) => m.prop === 's');
  if (!s.length) return 1;
  const ini = Math.min(...s.map((m) => m.st)) - 0.01;
  const fim = Math.max(...s.map((m) => m.st + m.d)) + 0.01;
  let max = 1;
  for (let i = 0; i <= 200; i++) max = Math.max(max, valorMov(s, 's', ini + ((fim - ini) * i) / 200));
  return max;
}

// ---------- TRANSPARÊNCIA (fades) ----------
// Sempre lineares: é exatamente o que o filtro "fade" do FFmpeg faz.
export function alfaEm(fades, t) {
  let a = 1;
  for (const f of fades) {
    const p = clamp01((t - f.st) / f.d);
    a *= f.tipo === 'in' ? p : 1 - p;
  }
  return a;
}

// ---------- ANIMAÇÕES DE ENTRADA E SAÍDA ----------
function efeitosEntrada(tipo, st, d, ef) {
  const desliza = { subir: ['dy', 0.08], descer: ['dy', -0.08], esquerda: ['dx', -0.15], direita: ['dx', 0.15] };
  if (tipo === 'nenhuma') return;
  if (tipo === 'pop') {
    ef.alfa.push({ tipo: 'in', st, d: d / 3 });
    ef.mov.push(seg('s', 0.4, 1, st, d, 'back'));
    return;
  }
  ef.alfa.push({ tipo: 'in', st, d });
  if (desliza[tipo]) ef.mov.push(seg(desliza[tipo][0], desliza[tipo][1], 0, st, d, 'out'));
  if (tipo === 'zoom') ef.mov.push(seg('s', 1.3, 1, st, d, 'out'));
}
function efeitosSaida(tipo, st, d, ef) {
  const desliza = { subir: ['dy', -0.08], descer: ['dy', 0.08], esquerda: ['dx', -0.15], direita: ['dx', 0.15] };
  if (tipo === 'nenhuma') return;
  ef.alfa.push({ tipo: 'out', st, d });
  if (desliza[tipo]) ef.mov.push(seg(desliza[tipo][0], 0, desliza[tipo][1], st, d, 'in'));
  if (tipo === 'zoom') ef.mov.push(seg('s', 1, 1.3, st, d, 'in'));
  if (tipo === 'encolher') ef.mov.push(seg('s', 1, 0.3, st, d, 'in'));
}
// Duração da animação: no máximo metade do clipe (entrada e saída nunca se atropelam)
const durAnim = (anim, clip) => Math.min(anim.duracao, clip.duracao / 2);

// ---------- CAMADAS VISUAIS ----------
/**
 * Lista TUDO que aparece na tela, de baixo para cima, com o tempo e os efeitos de cada coisa.
 * É a "receita" que a prévia desenha e que a exportação transforma em comandos do FFmpeg.
 * Cada camada: { id, tipo: 'midia'|'fundoDesfocado'|'texto'|'cor', clip, midia, inicio, fim, alfa:[], mov:[], cor? }
 */
export function camadasVisuais(projeto, midias = {}) {
  aplicarLayout(projeto);
  const camadas = [];
  for (const trilha of projeto.trilhas) {
    if (trilha.oculta || trilha.tipo === 'audio') continue;
    if (trilha.tipo === 'principal') camadas.push(...camadasPrincipal(trilha.clipes, midias));
    else {
      for (const clip of trilha.clipes) {
        const midia = trilha.tipo === 'texto' ? null : midias[clip.midiaId];
        if (trilha.tipo !== 'texto' && !midia) continue;
        if (trilha.tipo === 'texto' && !String(clip.texto).trim()) continue;
        const ef = { alfa: [], mov: [] };
        const fim = clip.inicio + clip.duracao;
        efeitosEntrada(clip.animEntrada.tipo, clip.inicio, durAnim(clip.animEntrada, clip), ef);
        efeitosSaida(clip.animSaida.tipo, fim - durAnim(clip.animSaida, clip), durAnim(clip.animSaida, clip), ef);
        const tipo = trilha.tipo === 'texto' ? 'texto' : 'midia';
        if (tipo === 'midia' && clip.ajuste === 'desfocado') camadas.push({ id: clip.id + ':fundo', tipo: 'fundoDesfocado', clip, midia, inicio: clip.inicio, fim, ...copiaEf(ef) });
        camadas.push({ id: clip.id, tipo, clip, midia, inicio: clip.inicio, fim, ...ef });
      }
    }
  }
  return camadas;
}
const copiaEf = (ef) => ({ alfa: ef.alfa.map((a) => ({ ...a })), mov: ef.mov.map((m) => ({ ...m })) });

// Trilha principal: aqui moram as TRANSIÇÕES entre clipes vizinhos
function camadasPrincipal(clipes, midias) {
  const camadas = [];
  const efeitos = clipes.map(() => ({ alfa: [], mov: [] }));
  const coresExtras = []; // camadas de cor (flash branco / preto) que ficam POR CIMA do par de clipes

  clipes.forEach((clip, i) => {
    const ef = efeitos[i];
    const fim = clip.inicio + clip.duracao;
    const anterior = clipes[i - 1];
    const d = duracaoTransicao(anterior, clip);
    const tipo = d > 0 ? clip.transicao.tipo : 'nenhuma';

    // Entrada deste clipe
    if (tipo === 'nenhuma') efeitosEntrada(clip.animEntrada.tipo, clip.inicio, durAnim(clip.animEntrada, clip), ef);
    else {
      const efA = efeitos[i - 1];
      const st = clip.inicio;
      const empurra = { 'empurrar-esq': ['dx', 1, -1], 'empurrar-dir': ['dx', -1, 1], 'empurrar-cima': ['dy', 1, -1], 'empurrar-baixo': ['dy', -1, 1] }[tipo];
      if (tipo === 'dissolver') ef.alfa.push({ tipo: 'in', st, d });
      if (tipo === 'zoom') { ef.alfa.push({ tipo: 'in', st, d }); ef.mov.push(seg('s', 1.3, 1, st, d, 'out')); }
      if (empurra) {
        ef.mov.push(seg(empurra[0], empurra[1], 0, st, d, 'out'));   // B entra
        efA.mov.push(seg(empurra[0], 0, empurra[2], st, d, 'out'));  // A sai
      }
      if (tipo === 'preto' || tipo === 'branco') {
        // B só aparece no meio, escondido pela cor
        ef.alfa.push({ tipo: 'in', st: st + d / 2, d: 0.001 });
        coresExtras.push({ depoisDe: i, camada: {
          id: `${clip.id}:${tipo}`, tipo: 'cor', cor: tipo === 'branco' ? '#ffffff' : '#000000', clip: null, midia: null,
          inicio: st, fim: st + d, mov: [],
          alfa: [{ tipo: 'in', st, d: d / 2 }, { tipo: 'out', st: st + d / 2, d: d / 2 }],
        } });
      }
    }
    // Saída: só quando o próximo clipe NÃO tem transição
    const proximo = clipes[i + 1];
    if (!proximo || duracaoTransicao(clip, proximo) === 0) {
      const da = durAnim(clip.animSaida, clip);
      efeitosSaida(clip.animSaida.tipo, fim - da, da, ef);
    }
  });

  clipes.forEach((clip, i) => {
    const midia = midias[clip.midiaId];
    if (midia) {
      const fim = clip.inicio + clip.duracao;
      if (clip.ajuste === 'desfocado') camadas.push({ id: clip.id + ':fundo', tipo: 'fundoDesfocado', clip, midia, inicio: clip.inicio, fim, ...copiaEf(efeitos[i]) });
      camadas.push({ id: clip.id, tipo: 'midia', clip, midia, inicio: clip.inicio, fim, ...efeitos[i] });
    }
    for (const c of coresExtras) if (c.depoisDe === i) camadas.push(c.camada);
  });
  return camadas;
}

// ---------- MOVIMENTO DE CÂMERA DENTRO DO CLIPE (Ken Burns) ----------
// z = zoom do conteúdo; fx/fy = para onde o "recorte" olha (0 = esquerda/topo, 1 = direita/base)
export function movimentoConteudo(clip, tLocal) {
  const p = clamp01(tLocal / Math.max(0.001, clip.duracao));
  const suave = (1 - Math.cos(Math.PI * p)) / 2;
  switch (clip.movimento) {
    case 'zoomIn': return { z: 1 + 0.15 * suave, fx: 0.5, fy: 0.5 };
    case 'zoomOut': return { z: 1.15 - 0.15 * suave, fx: 0.5, fy: 0.5 };
    case 'panDir': return { z: 1.15, fx: suave, fy: 0.5 };
    case 'panEsq': return { z: 1.15, fx: 1 - suave, fy: 0.5 };
    default: return { z: 1, fx: 0.5, fy: 0.5 };
  }
}
export function exprMovimentoConteudo(clip) {
  const P = `clip(t/${f4(Math.max(0.001, clip.duracao))},0,1)`;
  const suave = `((1-cos(PI*${P}))/2)`;
  switch (clip.movimento) {
    case 'zoomIn': return { z: `(1+0.15*${suave})`, fx: '0.5', fy: '0.5' };
    case 'zoomOut': return { z: `(1.15-0.15*${suave})`, fx: '0.5', fy: '0.5' };
    case 'panDir': return { z: '1.15', fx: suave, fy: '0.5' };
    case 'panEsq': return { z: '1.15', fx: `(1-${suave})`, fy: '0.5' };
    default: return null;
  }
}

// ---------- AJUSTES DE COR ----------
// Converte os controles deslizantes (−100 a 100) em filtros do FFmpeg
export function filtrosCorFFmpeg(cor, escalaPx = 1) {
  const f = [];
  if (FILTROS[cor.filtro]?.ffmpeg) f.push(FILTROS[cor.filtro].ffmpeg);
  if (cor.brilho || cor.contraste || cor.saturacao) {
    f.push(`eq=brightness=${f4(cor.brilho / 100 * 0.25)}:contrast=${f4(1 + cor.contraste / 100 * 0.5)}:saturation=${f4(1 + cor.saturacao / 100)}`);
  }
  if (cor.temperatura) {
    const k = cor.temperatura / 100 * 0.12;
    f.push(`colorbalance=rm=${f4(k)}:gm=${f4(k * 0.15)}:bm=${f4(-k)}:rh=${f4(k * 0.6)}:bh=${f4(-k * 0.6)}`);
  }
  if (cor.vinheta) f.push(`vignette=angle=${f4(0.15 + cor.vinheta / 100 * 0.75)}`);
  if (cor.desfoque) f.push(`gblur=sigma=${f4(Math.max(0.5, cor.desfoque / 100 * 24 * escalaPx))}`);
  return f;
}
// Mesma ideia, para a prévia (filtro CSS do canvas)
export function filtroCorCSS(cor, escalaPx = 1) {
  const f = [];
  if (FILTROS[cor.filtro]?.css) f.push(FILTROS[cor.filtro].css);
  if (cor.brilho) f.push(`brightness(${f4(1 + cor.brilho / 100 * 0.45)})`);
  if (cor.contraste) f.push(`contrast(${f4(1 + cor.contraste / 100 * 0.5)})`);
  if (cor.saturacao) f.push(`saturate(${f4(1 + cor.saturacao / 100)})`);
  if (cor.temperatura > 0) f.push(`sepia(${f4(cor.temperatura / 100 * 0.35)})`);
  if (cor.temperatura < 0) f.push(`hue-rotate(${f4(-cor.temperatura / 100 * 15)}deg)`);
  if (cor.desfoque) f.push(`blur(${f4(Math.max(0.5, cor.desfoque / 100 * 24 * escalaPx))}px)`);
  return f.join(' ') || 'none';
}

// ---------- ÁUDIO ----------
/**
 * Todas as fontes de som do projeto, já com início, fades e volume.
 * Vídeos com som (trilha principal e sobreposições) contam como "voz" para o ducking.
 */
export function fontesDeAudio(projeto, midias = {}) {
  aplicarLayout(projeto);
  const fontes = [];
  for (const trilha of projeto.trilhas) {
    if (trilha.muda || trilha.tipo === 'texto') continue;
    if (trilha.oculta && trilha.tipo !== 'audio') continue;
    const clipes = trilha.clipes;
    clipes.forEach((clip, i) => {
      const midia = midias[clip.midiaId];
      if (!midia) return;
      if (trilha.tipo !== 'audio' && (midia.tipo !== 'video' || !midia.temAudio || clip.mudo)) return;
      if (trilha.tipo === 'audio' && midia.tipo === 'video' && !midia.temAudio) return;
      if (clip.volume <= 0) return;
      let fadeIn = clip.fadeIn;
      let fadeOut = clip.fadeOut;
      if (trilha.tipo === 'principal') {
        // Na transição, o som também cruza: um abaixa enquanto o outro sobe
        fadeIn = Math.max(fadeIn, duracaoTransicao(clipes[i - 1], clip));
        fadeOut = Math.max(fadeOut, duracaoTransicao(clip, clipes[i + 1]));
      }
      fadeIn = Math.min(fadeIn, clip.duracao);
      fadeOut = Math.min(fadeOut, clip.duracao);
      fontes.push({
        id: clip.id, clip, midia, inicio: clip.inicio, duracao: clip.duracao, entrada: clip.entrada,
        velocidade: clip.velocidade, volume: clip.volume, fadeIn, fadeOut,
        melhorarVoz: clip.melhorarVoz, ehVoz: trilha.tipo !== 'audio', abaixar: trilha.tipo === 'audio' && clip.abaixarSobVoz,
      });
    });
  }
  return fontes;
}

// Volume de uma fonte num instante (usado pela prévia para imitar os fades)
export function ganhoEm(fonte, t) {
  const local = t - fonte.inicio;
  if (local < 0 || local > fonte.duracao) return 0;
  let g = fonte.volume;
  if (fonte.fadeIn > 0) g *= clamp01(local / fonte.fadeIn);
  if (fonte.fadeOut > 0) g *= clamp01((fonte.duracao - local) / fonte.fadeOut);
  return g;
}

// Instante do arquivo original que corresponde ao instante t da linha do tempo
export const tempoNaFonte = (clip, t) => clip.entrada + (t - clip.inicio) * clip.velocidade;

// Formata segundos como 00:12.5 (minutos:segundos) ou 1:02:03 quando passa de 1 hora
export function formatarTempo(s, casas = 1) {
  s = Math.max(0, s || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = (s % 60).toFixed(casas).padStart(casas ? 3 + casas : 2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${seg}` : `${String(m).padStart(2, '0')}:${seg}`;
}
