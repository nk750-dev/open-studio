// ============================================================
// tests/apis.test.js — APIs reais (YouTube, Instagram, TikTok, Claude, Whisper)
// testadas contra um SIMULADOR local que imita cada serviço e confere cada pedido:
// login OAuth, troca e renovação de token, envio do vídeo, falha parcial, IA e legendas.
// ============================================================
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';

const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), 'editorpro-apis-'));
const FIX = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures');

// ---------- Simulador ----------
const log = [];
const falhar = { tiktok: 0 };
const sim = http.createServer((req, res) => {
  const partes = [];
  req.on('data', (d) => partes.push(d));
  req.on('end', () => {
    const corpo = Buffer.concat(partes);
    const u = new URL(req.url, 'http://x');
    const r = { metodo: req.method, caminho: u.pathname, q: Object.fromEntries(u.searchParams), h: req.headers, bytes: corpo.length, texto: u.pathname.includes('whisper') ? corpo.toString('latin1') : corpo.toString('utf8').slice(0, 4000) };
    log.push(r);
    const json = (o, s = 200, h = {}) => { res.writeHead(s, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(o)); };
    const p = u.pathname;
    // Google
    if (p === '/googleToken/token') {
      const f = new URLSearchParams(r.texto);
      if (f.get('grant_type') === 'refresh_token') return json({ access_token: 'yt-renovado', expires_in: 3600 });
      return json({ access_token: 'yt-token', refresh_token: 'yt-refresh', expires_in: 3600 });
    }
    if (p === '/googleApi/youtube/v3/channels') return json({ items: [{ id: 'UC1', snippet: { title: 'Meu Canal' } }] });
    if (p === '/googleApi/upload/youtube/v3/videos') return json({}, 200, { Location: `http://127.0.0.1:${sim.address().port}/googleApi/upload-sessao/1` });
    if (p === '/googleApi/upload-sessao/1') return json({ id: 'vidYT123' });
    // Instagram (Login do Instagram, sem Página)
    if (p === '/instagramApi/oauth/access_token') return json({ access_token: 'igl-curto', user_id: 999 });
    if (p === '/instagramGraph/access_token') return json({ access_token: 'igl-longo', expires_in: 5184000 });
    if (p === '/instagramGraph/v21.0/me') return json({ user_id: '1784', username: 'meu.perfil' });
    // Meta / Instagram
    if (p === '/graph/v21.0/oauth/access_token') return json({ access_token: r.q.grant_type === 'fb_exchange_token' ? 'ig-longo' : 'ig-curto', expires_in: 5184000 });
    if (p === '/graph/v21.0/me/accounts') return json({ data: [{ name: 'Página', instagram_business_account: { id: '1784', username: 'meu.perfil' } }] });
    if (p === '/graph/v21.0/1784/media') return json({ id: 'CONT1', uri: `http://127.0.0.1:${sim.address().port}/rupload/ig-api-upload/v21.0/CONT1` });
    if (p === '/rupload/ig-api-upload/v21.0/CONT1') return json({ success: true });
    if (p === '/graph/v21.0/CONT1') return json({ status_code: log.filter((x) => x.caminho === p).length >= 2 ? 'FINISHED' : 'IN_PROGRESS' });
    if (p === '/graph/v21.0/1784/media_publish') return json({ id: 'IGPOST9' });
    if (p === '/graph/v21.0/IGPOST9') return json({ permalink: 'https://www.instagram.com/reel/abc/' });
    // TikTok
    if (p === '/tiktokApi/v2/oauth/token/') return json({ access_token: 'tt-token', refresh_token: 'tt-refresh', expires_in: 86400, open_id: 'oid', scope: 'video.upload' });
    if (p === '/tiktokApi/v2/user/info/') return json({ data: { user: { display_name: 'Criador TT' } }, error: { code: 'ok' } });
    if (p.startsWith('/tiktokApi/v2/post/publish/')) {
      if (falhar.tiktok > 0) { falhar.tiktok--; return json({ error: { code: 'spam_risk_too_many_pending_share', message: 'muitos rascunhos pendentes' } }, 403); }
      return json({ data: { publish_id: 'v_pub_1', upload_url: `http://127.0.0.1:${sim.address().port}/tt-upload` }, error: { code: 'ok' } });
    }
    if (p === '/tt-upload') { res.writeHead(201); return res.end(); }
    // Anthropic (Claude)
    if (p === '/v1/messages') {
      return json({
        id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify({ titulo: 'Fim de tarde perfeito', legenda: 'Olha esse pôr do sol 🌅', hashtags: ['pordosol', '#reels'] }) }],
        usage: { input_tokens: 10, output_tokens: 20 },
      });
    }
    // Whisper (Groq)
    if (p === '/whisper/audio/transcriptions') return json({ text: 'olá mundo', words: [{ word: 'olá', start: 0.1, end: 0.5 }, { word: 'mundo', start: 0.6, end: 1.0 }] });
    json({ erro: 'rota não simulada', p }, 404);
  });
});

let servidor;
let base;
let pub;
let contas;
const api = async (caminho, metodo = 'GET', corpo) => {
  const r = await fetch(base + caminho, { method: metodo, redirect: 'manual', headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
  const tipo = r.headers.get('content-type') || '';
  return { status: r.status, dados: tipo.includes('json') ? await r.json() : await r.text(), headers: r.headers };
};

before(async () => {
  sim.listen(0, '127.0.0.1');
  await new Promise((r) => sim.once('listening', r));
  const s = `http://127.0.0.1:${sim.address().port}`;
  Object.assign(process.env, { STORAGE_DIR: PASTA, REDES_SIMULADOR: s, REDES_INTERVALO_MS: '10', ANTHROPIC_BASE_URL: s, TRANSCRICAO_URL: `${s}/whisper` });
  delete process.env.ANTHROPIC_API_KEY;
  const { criarApp } = await import('../backend/server.js');
  pub = await import('../backend/servicos/publicacao.js');
  contas = await import('../backend/servicos/contas.js');
  servidor = criarApp().listen(0, '127.0.0.1');
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
  fs.mkdirSync(path.join(PASTA, 'exportacoes'), { recursive: true });
  fs.copyFileSync(path.join(FIX, 'horizontal.mp4'), path.join(PASTA, 'exportacoes', 'video.mp4'));
});
after(() => { servidor.close(); sim.close(); fs.rmSync(PASTA, { recursive: true, force: true }); });

async function conectar(rede) {
  const ir = await api(`/api/contas/${rede}/conectar`);
  assert.equal(ir.status, 302, `${rede}: deveria mandar para o login`);
  const destino = new URL(ir.headers.get('location'));
  const state = destino.searchParams.get('state');
  const volta = await api(`/api/contas/${rede}/retorno?code=CODIGO&state=${state}`);
  assert.equal(volta.status, 200, `${rede}: ${volta.dados}`);
  assert.match(volta.dados, /Conta conectada/);
  return destino;
}

test('sem app configurado, o login explica o que fazer', async () => {
  const r = await api('/api/contas/youtube/conectar');
  assert.equal(r.status, 400);
  assert.match(r.dados, /Client ID/);
  assert.equal((await api('/api/contas/rede-falsa/conectar')).status, 400);
});

test('login OAuth das 3 redes, sem expor tokens', async () => {
  for (const rede of ['youtube', 'instagram', 'tiktok']) {
    const r = await api(`/api/contas/${rede}/app`, 'PUT', { clientId: `id-${rede}-123`, clientSecret: `segredo-${rede}-456` });
    assert.equal(r.dados.configurado, true);
  }
  const yt = await conectar('youtube');
  assert.equal(yt.searchParams.get('access_type'), 'offline');
  assert.match(yt.searchParams.get('scope'), /youtube\.upload/);
  assert.equal(yt.searchParams.get('redirect_uri'), `${base}/api/contas/youtube/retorno`);
  // Padrão: Login do Instagram (sem Página do Facebook)
  const igl = await conectar('instagram');
  assert.equal(igl.pathname, '/instagramAuth/oauth/authorize');
  assert.match(igl.searchParams.get('scope'), /instagram_business_content_publish/);
  assert.equal(contas.lerContas().instagram.token, 'igl-longo');
  assert.ok(log.some((x) => x.caminho === '/instagramApi/oauth/access_token' && x.texto.includes('grant_type=authorization_code')));
  // Alternativa: Login do Facebook (conta ligada a uma Página)
  await api('/api/contas/instagram/app', 'PUT', { opcoes: { metodo: 'facebook' } });
  const ig = await conectar('instagram');
  assert.match(ig.searchParams.get('scope'), /instagram_content_publish/);
  const tt = await conectar('tiktok');
  assert.equal(tt.searchParams.get('client_key'), 'id-tiktok-123');

  const { dados } = await api('/api/contas');
  assert.equal(dados.youtube.conta, 'Meu Canal');
  assert.equal(dados.instagram.conta, '@meu.perfil');
  assert.equal(dados.tiktok.conta, 'Criador TT');
  const texto = JSON.stringify(dados);
  for (const segredo of ['yt-token', 'ig-longo', 'tt-token', 'segredo-']) assert.ok(!texto.includes(segredo), `vazou ${segredo}`);
  // o Instagram trocou o token curto pelo de 60 dias
  assert.equal(contas.lerContas().instagram.token, 'ig-longo');
});

test('state inválido é recusado (proteção contra CSRF)', async () => {
  const r = await api('/api/contas/youtube/retorno?code=x&state=forjado');
  assert.equal(r.status, 400);
  assert.match(r.dados, /expirou/);
});

test('token do YouTube vencido é renovado sozinho', async () => {
  const arq = path.join(PASTA, 'contas-redes.json');
  const c = JSON.parse(fs.readFileSync(arq, 'utf8'));
  c.youtube.expiraEm = Date.now() - 1000;
  fs.writeFileSync(arq, JSON.stringify(c));
  const conta = await contas.tokenValido('youtube');
  assert.equal(conta.token, 'yt-renovado');
  assert.ok(log.some((x) => x.caminho === '/googleToken/token' && x.texto.includes('grant_type=refresh_token')));
});

test('TikTok: divisão em pedaços segue as regras (5–64 MB, último leva o resto)', async () => {
  const { pedacosTikTok } = await import('../backend/servicos/redes.js');
  assert.deepEqual(pedacosTikTok(3_000_000), { tamanhoPedaco: 3_000_000, total: 1 });
  const g = pedacosTikTok(200 * 1024 * 1024 + 123);
  assert.equal(g.tamanhoPedaco, 10 * 1024 * 1024);
  assert.equal(g.total, 20);
});

test('postar DIRETO nas 3 redes, com falha parcial e nova tentativa só onde falhou', async () => {
  const tamanho = fs.statSync(path.join(PASTA, 'exportacoes', 'video.mp4')).size;
  falhar.tiktok = 1;
  let r = await api('/api/publicacoes', 'POST', { video: 'video.mp4', plataformas: ['youtube', 'instagram', 'tiktok'], modo: 'direto', legenda: 'Teste real', hashtags: 'teste', titulo: 'Meu título' });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  await pub.verificar();
  let post = (await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id);
  assert.equal(post.estado, 'agendado'); // TikTok falhou: vai tentar de novo
  assert.equal(post.resultados.youtube.link, 'https://youtube.com/shorts/vidYT123');
  assert.equal(post.resultados.instagram.link, 'https://www.instagram.com/reel/abc/');
  assert.match(post.resultados.tiktok.erro, /rascunhos pendentes/);

  // Conferências do que cada "rede" recebeu
  const ytInicio = log.find((x) => x.caminho === '/googleApi/upload/youtube/v3/videos');
  assert.equal(ytInicio.h['x-upload-content-length'], String(tamanho));
  assert.equal(JSON.parse(ytInicio.texto).status.privacyStatus, 'private');
  assert.equal(log.find((x) => x.caminho === '/googleApi/upload-sessao/1').bytes, tamanho);
  const igEnvio = log.find((x) => x.caminho === '/rupload/ig-api-upload/v21.0/CONT1');
  assert.equal(igEnvio.bytes, tamanho);
  assert.equal(igEnvio.h.file_size, String(tamanho));
  assert.match(log.find((x) => x.caminho === '/graph/v21.0/1784/media').q.caption, /Teste real\n\n#teste/);

  // Nova tentativa: só o TikTok é enviado de novo
  const uploadsYT = log.filter((x) => x.caminho === '/googleApi/upload-sessao/1').length;
  await api(`/api/publicacoes/${r.dados.id}/tentar`, 'POST');
  await pub.verificar();
  post = (await api('/api/publicacoes')).dados.posts.find((p) => p.id === r.dados.id);
  assert.equal(post.estado, 'publicado');
  assert.equal(log.filter((x) => x.caminho === '/googleApi/upload-sessao/1').length, uploadsYT);
  const init = log.filter((x) => x.caminho.startsWith('/tiktokApi/v2/post/publish/inbox/')).at(-1);
  assert.equal(JSON.parse(init.texto).source_info.video_size, tamanho);
  const tt = log.find((x) => x.caminho === '/tt-upload');
  assert.equal(tt.h['content-range'], `bytes 0-${tamanho - 1}/${tamanho}`);
  assert.equal(tt.bytes, tamanho);

  // Kwai não tem API: modo direto recusa com mensagem clara
  r = await api('/api/publicacoes', 'POST', { video: 'video.mp4', plataformas: ['kwai'], modo: 'direto', legenda: 'x' });
  assert.equal(r.status, 400);
  assert.match(r.dados.erro, /conecte Kwai/);
});

test('IA (Claude): escreve título, legenda e hashtags com o modelo e o formato certos', async () => {
  fs.mkdirSync(path.join(PASTA, 'projetos'), { recursive: true });
  const { projetoNovo, clipeTexto } = await import('../shared/modelo.js');
  const p = projetoNovo('IA');
  p.trilhas.find((t) => t.tipo === 'texto').clipes.push(clipeTexto({ texto: 'FIM DE TARDE', inicio: 0 }), clipeTexto({ texto: 'FIM DE TARDE', inicio: 1 }));
  await api(`/api/projetos/${p.id}`, 'PUT', p);
  assert.match((await api('/api/ia/post', 'POST', { descricao: '' })).dados.erro, /Conte em uma frase/);
  // chave salva pelo painel
  await api('/api/ia/config', 'PUT', { chave: `sk-ant-${'x'.repeat(30)}` });
  const r = await api('/api/ia/post', 'POST', { projetoId: p.id, descricao: 'Pôr do sol na praia', plataformas: ['tiktok'] });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  assert.deepEqual(r.dados, { titulo: 'Fim de tarde perfeito', legenda: 'Olha esse pôr do sol 🌅', hashtags: ['#pordosol', '#reels'] });
  const pedido = JSON.parse(log.filter((x) => x.caminho === '/v1/messages').at(-1).texto);
  assert.equal(pedido.model, 'claude-opus-5-6');
  assert.equal(pedido.output_config.format.type, 'json_schema');
  assert.equal(pedido.fallbacks, 'default');
  assert.match(pedido.messages[0].content, /FIM DE TARDE/);
  assert.equal((pedido.messages[0].content.match(/FIM DE TARDE/g) || []).length, 1); // sem repetir
  assert.equal((await api('/api/ia/config')).dados.final, 'xxxx');
});

test('legendas automáticas (Whisper): envia o áudio e devolve as palavras no tempo do arquivo', async () => {
  await api('/api/config', 'PUT', { provedor: 'groq', chave: `gsk_${'a'.repeat(40)}` });
  const form = new FormData();
  form.append('arquivos', new Blob([fs.readFileSync(path.join(FIX, 'horizontal.mp4'))]), 'fala.mp4');
  const m = (await (await fetch(base + '/api/midias', { method: 'POST', body: form })).json()).midias[0];
  const t = await api(`/api/midias/${m.id}/transcrever`, 'POST', { inicio: 2, fim: 5, idioma: 'pt' });
  let resultado;
  for (let i = 0; i < 100 && !resultado; i++) {
    const s = (await api(`/api/tarefas/${t.dados.id}`)).dados;
    if (s.estado === 'erro') throw new Error(s.erro);
    if (s.estado === 'pronta') resultado = s.resultado;
    else await new Promise((ok) => setTimeout(ok, 100));
  }
  assert.deepEqual(resultado.map((w) => w.texto), ['olá', 'mundo']);
  assert.ok(Math.abs(resultado[0].inicio - 2.1) < 1e-9); // +2 s de deslocamento (o trecho começa em 2 s)
  const envio = log.find((x) => x.caminho === '/whisper/audio/transcriptions');
  assert.equal(envio.h.authorization, `Bearer gsk_${'a'.repeat(40)}`);
  assert.match(envio.texto, /whisper-large-v3-turbo/);
  assert.match(envio.texto, /timestamp_granularities\[\]/);
});
