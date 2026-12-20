// ============================================================
// lotes.js — Produção em massa (fila de edição e cortes)
//
// Um "lote" é uma lista de vídeos da biblioteca + as mesmas opções para todos.
//  • tipo 'editar' → cada vídeo vira 1 vídeo final editado
//  • tipo 'cortes' → cada vídeo é analisado e vira N cortes prontos
//
// Regras para nunca travar nem perder trabalho:
//  1) UM vídeo por vez no app inteiro (o FFmpeg já usa todos os núcleos;
//     rodar vários juntos deixaria tudo mais lento e pode faltar memória).
//  2) Se um vídeo der erro, só ELE fica com erro — o lote continua.
//  3) Cancelar: termina o vídeo atual e para.
//  4) Servidor reiniciou no meio? Os itens pendentes ficam "interrompidos"
//     e o botão "Retomar" continua de onde parou (sem refazer o que já saiu).
// ============================================================
import path from 'path';
import { db } from '../db.js';
import { config } from '../config.js';
import { opcoesDeEdicao } from './opcoesEdicao.js';
import { editarArquivo, analisarMidia, gerarCortes } from './producao.js';

const fila = [];          // ids de lotes esperando
let trabalhando = false;  // já existe um lote rodando?

// Grava as mudanças de UM item do lote (relê o lote: o painel pode ter cancelado)
function atualizarItem(loteId, i, mudancas) {
  const lote = db.buscar('lotes', loteId);
  if (!lote) return null;
  lote.itens[i] = { ...lote.itens[i], ...mudancas };
  db.atualizar('lotes', loteId, { itens: lote.itens });
  return lote;
}

// Progresso geral = média dos itens (prontos e com erro contam 100%)
export function resumo(lote) {
  const n = lote.itens.length || 1;
  const soma = lote.itens.reduce((t, it) => t + (['pronto', 'erro'].includes(it.status) ? 100 : it.progresso || 0), 0);
  return {
    ...lote,
    progresso: Math.round(soma / n),
    prontos: lote.itens.filter((i) => i.status === 'pronto').length,
    erros: lote.itens.filter((i) => i.status === 'erro').length,
    videos: lote.itens.flatMap((i) => i.videos || []),
  };
}

/**
 * Cria um lote e coloca na fila.
 * @param {object} corpo { tipo, midiaIds[], nome?, legendas, usarTitulo, titulo, quantidade, notaMinima, ...opções }
 */
export function criarLote(corpo) {
  const tipo = corpo.tipo === 'cortes' ? 'cortes' : 'editar';
  const ids = [...new Set(Array.isArray(corpo.midiaIds) ? corpo.midiaIds : [])];
  const midias = ids.map((id) => db.buscar('midias', id)).filter(Boolean);
  if (!midias.length) throw new Error('Escolha pelo menos um vídeo da biblioteca.');
  if (midias.length > 100) throw new Error('Máximo de 100 vídeos por lote. Divida em lotes menores.');

  const lote = db.criar('lotes', {
    tipo,
    nome: String(corpo.nome || '').slice(0, 80) || `${tipo === 'cortes' ? 'Cortes' : 'Edição'} de ${midias.length} vídeo(s)`,
    status: 'fila',
    // Opções guardadas "cruas": são validadas de novo na hora de usar (lista branca)
    opcoes: corpo,
    config: {
      legendas: corpo.legendas === 'sim' || corpo.legendas === true,
      usarTitulo: corpo.usarTitulo === 'sim' || corpo.usarTitulo === true,
      quantidade: Math.min(Math.max(Math.round(Number(corpo.quantidade) || 5), 1), 15),
      notaMinima: Math.min(Math.max(Math.round(Number(corpo.notaMinima) || 0), 0), 99),
    },
    itens: midias.map((m) => ({ midiaId: m.id, titulo: m.titulo, status: 'fila', progresso: 0, mensagem: 'Na fila', videos: [] })),
  });
  enfileirar(lote.id);
  return lote;
}

export function enfileirar(id) {
  if (!fila.includes(id)) fila.push(id);
  processar();
}

// Cancela: o vídeo atual termina, o resto vira "cancelado"
export function cancelarLote(id) {
  const lote = db.buscar('lotes', id);
  if (!lote) return null;
  const i = fila.indexOf(id);
  if (i >= 0 && lote.status === 'fila') fila.splice(i, 1);
  const itens = lote.itens.map((it) => (it.status === 'fila' ? { ...it, status: 'cancelado', mensagem: 'Cancelado' } : it));
  db.atualizar('lotes', id, { cancelar: true, itens, status: lote.status === 'rodando' ? 'rodando' : 'cancelado' });
  return db.buscar('lotes', id);
}

// Retoma: tudo que não ficou pronto volta para a fila
export function retomarLote(id) {
  const lote = db.buscar('lotes', id);
  if (!lote) return null;
  if (lote.status === 'rodando' || lote.status === 'fila') return lote;
  const itens = lote.itens.map((it) => (it.status === 'pronto' ? it : { ...it, status: 'fila', progresso: 0, mensagem: 'Na fila', erro: undefined }));
  db.atualizar('lotes', id, { itens, status: 'fila', cancelar: false });
  enfileirar(id);
  return db.buscar('lotes', id);
}

// Ao ligar o servidor: o que estava rodando/esperando vira "interrompido"
export function lotesInterrompidos() {
  for (const l of db.listar('lotes')) {
    if (!['rodando', 'fila'].includes(l.status)) continue;
    const itens = l.itens.map((it) => (['rodando', 'fila'].includes(it.status) ? { ...it, status: 'interrompido', mensagem: 'Servidor reiniciado — clique em Retomar' } : it));
    db.atualizar('lotes', l.id, { status: 'interrompido', itens });
  }
}

// ---------- O TRABALHADOR ----------
async function processar() {
  if (trabalhando) return;
  trabalhando = true;
  try {
    while (fila.length) {
      const id = fila.shift();
      const lote = db.buscar('lotes', id);
      if (!lote || lote.cancelar) continue;
      db.atualizar('lotes', id, { status: 'rodando', iniciadoEm: new Date().toISOString() });

      for (let i = 0; i < lote.itens.length; i++) {
        const atual = db.buscar('lotes', id);
        if (!atual || atual.cancelar) break;
        if (atual.itens[i].status !== 'fila') continue; // já pronto (retomada) ou cancelado
        await processarItem(atual, i);
      }

      const fim = db.buscar('lotes', id);
      if (!fim) continue;
      const r = resumo(fim);
      const status = fim.cancelar ? 'cancelado' : r.erros && !r.prontos ? 'erro' : 'concluido';
      db.atualizar('lotes', id, { status, terminadoEm: new Date().toISOString() });
      db.log('lote', `Lote "${fim.nome}": ${r.prontos} pronto(s), ${r.erros} com erro, ${r.videos.length} vídeo(s) gerado(s)`);
    }
  } finally {
    trabalhando = false;
  }
}

async function processarItem(lote, i) {
  const item = lote.itens[i];
  const midia = db.buscar('midias', item.midiaId);
  if (!midia) {
    atualizarItem(lote.id, i, { status: 'erro', erro: 'O vídeo foi apagado da biblioteca.', mensagem: 'Apagado' });
    return;
  }
  // Grava no máximo quando muda 1% (o banco é um arquivo: não escrevemos 100x por segundo)
  let ultimo = -1;
  const atualizar = (p, mensagem) => {
    const pr = Math.round(p);
    if (pr === ultimo && !mensagem) return;
    ultimo = pr;
    atualizarItem(lote.id, i, { progresso: Math.min(99, pr), ...(mensagem ? { mensagem } : {}) });
  };
  atualizarItem(lote.id, i, { status: 'rodando', progresso: 0, mensagem: 'Começando…' });

  try {
    const corpo = lote.opcoes || {};
    const { legendas, usarTitulo, quantidade, notaMinima } = lote.config;
    const op = opcoesDeEdicao({ ...corpo, titulo: undefined });
    const extras = { loteId: lote.id };
    let videos = [];

    if (lote.tipo === 'editar') {
      const titulo = usarTitulo ? midia.titulo.slice(0, 90) : String(corpo.titulo || '').slice(0, 120);
      const { video } = await editarArquivo({
        entrada: path.join(config.paths.midias, midia.arquivo), midia, nome: midia.titulo,
        op: { ...op, titulo }, querLegendas: legendas, atualizar, extras,
      });
      videos = [video.id];
    } else {
      // 1) Análise (0–30%)
      const { corteId } = await analisarMidia(midia, quantidade, (p, msg) => atualizar(Math.max(0, (p - 88) * 2.5), msg || 'Analisando…'));
      const c = db.buscar('cortes', corteId);
      const escolhidos = c.sugestoes.filter((s) => (s.nota ?? 0) >= notaMinima).slice(0, quantidade);
      if (!c.sugestoes.length) throw new Error('Nenhum trecho bom encontrado: o vídeo é curto demais (menos de 8s) ou não tem fala.');
      if (!escolhidos.length) throw new Error(`Nenhum corte com nota ${notaMinima} ou mais (a melhor foi ${Math.max(...c.sugestoes.map((s) => s.nota ?? 0))}). Diminua a nota mínima.`);
      // 2) Geração (30–100%)
      videos = await gerarCortes({
        corteId, midia, ids: escolhidos.map((s) => s.id), op, legendas, usarTitulo,
        rodape: typeof corpo.rodape === 'string' ? corpo.rodape.slice(0, 80) : undefined,
        atualizar: (p, msg) => atualizar(30 + p * 0.7, msg), extras,
      });
      atualizarItem(lote.id, i, { corteId });
    }
    atualizarItem(lote.id, i, { status: 'pronto', progresso: 100, mensagem: `${videos.length} vídeo(s) pronto(s)`, videos });
  } catch (e) {
    atualizarItem(lote.id, i, { status: 'erro', erro: e.message, mensagem: 'Erro' });
    db.log('erro', `Lote "${lote.nome}" — ${midia.titulo}: ${e.message}`);
  }
}
