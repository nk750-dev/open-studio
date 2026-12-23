// ============================================================
// scripts/gerar-fluxo-n8n.mjs — Gera o fluxo pronto do n8n
//   node scripts/gerar-fluxo-n8n.mjs   →   automacoes/n8n-editor-pro.json
// ------------------------------------------------------------
// O fluxo recebe o vídeo do Editor PRO e publica pelas APIs OFICIAIS:
//   • YouTube Shorts  → nó YouTube do n8n (login Google pelo próprio n8n)
//   • Instagram Reels → Instagram Graph API, envio "resumable" (não precisa de link público)
//   • TikTok          → Content Posting API (vai para os RASCUNHOS por padrão: você revisa no app)
// As chaves ficam no nó "⚙️ Configurações" (o único que você precisa editar).
// ============================================================
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = path.join(RAIZ, 'automacoes', 'n8n-editor-pro.json');

// ---------- Código dos nós "Code" ----------
const CONFIGURACOES = `// ============================================================
// ⚙️ CONFIGURAÇÕES — o ÚNICO nó que você precisa editar
// Troque os textos entre aspas pelos seus dados. Não apague as aspas.
// ============================================================
const cfg = {
  // A MESMA senha que você colou no Editor PRO (Configurações → Token de segurança).
  // Deixe vazio ('') só para testar.
  token: '',

  // ---------- INSTAGRAM (conta Profissional ligada a uma Página do Facebook) ----------
  ig_user_id: 'COLE_AQUI_O_ID_DA_CONTA_INSTAGRAM',   // números, ex.: 17841400000000000
  ig_token: 'COLE_AQUI_O_TOKEN_DO_INSTAGRAM',         // token de longa duração (60 dias)

  // ---------- TIKTOK (app no TikTok for Developers com Content Posting API) ----------
  tiktok_token: 'COLE_AQUI_O_TOKEN_DO_TIKTOK',        // access_token do usuário (escopo video.upload)
  tiktok_modo: 'rascunho',                            // 'rascunho' (vai para a caixa do app) ou 'direto' (precisa do escopo video.publish)
  tiktok_privacidade: 'SELF_ONLY',                    // no modo direto: SELF_ONLY (só você) até o app ser aprovado pelo TikTok

  // ---------- YOUTUBE ----------
  // O login é feito no próprio nó "YouTube: envia vídeo" (credencial Google do n8n).
  yt_privacidade: 'private',                          // 'private' (teste seguro), 'unlisted' ou 'public'

  // ---------- Endereços das APIs (não mexa) ----------
  graph_url: 'https://graph.facebook.com/v21.0',
  rupload_url: 'https://rupload.facebook.com/ig-api-upload/v21.0',
  tiktok_url: 'https://open.tiktokapis.com',
};

const corpo = $json.body || {};
const cabecalhos = $json.headers || {};
const recebido = String(cabecalhos['x-editor-token'] || '');
let plataformas = [];
try { plataformas = JSON.parse(corpo.plataformas || '[]'); } catch (e) { plataformas = []; }

// rota: 0 = senha errada, 1 = teste de conexão, 2 = publicar
let rota = 2;
if (cfg.token && recebido !== cfg.token) rota = 0;
else if (String(corpo.teste) === 'true') rota = 1;

return {
  json: {
    rota,
    id: corpo.id || '',
    plataformas,
    titulo: String(corpo.titulo || '').slice(0, 100),
    legenda: corpo.legenda || '',
    legenda_completa: corpo.legenda_completa || '',
    video_bytes: Number(corpo.video_bytes || 0),
    video_url: corpo.video_url || '',
    cfg,
  },
  binary: $input.item.binary,
};`;

const SEPARA = `// Um item por rede social (cada um leva o vídeo junto)
const saida = [];
for (const item of $input.all()) {
  for (const plataforma of item.json.plataformas) {
    saida.push({ json: { ...item.json, plataforma }, binary: item.binary });
  }
}
return saida;`;

const JUNTA_IG = `// Junta a resposta do Instagram (id do container) com o vídeo recebido
const original = $('Separa por rede').item;
return { json: { ...original.json, container_id: $json.id }, binary: original.binary };`;

const JUNTA_TT = `// Junta a resposta do TikTok (endereço de envio) com o vídeo recebido
const original = $('Separa por rede').item;
const dados = $json.data || {};
if (!dados.upload_url) throw new Error('TikTok não devolveu o endereço de envio: ' + JSON.stringify($json.error || $json));
return { json: { ...original.json, publish_id: dados.publish_id, upload_url: dados.upload_url }, binary: original.binary };`;

// ---------- Montagem ----------
let x = 0;
const nos = [];
const ligacoes = {};
const no = (nome, type, typeVersion, parameters, pos, extra = {}) => {
  nos.push({ id: `os-${nos.length + 1}`, name: nome, type, typeVersion, position: pos, parameters, ...extra });
  return nome;
};
const liga = (de, para, saida = 0) => {
  ligacoes[de] ??= { main: [] };
  while (ligacoes[de].main.length <= saida) ligacoes[de].main.push([]);
  ligacoes[de].main[saida].push({ node: para, type: 'main', index: 0 });
};
const responder = (nome, codigo, corpo, pos) => no(nome, 'n8n-nodes-base.respondToWebhook', 1.1, {
  respondWith: 'json', responseBody: corpo, options: { responseCode: codigo },
}, pos);
const http = (nome, p, pos) => no(nome, 'n8n-nodes-base.httpRequest', 4.2, { ...p, options: {} }, pos);
const codigo = (nome, js, pos, modo = 'runOnceForEachItem') => no(nome, 'n8n-nodes-base.code', 2, { mode: modo, jsCode: js }, pos);
const nota = (texto, pos, w, h) => nos.push({ id: `os-nota-${nos.length}`, name: `Nota ${nos.length}`, type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: pos, parameters: { content: texto, width: w, height: h } });

nota('## 🎬 Editor PRO → Redes sociais\nRecebe o vídeo do editor e publica pelas **APIs oficiais**.\n\n1. Edite o nó **⚙️ Configurações**\n2. No nó **YouTube**, escolha sua credencial Google\n3. Ative o fluxo (canto de cima)\n4. Copie a *Production URL* do Webhook e cole no Editor PRO', [-80, -360], 420, 260);

no('Recebe do Editor PRO', 'n8n-nodes-base.webhook', 2.1, {
  httpMethod: 'POST', path: 'editor-pro', responseMode: 'responseNode', options: {},
}, [0, 0], { webhookId: 'b7f3c6f0-5d1e-4c39-9a1b-0e6d7c2a4f11' });
codigo('⚙️ Configurações', CONFIGURACOES, [240, 0]);
liga('Recebe do Editor PRO', '⚙️ Configurações');
no('O que fazer?', 'n8n-nodes-base.switch', 3.2, { mode: 'expression', numberOutputs: 3, output: '={{ $json.rota }}' }, [480, 0]);
liga('⚙️ Configurações', 'O que fazer?');
responder('Senha errada', 401, '={{ JSON.stringify({ ok: false, erro: "Token de segurança não confere" }) }}', [720, -200]);
responder('Teste OK', 200, '={{ JSON.stringify({ ok: true, mensagem: "Conexão com o n8n funcionando!" }) }}', [720, 0]);
responder('Recebido', 202, '={{ JSON.stringify({ ok: true, recebido: $json.plataformas }) }}', [720, 200]);
liga('O que fazer?', 'Senha errada', 0);
liga('O que fazer?', 'Teste OK', 1);
liga('O que fazer?', 'Recebido', 2);
codigo('Separa por rede', SEPARA, [960, 200], 'runOnceForAllItems');
liga('Recebido', 'Separa por rede');
no('Qual rede?', 'n8n-nodes-base.switch', 3.2, {
  mode: 'expression', numberOutputs: 4, output: "={{ ['youtube', 'instagram', 'tiktok'].includes($json.plataforma) ? ['youtube', 'instagram', 'tiktok'].indexOf($json.plataforma) : 3 }}",
}, [1200, 200]);
liga('Separa por rede', 'Qual rede?');

// ----- YouTube -----
no('YouTube: envia vídeo', 'n8n-nodes-base.youTube', 1, {
  resource: 'video', operation: 'upload', title: "={{ $json.titulo || 'Vídeo' }}", regionCode: 'BR', categoryId: '22', binaryProperty: 'video',
  options: { description: '={{ $json.legenda_completa }}', privacyStatus: '={{ $json.cfg.yt_privacidade }}', selfDeclaredMadeForKids: false },
}, [1460, -120]);
liga('Qual rede?', 'YouTube: envia vídeo', 0);

// ----- Instagram -----
http('Instagram: cria container', {
  method: 'POST', url: '={{ $json.cfg.graph_url }}/{{ $json.cfg.ig_user_id }}/media', sendQuery: true,
  queryParameters: { parameters: [
    { name: 'media_type', value: 'REELS' }, { name: 'upload_type', value: 'resumable' },
    { name: 'caption', value: '={{ $json.legenda_completa }}' }, { name: 'share_to_feed', value: 'true' },
    { name: 'access_token', value: '={{ $json.cfg.ig_token }}' },
  ] },
}, [1460, 120]);
liga('Qual rede?', 'Instagram: cria container', 1);
codigo('Instagram: junta vídeo', JUNTA_IG, [1700, 120]);
liga('Instagram: cria container', 'Instagram: junta vídeo');
http('Instagram: envia vídeo', {
  method: 'POST', url: '={{ $json.cfg.rupload_url }}/{{ $json.container_id }}', sendHeaders: true,
  headerParameters: { parameters: [
    { name: 'Authorization', value: '=OAuth {{ $json.cfg.ig_token }}' }, { name: 'offset', value: '0' },
    { name: 'file_size', value: '={{ $json.video_bytes }}' },
  ] },
  sendBody: true, contentType: 'binaryData', inputDataFieldName: 'video',
}, [1940, 120]);
liga('Instagram: junta vídeo', 'Instagram: envia vídeo');
no('Espera o Instagram processar', 'n8n-nodes-base.wait', 1.1, { resume: 'timeInterval', amount: 40, unit: 'seconds' }, [2180, 120], { webhookId: 'c2a1d9e4-7b53-4f0e-8a66-3d2f1b9c8e21' });
liga('Instagram: envia vídeo', 'Espera o Instagram processar');
const verStatus = (nome, pos) => http(nome, {
  method: 'GET', url: "={{ $('Instagram: junta vídeo').item.json.cfg.graph_url }}/{{ $('Instagram: junta vídeo').item.json.container_id }}", sendQuery: true,
  queryParameters: { parameters: [{ name: 'fields', value: 'status_code' }, { name: 'access_token', value: "={{ $('Instagram: junta vídeo').item.json.cfg.ig_token }}" }] },
}, pos);
verStatus('Instagram: está pronto?', [2420, 120]);
liga('Espera o Instagram processar', 'Instagram: está pronto?');
no('Pronto para publicar?', 'n8n-nodes-base.switch', 3.2, {
  mode: 'expression', numberOutputs: 3, output: "={{ $json.status_code === 'FINISHED' ? 0 : ($json.status_code === 'ERROR' ? 1 : 2) }}",
}, [2660, 120]);
liga('Instagram: está pronto?', 'Pronto para publicar?');
http('Instagram: publica', {
  method: 'POST', url: "={{ $('Instagram: junta vídeo').item.json.cfg.graph_url }}/{{ $('Instagram: junta vídeo').item.json.cfg.ig_user_id }}/media_publish", sendQuery: true,
  queryParameters: { parameters: [
    { name: 'creation_id', value: "={{ $('Instagram: junta vídeo').item.json.container_id }}" },
    { name: 'access_token', value: "={{ $('Instagram: junta vídeo').item.json.cfg.ig_token }}" },
  ] },
}, [2900, 40]);
liga('Pronto para publicar?', 'Instagram: publica', 0);
no('Instagram recusou o vídeo', 'n8n-nodes-base.stopAndError', 1, { errorMessage: 'O Instagram não aceitou o vídeo (status ERROR). Confira formato 9:16, duração (3 s a 15 min) e tamanho.' }, [2900, 200]);
liga('Pronto para publicar?', 'Instagram recusou o vídeo', 1);
no('Espera mais um pouco', 'n8n-nodes-base.wait', 1.1, { resume: 'timeInterval', amount: 60, unit: 'seconds' }, [2900, 360], { webhookId: 'e8b4f2a7-1c6d-4e93-b5a0-7f3c2d1e9a42' });
liga('Pronto para publicar?', 'Espera mais um pouco', 2);
verStatus('Instagram: e agora, pronto?', [3140, 360]);
liga('Espera mais um pouco', 'Instagram: e agora, pronto?');
no('Pronto na segunda vez?', 'n8n-nodes-base.switch', 3.2, {
  mode: 'expression', numberOutputs: 2, output: "={{ $json.status_code === 'FINISHED' ? 0 : 1 }}",
}, [3380, 360]);
liga('Instagram: e agora, pronto?', 'Pronto na segunda vez?');
liga('Pronto na segunda vez?', 'Instagram: publica', 0);
no('Instagram demorou demais', 'n8n-nodes-base.stopAndError', 1, { errorMessage: 'O Instagram ainda está processando o vídeo depois de 100 s. Veja o post no app ou tente de novo pelo editor.' }, [3620, 440]);
liga('Pronto na segunda vez?', 'Instagram demorou demais', 1);

// ----- TikTok -----
http('TikTok: inicia envio', {
  method: 'POST', url: "={{ $json.cfg.tiktok_url }}/v2/post/publish/{{ $json.cfg.tiktok_modo === 'direto' ? '' : 'inbox/' }}video/init/",
  sendHeaders: true, headerParameters: { parameters: [{ name: 'Authorization', value: '=Bearer {{ $json.cfg.tiktok_token }}' }] },
  sendBody: true, specifyBody: 'json',
  jsonBody: "={{ JSON.stringify(Object.assign({ source_info: { source: 'FILE_UPLOAD', video_size: $json.video_bytes, chunk_size: $json.video_bytes, total_chunk_count: 1 } }, $json.cfg.tiktok_modo === 'direto' ? { post_info: { title: $json.legenda_completa.slice(0, 2200), privacy_level: $json.cfg.tiktok_privacidade } } : {})) }}",
}, [1460, 600]);
liga('Qual rede?', 'TikTok: inicia envio', 2);
codigo('TikTok: junta vídeo', JUNTA_TT, [1700, 600]);
liga('TikTok: inicia envio', 'TikTok: junta vídeo');
http('TikTok: envia vídeo', {
  method: 'PUT', url: '={{ $json.upload_url }}', sendHeaders: true,
  headerParameters: { parameters: [
    { name: 'Content-Range', value: '=bytes 0-{{ $json.video_bytes - 1 }}/{{ $json.video_bytes }}' },
    { name: 'Content-Type', value: 'video/mp4' },
  ] },
  sendBody: true, contentType: 'binaryData', inputDataFieldName: 'video',
}, [1940, 600]);
liga('TikTok: junta vídeo', 'TikTok: envia vídeo');

// ----- Outras redes -----
no('Rede sem automação', 'n8n-nodes-base.noOp', 1, {}, [1460, 820]);
liga('Qual rede?', 'Rede sem automação', 3);
void x;

const fluxo = {
  name: 'Editor PRO → TikTok, Instagram e YouTube',
  nodes: nos,
  connections: ligacoes,
  settings: { executionOrder: 'v1' },
  pinData: {},
  active: false,
  meta: { templateCredsSetupCompleted: false },
  tags: [],
};
fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
fs.writeFileSync(SAIDA, JSON.stringify(fluxo, null, 2));
console.log(`Fluxo gerado: ${path.relative(RAIZ, SAIDA)} (${nos.length} nós)`);
