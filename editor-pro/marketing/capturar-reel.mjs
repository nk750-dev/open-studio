import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DEMOS = path.join(AQUI, 'public', 'demos');
const SAIDA = path.join(AQUI, 'public', 'reel');
fs.mkdirSync(SAIDA, { recursive: true });
const SO = process.env.SO?.split(',');
const CASA = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reel-')));
const PASTA = path.join(CASA, 'Videos da semana');
fs.mkdirSync(PASTA);
const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
process.env.HOME = CASA;
process.env.STORAGE_DIR = path.join(CASA, 'storage');
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const META = ['-metadata', 'location=+23.5505-046.6333/', '-metadata', 'com.apple.quicktime.make=Apple', '-metadata', 'com.apple.quicktime.model=iPhone 15 Pro', '-metadata', 'creation_time=2026-12-20T18:42:00Z', '-movflags', 'use_metadata_tags'];
const clipes = [['PorDoSol', 0, 0], ['Bokeh', 0, 0], ['Aurora', 0, 0.5], ['PorDoSol', 60, 1], ['Bokeh', 130, 1], ['Aurora', 80, 0.1], ['PorDoSol', -70, 2], ['Bokeh', -90, 2], ['Aurora', -60, 0.9]];
clipes.forEach(([demo, h, x], i) => ff('-ss', demo === 'Aurora' ? '0' : String(x), '-i', path.join(DEMOS, `${demo}.mp4`), '-f', 'lavfi', '-i', 'sine=f=220:duration=4', '-t', String(3.4 + (i % 3) * 0.3),
  '-vf', `${demo === 'Aurora' ? `crop=ih*9/16:ih:(iw-ih*9/16)*${x}:0,` : ''}scale=540:960,hue=h=${h}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-shortest', ...META, path.join(PASTA, `video ${i + 1}.mp4`)));

const { criarApp } = await import('../backend/server.js');
const { gravarDocumento } = await import('../backend/servicos/banco.js');
const conta = (id, rede, nome) => ({ id, rede, nome, token: 'demo', expiraEm: Date.now() + 50 * 864e5 });
const contas = [conta('instagram-1', 'instagram', '@studio.reels'), conta('instagram-2', 'instagram', '@cortes.diarios'), conta('tiktok-1', 'tiktok', '@studio.tt'), conta('youtube-1', 'youtube', 'Studio Shorts')];
gravarDocumento('contas-redes', { lista: contas });
const dia = (n, h) => { const d = new Date(Date.now() - n * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString(); };
gravarDocumento('publicacoes', [...Array(14)].map((_, i) => {
  const n = 13 - i;
  const resultados = Object.fromEntries(contas.filter((c, k) => (n + k * 2) % 5 || n < 4).map((c, k) => [c.id, { ok: true, rede: c.rede, nome: c.nome, em: dia(n, 11 + k), link: 'https://x' }]));
  return { id: `p${n}`, video: 'v.mp4', legenda: 'Post', hashtags: [], titulo: ['Bastidores', 'Por do sol em 15 s', 'Aurora'][n % 3], plataformas: ['instagram', 'youtube', 'tiktok'], contas: contas.map((c) => c.id), quando: dia(n, 18), modo: 'direto', estado: 'publicado', resultados, resultado: '4 de 4 contas publicadas', criadoEm: dia(n, 10), publicadoEm: dia(n, 18) };
}));
const srv = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://localhost:${srv.address().port}`;

const CURSOR = () => addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.innerHTML = '<svg width="38" height="38" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#fff" stroke="#14161b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, pointerEvents: 'none', transform: 'translate(-100px,-100px)' });
  document.body.append(c);
  addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 3}px)`; }, true);
});
const pagina = async (largura, altura) => {
  const p = await nav.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2 });
  await p.addInitScript(CURSOR);
  return Object.assign(p, { cdp: await p.context().newCDPSession(p), W: largura * 2, H: altura * 2 });
};
async function gravar(p, nome, acoes) {
  if (SO && !SO.includes(nome)) return;
  const pasta = fs.mkdtempSync(path.join(CASA, `${nome}-`));
  const quadros = [];
  const ao = async ({ data, metadata, sessionId }) => {
    const arq = path.join(pasta, `${String(quadros.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(arq, Buffer.from(data, 'base64'));
    quadros.push({ arq, t: metadata.timestamp });
    await p.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  };
  p.cdp.on('Page.screencastFrame', ao);
  await p.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: p.W, maxHeight: p.H });
  await acoes();
  await p.waitForTimeout(400);
  const fim = Date.now() / 1000;
  await p.cdp.send('Page.stopScreencast');
  p.cdp.off('Page.screencastFrame', ao);
  const lista = quadros.map((q, i) => `file '${q.arq}'\nduration ${Math.max(0.001, (quadros[i + 1]?.t ?? fim) - q.t).toFixed(4)}`);
  fs.writeFileSync(path.join(pasta, 'l.txt'), [...lista, `file '${quadros.at(-1).arq}'`].join('\n'));
  ff('-f', 'concat', '-safe', '0', '-i', path.join(pasta, 'l.txt'), '-vf', `fps=30,scale=${p.W}:${p.H},format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-g', '15', path.join(SAIDA, `${nome}.mp4`));
  console.log(`🎥 ${nome}: ${(fim - quadros[0].t).toFixed(1)} s, ${quadros.length} quadros`);
}
const ir = async (p, alvo, passos = 16) => {
  const l = typeof alvo === 'string' ? p.locator(alvo).first() : alvo;
  await l.scrollIntoViewIfNeeded();
  const b = await l.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: passos });
};
const clicar = async (p, alvo, passos) => { await ir(p, alvo, passos); await p.waitForTimeout(70); await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.up(); await p.waitForTimeout(160); };
const rolar = (p, ate, ms) => p.evaluate(([y, dur]) => new Promise((ok) => {
  const el = document.scrollingElement; const de = el.scrollTop; const t0 = performance.now();
  const f = (t) => { const k = Math.min(1, (t - t0) / dur); el.scrollTop = de + (y - de) * (1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(f); else ok(); };
  requestAnimationFrame(f);
}), [ate, ms]);

const cel = await pagina(540, 960);
const api = (rota, corpo) => fetch(base + rota, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {}).then((r) => r.json());

await gravar(cel, 'painel', async () => {
  await cel.goto(`${base}/painel`);
  await cel.waitForFunction(() => window.__painel);
  await cel.waitForTimeout(1100);
  await rolar(cel, 520, 900);
  await cel.waitForTimeout(700);
});

await cel.goto(`${base}/painel#/pasta`);
await cel.click('#do-linux');
await cel.click('.linha-pasta:has-text("Videos da semana")');
await cel.waitForSelector('#abrir-esta:not([disabled])');
await gravar(cel, 'pasta', async () => {
  await clicar(cel, '#abrir-esta');
  await cel.waitForSelector('.video-pasta');
  await cel.waitForTimeout(700);
  await rolar(cel, 640, 900);
  await cel.waitForTimeout(900);
});
await gravar(cel, 'limpar', async () => {
  await rolar(cel, 0, 300);
  await clicar(cel, '[data-acao="limpar"]');
  await clicar(cel, '#p-ir');
  await cel.waitForSelector('.resultado-limpeza');
  await cel.waitForTimeout(1200);
});

const pc = await pagina(1280, 800);
const { projetoId } = await api('/api/pasta/modelo', { pasta: PASTA, arquivo: 'video 1.mp4' });
await pc.goto(`${base}/editor#modelo=${projetoId}`);
await pc.waitForSelector('#btn-aplicar-padrao');
await gravar(pc, 'editor', async () => {
  await pc.waitForTimeout(500);
  await clicar(pc, 'button[data-aba="textos"]');
  await clicar(pc, pc.locator('.modelo-texto').nth(2));
  await pc.evaluate(() => window.editorPro.estado.mudar((p) => {
    const t = p.trilhas.find((x) => x.tipo === 'texto').clipes[0];
    Object.assign(t, { texto: 'Você precisa ver isso', tamanho: 150, y: 0.3, duracao: 3.4 });
    p.barraProgresso = true;
    p.corBarra = '#ff6a2c';
  }));
  await pc.waitForTimeout(500);
  await clicar(pc, '.tl-linha.principal .clipe');
  await pc.getByRole('tab', { name: 'Cor', exact: true }).click().catch(() => {});
  await pc.waitForTimeout(200);
  for (const f of ['vivo', 'noir', 'frio', 'teal']) {
    await pc.evaluate((x) => window.editorPro.estado.mudar((p) => { p.trilhas.find((t) => t.tipo === 'principal').clipes[0].cor.filtro = x; }), f);
    await pc.waitForTimeout(380);
  }
  await pc.keyboard.press('Home');
  await pc.click('#btn-play');
  await pc.waitForTimeout(3300);
});
if (!SO || SO.includes('padrao')) {
  await pc.click('#btn-aplicar-padrao');
  await pc.click('.modal .btn-principal:has-text("Aplicar em 9")');
  await pc.waitForSelector('.padrao-resultado .placar', { timeout: 200000 });
  const prontos = path.join(PASTA, 'no-padrao');
  for (let i = 1; i <= 9; i++) {
    const depois = fs.readdirSync(prontos).find((f) => new RegExp(`^video-${i}\\.mp4$`).test(f));
    ff('-ss', '1.4', '-i', path.join(PASTA, `video ${i}.mp4`), '-frames:v', '1', '-vf', 'scale=540:960', '-q:v', '2', path.join(SAIDA, `antes-${i}.jpg`));
    ff('-ss', '1.4', '-i', path.join(prontos, depois), '-frames:v', '1', '-vf', 'scale=540:960', '-q:v', '2', path.join(SAIDA, `depois-${i}.jpg`));
  }
  fs.copyFileSync(path.join(prontos, 'video-1.mp4'), path.join(SAIDA, 'modelo.mp4'));
  console.log('🎞️ padrão aplicado em 9 vídeos');
}

fs.copyFileSync(path.join(PASTA, 'video 1.mp4'), path.join(CASA, 'storage', 'exportacoes', 'video-da-semana.mp4'));
await cel.goto(`${base}/editor#postar`);
await cel.waitForSelector('.pronto-previa');
await cel.locator('.pronto .btn-principal', { hasText: 'Publicar' }).first().evaluate((b) => b.click());
await cel.waitForSelector('.modal textarea');
for (const c of contas) await cel.locator('.modal .chip', { hasText: c.nome }).click();
await gravar(cel, 'contas', async () => {
  for (const c of contas) await clicar(cel, cel.locator('.modal .chip', { hasText: c.nome }), 9);
  await cel.click('.modal textarea');
  await cel.keyboard.type('Editado e postado do mesmo lugar', { delay: 22 });
  await cel.waitForTimeout(500);
});

await nav.close();
srv.close();
fs.rmSync(CASA, { recursive: true, force: true });
process.exit(0);
