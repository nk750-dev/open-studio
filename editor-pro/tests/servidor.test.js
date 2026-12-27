// ============================================================
// tests/servidor.test.js — Testes "de verdade": FFmpeg, API e publicação
// Usa uma pasta temporária (não mexe nos seus arquivos) e mídias geradas na hora.
// Precisa do FFmpeg instalado.
// ============================================================
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { execFileSync } from 'child_process';

const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-teste-'));
process.env.STORAGE_DIR = PASTA;
const FIX = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures');

// Importa DEPOIS de definir a pasta (o config lê STORAGE_DIR ao carregar)
const { criarApp } = await import('../backend/server.js');
const M = await import('../shared/modelo.js');
const O = await import('../shared/operacoes.js');
const pub = await import('../backend/servicos/publicacao.js');

let servidor;
let base;
const midias = {};
const api = async (caminho, metodo = 'GET', corpo) => {
  const r = await fetch(base + caminho, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, dados: await r.json() };
};
const sonda = (arq) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', arq]).toString());

async function enviar(nome) {
  const form = new FormData();
  form.append('arquivos', new Blob([fs.readFileSync(path.join(FIX, nome))]), nome);
  const r = await fetch(base + '/api/midias', { method: 'POST', body: form });
  return r.json();
}
async function esperarTarefa(id) {
  for (;;) {
    const { dados } = await api(`/api/tarefas/${id}`);
    if (dados.estado === 'pronta') return dados.resultado;
    if (dados.estado === 'erro') throw new Error(dados.erro);
    await new Promise((r) => setTimeout(r, 300));
  }
}

before(async () => {
  servidor = criarApp().listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => {
  servidor.close();
  fs.rmSync(PASTA, { recursive: true, force: true });
});

test('envio de mídias: analisa vídeo, imagem e áudio', async () => {
  for (const nome of ['horizontal.mp4', 'vertical-com-pausas.mp4', 'verde.mp4', 'foto.png', 'musica.mp3']) {
    const r = await enviar(nome);
    assert.equal(r.falhas.length, 0, nome);
    midias[nome] = r.midias[0];
  }
  assert.equal(midias['horizontal.mp4'].tipo, 'video');
  assert.equal(midias['horizontal.mp4'].largura, 640);
  assert.equal(midias['horizontal.mp4'].temAudio, true);
  assert.equal(midias['verde.mp4'].temAudio, false);
  assert.equal(midias['foto.png'].tipo, 'imagem');
  assert.equal(midias['musica.mp3'].tipo, 'audio');
  assert.ok(midias['horizontal.mp4'].tira && midias['horizontal.mp4'].onda);
});

test('envio recusa formato estranho com mensagem clara', async () => {
  const form = new FormData();
  form.append('arquivos', new Blob(['oi']), 'virus.exe');
  const r = await (await fetch(base + '/api/midias', { method: 'POST', body: form })).json();
  assert.equal(r.midias.length, 0);
  assert.match(r.falhas[0].erro, /não é aceito/);
});

test('exporta um projeto com TODAS as ferramentas ligadas', async () => {
  const p = M.projetoNovo('Teste completo', '9:16');
  const W = 1080; const H = 1920;
  const a = O.adicionarMidia(p, midias['horizontal.mp4'], { t: Infinity, W, H });
  Object.assign(a, { movimento: 'zoomIn', melhorarVoz: true, fadeIn: 0.3, animEntrada: { tipo: 'zoom', duracao: 0.4 } });
  a.cor = { ...a.cor, filtro: 'teal', brilho: 10, temperatura: 30, vinheta: 40 };
  const b = O.adicionarMidia(p, midias['vertical-com-pausas.mp4'], { t: Infinity, W, H });
  b.transicao = { tipo: 'branco', duracao: 0.5 };
  O.mudarVelocidade(p, b.id, 1.5);
  const c = O.adicionarMidia(p, midias['foto.png'], { t: Infinity, W, H });
  Object.assign(c, { transicao: { tipo: 'empurrar-cima', duracao: 0.4 }, rotacao: -8, espelharH: true, movimento: 'panDir', animSaida: { tipo: 'encolher', duracao: 0.4 } });
  const d = O.adicionarMidia(p, midias['horizontal.mp4'], { t: Infinity, W, H });
  Object.assign(d, { transicao: { tipo: 'zoom', duracao: 0.5 }, entrada: 1, duracao: 1.5 });
  const ov = O.adicionarMidia(p, midias['verde.mp4'], { destino: 'sobreposicao', t: 1, W, H });
  Object.assign(ov, { chroma: { ativo: true, cor: '#00ff00', similaridade: 0.3, suavidade: 0.1 }, opacidade: 0.9, animEntrada: { tipo: 'pop', duracao: 0.4 } });
  const mus = O.adicionarMidia(p, midias['musica.mp3'], { t: 0 });
  Object.assign(mus, { abaixarSobVoz: true, volume: 0.6, fadeOut: 1 });
  const txt = O.adicionarTexto(p, { texto: 'Olá', animEntrada: { tipo: 'subir', duracao: 0.3 } }, 0.5);
  p.barraProgresso = true;
  M.aplicarLayout(p);
  const D = M.duracaoTotal(p);

  // PNG de texto (no navegador quem desenha é texto.js; aqui geramos um retângulo)
  const png = path.join(PASTA, 'texto.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=white:s=300x90', '-frames:v', '1', png]);
  const dataURL = 'data:image/png;base64,' + fs.readFileSync(png).toString('base64');

  const { dados: tarefa } = await api('/api/exportar', 'POST', { projeto: p, textos: { [txt.id]: dataURL }, qualidade: '720p', preset: 'rapido' });
  const r = await esperarTarefa(tarefa.id);
  const arq = path.join(PASTA, 'exportacoes', r.arquivo);
  const info = sonda(arq);
  const v = info.streams.find((s) => s.codec_type === 'video');
  assert.equal(v.width, 720);
  assert.equal(v.height, 1280);
  assert.ok(info.streams.some((s) => s.codec_type === 'audio'), 'tem faixa de som');
  assert.ok(Math.abs(Number(info.format.duration) - D) < 0.1, `duração ${info.format.duration} ≈ ${D}`);
});

test('exportar projeto vazio dá erro humano (sem travar)', async () => {
  const { dados: tarefa } = await api('/api/exportar', 'POST', { projeto: M.projetoNovo() });
  await assert.rejects(esperarTarefa(tarefa.id), /linha do tempo está vazia/);
});

test('16:9 e 1:1 também exportam no tamanho certo', async () => {
  for (const [formato, w, h] of [['16:9', 1280, 720], ['1:1', 720, 720]]) {
    const p = M.projetoNovo('f', formato);
    const a = O.adicionarMidia(p, midias['vertical-com-pausas.mp4'], { t: 0, ...M.FORMATOS[formato] });
    a.duracao = 1;
    const { dados: t } = await api('/api/exportar', 'POST', { projeto: p, qualidade: '720p', preset: 'rapido' });
    const r = await esperarTarefa(t.id);
    const v = sonda(path.join(PASTA, 'exportacoes', r.arquivo)).streams.find((s) => s.codec_type === 'video');
    assert.deepEqual([v.width, v.height], [w, h], formato);
  }
});

test('silêncios: acha as pausas do áudio de teste', async () => {
  const m = midias['vertical-com-pausas.mp4'];
  const { dados } = await api(`/api/midias/${m.id}/silencios`, 'POST', { inicio: 0, fim: m.duracao, sensibilidade: 'natural' });
  assert.ok(dados.silencios.length >= 1, 'achou silêncio');
  assert.ok(dados.trechos.length >= 2, 'sobraram trechos com som');
});

test('congelar quadro vira uma imagem nova na biblioteca', async () => {
  const { dados } = await api(`/api/midias/${midias['horizontal.mp4'].id}/quadro`, 'POST', { segundo: 2 });
  assert.equal(dados.tipo, 'imagem');
  assert.equal(dados.largura, 640);
});

test('projetos: salva, lista e abre', async () => {
  const p = M.projetoNovo('Projeto salvo');
  O.adicionarMidia(p, midias['foto.png'], { t: 0 });
  await api(`/api/projetos/${p.id}`, 'PUT', p);
  const { dados: lista } = await api('/api/projetos');
  assert.ok(lista.some((x) => x.id === p.id && x.nome === 'Projeto salvo'));
  const { dados: aberto } = await api(`/api/projetos/${p.id}`);
  assert.equal(aberto.trilhas[0].clipes.length, 1);
  const { status } = await api('/api/projetos/nao-existe');
  assert.equal(status, 404);
});

test('proteção: pedido vindo de outro site é recusado', async () => {
  const r = await fetch(base + '/api/projetos/x', { method: 'DELETE', headers: { Origin: 'https://site-malicioso.com' } });
  assert.equal(r.status, 403);
});

test('configuração de transcrição nunca devolve a chave inteira', async () => {
  const chave = 'gsk_' + 'a'.repeat(40) + 'WXYZ';
  const { dados } = await api('/api/config', 'PUT', { provedor: 'groq', chave });
  assert.deepEqual(dados.transcricao, { provedor: 'groq', final: 'WXYZ' });
  assert.ok(!JSON.stringify((await api('/api/config')).dados).includes('aaaa'));
  const { status } = await api('/api/config', 'PUT', { provedor: 'groq', chave: 'curta' });
  assert.equal(status, 400);
});

// ---------- PUBLICAÇÃO ----------
test('publicação: manual, automático (n8n simulado), recusa e novas tentativas', async () => {
  // n8n de mentira: guarda o que recebe
  const recebidos = [];
  let responderErro = false;
  const n8n = http.createServer((req, res) => {
    const partes = [];
    req.on('data', (d) => partes.push(d));
    req.on('end', () => {
      recebidos.push({ headers: req.headers, corpo: Buffer.concat(partes) });
      res.writeHead(responderErro ? 500 : 202, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
  }).listen(0, '127.0.0.1');
  await new Promise((r) => n8n.once('listening', r));
  try {
    const video = fs.readdirSync(path.join(PASTA, 'exportacoes')).find((f) => f.endsWith('.mp4'));
    const tamanho = fs.statSync(path.join(PASTA, 'exportacoes', video)).size;

    // Sem webhook: automático recusado, manual aceito
    let r = await api('/api/publicacoes', 'POST', { video, plataformas: ['tiktok'], modo: 'automatico', legenda: 'x' });
    assert.equal(r.status, 400);
    assert.match(r.dados.erro, /conecte seu n8n/);
    r = await api('/api/publicacoes', 'POST', { video, plataformas: ['tiktok', 'kwai'], modo: 'manual', legenda: 'Olá', hashtags: 'teste reels' });
    assert.equal(r.status, 200);
    assert.deepEqual(r.dados.hashtags, ['#teste', '#reels']);
    await pub.verificar();
    assert.equal((await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id).estado, 'aguardando-voce');
    await api(`/api/publicacoes/${r.dados.id}/postado`, 'POST');
    assert.equal((await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id).estado, 'publicado');

    // Validações
    assert.equal((await api('/api/publicacoes', 'POST', { video: '../../segredo.mp4', plataformas: ['tiktok'] })).status, 400);
    assert.equal((await api('/api/publicacoes', 'POST', { video, plataformas: [] })).status, 400);
    assert.match((await api('/api/publicacoes', 'POST', { video, plataformas: ['kwai'], legenda: 'x'.repeat(2100) })).dados.erro, /limite/);
    assert.equal((await api('/api/publicacao/config', 'PUT', { webhook: 'ftp://errado' })).status, 400);

    // Conecta o "n8n"
    const url = `http://127.0.0.1:${n8n.address().port}/webhook/editor-pro`;
    await api('/api/publicacao/config', 'PUT', { webhook: url, token: 'segredo-123', enviarArquivo: true });
    const { dados: cfg } = await api('/api/publicacao/config');
    assert.equal(cfg.temToken, true);
    assert.ok(!JSON.stringify(cfg).includes('segredo-123'), 'o token não volta para o navegador');
    assert.match((await api('/api/publicacao/testar', 'POST')).dados.mensagem, /Entregue/);
    assert.match(String(recebidos[0].corpo), /name="teste"\r\n\r\ntrue/);

    // Kwai não tem API: automático recusado
    assert.equal((await api('/api/publicacoes', 'POST', { video, plataformas: ['kwai'], modo: 'automatico' })).status, 400);

    // Post automático: chega com token, campos e o vídeo inteiro
    r = await api('/api/publicacoes', 'POST', { video, plataformas: ['instagram', 'youtube'], modo: 'automatico', legenda: 'Legenda 🎬', titulo: 'Meu título' });
    await pub.verificar();
    const ultimo = recebidos.at(-1);
    assert.equal(ultimo.headers['x-editor-token'], 'segredo-123');
    const corpo = ultimo.corpo.toString('latin1');
    assert.match(corpo, /name="plataformas"\r\n\r\n\["instagram","youtube"\]/);
    assert.match(corpo, new RegExp(`name="video_bytes"\\r\\n\\r\\n${tamanho}`));
    assert.match(corpo, /name="video"; filename=/);
    assert.ok(ultimo.corpo.length > tamanho, 'o arquivo do vídeo foi junto');
    assert.equal((await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id).estado, 'publicado');

    // Automatizador fora do ar: tenta de novo depois, e desiste na 3ª
    responderErro = true;
    r = await api('/api/publicacoes', 'POST', { video, plataformas: ['tiktok'], modo: 'automatico', legenda: 'x' });
    await pub.verificar();
    let post = (await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id);
    assert.equal(post.estado, 'agendado');
    assert.equal(post.tentativas, 1);
    assert.match(post.resultado, /tentar de novo em 5 min/);
    // "Tentar de novo" manual zera e tenta na hora
    responderErro = false;
    await api(`/api/publicacoes/${r.dados.id}/tentar`, 'POST');
    await pub.verificar();
    post = (await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id);
    assert.equal(post.estado, 'publicado');

    // Agendado para o futuro: ainda não sai
    r = await api('/api/publicacoes', 'POST', { video, plataformas: ['tiktok'], modo: 'automatico', legenda: 'futuro', quando: new Date(Date.now() + 3600e3).toISOString() });
    const antes = recebidos.length;
    await pub.verificar();
    assert.equal(recebidos.length, antes);
    await api(`/api/publicacoes/${r.dados.id}/cancelar`, 'POST');
    assert.equal((await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id).estado, 'cancelado');
  } finally {
    n8n.close();
  }
});

test('painel: junta os números e avisa quando o Open Studio está desligado', async () => {
  const r = await api('/api/painel');
  assert.equal(r.status, 200);
  assert.equal(r.dados.dias.length, 14);
  assert.ok(r.dados.kpis.prontos >= 1, 'conta os vídeos exportados');
  assert.ok(r.dados.series.postsPorDia.instagram.length === 14);
  assert.equal(typeof r.dados.openStudio.online, 'boolean');
  const pagina = await fetch(base + '/painel');
  assert.match(await pagina.text(), /Abrir o Editor PRO/);
});
