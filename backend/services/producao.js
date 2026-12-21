// ============================================================
// producao.js — As 3 operações de produção, num lugar só
//  • editarArquivo   → 1 vídeo bruto vira 1 vídeo final editado
//  • analisarMidia   → acha os melhores trechos (cortes) de um vídeo
//  • gerarCortes     → transforma os trechos escolhidos em MP4 prontos
//
// O Editor, os Cortes e a Produção em massa chamam ESTAS funções.
// Assim, qualquer melhoria aqui vale para o app inteiro (sem código repetido).
// ============================================================
import path from 'path';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { editarVideo, gerarMiniatura, opcoesVisuais } from './videoEditor.js';
import { carregarFalas } from './falas.js';
import { transcrever } from './transcriber.js';
import { pausasDoAudio } from './transcript.js';
import { encontrarCortes } from './clipFinder.js';
import { settings } from './settings.js';
import { transcreverMidia } from '../routes/midias.js';

/**
 * Edita um vídeo inteiro (ou um trecho) e registra o resultado em "videos".
 * @param {object} p
 *   entrada        caminho do vídeo bruto
 *   midia          item da biblioteca (ou null se veio de upload avulso)
 *   nome           nome do vídeo final
 *   op             opções já validadas por opcoesDeEdicao()
 *   querLegendas   true para queimar legendas animadas
 *   atualizar      (progresso 0–100, mensagem) => void
 *   extras         campos a mais gravados no vídeo (ex.: { loteId })
 * @returns {{ video: object, cortados: number }}
 */
// Opções de edição que valem a pena guardar no vídeo (para refazer variações depois)
export const edicaoSalvavel = (op, extra = {}) => ({
  ...Object.fromEntries(Object.entries(op).filter(([k, v]) => !['legendas', 'onProgresso', 'legendaSomenteCortes'].includes(k) && typeof v !== 'function' && !Array.isArray(v))),
  ...extra,
});

export async function editarArquivo({ entrada, midia = null, nome, op, querLegendas, atualizar = () => {}, extras = {} }) {
  // 1) Fala do vídeo (para legendas e para cortar vícios de linguagem)
  let falas = [];
  if (querLegendas || op.removerVicios === 'sim') {
    if (midia) {
      falas = carregarFalas(midia).falas;
      if (!falas.length && settings.transcricao()) falas = await transcreverMidia(midia, atualizar, [0, 30]);
    } else if (settings.transcricao()) {
      falas = (await transcrever(entrada, (p, msg) => atualizar(p * 0.3, msg))).falas;
    }
  }

  // 2) Edição
  const id = crypto.randomUUID();
  const saida = path.join(config.paths.editados, `${id}.mp4`);
  const ini = falas.length ? 30 : 1;
  atualizar(ini, 'Editando…');
  const r = await editarVideo(entrada, saida, {
    ...op,
    legendas: querLegendas ? falas : [],
    // vícios precisam das palavras mesmo sem legenda na tela
    ...(op.removerVicios === 'sim' && !querLegendas ? { legendas: falas, legendaSomenteCortes: true } : {}),
    onProgresso: (p) => atualizar(ini + (p / 100) * (99 - ini), 'Editando…'),
  });
  await gerarMiniatura(saida, path.join(config.paths.editados, `${id}.jpg`));
  const video = db.criar('videos', {
    id, nome, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'editor', midiaId: midia?.id || null,
    duracao: r.duracao, formato: op.formato || 'vertical', titulo: op.titulo || '',
    fonte: r.fonte, visual: opcoesVisuais(op), edicao: edicaoSalvavel(op, { comLegendas: Boolean(querLegendas) }), ...extras,
  });
  db.log('video', `Vídeo editado: ${nome}${r.cortados > 0.5 ? ` (${r.cortados.toFixed(1)}s de silêncio removidos)` : ''}`);
  return { video, cortados: r.cortados };
}

/**
 * Analisa uma mídia da biblioteca e salva as sugestões de cortes.
 * @returns {{ corteId: string }}
 */
export async function analisarMidia(midia, quantidade, atualizar = () => {}) {
  const corte = db.criar('cortes', { midiaId: midia.id, titulo: midia.titulo, status: 'analisando', sugestoes: [] });
  try {
    atualizar(90, 'Lendo a fala do vídeo…');
    let { falas, tipo } = carregarFalas(midia);
    // Sem transcrição palavra por palavra? Transcreve agora (se houver chave): cortes e legendas ficam muito melhores
    if (tipo !== 'transcricao' && settings.transcricao()) {
      try {
        falas = await transcreverMidia(midia, atualizar, [90, 95]);
      } catch (e) {
        console.warn('Transcrição falhou, seguindo com o que tem:', e.message);
      }
    }
    const pausas = falas.length ? [] : await pausasDoAudio(path.join(config.paths.midias, midia.arquivo));
    atualizar(95, settings.get('anthropicKey') && falas.length ? 'A IA está escolhendo os melhores trechos…' : 'Escolhendo os melhores trechos…');
    const sugestoes = await encontrarCortes({ falas, pausas, duracao: midia.duracao, quantidade });
    db.atualizar('cortes', corte.id, {
      status: 'pronto',
      temTranscricao: falas.length > 0,
      sugestoes: sugestoes.map((s) => ({ ...s, id: crypto.randomUUID(), videoId: null })),
    });
    db.log('cortes', `${sugestoes.length} cortes encontrados em "${midia.titulo}"`);
    return { corteId: corte.id };
  } catch (e) {
    db.atualizar('cortes', corte.id, { status: 'erro', erro: e.message });
    throw e;
  }
}

/**
 * Gera os MP4 dos cortes escolhidos.
 * @param {object} p
 *   corteId, midia, ids (sugestões escolhidas), op (opcoesDeEdicao),
 *   legendas (bool), usarTitulo (bool), rodape (string|undefined),
 *   atualizar, extras (campos a mais no vídeo)
 * @returns {string[]} ids dos vídeos criados
 */
export async function gerarCortes({ corteId, midia, ids, op, legendas = true, usarTitulo = true, rodape, atualizar = () => {}, extras = {} }) {
  const c = db.buscar('cortes', corteId);
  const escolhidos = c.sugestoes.filter((s) => ids.includes(s.id));
  const entrada = path.join(config.paths.midias, midia.arquivo);
  const { falas } = carregarFalas(midia);
  const gerados = [];
  for (const [i, s] of escolhidos.entries()) {
    const id = crypto.randomUUID();
    const passo = 100 / escolhidos.length;
    const msg = `Corte ${i + 1} de ${escolhidos.length}: ${s.titulo}`;
    atualizar(i * passo, msg);
    const r = await editarVideo(entrada, path.join(config.paths.editados, `${id}.mp4`), {
      ...op,
      inicio: s.inicio,
      duracao: s.fim - s.inicio,
      titulo: usarTitulo ? s.titulo : '',
      rodape: rodape ?? settings.get('rodapePadrao'),
      legendas: legendas ? falas : falas.length && op.removerVicios === 'sim' ? falas : [],
      legendaSomenteCortes: !legendas,
      onProgresso: (p) => atualizar(i * passo + (p / 100) * passo, msg),
    });
    await gerarMiniatura(path.join(config.paths.editados, `${id}.mp4`), path.join(config.paths.editados, `${id}.jpg`));
    db.criar('videos', {
      id, nome: s.titulo, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'corte', corteId, midiaId: midia.id,
      duracao: r.duracao, formato: op.formato || 'vertical', titulo: s.titulo, nota: s.nota,
      fonte: r.fonte, visual: opcoesVisuais(op), edicao: edicaoSalvavel({ ...op, titulo: usarTitulo ? s.titulo : '', rodape: rodape ?? settings.get('rodapePadrao') }, { comLegendas: Boolean(legendas) }), ...extras,
    });
    // Marca a sugestão como gerada (relê o registro: outra tarefa pode ter mexido)
    const atual = db.buscar('cortes', corteId);
    if (atual) db.atualizar('cortes', corteId, { sugestoes: atual.sugestoes.map((x) => (x.id === s.id ? { ...x, videoId: id } : x)) });
    gerados.push(id);
  }
  db.log('cortes', `${gerados.length} corte(s) gerado(s) de "${midia.titulo}"`);
  return gerados;
}
