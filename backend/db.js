// ============================================================
// db.js — "Banco de dados" simples em arquivo JSON
// Para o MVP isso basta: zero instalação, funciona no Windows.
// Quando crescer, trocamos SÓ este arquivo por Supabase/PostgreSQL
// e o resto do sistema continua igual (as funções têm o mesmo nome).
// ============================================================
import fs from 'fs';
import crypto from 'crypto';            // Gera IDs únicos
import { config } from './config.js';

// Estrutura inicial do banco: uma lista para cada "tabela"
const VAZIO = {
  paginas: [], ideias: [], videos: [], agendamentos: [], logs: [],
  midias: [],        // vídeos baixados/enviados (matéria-prima)
  cortes: [],        // análises de cortes (um vídeo -> várias sugestões)
  tarefas: [],       // trabalhos demorados em segundo plano (download, análise...)
  afiliados: [],     // seus links de afiliado
  cliques: [],       // cada clique nos links de afiliado
  musicas: [],       // biblioteca de músicas de fundo
  lotes: [],         // produção em massa (fila de edição e cortes)
  roteiros: [],      // roteiros gerados a partir do banco de moldes
  moldes: [],        // seus moldes (extraídos de vídeos de referência ou criados por você)
  perfis: [],        // perfis vigiados no Minerar (para achar posts que furaram a bolha)
  configuracoes: {}, // configurações salvas pelo painel
};

// Lê o arquivo do disco (ou cria um vazio na primeira vez)
function ler() {
  if (!fs.existsSync(config.paths.banco)) return structuredClone(VAZIO);
  return { ...structuredClone(VAZIO), ...JSON.parse(fs.readFileSync(config.paths.banco, 'utf8')) };
}

// Salva no disco. Escreve num arquivo temporário e depois renomeia,
// assim o banco não corrompe se o PC desligar no meio da gravação.
function salvar(dados) {
  const tmp = config.paths.banco + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2));
  fs.renameSync(tmp, config.paths.banco);
}

export const db = {
  // Lista todos os itens de uma tabela (ex.: db.listar('paginas'))
  listar(tabela) {
    return ler()[tabela];
  },

  // Busca um item pelo ID
  buscar(tabela, id) {
    return ler()[tabela].find((item) => item.id === id) || null;
  },

  // Cria um item novo com ID e data de criação automáticos
  criar(tabela, dados) {
    const banco = ler();
    const item = { id: crypto.randomUUID(), criadoEm: new Date().toISOString(), ...dados };
    banco[tabela].push(item);
    salvar(banco);
    return item;
  },

  // Atualiza campos de um item existente
  atualizar(tabela, id, mudancas) {
    const banco = ler();
    const item = banco[tabela].find((i) => i.id === id);
    if (!item) return null;
    Object.assign(item, mudancas, { atualizadoEm: new Date().toISOString() });
    salvar(banco);
    return item;
  },

  // Remove um item
  remover(tabela, id) {
    const banco = ler();
    const antes = banco[tabela].length;
    banco[tabela] = banco[tabela].filter((i) => i.id !== id);
    salvar(banco);
    return banco[tabela].length < antes;
  },

  // Lê as configurações salvas pelo painel
  config() {
    return ler().configuracoes;
  },

  // Salva configurações (junta com as que já existem)
  salvarConfig(mudancas) {
    const banco = ler();
    banco.configuracoes = { ...banco.configuracoes, ...mudancas };
    salvar(banco);
    return banco.configuracoes;
  },

  // Registra um log (histórico do que o sistema fez) — guarda os últimos 500
  log(tipo, mensagem) {
    const banco = ler();
    banco.logs.unshift({ quando: new Date().toISOString(), tipo, mensagem });
    banco.logs = banco.logs.slice(0, 500);
    banco.cliques = banco.cliques.slice(-20000); // limita o histórico de cliques
    salvar(banco);
    console.log(`[${tipo}] ${mensagem}`);
  },
};
