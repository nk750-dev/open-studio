// ============================================================
// tests/e2e/navegador.mjs — Teste da INTERFACE num navegador de verdade
// Rode com:  npm run test:navegador
// Precisa do Playwright:  npm install --no-save playwright && npx playwright install chromium
// ------------------------------------------------------------
// Ele abre o editor, importa mídias, edita (dividir, transição, texto, desfazer),
// toca o vídeo, exporta e confere que nenhum erro apareceu no console.
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(AQUI, '..', 'fixtures');
process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-e2e-'));

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* não instalado */ }
}
if (!chromium) {
  console.log('O Playwright não está instalado. Rode:\n  npm install --no-save playwright\n  npx playwright install chromium');
  process.exit(1);
}
const { criarApp } = await import('../../backend/server.js');

const servidor = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => servidor.once('listening', r));
const base = `http://127.0.0.1:${servidor.address().port}`;
const erros = [];
let falhas = 0;
const confere = (ok, msg) => { console.log(`${ok ? '✔' : '✘'} ${msg}`); if (!ok) falhas++; };

const navegador = await chromium.launch();
try {
  const p = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(base + '/editor');
  await p.waitForFunction(() => window.editorPro?.estado.projeto);
  confere(true, 'editor abriu');

  await p.setInputFiles('#aba-midias input[type=file]', ['horizontal.mp4', 'foto.png', 'musica.mp3'].map((f) => path.join(FIX, f)));
  await p.waitForFunction(() => Object.keys(window.editorPro.estado.midias).length === 3, null, { timeout: 60000 });
  confere(true, '3 mídias importadas');

  const cartao = (nome) => p.locator('.midia', { hasText: nome });
  for (const [nome, botao] of [['horizontal.mp4', '+ Principal'], ['foto.png', '+ Principal'], ['musica.mp3', '+ Áudio']]) {
    await cartao(nome).hover();
    await cartao(nome).locator('button', { hasText: botao }).click();
  }
  const estado = () => p.evaluate(() => window.editorPro.estado.projeto.trilhas.map((t) => ({ tipo: t.tipo, clipes: t.clipes.map((c) => ({ inicio: +c.inicio.toFixed(2), duracao: +c.duracao.toFixed(2) })) })));
  let e = await estado();
  confere(e[0].clipes.length === 2 && e[0].clipes[1].inicio === 6, 'vídeo e foto em sequência na principal');

  await p.evaluate(() => window.editorPro.estado.irPara(2));
  await p.locator('.tl-linha.principal .clipe').first().click({ position: { x: 15, y: 30 } });
  await p.keyboard.press('s');
  e = await estado();
  confere(e[0].clipes.length === 3 && e[0].clipes[1].inicio === 2, 'dividir com a tecla S');

  await p.locator('.transicao-marca').nth(1).click();
  await p.locator('.chip', { hasText: 'Dissolver' }).click();
  e = await estado();
  confere(e[0].clipes[2].inicio === 5.5, 'transição sobrepõe 0,5 s');

  await p.click('button[data-aba="textos"]');
  await p.locator('.modelo-texto').first().click();
  e = await estado();
  confere(e.find((t) => t.tipo === 'texto').clipes.length === 1, 'texto adicionado');
  await p.keyboard.press('Control+z');
  e = await estado();
  confere(e.find((t) => t.tipo === 'texto').clipes.length === 0, 'desfazer');
  await p.keyboard.press('Control+Shift+z');
  e = await estado();
  confere(e.find((t) => t.tipo === 'texto').clipes.length === 1, 'refazer');

  await p.evaluate(() => window.editorPro.estado.irPara(0));
  await p.keyboard.press('Space');
  await p.waitForTimeout(1200);
  await p.keyboard.press('Space');
  const t = await p.evaluate(() => window.editorPro.estado.tempo);
  confere(t > 0.8 && t < 2, `tocar e pausar (parou em ${t.toFixed(2)} s)`);

  // Passa por todas as abas do inspetor (vídeo e texto) e pela aba Legendas
  await p.locator('.tl-linha.principal .clipe').nth(1).click({ position: { x: 15, y: 30 } });
  for (const aba of await p.locator('.insp-abas button').allTextContents()) await p.getByRole('tab', { name: aba, exact: true }).click();
  await p.locator('.tl-linha.texto .clipe').first().click({ position: { x: 10, y: 20 } });
  for (const aba of await p.locator('.insp-abas button').allTextContents()) await p.getByRole('tab', { name: aba, exact: true }).click();
  for (const aba of ['legendas', 'prontos', 'textos', 'midias']) await p.click(`button[data-aba="${aba}"]`);
  await p.keyboard.press('Escape');
  const textoTela = await p.evaluate(() => document.body.innerText);
  confere(!/\b(null|undefined|NaN)\b/.test(textoTela), 'nenhum "null/undefined/NaN" escrito na tela');

  await p.click('#btn-exportar');
  await p.getByRole('button', { name: /HD 720p/ }).click();
  await p.getByRole('button', { name: 'Rápido Para testar' }).click();
  await p.locator('.modal .btn-principal', { hasText: 'Exportar vídeo' }).click();
  await p.waitForSelector('.modal video', { timeout: 180000 });
  confere(true, 'exportou o vídeo');

  confere(erros.length === 0, `nenhum erro no console${erros.length ? `: ${erros.join(' | ')}` : ''}`);
} finally {
  await navegador.close();
  servidor.close();
  fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
}
console.log(falhas ? `\n${falhas} verificação(ões) falharam.` : '\nTudo certo na interface!');
process.exit(falhas ? 1 : 0);
