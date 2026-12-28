// ============================================================
// marketing/capturar-plataforma.mjs — Grava a PLATAFORMA inteira sendo usada (v2)
// ------------------------------------------------------------
// Página inicial 3D, Painel, várias contas, Limpeza em massa, Versões 3D e
// Baixar do Instagram. Cada página é mostrada INTEIRA, rolando de cima a baixo.
// Tudo roda com dados de demonstração num armazenamento temporário: nada do
// seu editor é tocado. O Instagram e o Open Studio são simulados localmente
// (nenhuma conta real é usada).
// Uso:  node capturar-plataforma.mjs   (depois: npm run plataforma)
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DEMOS = path.join(AQUI, 'public', 'demos');
const CENAS = path.join(AQUI, 'public', 'cenas');
fs.mkdirSync(CENAS, { recursive: true });
const STORAGE = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-plataforma-'));
const SIM = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-sim-'));
// SO=p-versoes,p-instagram  → regrava só essas cenas
const SO = process.env.SO ? process.env.SO.split(',') : null;
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);

// ---------- 1) Simulador: Instagram (API oficial) + Open Studio ----------
// Capas dos posts: quadros dos vídeos de demonstração
const capas = [];
for (const [demo, tempos] of [['Bokeh', [0.5, 2, 3.5, 5]], ['PorDoSol', [0.5, 2.5, 4.5, 6.5]], ['Aurora', [1, 3.5]]]) {
  for (const t of tempos) {
    const arq = path.join(SIM, `capa-${capas.length}.jpg`);
    ff(['-ss', String(t), '-i', path.join(DEMOS, `${demo}.mp4`), '-frames:v', '1', '-vf', 'scale=480:600:force_original_aspect_ratio=increase,crop=480:600', '-q:v', '3', arq]);
    capas.push(arq);
  }
}
const diaLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sim = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const base = `http://127.0.0.1:${sim.address().port}`;
  const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  // Open Studio (números do Painel)
  if (p === '/os/api/dashboard') {
    return json({ paginas: 3, midias: 14, agendados: 3, erros: 0, publicados: 21, cliques: 1284,
      proximos: [{ dataHora: new Date(Date.now() + 864e5).toISOString(), video: 'Corte: 3 erros de iniciante', pagina: 'Cortes Diários', rede: 'tiktok' }],
      logs: [{ quando: new Date(Date.now() - 36e5).toISOString(), mensagem: '"Bastidores da edição" publicado em Cortes Diários' }] });
  }
  if (p === '/os/api/metricas') {
    const dias = [...Array(14)].map((_, i) => diaLocal(Date.now() - (13 - i) * 864e5));
    return json({ dias: dias.map((d, i) => ({ dia: d, posts: [1, 0, 2, 1, 1, 2, 0, 2, 3, 1, 2, 2, 3, 2][i], cliques: [40, 52, 61, 58, 77, 80, 72, 95, 110, 98, 121, 134, 140, 146][i] })),
      paginas: [{ nome: 'Cortes Diários', rede: 'tiktok', posts: 12 }, { nome: 'Studio Reels', rede: 'instagram', posts: 9 }], totais: { posts: 21, cliques: 1284 } });
  }
  // Instagram: lista e detalhes dos posts do próprio perfil
  const tipos = ['REELS', 'CAROUSEL_ALBUM', 'REELS', 'IMAGE', 'REELS', 'REELS', 'CAROUSEL_ALBUM', 'IMAGE', 'REELS', 'REELS'];
  const post = (i) => ({
    id: String(500 + i), media_type: tipos[i] === 'REELS' ? 'VIDEO' : tipos[i], media_product_type: tipos[i] === 'REELS' ? 'REELS' : 'FEED',
    thumbnail_url: `${base}/cdn/capa-${i}.jpg`, media_url: tipos[i] === 'IMAGE' ? `${base}/cdn/capa-${i}.jpg` : `${base}/cdn/video.mp4`,
    permalink: `https://instagram.com/p/${500 + i}`, timestamp: new Date(Date.now() - i * 2.5 * 864e5).toISOString(), like_count: [1840, 932, 4210, 611, 2380, 1504, 877, 402, 3120, 1999][i], caption: `Post ${i + 1}`,
    children: tipos[i] === 'CAROUSEL_ALBUM' ? { data: [{ media_type: 'IMAGE', media_url: `${base}/cdn/capa-${i}.jpg` }, { media_type: 'VIDEO', media_url: `${base}/cdn/video.mp4` }] } : undefined,
  });
  if (/\/111\/media$/.test(p)) return json({ data: tipos.map((_, i) => post(i)), paging: {} });
  const m = p.match(/\/(5\d\d)$/);
  if (m) return json(post(Number(m[1]) - 500));
  if (p.startsWith('/cdn/capa-')) { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(fs.readFileSync(path.join(SIM, path.basename(p)))); }
  if (p === '/cdn/video.mp4') { res.writeHead(200, { 'Content-Type': 'video/mp4' }); return res.end(fs.readFileSync(path.join(DEMOS, 'Bokeh.mp4'))); }
  res.writeHead(404); res.end('{}');
});
await new Promise((r) => sim.listen(0, '127.0.0.1', r));
process.env.REDES_SIMULADOR = `http://127.0.0.1:${sim.address().port}`;
process.env.OPEN_STUDIO_URL = `http://127.0.0.1:${sim.address().port}/os`;
process.env.STORAGE_DIR = STORAGE;

// ---------- 2) Dados de demonstração ----------
const exp = path.join(STORAGE, 'exportacoes');
fs.mkdirSync(exp, { recursive: true });
// Vídeos "de celular" (com GPS, modelo do aparelho e data) para a limpeza mostrar algo real
const celular = ['-metadata', 'location=+23.5505-046.6333/', '-metadata', 'com.apple.quicktime.make=Apple', '-metadata', 'com.apple.quicktime.model=iPhone 15 Pro',
  '-metadata', 'creation_time=2026-12-20T18:42:00Z', '-metadata', 'artist=Studio', '-movflags', 'use_metadata_tags'];
for (const [demo, nome, dias] of [['PorDoSol', 'por-do-sol-na-praia.mp4', 0], ['Bokeh', 'bastidores-da-edicao.mp4', 1.2], ['Aurora', 'timelapse-aurora.mp4', 3]]) {
  const arq = path.join(exp, nome);
  ff(['-i', path.join(DEMOS, `${demo}.mp4`), '-c', 'copy', ...celular, arq]);
  const t = new Date(Date.now() - dias * 864e5);
  fs.utimesSync(arq, t, t);
}
fs.writeFileSync(path.join(STORAGE, 'contas-redes.json'), JSON.stringify({ lista: [
  { id: 'instagram-111', rede: 'instagram', metodo: 'instagram', nome: '@studio.reels', igUserId: '111', token: 'demo', expiraEm: Date.now() + 50 * 864e5 },
  { id: 'instagram-222', rede: 'instagram', metodo: 'instagram', nome: '@cortes.diarios', igUserId: '222', token: 'demo', expiraEm: Date.now() + 50 * 864e5 },
  { id: 'youtube-UC1', rede: 'youtube', nome: 'Studio Shorts', token: 'demo', expiraEm: Date.now() + 864e5 },
  { id: 'tiktok-a', rede: 'tiktok', nome: '@studio.tt', token: 'demo', expiraEm: Date.now() + 864e5 },
] }));
// Histórico de posts (para os gráficos do Painel terem vida)
const contas = [['instagram-111', 'instagram', '@studio.reels'], ['instagram-222', 'instagram', '@cortes.diarios'], ['youtube-UC1', 'youtube', 'Studio Shorts'], ['tiktok-a', 'tiktok', '@studio.tt']];
const quando = (n, h = 18) => { const d = new Date(Date.now() - n * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const posts = [];
for (let n = 13; n >= 0; n--) {
  const resultados = {};
  contas.forEach(([id, rede, nome], k) => { if ((n + k * 2) % 5 !== 0 || n < 3) resultados[id] = { ok: true, rede, nome, em: quando(n, 11 + k), link: 'https://x' }; });
  posts.push({ id: `p${n}`, video: 'v.mp4', legenda: `Vídeo do dia ${14 - n}`, hashtags: [], titulo: ['Bastidores da edição', 'Pôr do sol em 15 s', 'Timelapse da aurora', '3 cortes que prendem'][n % 4],
    plataformas: ['instagram', 'youtube', 'tiktok'], contas: contas.map((c) => c[0]), quando: quando(n), modo: 'direto', estado: 'publicado', resultados,
    resultado: `${Object.keys(resultados).length} de 4 contas publicadas`, criadoEm: quando(n, 10), publicadoEm: quando(n) });
}
posts.push({ id: 'pf', video: 'v.mp4', legenda: 'Bastidores', hashtags: [], titulo: 'Bastidores (parte 2)', plataformas: ['instagram', 'tiktok'], contas: ['instagram-111', 'tiktok-a'], quando: quando(-1, 19), modo: 'direto', estado: 'agendado', criadoEm: quando(0, 9) });
fs.writeFileSync(path.join(STORAGE, 'publicacoes.json'), JSON.stringify(posts));

// ---------- 3) Uma Versão 3D DE VERDADE (para o celular do final) ----------
const limpeza = await import('../backend/servicos/limpeza.js');
if (!(SO && fs.existsSync(path.join(AQUI, 'public', 'versao3d.mp4')))) {
console.log('🎬 Gerando a versão 3D real (pode levar ~1 min)…');
const v3d = await limpeza.gerarVersoes({ fonte: 'export:bastidores-da-edicao.mp4', quantidade: 1, modo: 'manual', qualidade: 'maxima',
  opcoes: { estilo: 'cartao3d', look: 'vivo', acabamento: { brilho: true, vinheta: true, nitidez: true, flash: true } } });
fs.copyFileSync(path.join(exp, v3d.versoes[0].arquivo), path.join(AQUI, 'public', 'versao3d.mp4'));
fs.rmSync(path.join(exp, v3d.versoes[0].arquivo));
}

// ---------- 4) Navegador + gravação ----------
const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { criarApp } = await import('../backend/server.js');
const servidor = criarApp().listen(0, '127.0.0.1');
await new Promise((r) => servidor.once('listening', r));
const base = `http://127.0.0.1:${servidor.address().port}`;

const CURSOR = () => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#fff" stroke="#14161b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
    document.body.append(c);
    addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 3}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const o = document.createElement('div');
      Object.assign(o.style, { position: 'fixed', left: `${e.clientX - 22}px`, top: `${e.clientY - 22}px`, width: '44px', height: '44px', borderRadius: '50%', border: '3px solid #ff8a3d', zIndex: 99998, pointerEvents: 'none', transition: 'transform .45s ease-out, opacity .45s ease-out' });
      document.body.append(o);
      requestAnimationFrame(() => { o.style.transform = 'scale(1.8)'; o.style.opacity = '0'; });
      setTimeout(() => o.remove(), 500);
    }, true);
  });
};
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await pagina.addInitScript(CURSOR);
const espera = (ms) => pagina.waitForTimeout(ms);
const cdp = await pagina.context().newCDPSession(pagina);

async function gravar(nome, acoes) {
  if (SO && !SO.includes(nome)) return;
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
  const lista = quadros.map((q, i) => `file '${q.arq}'\nduration ${Math.max(0.001, (quadros[i + 1]?.t ?? fim) - q.t).toFixed(4)}`);
  lista.push(`file '${quadros.at(-1).arq}'`);
  fs.writeFileSync(path.join(pasta, 'lista.txt'), lista.join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(pasta, 'lista.txt'), '-vf', 'fps=30,scale=2560:1600:flags=lanczos,format=yuv420p',
    '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', path.join(CENAS, `${nome}.mp4`)]);
  fs.rmSync(pasta, { recursive: true, force: true });
  console.log(`🎥 ${nome}: ${(fim - inicio).toFixed(1)} s, ${quadros.length} quadros`);
}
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
  await espera(300);
}
// Rola a página INTEIRA (de onde está até o fim) de forma suave, em "ms" milissegundos
async function rolarTudo(ms, ate = 'fim') {
  await pagina.evaluate(async ([dur, destino]) => {
    const el = document.scrollingElement;
    document.documentElement.style.scrollBehavior = 'auto';
    const de = el.scrollTop;
    const para = destino === 'fim' ? el.scrollHeight - innerHeight : 0;
    const t0 = performance.now();
    await new Promise((ok) => {
      const passo = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
        el.scrollTop = de + (para - de) * e;
        if (p < 1) requestAnimationFrame(passo); else ok();
      };
      requestAnimationFrame(passo);
    });
  }, [ms, ate]);
}

// ---------- 5) As cenas ----------
await gravar('p-inicio', async () => {
  await pagina.goto(`${base}/`, { waitUntil: 'networkidle' });
  await espera(2500);
  await pagina.mouse.move(640, 420, { steps: 20 });
  await rolarTudo(11000);
  await espera(1200);
});

await gravar('p-painel', async () => {
  await pagina.goto(`${base}/painel`);
  await pagina.waitForFunction(() => window.__painel);
  await espera(1800);
  await ir('#g-posts .coluna:nth-child(20)');
  await espera(900);
  await ir('.fatia');
  await espera(700);
  await pagina.mouse.move(1200, 700, { steps: 15 });
  await rolarTudo(6500);
  await espera(800);
});

await gravar('p-contas', async () => {
  await pagina.goto(`${base}/editor`);
  await pagina.waitForFunction(() => window.editorPro?.estado.projeto);
  await clicar('button[data-aba="prontos"]');
  await pagina.waitForSelector('.pronto-previa');
  await ir('.pronto-previa');
  await espera(900);
  await clicar(pagina.locator('.pronto .btn-principal', { hasText: 'Publicar' }).first());
  await pagina.waitForSelector('.modal textarea');
  await espera(600);
  await clicar(pagina.locator('.modal .chip', { hasText: 'Studio Shorts' }));
  await clicar(pagina.locator('.modal .chip', { hasText: 'Studio Shorts' }));
  await clicar('.modal textarea');
  await pagina.keyboard.type('Bastidores de uma edição em 2 minutos 🎬', { delay: 35 });
  await espera(500);
  await ir(pagina.locator('.modal .opcao-grande', { hasText: 'Direto' }));
  await espera(1200);
});

await gravar('p-limpeza', async () => {
  await pagina.goto(`${base}/painel#/limpeza`);
  await pagina.waitForSelector('[data-aba="metadados"]');
  await clicar('[data-aba="metadados"]');
  await pagina.waitForSelector('.placar');
  await espera(1200);
  await clicar('#marcar-todos');
  await clicar('#limpar-massa');
  await pagina.waitForSelector('.tabela-massa', { timeout: 120000 });
  await espera(600);
  await rolarTudo(3500);
  await ir(pagina.locator('a', { hasText: 'Baixar tudo' }));
  await espera(1200);
});

await gravar('p-versoes', async () => {
  await pagina.goto(`${base}/painel`);
  await pagina.goto(`${base}/painel#/limpeza`);
  await clicar('[data-aba="versoes"]');
  await pagina.waitForSelector('#gerar');
  await clicar('[data-fonte*="bastidores-da-edicao.mp4"]');
  await espera(800);
  await clicar('[data-qtd="3"]');
  for (const i of [0, 1, 2]) { await clicar(`[data-previa="${i}"]`); await espera(1500); }
  await clicar('[data-modo="manual"]');
  await clicar('[data-estilo="cartao3d"]');
  await espera(900);
  await clicar('[data-look="quente"]');
  await clicar('#gancho');
  await pagina.keyboard.type('Ninguém te conta isso…', { delay: 45 });
  await espera(1600);
});

await gravar('p-instagram', async () => {
  await pagina.goto(`${base}/painel#/instagram`);
  await pagina.waitForSelector('.post-ig img');
  await espera(1300);
  for (const i of [0, 2, 4, 5, 8]) await clicar(`.post-ig >> nth=${i}`, { passos: 14 });
  await espera(400);
  await clicar('#ig-baixar');
  await pagina.waitForSelector('.resultado-limpeza', { timeout: 120000 });
  await espera(1500);
  await rolarTudo(3000);
  await espera(800);
});

await navegador.close();
servidor.close();
sim.close();
fs.rmSync(STORAGE, { recursive: true, force: true });
fs.rmSync(SIM, { recursive: true, force: true });
console.log('Pronto! Cenas em public/cenas/p-*.mp4 e a versão 3D em public/versao3d.mp4');
process.exit(0);
