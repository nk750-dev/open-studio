// ============================================================
// marketing/capturar.mjs — Grava o Editor PRO de verdade sendo usado
// ------------------------------------------------------------
// Abre o editor num navegador automático, faz uma edição completa
// (importar, montar, transição, texto, cor, legendas, exportar, publicar)
// e grava cada etapa como um vídeo em public/cenas/.
// Uso:  node capturar.mjs  (precisa do Playwright e do FFmpeg)
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DEMOS = process.env.DEMOS || path.join(AQUI, 'public', 'demos'); // Aurora.mp4, Bokeh.mp4, PorDoSol.mp4, retrato.png (npm run demos)
const CENAS = path.join(AQUI, 'public', 'cenas');
fs.mkdirSync(CENAS, { recursive: true });
process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-marketing-'));

const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { criarApp } = await import('../backend/server.js');
const servidor = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => servidor.once('listening', r));
const base = `http://127.0.0.1:${servidor.address().port}`;

// Cursor desenhado na página (a captura de tela não mostra o mouse de verdade)
const CURSOR = () => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#fff" stroke="#14161b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
    document.body.append(c);
    addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 3}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const o = document.createElement('div');
      Object.assign(o.style, { position: 'fixed', left: `${e.clientX - 22}px`, top: `${e.clientY - 22}px`, width: '44px', height: '44px', borderRadius: '50%', border: '3px solid #ffb347', zIndex: 99998, pointerEvents: 'none', transition: 'transform .45s ease-out, opacity .45s ease-out' });
      document.body.append(o);
      requestAnimationFrame(() => { o.style.transform = 'scale(1.8)'; o.style.opacity = '0'; });
      setTimeout(() => o.remove(), 500);
    }, true);
  });
};

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await pagina.addInitScript(CURSOR);
const espera = (ms) => pagina.waitForTimeout(ms);
const cdp = await pagina.context().newCDPSession(pagina);

// ---------- Gravação de uma cena ----------
async function gravar(nome, acoes) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), `cena-${nome}-`));
  const quadros = [];
  const aoQuadro = async ({ data, metadata, sessionId }) => {
    const arq = path.join(pasta, `${String(quadros.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(arq, Buffer.from(data, 'base64'));
    quadros.push({ arq, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  };
  cdp.on('Page.screencastFrame', aoQuadro);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 2560, maxHeight: 1600 });
  const inicio = Date.now() / 1000;
  await acoes();
  await espera(500);
  const fim = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  cdp.off('Page.screencastFrame', aoQuadro);
  // Os quadros chegam só quando a tela muda: cada um "dura" até o próximo
  const lista = quadros.map((q, i) => `file '${q.arq}'\nduration ${Math.max(0.001, (quadros[i + 1]?.t ?? fim) - q.t).toFixed(4)}`);
  lista.push(`file '${quadros.at(-1).arq}'`);
  fs.writeFileSync(path.join(pasta, 'lista.txt'), lista.join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(pasta, 'lista.txt'),
    '-vf', 'fps=30,scale=2560:1600:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', path.join(CENAS, `${nome}.mp4`)]);
  fs.rmSync(pasta, { recursive: true, force: true });
  console.log(`🎥 ${nome}: ${(fim - inicio).toFixed(1)} s, ${quadros.length} quadros`);
}

// ---------- Mouse com movimento suave ----------
async function ir(alvo, { passos = 22, dx = 0, dy = 0 } = {}) {
  const loc = typeof alvo === 'string' ? pagina.locator(alvo).first() : alvo;
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await pagina.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: passos });
  return b;
}
async function clicar(alvo, op) {
  await ir(alvo, op);
  await espera(140);
  await pagina.mouse.down();
  await espera(60);
  await pagina.mouse.up();
  await espera(260);
}
const ed = (fn, arg) => pagina.evaluate(fn, arg);

// ---------- Preparação ----------
await pagina.goto(base + '/editor');
await pagina.waitForFunction(() => window.editorPro?.estado.projeto);
await ed(() => window.editorPro.estado.mudar((p) => { p.nome = 'Fim de tarde'; }));
// Publicação automática "conectada" (só para a tela mostrar a opção; nada é enviado nesta gravação)
await fetch(`${base}/api/publicacao/config`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ webhook: 'http://127.0.0.1:9/webhook/editor-pro' }) });
await pagina.mouse.move(640, 420);
await espera(600);

// ===== CENA 1: importar e montar =====
await gravar('montar', async () => {
  await espera(500);
  await ir('#aba-midias .btn-principal');
  await espera(250);
  await pagina.setInputFiles('#aba-midias input[type=file]', ['PorDoSol.mp4', 'Bokeh.mp4', 'Aurora.mp4', 'retrato.png'].map((f) => path.join(DEMOS, f)).concat(path.join(AQUI, 'public', 'trilha.wav')));
  await pagina.waitForFunction(() => Object.keys(window.editorPro.estado.midias).length === 5, null, { timeout: 60000 });
  await espera(500);
  for (const [nome, botao] of [['PorDoSol.mp4', '+ Principal'], ['Bokeh.mp4', '+ Principal'], ['Aurora.mp4', '+ Principal'], ['trilha.wav', '+ Áudio']]) {
    const cartao = pagina.locator('.midia', { hasText: nome });
    await ir(cartao, { passos: 16 });
    await espera(200);
    await clicar(cartao.locator('button', { hasText: botao }), { passos: 8 });
  }
  await ed(() => { const e = window.editorPro.estado; e.mudar((p) => { const a = p.trilhas.find((t) => t.tipo === 'audio').clipes[0]; a.duracao = Math.min(a.duracao, 16.4); a.fadeOut = 1.5; }); });
  await clicar('button[title="Ver o vídeo inteiro"]');
  await espera(700);
});
console.log('principal:', await ed(() => window.editorPro.estado.projeto.trilhas[0].clipes.map((c) => window.editorPro.estado.midias[c.midiaId].nome).join(', ')));
await pagina.screenshot({ path: path.join(os.tmpdir(), 'depois-montar.png') });

// ===== CENA 2: transições e texto =====
await gravar('transicao-texto', async () => {
  await clicar(pagina.locator('.transicao-marca').nth(0));
  await espera(300);
  await clicar(pagina.locator('.insp-corpo .chip', { hasText: 'Dissolver' }));
  await espera(300);
  await clicar(pagina.locator('.transicao-marca').nth(1));
  await espera(300);
  await clicar(pagina.locator('.insp-corpo .chip', { hasText: 'Flash branco' }));
  await espera(300);
  await ed(() => window.editorPro.estado.irPara(0.4));
  await clicar('button[data-aba="textos"]');
  await espera(250);
  await clicar(pagina.locator('.modelo-texto').first());
  await espera(350);
  const area = pagina.locator('.insp-corpo textarea');
  await clicar(area);
  await pagina.keyboard.press('Control+A');
  await pagina.keyboard.type('Fim de tarde perfeito', { delay: 55 });
  await clicar('#tela-moldura', { dy: 260 }); // clica fora (confirma o texto)
  await ed(() => window.editorPro.estado.irPara(1.6));
  await espera(900);
});

// ===== CENA 3: cor =====
await gravar('cor', async () => {
  await ed(() => window.editorPro.estado.irPara(13.5));
  await espera(300);
  const clipe = pagina.locator('.tl-linha.principal .clipe').nth(2);
  await clicar(clipe, { dx: 40 });
  await espera(300);
  await clicar(pagina.getByRole('tab', { name: 'Cor', exact: true }));
  await espera(300);
  for (const f of ['Vivo', 'Teal & Orange', 'Sonho', 'Cinema']) {
    await clicar(pagina.locator('.filtro', { hasText: f }), { passos: 12 });
    await espera(450);
  }
  await espera(400);
});

// ===== CENA 4: legendas =====
const srt = path.join(os.tmpdir(), 'legendas-marketing.srt');
fs.writeFileSync(srt, [
  '1\n00:00:03,800 --> 00:00:05,400\nolha esse pôr do sol',
  '2\n00:00:05,500 --> 00:00:07,000\neditei tudo em minutos',
  '3\n00:00:07,100 --> 00:00:08,800\ne já tá pronto pra postar',
].join('\n\n'));
await gravar('legendas', async () => {
  await ed(() => window.editorPro.estado.selecionar(null));
  await clicar('button[data-aba="legendas"]');
  await espera(400);
  const seletor = pagina.waitForEvent('filechooser');
  await clicar(pagina.locator('#aba-legendas button', { hasText: 'Importar arquivo .srt' }));
  await (await seletor).setFiles(srt);
  await espera(600);
  await ed(() => { window.editorPro.estado.irPara(3.75); });
  await espera(300);
  await clicar('#btn-play');
  await espera(4400);
  await clicar('#btn-play');
  await espera(300);
});

// ===== CENA 5: mexer direto na prévia =====
await gravar('previa', async () => {
  await ed(() => window.editorPro.estado.irPara(1.8));
  await espera(300);
  // Seleciona o título e clica em cima dele na prévia
  await ed(() => { const e = window.editorPro.estado; e.selecionar(e.projeto.trilhas.find((t) => t.nome === 'Texto').clipes[0].id); });
  await espera(200);
  await clicar('#caixa-selecao');
  await espera(300);
  const caixa = await pagina.locator('#caixa-selecao').boundingBox();
  await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 12 });
  await pagina.mouse.down();
  await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2 + 90, { steps: 25 });
  await pagina.mouse.up();
  await espera(300);
  const esc = await pagina.locator('.alca-escala').boundingBox();
  await pagina.mouse.move(esc.x + 7, esc.y + 7, { steps: 14 });
  await pagina.mouse.down();
  await pagina.mouse.move(esc.x + 40, esc.y + 20, { steps: 20 });
  await pagina.mouse.up();
  await espera(700);
});

// ===== CENA 6: exportar =====
let arquivoFinal = '';
await gravar('exportar', async () => {
  await ed(() => window.editorPro.estado.selecionar(null));
  await clicar('#btn-exportar');
  await espera(400);
  await clicar(pagina.getByRole('button', { name: /Full HD 1080p/ }));
  await clicar(pagina.locator('.modal .btn-principal', { hasText: 'Exportar vídeo' }));
  await pagina.waitForSelector('.modal video', { timeout: 600000 });
  arquivoFinal = await pagina.locator('.modal video').getAttribute('src');
  await espera(1500);
});

// ===== CENA 7: publicar =====
await gravar('publicar', async () => {
  await clicar(pagina.locator('.modal .btn-principal', { hasText: 'Publicar nas redes' }));
  await espera(400);
  await clicar(pagina.locator('.modal textarea'));
  await pagina.keyboard.type('Fim de tarde perfeito. Editei em minutos no Editor PRO', { delay: 28 });
  await clicar(pagina.locator('.modal input[type=text]').first());
  await pagina.keyboard.type('#pordosol #reels #edicao', { delay: 35 });
  await clicar(pagina.locator('.modal .opcao-grande', { hasText: 'Agendar' }));
  await espera(300);
  await clicar(pagina.locator('.modal .btn-principal', { hasText: 'Confirmar publicação' }));
  await espera(1600);
});

// O vídeo que o editor exportou vira o "resultado" mostrado no fim do comercial
const nome = decodeURIComponent(arquivoFinal.split('/').pop());
fs.copyFileSync(path.join(process.env.STORAGE_DIR, 'exportacoes', nome), path.join(AQUI, 'public', 'resultado.mp4'));
console.log('✅ resultado.mp4 copiado');

await navegador.close();
servidor.close();
fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
