import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const BASE = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pasta-e2e-')));
const PASTA = path.join(BASE, 'Reels de janeiro');
fs.mkdirSync(PASTA);
process.env.STORAGE_DIR = path.join(BASE, 'storage');
const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const nav = await chromium.launch();
process.env.HOME = BASE;
const FOTOS = process.env.FOTOS;
const cores = ['0xff4a1c', '0x338ced', '0x00a888', '0xd28e05', '0x9887ef'];
cores.forEach((c, i) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=${i === 4 ? '640x360' : '360x640'}:c0=${c}:c1=0x0b0d12:d=${4 + i}:speed=0.03:r=30`, '-f', 'lavfi', '-i', `sine=f=${300 + i * 80}:duration=${4 + i}`,
  '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-metadata', 'location=+23.5505-046.6333/', '-movflags', 'use_metadata_tags', path.join(PASTA, `corte ${i + 1}.mp4`)]));

const { criarApp } = await import('../../backend/server.js');
const srv = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://localhost:${srv.address().port}`;
let falhas = 0;
const confere = (ok, oque) => { console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`); if (!ok) falhas++; };
try {
  const p = await nav.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  p.setDefaultTimeout(20000);
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  const foto = async (nome) => FOTOS && p.screenshot({ path: path.join(FOTOS, `${nome}.png`) });

  await p.goto(`${base}/painel#/pasta`);
  await p.click('#do-linux');
  await p.click('.linha-pasta:has-text("Reels de janeiro")');
  await foto('1-navegar');
  await p.click('#abrir-esta');
  await p.waitForSelector('.video-pasta');
  confere(await p.locator('.video-pasta.marcado').count() === 5, 'abriu a pasta com os 5 vídeos marcados');
  await p.waitForFunction(() => [...document.querySelectorAll('.capa-pasta img')].every((i) => i.complete && i.naturalWidth));
  confere(true, 'todas as capas carregaram');

  await p.click('[data-acao="limpar"]');
  await p.locator('.video-pasta input').nth(4).uncheck();
  confere(/Limpar 4 vídeos/.test(await p.textContent('#p-ir')), 'desmarcar um vídeo muda o botão');
  await p.click('#p-ir');
  await p.waitForSelector('.resultado-limpeza');
  await foto('2-limpos');
  confere(fs.readdirSync(path.join(PASTA, 'limpos')).length === 4, 'limpou 4 vídeos na subpasta "limpos"');
  await p.click('#p-saida');
  await p.waitForSelector('h1:has-text("limpos")');
  confere(await p.locator('.video-pasta').count() === 4, 'abriu a pasta do resultado');

  await p.click('#trocar');
  await p.click('[data-abrir]:has-text("Reels de janeiro")');
  await p.click('[data-acao="editar"]');
  await p.click('[data-look="cinema"]');
  await p.click('[data-estilo="cartao3d"]');
  await p.fill('#p-gancho', 'Olha isso');
  await p.locator('.capa-pasta').nth(1).click();
  confere(/corte 2/.test(await p.textContent('.dica-previa')) && await p.inputValue('#p-gancho') === 'Olha isso', 'clicar em outra capa troca a prévia sem perder as opções');
  await p.waitForTimeout(500);
  await foto('3-editar');
  await p.click('[data-estilo="nenhum"]');
  await p.click('#p-teste');
  await p.waitForSelector('.video-teste');
  confere(/corte-2-teste/.test(await p.getAttribute('.video-teste', 'src')), 'testou em 1 vídeo só');

  await p.click('[data-acao="padrao"]');
  await foto('4-padrao');
  await p.locator('.capa-pasta').nth(0).click();
  await Promise.all([p.waitForURL('**/editor*'), p.click('#p-ir')]);
  await p.waitForSelector('#btn-aplicar-padrao');
  await p.click('button[data-aba="textos"]');
  await p.locator('.modelo-texto').first().click();
  await p.evaluate(() => window.editorPro.estado.mudar((q) => { q.trilhas.find((t) => t.tipo === 'principal').clipes[0].cor.filtro = 'teal'; }));
  await p.waitForTimeout(400);
  await foto('5-editor');
  await p.click('#btn-aplicar-padrao');
  await foto('6-janela');
  await p.click('.modal button:has-text("Testar em 1 vídeo")');
  await p.waitForSelector('.padrao-resultado video', { timeout: 60000 });
  confere(await p.locator('.modal .opcao-grande').first().isVisible(), 'depois do teste dá para ajustar e aplicar');
  await foto('7-teste');
  await p.click('.modal .btn-principal:has-text("Aplicar em 5")');
  await p.waitForSelector('.padrao-resultado .placar', { timeout: 120000 });
  await foto('8-pronto');
  const saidas = fs.readdirSync(path.join(PASTA, 'no-padrao'));
  confere(saidas.length === 5, 'os 5 vídeos saíram na subpasta "no-padrao"');
  const medidas = saidas.map((f) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(PASTA, 'no-padrao', f)]).toString().trim());
  confere(medidas.every((m) => m === '1080,1920'), 'todos no formato do modelo, inclusive o deitado');
  confere(fs.readdirSync(PASTA).filter((f) => f.endsWith('.mp4')).length === 5, 'os originais continuam lá');

  await p.goto(`${base}/painel#/pasta`);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('[data-abrir]:has-text("Reels de janeiro")');
  await p.waitForSelector('.video-pasta');
  await foto('9-celular');
  confere(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no celular nada passa da largura da tela');
  confere(!erros.length, `nenhum erro no console${erros.length ? `: ${erros.join(' | ')}` : ''}`);
} finally {
  await nav.close();
  srv.close();
  fs.rmSync(BASE, { recursive: true, force: true });
}
console.log(falhas ? `\n${falhas} verificação(ões) falharam.` : '\nPasta em lote: tudo certo!');
process.exit(falhas ? 1 : 0);
