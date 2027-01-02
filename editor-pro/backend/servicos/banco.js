// ============================================================
// servicos/banco.js — Banco de dados SQLite (um arquivo só: storage/editor-pro.sqlite)
// ------------------------------------------------------------
// Antes os dados ficavam espalhados em vários .json. Agora ficam num banco SQLite:
//   • não corrompe se duas coisas salvarem ao mesmo tempo (transações)
//   • aguenta queda de energia no meio de uma gravação (modo WAL)
//   • prepara a migração para Postgres/Supabase quando virar SaaS
// Na primeira vez, os .json antigos são importados sozinhos e renomeados para
// ".json.migrado" (o original fica guardado, por segurança).
// ============================================================
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { config } from '../config.js';

const ARQUIVO = path.join(config.pastas.storage, 'editor-pro.sqlite');
let db = null;

const motorNativo = await (async () => {
  if (process.env.BANCO_MOTOR === 'better-sqlite3') return null;
  const avisos = process.emitWarning;
  process.emitWarning = (aviso, ...resto) => (String(aviso).includes('SQLite') ? undefined : avisos.call(process, aviso, ...resto));
  try { return (await import('node:sqlite')).DatabaseSync; } catch { return null; } finally { process.emitWarning = avisos; }
})();

function abrirSqlite(arquivo) {
  if (motorNativo) {
    const nativo = new motorNativo(arquivo);
    return {
      motor: 'node:sqlite',
      exec: (sql) => nativo.exec(sql),
      pragma: (p) => nativo.exec(`PRAGMA ${p}`),
      prepare: (sql) => nativo.prepare(sql),
      transaction: (fn) => (...args) => {
        nativo.exec('BEGIN IMMEDIATE');
        try { const r = fn(...args); nativo.exec('COMMIT'); return r; } catch (e) { nativo.exec('ROLLBACK'); throw e; }
      },
      close: () => nativo.close(),
    };
  }
  let Database;
  try { Database = createRequire(import.meta.url)('better-sqlite3'); } catch (e) {
    throw new Error(`Não consegui abrir o banco de dados: atualize o Node para a versão 22 ou mais nova (recomendado) ou rode "npm rebuild better-sqlite3" na pasta editor-pro. (${e.code || e.message})`);
  }
  const b = new Database(arquivo);
  b.motor = 'better-sqlite3';
  return b;
}
export const motorDoBanco = () => banco().motor;

// Abre o banco (só uma vez) e cria as tabelas que faltarem
export function banco() {
  if (db) return db;
  const novo = !fs.existsSync(ARQUIVO);
  db = abrirSqlite(ARQUIVO);
  if (novo) fs.chmodSync(ARQUIVO, 0o600); // guarda tokens: só o seu usuário lê
  db.pragma('journal_mode = WAL'); // grava com segurança mesmo se o computador desligar
  db.pragma('busy_timeout = 5000');
  db.exec(`
    -- Documentos inteiros em JSON (configurações, contas, biblioteca, posts…)
    CREATE TABLE IF NOT EXISTS documentos (
      nome TEXT PRIMARY KEY,
      dados TEXT NOT NULL,
      atualizado INTEGER NOT NULL
    );
    -- Projetos de vídeo (um por linha)
    CREATE TABLE IF NOT EXISTS projetos (
      id TEXT PRIMARY KEY,
      nome TEXT,
      dados TEXT NOT NULL,
      atualizado INTEGER NOT NULL
    );
    -- Fila de tarefas (exportar, limpar, versões…): sobrevive a fechar o editor
    CREATE TABLE IF NOT EXISTS tarefas (
      id TEXT PRIMARY KEY,
      tipo TEXT NOT NULL,
      estado TEXT NOT NULL,
      progresso INTEGER NOT NULL DEFAULT 0,
      mensagem TEXT,
      resultado TEXT,
      erro TEXT,
      acao TEXT,          -- nome da ação que sabe continuar a tarefa depois de religar
      dados TEXT,         -- o que essa ação precisa (JSON)
      criadaEm INTEGER NOT NULL,
      atualizada INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS tarefas_estado ON tarefas(estado);
  `);
  migrarProjetosAntigos();
  return db;
}

// ---------- Documentos ----------
// Caminho do .json antigo de cada documento (para a migração automática)
const ANTIGOS = {
  'apps-redes': () => path.join(config.pastas.storage, 'apps-redes.json'),
  'contas-redes': () => path.join(config.pastas.storage, 'contas-redes.json'),
  'ia-config': () => path.join(config.pastas.storage, 'ia-config.json'),
  config: () => path.join(config.pastas.storage, 'config.json'),
  publicacoes: () => path.join(config.pastas.storage, 'publicacoes.json'),
  'publicacao-config': () => path.join(config.pastas.storage, 'publicacao-config.json'),
  biblioteca: () => path.join(config.pastas.midias, 'biblioteca.json'),
};

/** Lê um documento. Se ainda não existe no banco mas existe o .json antigo, importa. */
export function lerDocumento(nome, padrao) {
  const linha = banco().prepare('SELECT dados FROM documentos WHERE nome = ?').get(nome);
  if (linha) return JSON.parse(linha.dados);
  const antigo = ANTIGOS[nome]?.();
  if (antigo && fs.existsSync(antigo)) {
    try {
      const dados = JSON.parse(fs.readFileSync(antigo, 'utf8'));
      gravarDocumento(nome, dados);
      fs.renameSync(antigo, `${antigo}.migrado`);
      return dados;
    } catch { /* .json estragado: começa do zero, sem apagar o arquivo */ }
  }
  return typeof padrao === 'function' ? padrao() : structuredClone(padrao);
}

export function gravarDocumento(nome, dados) {
  banco().prepare(`INSERT INTO documentos (nome, dados, atualizado) VALUES (?, ?, ?)
    ON CONFLICT(nome) DO UPDATE SET dados = excluded.dados, atualizado = excluded.atualizado`).run(nome, JSON.stringify(dados), Date.now());
}

/** Lê, muda e grava numa transação só (ninguém grava no meio). */
export function mudarDocumento(nome, padrao, mudanca) {
  return banco().transaction(() => {
    const dados = lerDocumento(nome, padrao);
    const resultado = mudanca(dados);
    gravarDocumento(nome, dados);
    return resultado;
  })();
}

// ---------- Projetos ----------
function migrarProjetosAntigos() {
  const pasta = config.pastas.projetos;
  if (!fs.existsSync(pasta)) return;
  const arquivos = fs.readdirSync(pasta).filter((f) => f.endsWith('.json'));
  if (!arquivos.length) return;
  const inserir = db.prepare('INSERT OR IGNORE INTO projetos (id, nome, dados, atualizado) VALUES (?, ?, ?, ?)');
  for (const f of arquivos) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8'));
      if (!p?.id) continue;
      inserir.run(String(p.id), String(p.nome || ''), JSON.stringify(p), p.atualizadoEm || fs.statSync(path.join(pasta, f)).mtimeMs);
      fs.renameSync(path.join(pasta, f), path.join(pasta, `${f}.migrado`));
    } catch { /* arquivo estragado: deixa onde está */ }
  }
}
export const listarProjetosBrutos = () => banco().prepare('SELECT dados FROM projetos ORDER BY atualizado DESC').all().map((l) => JSON.parse(l.dados));
export function buscarProjetoBruto(id) {
  const l = banco().prepare('SELECT dados FROM projetos WHERE id = ?').get(String(id));
  return l ? JSON.parse(l.dados) : null;
}
export function gravarProjeto(p) {
  banco().prepare(`INSERT INTO projetos (id, nome, dados, atualizado) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, dados = excluded.dados, atualizado = excluded.atualizado`)
    .run(String(p.id), String(p.nome || ''), JSON.stringify(p), Date.now());
}
export const apagarProjetoBruto = (id) => banco().prepare('DELETE FROM projetos WHERE id = ?').run(String(id));

// Para testes: fecha o banco (o próximo uso abre de novo)
export function fecharBanco() { db?.close(); db = null; }
