// ============================================================
// shared/operacoes.js — As ferramentas de edição da linha do tempo
// ------------------------------------------------------------
// Cada função recebe o projeto e MUDA ele direto (a interface guarda
// uma cópia antes, para o "desfazer"). Nenhuma mexe em tela ou arquivo:
// por isso dá para testar todas com testes automáticos.
// ============================================================
import {
  aplicarLayout, clipeVisual, clipeTexto, clipeAudio, novoId, trilhaPrincipal,
  DURACAO_MINIMA, duracaoTotal, limitar,
} from './modelo.js';

// Procura um clipe em qualquer trilha
export function encontrar(projeto, clipId) {
  for (const trilha of projeto.trilhas) {
    const indice = trilha.clipes.findIndex((c) => c.id === clipId);
    if (indice >= 0) return { trilha, clip: trilha.clipes[indice], indice };
  }
  return null;
}

// Primeira trilha de um tipo (cria uma se não existir)
export function trilhaDoTipo(projeto, tipo) {
  let t = projeto.trilhas.find((x) => x.tipo === tipo);
  if (!t) t = adicionarTrilha(projeto, tipo);
  return t;
}

const NOMES = { sobreposicao: 'Sobreposição', texto: 'Texto', audio: 'Áudio' };
// Nova trilha. Trilhas visuais entram acima das outras visuais; áudio vai para o fim.
export function adicionarTrilha(projeto, tipo) {
  const mesmas = projeto.trilhas.filter((t) => t.tipo === tipo).length;
  const t = { id: novoId(tipo[0]), tipo, nome: `${NOMES[tipo]}${mesmas ? ' ' + (mesmas + 1) : ''}`, oculta: false, muda: false, clipes: [] };
  if (tipo === 'audio') projeto.trilhas.push(t);
  else {
    const ultimaVisual = projeto.trilhas.map((x) => x.tipo).lastIndexOf(tipo === 'texto' ? 'texto' : 'sobreposicao');
    const pos = ultimaVisual >= 0 ? ultimaVisual + 1 : projeto.trilhas.findIndex((x) => x.tipo === 'audio');
    projeto.trilhas.splice(pos >= 0 ? pos : projeto.trilhas.length, 0, t);
  }
  return t;
}

// Clipe que está debaixo da agulha (instante t) numa trilha
function clipeNoInstante(trilha, t) {
  return trilha.clipes.find((c) => t >= c.inicio && t < c.inicio + c.duracao);
}

// Ajuste inicial inteligente: se a mídia tem outro formato, usa fundo desfocado
function ajusteInteligente(projeto, midia, W, H) {
  if (!midia.largura || !midia.altura) return 'encaixar';
  const diferenca = Math.abs(midia.largura / midia.altura - W / H);
  return diferenca < 0.05 ? 'preencher' : 'desfocado';
}

/**
 * Coloca uma mídia na linha do tempo.
 * @param destino 'principal' | 'sobreposicao' | 'audio'
 * @param t       instante da agulha
 */
export function adicionarMidia(projeto, midia, { destino, t = 0, W = 1080, H = 1920 } = {}) {
  destino = destino || (midia.tipo === 'audio' ? 'audio' : 'principal');
  if (midia.tipo === 'audio' && destino !== 'audio') destino = 'audio';

  if (destino === 'audio') {
    const trilha = trilhaLivre(projeto, 'audio', t, midia.duracao || 3);
    const c = clipeAudio(midia, { inicio: t });
    trilha.clipes.push(c);
    ordenar(trilha);
    return c;
  }
  if (destino === 'sobreposicao') {
    const dur = midia.tipo === 'imagem' ? 3 : midia.duracao || 3;
    const trilha = trilhaLivre(projeto, 'sobreposicao', t, dur);
    const c = clipeVisual(midia, { inicio: t, escala: 0.5, ajuste: 'encaixar' });
    trilha.clipes.push(c);
    ordenar(trilha);
    return c;
  }
  // Principal: entra no ponto da agulha (se cair no meio de um clipe, entra depois dele)
  const principal = trilhaPrincipal(projeto);
  aplicarLayout(projeto);
  let indice = principal.clipes.length;
  for (let i = 0; i < principal.clipes.length; i++) {
    const c = principal.clipes[i];
    if (t < c.inicio + c.duracao / 2) { indice = i; break; }
  }
  const c = clipeVisual(midia, { ajuste: ajusteInteligente(projeto, midia, W, H) });
  principal.clipes.splice(indice, 0, c);
  aplicarLayout(projeto);
  return c;
}

// Acha (ou cria) uma trilha do tipo onde o intervalo [t, t+dur] esteja livre
function trilhaLivre(projeto, tipo, t, dur) {
  const livre = projeto.trilhas.find((tr) => tr.tipo === tipo && !tr.clipes.some((c) => t < c.inicio + c.duracao && t + dur > c.inicio));
  return livre || adicionarTrilha(projeto, tipo);
}
const ordenar = (trilha) => trilha.tipo !== 'principal' && trilha.clipes.sort((a, b) => a.inicio - b.inicio);

// Novo texto no instante t (estilo = propriedades do modelo escolhido)
export function adicionarTexto(projeto, estilo = {}, t = 0) {
  const c = clipeTexto({ ...estilo, inicio: t });
  const trilha = trilhaLivre(projeto, 'texto', t, c.duracao);
  trilha.clipes.push(c);
  ordenar(trilha);
  return c;
}

/**
 * DIVIDIR (atalho S): corta o clipe em dois no instante t.
 * @returns o id do novo pedaço (a segunda metade) ou null se t não cai dentro do clipe
 */
export function dividir(projeto, clipId, t) {
  const achado = encontrar(projeto, clipId);
  if (!achado) return null;
  const { trilha, clip, indice } = achado;
  const local = t - clip.inicio;
  if (local < DURACAO_MINIMA - 1e-9 || clip.duracao - local < DURACAO_MINIMA - 1e-9) return null;

  const b = JSON.parse(JSON.stringify(clip));
  b.id = novoId(clip.id[0]);
  b.inicio = t;
  b.duracao = clip.duracao - local;
  if ('entrada' in clip) b.entrada = clip.entrada + local * (clip.velocidade || 1);
  clip.duracao = local;
  // A emenda não ganha animação nem fade: o corte fica contínuo
  if (clip.animSaida) clip.animSaida.tipo = 'nenhuma';
  if (b.animEntrada) b.animEntrada.tipo = 'nenhuma';
  if (b.transicao) b.transicao.tipo = 'nenhuma';
  if ('fadeOut' in clip) { b.fadeOut = clip.fadeOut; clip.fadeOut = 0; b.fadeIn = 0; }
  trilha.clipes.splice(indice + 1, 0, b);
  aplicarLayout(projeto);
  return b.id;
}

// Divide TODOS os clipes que estão debaixo da agulha (ferramenta "cortar tudo aqui")
export function dividirTudo(projeto, t) {
  const novos = [];
  for (const trilha of projeto.trilhas) {
    const c = clipeNoInstante(trilha, t);
    if (c) { const id = dividir(projeto, c.id, t); if (id) novos.push(id); }
  }
  return novos;
}

// REMOVER (atalho Delete). Na principal, os seguintes "andam" para preencher o buraco.
export function remover(projeto, clipId) {
  const achado = encontrar(projeto, clipId);
  if (!achado) return false;
  achado.trilha.clipes.splice(achado.indice, 1);
  aplicarLayout(projeto);
  return true;
}

// DUPLICAR (Ctrl+D): cópia logo depois do original
export function duplicar(projeto, clipId) {
  const achado = encontrar(projeto, clipId);
  if (!achado) return null;
  const copia = JSON.parse(JSON.stringify(achado.clip));
  copia.id = novoId(achado.clip.id[0]);
  if (achado.trilha.tipo === 'principal') {
    achado.trilha.clipes.splice(achado.indice + 1, 0, copia);
    aplicarLayout(projeto);
  } else {
    copia.inicio = achado.clip.inicio + achado.clip.duracao;
    const trilha = trilhaLivre(projeto, achado.trilha.tipo, copia.inicio, copia.duracao);
    trilha.clipes.push(copia);
    ordenar(trilha);
  }
  return copia.id;
}

// MOVER em trilhas livres (sobreposição, texto, áudio). Pode trocar de trilha do mesmo tipo.
export function moverPara(projeto, clipId, novoInicio, trilhaId = null) {
  const achado = encontrar(projeto, clipId);
  if (!achado || achado.trilha.tipo === 'principal') return false;
  achado.clip.inicio = Math.max(0, novoInicio);
  if (trilhaId && trilhaId !== achado.trilha.id) {
    const destino = projeto.trilhas.find((t) => t.id === trilhaId);
    if (destino && destino.tipo === achado.trilha.tipo) {
      achado.trilha.clipes.splice(achado.indice, 1);
      destino.clipes.push(achado.clip);
      ordenar(destino);
      return true;
    }
  }
  ordenar(achado.trilha);
  return true;
}

// REORDENAR na trilha principal (arrastar um clipe para outra posição)
export function reordenarPrincipal(projeto, clipId, novoIndice) {
  const principal = trilhaPrincipal(projeto);
  const i = principal.clipes.findIndex((c) => c.id === clipId);
  if (i < 0) return false;
  const [c] = principal.clipes.splice(i, 1);
  const destino = Math.max(0, Math.min(principal.clipes.length, novoIndice > i ? novoIndice - 1 : novoIndice));
  principal.clipes.splice(destino, 0, c);
  aplicarLayout(projeto);
  return true;
}

// Quanto um clipe pode durar, no máximo, a partir da "entrada" atual
export function duracaoMaxima(clip, midia) {
  if (!midia || midia.tipo === 'imagem' || !(midia.duracao > 0)) return 36000;
  return Math.max(DURACAO_MINIMA, (midia.duracao - clip.entrada) / (clip.velocidade || 1));
}

/**
 * APARAR (arrastar a borda do clipe).
 * lado 'fim'    → muda só a duração
 * lado 'inicio' → o começo anda; para vídeo/áudio, a "entrada" no arquivo anda junto
 * @param valor  o novo instante da borda na linha do tempo
 */
export function aparar(projeto, clipId, lado, valor, midia = null) {
  const achado = encontrar(projeto, clipId);
  if (!achado) return false;
  const { clip, trilha } = achado;
  const vel = clip.velocidade || 1;
  if (lado === 'fim') {
    clip.duracao = limitar(valor - clip.inicio, DURACAO_MINIMA, duracaoMaxima(clip, midia));
  } else {
    const fim = clip.inicio + clip.duracao;
    let novoInicio = Math.min(valor, fim - DURACAO_MINIMA);
    if (trilha.tipo !== 'principal') novoInicio = Math.max(0, novoInicio);
    let delta = novoInicio - clip.inicio; // positivo = encurta pelo começo
    if ('entrada' in clip && midia && midia.tipo !== 'imagem') {
      // Não dá para voltar antes do começo do arquivo
      if (clip.entrada + delta * vel < 0) delta = -clip.entrada / vel;
      clip.entrada += delta * vel;
    }
    clip.duracao -= delta;
    if (trilha.tipo !== 'principal') clip.inicio += delta;
  }
  aplicarLayout(projeto);
  return true;
}

// VELOCIDADE: mantém o mesmo trecho do arquivo (o clipe fica mais curto ou mais longo)
export function mudarVelocidade(projeto, clipId, novaVel) {
  const achado = encontrar(projeto, clipId);
  if (!achado || !('velocidade' in achado.clip)) return false;
  const c = achado.clip;
  const v = limitar(novaVel, 0.25, 4, 1);
  c.duracao = Math.max(DURACAO_MINIMA, (c.duracao * c.velocidade) / v);
  c.velocidade = v;
  aplicarLayout(projeto);
  return true;
}

// SEPARAR ÁUDIO: o som do vídeo vira um clipe próprio na trilha de áudio
export function separarAudio(projeto, clipId, midia) {
  const achado = encontrar(projeto, clipId);
  if (!achado || !midia?.temAudio || achado.trilha.tipo === 'audio' || achado.trilha.tipo === 'texto') return null;
  aplicarLayout(projeto);
  const v = achado.clip;
  const trilha = trilhaLivre(projeto, 'audio', v.inicio, v.duracao);
  const a = clipeAudio(midia, {
    inicio: v.inicio, entrada: v.entrada, duracao: v.duracao, velocidade: v.velocidade,
    volume: v.volume, fadeIn: v.fadeIn, fadeOut: v.fadeOut, melhorarVoz: v.melhorarVoz,
  });
  trilha.clipes.push(a);
  ordenar(trilha);
  v.mudo = true;
  return a.id;
}

/**
 * REMOVER SILÊNCIOS: troca um clipe por vários pedaços (só as partes com fala).
 * @param trechos  [[ini, fim], ...] em segundos DO ARQUIVO original
 * Funciona na principal (pedaços colados) e nas outras trilhas (pedaços em sequência).
 */
export function aplicarTrechos(projeto, clipId, trechos) {
  const achado = encontrar(projeto, clipId);
  if (!achado || !trechos?.length) return [];
  const { trilha, clip, indice } = achado;
  const vel = clip.velocidade || 1;
  const fonteIni = clip.entrada;
  const fonteFim = clip.entrada + clip.duracao * vel;
  const validos = trechos
    .map(([a, b]) => [Math.max(a, fonteIni), Math.min(b, fonteFim)])
    .filter(([a, b]) => (b - a) / vel >= DURACAO_MINIMA);
  if (!validos.length) return [];

  let cursor = clip.inicio;
  const pedacos = validos.map(([a, b], k) => {
    const p = JSON.parse(JSON.stringify(clip));
    p.id = k === 0 ? clip.id : novoId(clip.id[0]);
    p.entrada = a;
    p.duracao = (b - a) / vel;
    p.inicio = cursor;
    cursor += p.duracao;
    if (k > 0) { if (p.transicao) p.transicao.tipo = 'nenhuma'; if (p.animEntrada) p.animEntrada.tipo = 'nenhuma'; p.fadeIn = 0; }
    if (k < validos.length - 1) { if (p.animSaida) p.animSaida.tipo = 'nenhuma'; p.fadeOut = 0; }
    return p;
  });
  trilha.clipes.splice(indice, 1, ...pedacos);
  ordenar(trilha);
  aplicarLayout(projeto);
  return pedacos.map((p) => p.id);
}

/**
 * Do silêncio detectado para os trechos com fala.
 * @param silencios [{ini, fim}] em segundos do arquivo
 * @param faixa     [ini, fim] da parte do arquivo que o clipe usa
 * @param margem    respiro antes/depois da fala (corte natural)
 */
export function trechosComFala(silencios, [ini, fim], margem = 0.12) {
  const remover = silencios
    .map((s) => ({ ini: Math.max(ini, s.ini + margem), fim: Math.min(fim, s.fim - margem) }))
    .filter((s) => s.fim - s.ini > 0.15)
    .sort((a, b) => a.ini - b.ini);
  const ficam = [];
  let cursor = ini;
  for (const s of remover) {
    if (s.ini > cursor) ficam.push([cursor, s.ini]);
    cursor = Math.max(cursor, s.fim);
  }
  if (cursor < fim) ficam.push([cursor, fim]);
  return ficam.filter(([a, b]) => b - a >= DURACAO_MINIMA);
}

/**
 * LEGENDAS AUTOMÁTICAS: palavras com horário → clipes de texto.
 * Estilo "karaokê": cada bloco de N palavras aparece junto e a palavra falada
 * no momento fica destacada (um clipe por palavra, cada um com um destaque diferente).
 * @param palavras [{texto, inicio, fim}] já no tempo da LINHA DO TEMPO
 */
export function legendasEmClipes(palavras, { porBloco = 3, estilo = {}, karaoke = true } = {}) {
  const lista = palavras
    .map((p) => ({ texto: String(p.texto || '').trim(), inicio: Number(p.inicio), fim: Number(p.fim) }))
    .filter((p) => p.texto && Number.isFinite(p.inicio) && Number.isFinite(p.fim) && p.fim > p.inicio)
    .sort((a, b) => a.inicio - b.inicio);
  const clipes = [];
  for (let i = 0; i < lista.length; i += porBloco) {
    const bloco = lista.slice(i, i + porBloco);
    const texto = bloco.map((p) => p.texto).join(' ');
    // O bloco fica na tela até a próxima fala começar (no máximo +0,6 s depois da última palavra)
    const proximo = lista[i + porBloco];
    const fimBloco = Math.min(proximo ? proximo.inicio : Infinity, bloco.at(-1).fim + 0.6);
    if (!karaoke) {
      clipes.push(clipeTexto({ ...estilo, texto, inicio: bloco[0].inicio, duracao: Math.max(DURACAO_MINIMA, fimBloco - bloco[0].inicio) }));
      continue;
    }
    bloco.forEach((p, k) => {
      const ini = k === 0 ? p.inicio : Math.max(p.inicio, clipes.at(-1).inicio + clipes.at(-1).duracao);
      const fim = k === bloco.length - 1 ? fimBloco : bloco[k + 1].inicio;
      if (fim - ini < 0.02) return;
      clipes.push(clipeTexto({
        ...estilo, texto, inicio: ini, duracao: Math.max(0.02, fim - ini), destaqueIndice: k,
        // Só a primeira palavra do bloco "entra" com animação; as outras só trocam o destaque
        animEntrada: { tipo: k === 0 ? estilo.animEntrada?.tipo || 'pop' : 'nenhuma', duracao: 0.25 },
        animSaida: { tipo: 'nenhuma', duracao: 0.2 },
      }));
    });
  }
  // Evita sobreposição (cada clipe termina antes do próximo começar)
  for (let i = 0; i < clipes.length - 1; i++) {
    const limite = clipes[i + 1].inicio - clipes[i].inicio;
    if (clipes[i].duracao > limite) clipes[i].duracao = Math.max(0.02, limite);
  }
  return clipes;
}

// Lê um arquivo .srt e devolve [{inicio, fim, texto}]
export function lerSRT(texto) {
  const blocos = String(texto || '').replace(/\r/g, '').split(/\n\s*\n/);
  const tempo = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
  const falas = [];
  for (const b of blocos) {
    const m = b.match(/(\d+):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{1,3})/);
    if (!m) continue;
    const linhas = b.split('\n');
    const i = linhas.findIndex((l) => l.includes('-->'));
    const txt = linhas.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    const inicio = tempo(m[1], m[2], m[3], m[4].padEnd(3, '0'));
    const fim = tempo(m[5], m[6], m[7], m[8].padEnd(3, '0'));
    if (txt && fim > inicio) falas.push({ inicio, fim, texto: txt });
  }
  return falas;
}

// Uma fala do SRT vira várias "palavras" com horário estimado (proporcional ao tamanho)
export function falasEmPalavras(falas) {
  const palavras = [];
  for (const f of falas) {
    const ps = f.texto.split(/\s+/).filter(Boolean);
    const total = ps.reduce((s, p) => s + p.length + 1, 0);
    let t = f.inicio;
    for (const p of ps) {
      const d = ((p.length + 1) / total) * (f.fim - f.inicio);
      palavras.push({ texto: p, inicio: t, fim: t + d });
      t += d;
    }
  }
  return palavras;
}

// Coloca vários clipes de texto numa trilha de texto NOVA (para não misturar com títulos)
export function inserirLegendas(projeto, clipes) {
  const trilha = adicionarTrilha(projeto, 'texto');
  trilha.nome = 'Legendas';
  trilha.clipes.push(...clipes);
  ordenar(trilha);
  return trilha;
}

// Pontos onde o clipe "gruda" ao arrastar (ímã): começo, agulha e bordas dos outros clipes
export function pontosDeEncaixe(projeto, ignorarId, agulha) {
  const pontos = [0, agulha, duracaoTotal(projeto)];
  for (const t of projeto.trilhas) for (const c of t.clipes) {
    if (c.id === ignorarId) continue;
    pontos.push(c.inicio, c.inicio + c.duracao);
  }
  return pontos;
}
export function encaixar(valor, pontos, tolerancia) {
  let melhor = valor;
  let dist = tolerancia;
  for (const p of pontos) if (Math.abs(p - valor) < dist) { dist = Math.abs(p - valor); melhor = p; }
  return melhor;
}
