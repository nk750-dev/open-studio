// ============================================================
// servicos/tarefas.js — Fila de trabalhos demorados (exportar, transcrever)
// Um de cada vez: computador modesto (Chromebook) não trava com 3 exportações juntas.
// O navegador pergunta "como está?" a cada segundo e mostra a barra de progresso.
// ============================================================
import { novoId } from '../../shared/modelo.js';

const tarefas = new Map();
let fila = Promise.resolve();

/**
 * Coloca um trabalho na fila.
 * @param tipo     'exportar' | 'transcrever' | ...
 * @param trabalho async (progresso, sinal) => resultado
 */
export function criarTarefa(tipo, trabalho) {
  const controle = new AbortController();
  const t = { id: novoId('job'), tipo, estado: 'na-fila', progresso: 0, mensagem: 'Esperando a vez…', resultado: null, erro: null, criadaEm: Date.now(), controle };
  tarefas.set(t.id, t);
  fila = fila.then(async () => {
    if (controle.signal.aborted) { t.estado = 'cancelada'; t.mensagem = 'Cancelada.'; return; }
    t.estado = 'rodando';
    t.mensagem = 'Trabalhando…';
    try {
      t.resultado = await trabalho((p, msg) => { t.progresso = Math.round(p); if (msg) t.mensagem = msg; }, controle.signal);
      t.estado = 'pronta';
      t.progresso = 100;
      t.mensagem = 'Pronto!';
    } catch (e) {
      t.estado = controle.signal.aborted ? 'cancelada' : 'erro';
      t.erro = controle.signal.aborted ? null : e.message;
      t.mensagem = controle.signal.aborted ? 'Cancelada.' : 'Deu erro.';
      if (!controle.signal.aborted) console.error(`[tarefa ${tipo}]`, e.logCompleto || e.message);
    }
  });
  limparAntigas();
  return publica(t);
}

// O que o navegador pode ver (sem o controle interno)
function publica(t) {
  const { controle, ...resto } = t;
  return resto;
}
export const verTarefa = (id) => (tarefas.has(id) ? publica(tarefas.get(id)) : null);
export function cancelarTarefa(id) {
  const t = tarefas.get(id);
  if (!t || ['pronta', 'erro', 'cancelada'].includes(t.estado)) return false;
  t.controle.abort();
  return true;
}
// Esquece tarefas com mais de 6 horas (evita encher a memória)
function limparAntigas() {
  const limite = Date.now() - 6 * 3600 * 1000;
  for (const [id, t] of tarefas) if (t.criadaEm < limite && t.estado !== 'rodando') tarefas.delete(id);
}
