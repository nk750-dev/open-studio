// ============================================================
// tarefas.js — Trabalhos demorados em segundo plano
// Baixar e cortar vídeo pode levar minutos. Em vez de deixar o
// navegador esperando, criamos uma "tarefa", respondemos na hora
// e o painel vai perguntando o progresso a cada 2 segundos.
// ============================================================
import { db } from '../db.js';

/**
 * Cria e executa uma tarefa.
 * @param {string}   tipo     ex.: 'download', 'analise', 'cortes'
 * @param {string}   titulo   texto que aparece no painel
 * @param {function} trabalho async (atualizar) => resultado
 *                   chame atualizar(progresso 0-100, 'mensagem') durante o trabalho
 */
export function criarTarefa(tipo, titulo, trabalho) {
  const tarefa = db.criar('tarefas', { tipo, titulo, status: 'rodando', progresso: 0, mensagem: 'Começando…' });

  // Evita gravar no disco 100 vezes por segundo: só quando muda 1% ou a mensagem
  let ultimo = { progresso: -1, mensagem: '' };
  const atualizar = (progresso, mensagem) => {
    const p = Math.round(progresso);
    if (p === ultimo.progresso && mensagem === ultimo.mensagem) return;
    ultimo = { progresso: p, mensagem };
    db.atualizar('tarefas', tarefa.id, { progresso: p, ...(mensagem ? { mensagem } : {}) });
  };

  // Roda "por fora": não trava o servidor
  (async () => {
    try {
      const resultado = await trabalho(atualizar);
      db.atualizar('tarefas', tarefa.id, { status: 'concluida', progresso: 100, mensagem: 'Pronto', resultado });
    } catch (e) {
      db.atualizar('tarefas', tarefa.id, { status: 'erro', mensagem: e.message });
      db.log('erro', `${titulo}: ${e.message}`);
    }
  })();

  return tarefa;
}

// Ao ligar o servidor: tarefas que estavam rodando quando ele caiu viram "erro"
export function limparTarefasOrfas() {
  for (const t of db.listar('tarefas')) {
    if (t.status === 'rodando') db.atualizar('tarefas', t.id, { status: 'erro', mensagem: 'Interrompida (o servidor foi reiniciado).' });
  }
}
