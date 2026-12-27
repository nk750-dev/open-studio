// ============================================================
// tests/limpeza.test.js — Limpeza de metadados e versões editadas
// Cria um vídeo "de celular" com GPS, aparelho e data, e confere que tudo some.
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), 'limpeza-'));
process.env.STORAGE_DIR = PASTA;
const { config } = await import('../backend/config.js');
const limpeza = await import('../backend/servicos/limpeza.js');

const original = path.join(config.pastas.exportacoes, 'gravado no celular.mp4');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=360x640:rate=30:duration=4', '-f', 'lavfi', '-i', 'sine=f=440:duration=4',
  '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest',
  '-metadata', 'location=+23.5505-046.6333/', '-metadata', 'com.apple.quicktime.make=Apple', '-metadata', 'com.apple.quicktime.model=iPhone 15',
  '-metadata', 'creation_time=2026-12-20T10:00:00Z', '-metadata', 'artist=Fulano', '-movflags', 'use_metadata_tags', original]);
const FONTE = 'export:gravado no celular.mp4';

test('inspecionar acha localização, aparelho, data e autor', async () => {
  const r = await limpeza.inspecionar(original);
  const cats = new Set(r.itens.map((i) => i.categoria));
  for (const c of ['local', 'aparelho', 'data', 'autor']) assert.ok(cats.has(c), `faltou ${c}: ${JSON.stringify(r.itens)}`);
  assert.ok(r.riscos.alto >= 1);
  assert.equal(r.video.largura, 360);
});

test('limpar metadados remove tudo sem recodificar', async () => {
  const r = await limpeza.limparMetadados(FONTE);
  assert.match(r.arquivo, /gravado-no-celular-limpo\.mp4/);
  assert.ok(r.antes >= 4);
  const sensiveis = r.restantes.filter((i) => i.risco !== 'baixo');
  assert.deepEqual(sensiveis, [], JSON.stringify(sensiveis));
  const texto = fs.readFileSync(path.join(config.pastas.exportacoes, r.arquivo), 'latin1');
  for (const pedaco of ['iPhone', '046.6333', 'Fulano', 'Lavf']) assert.ok(!texto.includes(pedaco), `sobrou "${pedaco}" no arquivo`);
});

test('versões: automático gera vídeos diferentes, com corte e velocidade aplicados', async () => {
  const gancho = execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=red@0.5:s=200x100,format=rgba', '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-']).toString('base64');
  const r = await limpeza.gerarVersoes({ fonte: FONTE, quantidade: 2, modo: 'auto', opcoes: { cortarInicio: 1 }, gancho: `data:image/png;base64,${gancho}` });
  assert.equal(r.versoes.length, 2);
  const hashes = [];
  for (const v of r.versoes) {
    const arq = path.join(config.pastas.exportacoes, v.arquivo);
    const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arq]).toString());
    assert.ok(Math.abs(dur - 3 / v.opcoes.velocidade) < 0.25, `duração ${dur}`);
    hashes.push(execFileSync('ffmpeg', ['-v', 'error', '-i', arq, '-frames:v', '1', '-f', 'md5', '-']).toString());
    const info = await limpeza.inspecionar(arq);
    assert.deepEqual(info.itens.filter((i) => i.risco !== 'baixo'), []);
  }
  assert.notEqual(hashes[0], hashes[1], 'as duas versões saíram iguais');
  assert.equal(fs.readdirSync(config.pastas.temp).filter((f) => f.startsWith('gancho')).length, 0, 'o PNG temporário do gancho ficou para trás');
});

test('fonte inválida não sai da pasta', () => {
  assert.throws(() => limpeza.resolverFonte('export:../../etc/passwd'), /Não achei/);
});

test('em massa: limpa vários, segue mesmo com arquivo quebrado, e gera versões de vários', async () => {
  fs.copyFileSync(original, path.join(config.pastas.exportacoes, 'outro.mp4'));
  fs.writeFileSync(path.join(config.pastas.exportacoes, 'quebrado.mp4'), 'nada');
  const r = await limpeza.limparEmMassa(['export:outro.mp4', 'export:quebrado.mp4', FONTE]);
  assert.equal(r.limpos, 2);
  assert.equal(r.falhas, 1);
  assert.match(r.resultados[1].erro, /corrompido/);
  const v = await limpeza.gerarVersoesEmMassa({ fontes: ['export:outro.mp4', 'export:quebrado.mp4'], quantidade: 1, modo: 'auto', qualidade: 'rapida' });
  assert.equal(v.videos, 1);
  assert.equal(v.versoes, 1);
  assert.equal(v.falhas, 1);
});
