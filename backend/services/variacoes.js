// ============================================================
// variacoes.js — "Reels de teste": quando um post vai bem, gera versões
// do MESMO vídeo mudando UMA coisa por vez (gancho, ritmo ou visual).
// Assim você descobre o que fez ele bombar e repete o acerto.
// ============================================================
import path from 'path';
import { db } from '../db.js';
import { config } from '../config.js';
import { editarArquivo } from './producao.js';
import { iaLigada, pedirJSON } from './claude.js';

export const TIPOS = {
  gancho: 'Gancho novo (outro título no topo)',
  ritmo: 'Ritmo mais rápido (1,1x, cortes nas pausas, zoom em pulsos)',
  visual: 'Visual diferente (outro estilo de legenda e cor)',
};

// Título alternativo: com IA, um gancho novo de verdade; sem IA, variações seguras do título atual
async function outroTitulo(titulo) {
  if (iaLigada()) {
    try {
      const r = await pedirJSON({
        sistema: 'Você cria ganchos curtos para o topo de vídeos virais (máx. 50 caracteres), em português do Brasil, sem clickbait mentiroso.',
        pedido: JSON.stringify({ titulo_atual: titulo, pedido: 'Escreva 1 gancho diferente com a mesma promessa.', formato_resposta: { titulo: '...' } }),
      });
      if (r.titulo) return String(r.titulo).slice(0, 80);
    } catch { /* cai no modo offline */ }
  }
  const t = String(titulo || '').replace(/[?!.]+$/, '');
  return t.length < 45 ? `Ninguém te conta isso: ${t.charAt(0).toLowerCase()}${t.slice(1)}` : `Você sabia? ${t}`;
}

/**
 * @param {object} video   item da tabela "videos" (precisa ter vindo de uma mídia da biblioteca)
 * @param {string[]} tipos ['gancho', 'ritmo', 'visual']
 */
export async function criarVariacoes(video, tipos, atualizar = () => {}) {
  const midia = video.midiaId && db.buscar('midias', video.midiaId);
  if (!midia) throw new Error('O vídeo original não está mais na biblioteca: não dá para refazer.');
  // Como o vídeo foi editado (vídeos antigos não guardavam: usa o estilo padrão)
  const base = video.edicao || { formato: video.formato || 'vertical', legendaEstilo: 'emalta', legendaTamanho: 'g', legendaPalavras: 3, barraProgresso: 'sim', titulo: video.titulo || video.nome, comLegendas: true };
  // Corte: o mesmo trecho do vídeo original
  const trecho = video.fonte ? { inicio: video.fonte.inicio, duracao: video.fonte.trechos?.at(-1)?.[1] } : {};
  const gerados = [];
  for (const [i, tipo] of tipos.entries()) {
    const op = { ...base, ...trecho };
    delete op.comLegendas;
    if (tipo === 'gancho') { op.titulo = await outroTitulo(base.titulo || video.nome); op.tituloDuracao = 'gancho'; }
    if (tipo === 'ritmo') Object.assign(op, { velocidade: 1.1, removerSilencios: 'agressivo', zoom: 'pulsos', entrada: 'zoom' });
    if (tipo === 'visual') {
      Object.assign(op, {
        legendaEstilo: base.legendaEstilo === 'emalta' ? 'pop' : 'emalta',
        cor: base.cor === 'cinema' ? 'vivo' : 'cinema',
        legendaPosicao: base.legendaPosicao === 'baixo' ? 'centro' : 'baixo',
      });
    }
    const passo = 100 / tipos.length;
    const { video: novo } = await editarArquivo({
      entrada: path.join(config.paths.midias, midia.arquivo), midia, nome: `${video.nome} [teste: ${tipo}]`, op, querLegendas: base.comLegendas !== false,
      atualizar: (p, msg) => atualizar(i * passo + (p / 100) * passo, `Teste "${tipo}": ${msg}`),
      extras: { variacaoDe: video.id, variacao: tipo },
    });
    gerados.push(novo.id);
  }
  db.log('video', `${gerados.length} Reels de teste criados a partir de "${video.nome}"`);
  return { videos: gerados };
}

/**
 * Quais posts "vão bem": views ≥ 2× a mediana da MESMA página (mínimo 3 posts com views anotadas).
 * @returns {Object<string, number>} agendamentoId -> quantas vezes a mediana
 */
export function postsQueVaoBem(agendamentos, fator = 2) {
  const porPagina = {};
  for (const a of agendamentos) if (a.status === 'publicado' && Number(a.views) > 0) (porPagina[a.paginaId] ||= []).push(a);
  const saida = {};
  for (const lista of Object.values(porPagina)) {
    if (lista.length < 3) continue;
    const vs = lista.map((a) => Number(a.views)).sort((x, y) => x - y);
    const m = Math.floor(vs.length / 2);
    const mediana = vs.length % 2 ? vs[m] : (vs[m - 1] + vs[m]) / 2;
    for (const a of lista) if (mediana && a.views / mediana >= fator) saida[a.id] = Number((a.views / mediana).toFixed(1));
  }
  return saida;
}
