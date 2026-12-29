// ============================================================
// servicos/tarefas.js — Fila de trabalhos demorados (exportar, transcrever, limpar, versões…)
// ------------------------------------------------------------
// • Um de cada vez: computador modesto (Chromebook) não trava com 3 exportações juntas.
// • O navegador pergunta "como está?" a cada segundo e mostra a barra de progresso.
// • A fila fica SALVA no banco SQLite: se o editor fechar no meio (ou faltar luz),
//   ao ligar de novo as tarefas pendentes recomeçam sozinhas.
//   Para isso, cada tipo de trabalho registra uma "ação" (registrarAcao) que sabe
//   refazer o trabalho só com os dados guardados.
// ============================================================
import { novoId } from '../../shared/modelo.js';
import { banco } from './banco.js';

const tarefas = new Map(); // tarefas desta sessão (com o controle de cancelamento)
const acoes = new Map(); // nome → async (dados, progresso, sinal) => resultado
let fila = Promise.resolve();

/** Registra uma ação que sabe (re)fazer um trabalho a partir de dados guardados. */
export function registrarAcao(nome, fn) { acoes.set(nome, fn); }

// ---------- Banco ----------
function salvar(t) {
  banco().prepare(`INSERT INTO tarefas (id, tipo, estado, progresso, mensagem, resultado, erro, acao, dados, criadaEm, atualizada)
    VALUES (@id, @tipo, @estado, @progresso, @mensagem, @resultado, @erro, @acao, @dados, @criadaEm, @atualizada)
    ON CONFLICT(id) DO UPDATE SET estado = excluded.estado, progresso = excluded.progresso, mensagem = excluded.mensagem,
      resultado = excluded.resultado, erro = excluded.erro, atualizada = excluded.atualizada`).run({
    id: t.id, tipo: t.tipo, estado: t.estado, progresso: t.progresso, mensagem: t.mensagem,
    resultado: t.resultado === null || t.resultado === undefined ? null : JSON.stringify(t.resultado), erro: t.erro,
    acao: t.acao, dados: t.dados === null || t.dados === undefined ? null : JSON.stringify(t.dados), criadaEm: t.criadaEm, atualizada: Date.now(),
  });
}
const daLinha = (l) => ({
  id: l.id, tipo: l.tipo, estado: l.estado, progresso: l.progresso, mensagem: l.mensagem,
  resultado: l.resultado ? JSON.parse(l.resultado) : null, erro: l.erro, criadaEm: l.criadaEm,
});

// O que o navegador pode ver (sem o controle interno nem os dados guardados)
function publica(t) {
  const { controle, dados, acao, ...resto } = t;
  return resto;
}

// ---------- Rodar ----------
function enfileirar(t, trabalho) {
  fila = fila.then(async () => {
    if (t.controle.signal.aborted) { Object.assign(t, { estado: 'cancelada', mensagem: 'Cancelada.' }); salvar(t); return; }
    Object.assign(t, { estado: 'rodando', mensagem: t.retomada ? 'Continuando de onde parou…' : 'Trabalhando…' });
    salvar(t);
    let ultimoSalvo = 0;
    try {
      t.resultado = await trabalho((p, msg) => {
        t.progresso = Math.round(p);
        if (msg) t.mensagem = msg;
        // Salva no banco a cada 5% (o navegador lê da memória, que é instantânea)
        if (Math.abs(t.progresso - ultimoSalvo) >= 5) { ultimoSalvo = t.progresso; salvar(t); }
      }, t.controle.signal);
      Object.assign(t, { estado: 'pronta', progresso: 100, mensagem: 'Pronto!' });
    } catch (e) {
      const cancelada = t.controle.signal.aborted;
      Object.assign(t, { estado: cancelada ? 'cancelada' : 'erro', erro: cancelada ? null : e.message, mensagem: cancelada ? 'Cancelada.' : 'Deu erro.' });
      if (!cancelada) console.error(`[tarefa ${t.tipo}]`, e.logCompleto || e.message);
    }
    salvar(t);
  });
}

/**
 * Coloca um trabalho na fila.
 * @param tipo     'exportar' | 'transcrever' | 'limpar' | ...
 * @param trabalho async (progresso, sinal) => resultado
 * @param retomar  { acao, dados } — se o editor fechar no meio, a ação refaz o trabalho com esses dados
 */
export function criarTarefa(tipo, trabalho, retomar = null) {
  const t = {
    id: novoId('job'), tipo, estado: 'na-fila', progresso: 0, mensagem: 'Esperando a vez…', resultado: null, erro: null,
    criadaEm: Date.now(), controle: new AbortController(), acao: retomar?.acao || null, dados: retomar?.dados ?? null,
  };
  tarefas.set(t.id, t);
  salvar(t);
  enfileirar(t, trabalho);
  limparAntigas();
  return publica(t);
}

/** Ao ligar o editor: recomeça o que ficou pela metade (ou avisa que não dá). */
export function retomarPendentes() {
  const pendentes = banco().prepare("SELECT * FROM tarefas WHERE estado IN ('na-fila', 'rodando') ORDER BY criadaEm").all();
  let retomadas = 0;
  for (const l of pendentes) {
    if (tarefas.has(l.id)) continue;
    const fn = acoes.get(l.acao);
    if (!fn) {
      banco().prepare("UPDATE tarefas SET estado = 'erro', erro = ?, mensagem = 'Interrompida.', atualizada = ? WHERE id = ?")
        .run('O editor foi fechado no meio desta tarefa. Tente de novo.', Date.now(), l.id);
      continue;
    }
    const dados = l.dados ? JSON.parse(l.dados) : null;
    const t = { ...daLinha(l), estado: 'na-fila', progresso: 0, mensagem: 'Vai continuar de onde parou…', erro: null, controle: new AbortController(), acao: l.acao, dados, retomada: true };
    tarefas.set(t.id, t);
    salvar(t);
    enfileirar(t, (progresso, sinal) => fn(dados, progresso, sinal));
    retomadas++;
  }
  if (retomadas) console.log(`↻ ${retomadas} tarefa(s) retomada(s) depois de religar o editor.`);
  return retomadas;
}

export function verTarefa(id) {
  if (tarefas.has(id)) return publica(tarefas.get(id));
  const l = banco().prepare('SELECT * FROM tarefas WHERE id = ?').get(String(id));
  return l ? daLinha(l) : null;
}

export function cancelarTarefa(id) {
  const t = tarefas.get(id);
  if (!t || ['pronta', 'erro', 'cancelada'].includes(t.estado)) return false;
  t.controle.abort();
  return true;
}

// Esquece da memória o que tem mais de 6 h; no banco, apaga terminadas com mais de 7 dias
function limparAntigas() {
  const limite = Date.now() - 6 * 3600 * 1000;
  for (const [id, t] of tarefas) if (t.criadaEm < limite && !['rodando', 'na-fila'].includes(t.estado)) tarefas.delete(id);
  banco().prepare("DELETE FROM tarefas WHERE estado IN ('pronta', 'erro', 'cancelada') AND atualizada < ?").run(Date.now() - 7 * 864e5);
}

// Para testes: esquece a memória (simula o editor fechando e abrindo)
export function _esquecerMemoria() { tarefas.clear(); fila = Promise.resolve(); }
