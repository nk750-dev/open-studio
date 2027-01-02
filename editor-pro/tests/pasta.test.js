import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { execFileSync } from 'child_process';

const BASE = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pasta-')));
const PASTA = path.join(BASE, 'meus vídeos');
fs.mkdirSync(PASTA);
fs.mkdirSync(path.join(BASE, '.segredo'));
fs.mkdirSync(path.join(BASE, 'fora'));
process.env.STORAGE_DIR = path.join(BASE, 'fora', 'storage');
process.env.PASTAS_PERMITIDAS = PASTA;
const FORA = path.join(BASE, 'fora');

const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a]);
const GPS = ['-metadata', 'location=+23.5505-046.6333/', '-metadata', 'com.apple.quicktime.model=iPhone 15', '-metadata', 'creation_time=2026-12-20T10:00:00Z', '-movflags', 'use_metadata_tags'];
function video(nome, tamanho, dur, cor, audio = `sine=f=440:duration=${dur}`) {
  ff('-f', 'lavfi', '-i', `color=c=${cor}:s=${tamanho}:r=30:d=${dur}`, '-f', 'lavfi', '-i', audio, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', ...GPS, path.join(PASTA, nome));
}
video('1 modelo.mp4', '360x640', 8, 'red');
video('2 longo.mp4', '360x640', 14, 'green', 'sine=f=440:duration=14,volume=\'if(between(t,5,8),0,1)\':eval=frame');
video('10 deitado.mov', '640x360', 5, 'blue');
fs.writeFileSync(path.join(PASTA, '11 quebrado.mp4'), 'nada');
fs.writeFileSync(path.join(PASTA, 'notas.txt'), 'x');
fs.writeFileSync(path.join(FORA, 'fora.mp4'), 'x');
fs.symlinkSync(path.join(FORA, 'fora.mp4'), path.join(PASTA, 'atalho.mp4'));
ff('-f', 'lavfi', '-i', 'sine=f=900:duration=6', path.join(FORA, 'musica.mp3'));

const { criarApp } = await import('../backend/server.js');
const midias = await import('../backend/servicos/midias.js');
const limpeza = await import('../backend/servicos/limpeza.js');
const { config } = await import('../backend/config.js');
const { clipeAudio, clipeTexto, duracaoTotal, projetoNovo, clipeVisual } = await import('../shared/modelo.js');
const { aplicarTrechos } = await import('../shared/operacoes.js');
const { aplicarPadrao, analisarPadrao } = await import('../shared/padrao.js');

const srv = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
after(() => { srv.close(); fs.rmSync(BASE, { recursive: true, force: true }); });

const api = async (rota, corpo) => {
  const r = await fetch(base + rota, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {});
  return { status: r.status, dados: await r.json().catch(() => null) };
};
const q = (o) => new URLSearchParams(o).toString();
async function rodar(corpo) {
  const { status, dados } = await api('/api/pasta/executar', corpo);
  assert.equal(status, 200, dados?.erro);
  for (;;) {
    const t = (await api(`/api/tarefas/${dados.id}`)).dados;
    if (t.estado === 'pronta') return t.resultado;
    if (t.estado === 'erro') throw new Error(t.erro);
    await new Promise((r) => setTimeout(r, 100));
  }
}
const medir = async (arq) => midias.analisar(arq);
const corEm = (arq, t, x = 0.5, y = 0.5) => [...execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', arq, '-frames:v', '1', '-vf', `crop=4:4:iw*${x}:ih*${y},scale=1:1`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])];
const PNG = (w, h) => `data:image/png;base64,${ff('-f', 'lavfi', '-i', `color=c=white:s=${w}x${h},format=rgba`, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-').toString('base64')}`;

test('abre a pasta em ordem natural e só mostra vídeos', async () => {
  const { dados } = await api(`/api/pasta/abrir?${q({ caminho: PASTA })}`);
  assert.deepEqual(dados.videos.map((v) => v.nome), ['1 modelo.mp4', '2 longo.mp4', '10 deitado.mov', '11 quebrado.mp4']);
  const mini = await fetch(`${base}/api/pasta/miniatura?${q({ pasta: PASTA, nome: '2 longo.mp4' })}`);
  assert.equal(mini.headers.get('content-type'), 'image/jpeg');
});

test('não abre pastas de fora, escondidas, atalhos para fora nem pedidos vindos da internet', async () => {
  for (const c of [path.join(BASE, '.segredo'), '/etc', `${PASTA}/../fora`]) assert.ok((await api(`/api/pasta/abrir?${q({ caminho: c })}`)).status >= 400, c);
  for (const nome of ['../fora/fora.mp4', 'atalho.mp4', 'notas.txt']) assert.ok((await api(`/api/pasta/video?${q({ pasta: PASTA, nome })}`)).status >= 400, nome);
  const pedir = (headers) => new Promise((ok) => http.get(`${base}/api/pasta/navegar?${q({ caminho: PASTA })}`, { headers }, (r) => { r.resume(); ok(r.statusCode); }));
  assert.equal(await pedir({}), 200);
  assert.equal(await pedir({ host: 'meu-editor.ngrok-free.app' }), 403);
  assert.equal(await pedir({ 'x-forwarded-for': '1.2.3.4' }), 403);
});

test('limpar a pasta: cópias limpas na subpasta, originais intactos, quebrado não para os outros', async () => {
  const antes = fs.readFileSync(path.join(PASTA, '1 modelo.mp4'));
  const r = await rodar({ acao: 'limpar', pasta: PASTA, arquivos: ['1 modelo.mp4', '11 quebrado.mp4', '10 deitado.mov'], destino: 'pasta' });
  assert.equal(r.prontos, 2);
  assert.equal(r.falhas, 1);
  assert.match(r.resultados[1].erro, /corrompido/);
  assert.equal(r.pastaSaida, path.join(PASTA, 'limpos'));
  for (const x of r.resultados.filter((y) => y.ok)) {
    assert.ok(x.antes > 0);
    assert.equal(x.depois, 0);
    assert.equal((await fetch(base + x.url)).status, 200);
  }
  assert.ok(antes.equals(fs.readFileSync(path.join(PASTA, '1 modelo.mp4'))));
  assert.deepEqual(fs.readdirSync(path.join(PASTA, 'limpos')).filter((f) => f.includes('parcial')), []);
});

test('editar todos: mesmas opções em vídeos de formatos diferentes, sem esticar o gancho', async () => {
  const r = await rodar({
    acao: 'editar', pasta: PASTA, arquivos: ['1 modelo.mp4', '10 deitado.mov'], destino: 'prontos',
    opcoes: { velocidade: 1.25, look: 'pb', cortarInicio: 1 }, imagens: { v: PNG(108, 192), h: PNG(192, 108) },
  });
  assert.equal(r.prontos, 2);
  const [a, b] = await Promise.all(r.resultados.map((x) => medir(path.join(config.pastas.exportacoes, x.arquivo))));
  assert.ok(Math.abs(a.duracao - 7 / 1.25) < 0.2, a.duracao);
  assert.ok(Math.abs(b.duracao - 4 / 1.25) < 0.2, b.duracao);
  assert.deepEqual([b.largura, b.altura], [640, 360]);
});

test('vídeo gravado em pé no celular (com rotação) não sai esticado', async () => {
  const arq = path.join(FORA, 'girado.mp4');
  ff('-display_rotation', '90', '-i', path.join(PASTA, '10 deitado.mov'), '-c', 'copy', arq);
  const info = (await limpeza.inspecionar(arq)).video;
  assert.deepEqual([info.largura, info.altura], [360, 640]);
  const saida = path.join(FORA, 'girado-editado.mp4');
  await limpeza.editarArquivo(arq, info, { zoom: 1.1 }, null, saida);
  const m = await medir(saida);
  assert.deepEqual([m.largura, m.altura], [360, 640]);
});

const M = { id: 'm', tipo: 'video', largura: 1080, altura: 1920, duracao: 30, temAudio: true };
const musica = { id: 'mus', tipo: 'audio', duracao: 20, temAudio: true };
function modeloPronto() {
  const p = projetoNovo();
  const [principal, , texto, audio] = p.trilhas;
  principal.clipes.push(clipeVisual(M, { id: 'v1', ajuste: 'preencher', cor: { filtro: 'cinema' } }));
  texto.clipes.push(clipeTexto({ id: 'gancho', inicio: 0, duracao: 3 }), clipeTexto({ id: 'marca', inicio: 0.2, duracao: 29.6 }), clipeTexto({ id: 'cta', inicio: 27, duracao: 3 }));
  audio.clipes.push(clipeAudio(musica, { id: 'som', inicio: 0, duracao: 20, fadeOut: 2 }));
  return p;
}
const achar = (p, id) => p.trilhas.flatMap((t) => t.clipes).find((c) => c.id === id);

test('padrão: começo fica no começo, final no final, e o que dura o vídeo todo acompanha', () => {
  for (const dur of [12, 70]) {
    const p = aplicarPadrao(modeloPronto(), M, { ...M, id: 'n', duracao: dur });
    assert.ok(Math.abs(duracaoTotal(p) - dur) < 0.01);
    assert.equal(achar(p, 'v1').midiaId, 'n');
    assert.equal(achar(p, 'v1').cor.filtro, 'cinema');
    assert.deepEqual([achar(p, 'gancho').inicio, achar(p, 'gancho').duracao], [0, 3]);
    assert.ok(Math.abs(achar(p, 'cta').inicio - (dur - 3)) < 0.01);
    assert.ok(Math.abs(achar(p, 'marca').inicio + achar(p, 'marca').duracao - (dur - 0.2)) < 0.01);
  }
});

test('padrão: música curta recomeça até o fim e só some no último pedaço', () => {
  const p0 = modeloPronto();
  const mus30 = { ...musica, duracao: 30 };
  Object.assign(achar(p0, 'som'), { duracao: 30 });
  const p = aplicarPadrao(p0, M, { ...M, id: 'n', duracao: 70 }, { midias: { mus: mus30 } });
  const sons = p.trilhas.find((t) => t.tipo === 'audio').clipes;
  assert.deepEqual(sons.map((c) => c.duracao), [30, 30, 10]);
  assert.deepEqual(sons.map((c) => c.fadeOut), [0, 0, 2]);
});

test('padrão: cortes do modelo não caem no meio da fala dos outros; legendas ficam de fora', () => {
  const p0 = modeloPronto();
  aplicarTrechos(p0, 'v1', [[1, 8], [11, 29]]);
  p0.trilhas.push({ id: 'leg', tipo: 'texto', nome: 'Legendas', clipes: [clipeTexto({ id: 'l1', inicio: 2, duracao: 1 })] });
  const info = analisarPadrao(p0, M);
  assert.equal(info.cortesInternos, true);
  assert.equal(info.legendas, 1);
  const nova = { ...M, id: 'n', duracao: 40 };
  const sem = aplicarPadrao(p0, M, nova);
  assert.equal(sem.trilhas[0].clipes.length, 1);
  assert.ok(Math.abs(sem.trilhas[0].clipes[0].duracao - 38) < 0.01);
  assert.equal(achar(sem, 'l1'), undefined);
  const com = aplicarPadrao(p0, M, nova, { trechos: [[1, 20], [25, 39]] });
  assert.deepEqual(com.trilhas[0].clipes.map((c) => [c.entrada, c.duracao]), [[1, 19], [25, 14]]);
  assert.ok(Math.abs(achar(com, 'cta').inicio + achar(com, 'cta').duracao - duracaoTotal(com)) < 0.01);
});

test('padrão: trecho curto do modelo sugere a mesma duração, e formato diferente ganha fundo desfocado', () => {
  const p0 = modeloPronto();
  Object.assign(achar(p0, 'v1'), { entrada: 5, duracao: 10 });
  assert.equal(analisarPadrao(p0, M).duracaoSugerida, 'igual');
  const p = aplicarPadrao(p0, M, { ...M, id: 'n', largura: 1920, altura: 1080, duracao: 60 }, { duracao: 'igual' });
  assert.deepEqual([achar(p, 'v1').entrada, achar(p, 'v1').duracao], [5, 10]);
  assert.equal(achar(p, 'v1').ajuste, 'desfocado');
  const curto = aplicarPadrao(p0, M, { ...M, id: 'n', duracao: 7 }, { duracao: 'igual' });
  assert.deepEqual([achar(curto, 'v1').entrada, achar(curto, 'v1').duracao], [0, 7]);
});

test('editar um e repetir na pasta inteira, de ponta a ponta', async () => {
  const { dados: { projetoId } } = await api('/api/pasta/modelo', { pasta: PASTA, arquivo: '1 modelo.mp4' });
  const p = (await api(`/api/projetos/${projetoId}`)).dados;
  p.trilhas.find((t) => t.tipo === 'texto').clipes.push(clipeTexto({ id: 'cta', inicio: 6.5, duracao: 1.5, animEntrada: { tipo: 'nenhuma', duracao: 0.1 } }));
  await fetch(`${base}/api/projetos/${projetoId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
  const info = (await api(`/api/pasta/modelo/${projetoId}`)).dados;
  assert.equal(info.arquivo, '1 modelo.mp4');
  assert.equal(info.usaModelo, true);
  assert.equal((await api('/api/pasta/modelo/nada')).dados, null);
  const r = await rodar({ acao: 'padrao', projetoId, arquivos: ['1 modelo.mp4', '2 longo.mp4', '10 deitado.mov'], destino: 'pasta', pausas: true, imagens: { cta: PNG(200, 200) } });
  assert.equal(r.falhas, 0, JSON.stringify(r.resultados));
  const saida = (i) => path.join(r.pastaSaida, r.resultados[i].arquivo);
  const longo = await medir(saida(1));
  assert.deepEqual([longo.largura, longo.altura], [1080, 1920]);
  assert.ok(longo.duracao > 10.8 && longo.duracao < 11.8, `a pausa de 3 s devia sair: ${longo.duracao}`);
  const branco = (c) => c.every((v) => v > 200);
  assert.ok(branco(corEm(saida(1), longo.duracao - 0.5)), 'a chamada devia estar no final');
  assert.ok(!branco(corEm(saida(1), 6.8)), 'a chamada não devia aparecer no meio');
  assert.ok(branco(corEm(saida(2), 4.5)));
  const meta = await limpeza.inspecionar(saida(1));
  assert.deepEqual(meta.itens.filter((i) => i.risco !== 'baixo'), []);
});

test('enviar uma pasta pelo navegador e apagar só a cópia', async () => {
  const enviar = async (nome) => {
    const f = new FormData();
    f.append('pasta', 'Férias');
    f.append('nome', nome);
    f.append('arquivo', new Blob([fs.readFileSync(path.join(PASTA, '1 modelo.mp4'))]), 'x');
    return (await fetch(`${base}/api/pasta/enviar`, { method: 'POST', body: f })).json();
  };
  const { caminho } = await enviar('praia.mp4');
  await enviar('praia.mp4');
  const { dados } = await api(`/api/pasta/abrir?${q({ caminho })}`);
  assert.deepEqual([dados.nome, dados.enviada, dados.videos.length], ['Férias', true, 1]);
  const apagar = (c) => fetch(`${base}/api/pasta/enviada?${q({ caminho: c })}`, { method: 'DELETE' });
  assert.equal((await apagar(PASTA)).status, 403);
  assert.equal((await apagar(caminho)).status, 200);
  assert.ok(!fs.existsSync(caminho));
});

test('se o editor fechar no meio, continua do vídeo em que parou', async () => {
  const { gravarDocumento, lerDocumento } = await import('../backend/servicos/banco.js');
  const { prepararLote, executarLote } = await import('../backend/servicos/pasta.js');
  const d = prepararLote({ acao: 'limpar', pasta: PASTA, arquivos: ['1 modelo.mp4', '2 longo.mp4'], destino: 'prontos' });
  const feito = { nome: '1 modelo.mp4', ok: true, arquivo: 'ja-pronto.mp4', antes: 5, depois: 0, url: '/x' };
  gravarDocumento('lotes', { [d.id]: { '1 modelo.mp4': feito } });
  const r = await executarLote(d);
  assert.deepEqual(r.resultados[0], feito);
  assert.equal(r.resultados[1].ok, true);
  assert.equal(r.prontos, 2);
  assert.deepEqual(lerDocumento('lotes', {}), {});
});
