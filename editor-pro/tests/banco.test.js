// ============================================================
// tests/banco.test.js — Banco SQLite: migração dos .json antigos e fila que sobrevive a religar
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';

const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), 'banco-'));
process.env.STORAGE_DIR = PASTA;
// Dados no formato ANTIGO (arquivos .json), como estão no computador de quem já usava
fs.mkdirSync(path.join(PASTA, 'projetos'), { recursive: true });
fs.mkdirSync(path.join(PASTA, 'midias'), { recursive: true });
fs.writeFileSync(path.join(PASTA, 'contas-redes.json'), JSON.stringify({ lista: [{ id: 'instagram-1', rede: 'instagram', nome: '@antigo', token: 't' }] }));
fs.writeFileSync(path.join(PASTA, 'publicacoes.json'), JSON.stringify([{ id: 'p1', estado: 'publicado', plataformas: ['tiktok'], legenda: 'x', quando: new Date().toISOString() }]));
fs.writeFileSync(path.join(PASTA, 'projetos', 'proj1.json'), JSON.stringify({ id: 'proj1', nome: 'Meu projeto antigo', formato: '9:16', trilhas: [] }));
fs.writeFileSync(path.join(PASTA, 'midias', 'biblioteca.json'), JSON.stringify({ m1: { id: 'm1', nome: 'video.mp4', arquivo: 'm1.mp4', tipo: 'video', criadoEm: 1 } }));

const contas = await import('../backend/servicos/contas.js');
const publicacao = await import('../backend/servicos/publicacao.js');
const projetos = await import('../backend/servicos/projetos.js');
const midias = await import('../backend/servicos/midias.js');
const tarefas = await import('../backend/servicos/tarefas.js');
const banco = await import('../backend/servicos/banco.js');

test('migra sozinho os .json antigos para o SQLite (e guarda o original)', () => {
  assert.equal(contas.buscarConta('instagram-1').nome, '@antigo');
  assert.equal(publicacao.listarPosts()[0].id, 'p1');
  assert.equal(projetos.listarProjetos()[0].nome, 'Meu projeto antigo');
  assert.equal(midias.buscar('m1').nome, 'video.mp4');
  for (const f of ['contas-redes.json', 'publicacoes.json', 'projetos/proj1.json', 'midias/biblioteca.json']) {
    assert.ok(!fs.existsSync(path.join(PASTA, f)), `${f} devia ter sido migrado`);
    assert.ok(fs.existsSync(path.join(PASTA, `${f}.migrado`)), `${f}.migrado devia existir`);
  }
  const modo = fs.statSync(path.join(PASTA, 'editor-pro.sqlite')).mode & 0o777;
  assert.equal(modo, 0o600, 'o banco guarda tokens: só o dono pode ler');
});

test('projetos: salvar, abrir e apagar no banco', () => {
  projetos.salvarProjeto({ id: 'novo', nome: 'Novo', formato: '9:16', trilhas: [] });
  assert.equal(projetos.abrirProjeto('novo').nome, 'Novo');
  projetos.apagarProjeto('novo');
  assert.equal(projetos.abrirProjeto('novo'), null);
});

test('fila: tarefa interrompida recomeça sozinha ao religar; sem ação, vira erro explicado', async () => {
  let rodou = 0;
  tarefas.registrarAcao('teste', async (dados, progresso) => { rodou++; progresso(50, 'meio'); return { dobro: dados.n * 2 }; });
  // Simula o editor fechando com uma tarefa "rodando" e outra de tipo desconhecido
  const agora = Date.now();
  const ins = banco.banco().prepare('INSERT INTO tarefas (id, tipo, estado, progresso, acao, dados, criadaEm, atualizada) VALUES (?, ?, ?, 0, ?, ?, ?, ?)');
  ins.run('job_a', 'teste', 'rodando', 'teste', JSON.stringify({ n: 21 }), agora, agora);
  ins.run('job_b', 'velho', 'na-fila', null, null, agora, agora);
  tarefas._esquecerMemoria();
  assert.equal(tarefas.retomarPendentes(), 1);
  for (let i = 0; i < 50 && tarefas.verTarefa('job_a').estado !== 'pronta'; i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(tarefas.verTarefa('job_a').resultado, { dobro: 42 });
  assert.equal(rodou, 1);
  assert.equal(tarefas.verTarefa('job_b').estado, 'erro');
  assert.match(tarefas.verTarefa('job_b').erro, /fechado no meio/);
  // Depois de "religar", o resultado continua consultável (vem do banco)
  tarefas._esquecerMemoria();
  assert.deepEqual(tarefas.verTarefa('job_a').resultado, { dobro: 42 });
  assert.ok(!('dados' in tarefas.verTarefa('job_a')), 'os dados guardados não vão para o navegador');
});
