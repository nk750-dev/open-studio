// ============================================================
// servicos/contas.js — Conectar suas contas (login oficial OAuth 2.0)
// ------------------------------------------------------------
// Para cada rede você cria um "app de desenvolvedor" (grátis) e cola aqui
// o Client ID e o Client Secret dele. Depois é só clicar em "Conectar conta":
// a própria rede pede sua permissão e devolve um token para o editor postar.
//   • YouTube   → Google Cloud (YouTube Data API v3)
//   • Instagram → Meta for Developers (Instagram Graph API, conta Profissional)
//   • TikTok    → TikTok for Developers (Content Posting API)
// Tokens e chaves ficam em storage/ (só no seu computador) e NUNCA vão para o navegador.
// Passo a passo: docs/APIS-REAIS.md
// ============================================================
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config.js';

const ARQ_APPS = path.join(config.pastas.storage, 'apps-redes.json');
const ARQ_CONTAS = path.join(config.pastas.storage, 'contas-redes.json');
const VERSAO_GRAPH = 'v21.0';

// Endereços oficiais. Nos testes automáticos, REDES_SIMULADOR troca todos por um simulador local.
const REAIS = {
  googleAuth: 'https://accounts.google.com', googleToken: 'https://oauth2.googleapis.com', googleApi: 'https://www.googleapis.com',
  facebook: 'https://www.facebook.com', graph: 'https://graph.facebook.com', rupload: 'https://rupload.facebook.com',
  instagramAuth: 'https://www.instagram.com', instagramApi: 'https://api.instagram.com', instagramGraph: 'https://graph.instagram.com',
  tiktok: 'https://www.tiktok.com', tiktokApi: 'https://open.tiktokapis.com',
};
export function url(chave) {
  const sim = process.env.REDES_SIMULADOR;
  return sim ? `${sim.replace(/\/$/, '')}/${chave}` : REAIS[chave];
}
export const graph = () => `${url('graph')}/${VERSAO_GRAPH}`;
// Instagram: 'instagram' = Login do Instagram (sem Página do Facebook, recomendado); 'facebook' = Login do Facebook + Página
export const igBase = (conta) => (conta?.metodo === 'facebook' ? graph() : `${url('instagramGraph')}/${VERSAO_GRAPH}`);

export const REDES = {
  youtube: { nome: 'YouTube', painel: 'https://console.cloud.google.com/apis/credentials' },
  instagram: { nome: 'Instagram', painel: 'https://developers.facebook.com/apps' },
  tiktok: { nome: 'TikTok', painel: 'https://developers.tiktok.com/apps' },
};

// ---------- arquivos ----------
const ler = (arq) => { try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { return {}; } };
function gravar(arq, dados) {
  fs.writeFileSync(arq + '.tmp', JSON.stringify(dados, null, 2), { mode: 0o600 });
  fs.renameSync(arq + '.tmp', arq);
}
export const lerApps = () => ler(ARQ_APPS);
export const lerContas = () => ler(ARQ_CONTAS);
function salvarConta(rede, dados) { const c = lerContas(); c[rede] = { ...c[rede], ...dados }; gravar(ARQ_CONTAS, c); return c[rede]; }

// Opções de privacidade padrão (o primeiro teste deve ser escondido!)
const PADRAO_OPCOES = { youtube: { privacidade: 'private' }, instagram: { metodo: 'instagram' }, tiktok: { modo: 'rascunho', privacidade: 'SELF_ONLY' } };

/**
 * Salva o app de desenvolvedor de uma rede.
 * clientSecret vazio = mantém o que já estava salvo.
 */
export function salvarApp(rede, { clientId, clientSecret, opcoes } = {}) {
  if (!REDES[rede]) throw new Error('Rede desconhecida.');
  const apps = lerApps();
  const atual = apps[rede] || {};
  const id = String(clientId ?? atual.clientId ?? '').trim();
  const segredo = clientSecret ? String(clientSecret).trim() : atual.clientSecret || '';
  if (id && !/^[\w.\-]{4,200}$/.test(id)) throw new Error('Esse Client ID não parece certo. Copie de novo, sem espaços.');
  if (clientSecret && !/^[\w.\-]{4,300}$/.test(segredo)) throw new Error('Esse Client Secret não parece certo. Copie de novo, sem espaços.');
  const op = { ...PADRAO_OPCOES[rede], ...atual.opcoes };
  if (opcoes && rede === 'youtube' && ['private', 'unlisted', 'public'].includes(opcoes.privacidade)) op.privacidade = opcoes.privacidade;
  if (opcoes && rede === 'instagram' && ['instagram', 'facebook'].includes(opcoes.metodo)) op.metodo = opcoes.metodo;
  if (opcoes && rede === 'tiktok') {
    if (['rascunho', 'direto'].includes(opcoes.modo)) op.modo = opcoes.modo;
    if (['SELF_ONLY', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'PUBLIC_TO_EVERYONE'].includes(opcoes.privacidade)) op.privacidade = opcoes.privacidade;
  }
  apps[rede] = { clientId: id, clientSecret: segredo, opcoes: op };
  gravar(ARQ_APPS, apps);
  return resumo()[rede];
}
export const opcoesDa = (rede) => ({ ...PADRAO_OPCOES[rede], ...lerApps()[rede]?.opcoes });

export function desconectar(rede) { if (!REDES[rede]) return; const c = lerContas(); delete c[rede]; gravar(ARQ_CONTAS, c); }

// Endereço para onde a rede devolve você depois do login (cadastre ESTE endereço no app da rede)
export function enderecoRetorno(rede, base) { return `${base.replace(/\/$/, '')}/api/contas/${rede}/retorno`; }

// O que o navegador pode ver (sem tokens nem segredos)
export function resumo() {
  const apps = lerApps();
  const contas = lerContas();
  return Object.fromEntries(Object.entries(REDES).map(([rede, r]) => [rede, {
    nome: r.nome, painel: r.painel,
    configurado: Boolean(apps[rede]?.clientId && apps[rede]?.clientSecret),
    clientId: apps[rede]?.clientId || '', temSegredo: Boolean(apps[rede]?.clientSecret),
    opcoes: opcoesDa(rede),
    conectado: Boolean(contas[rede]?.token), conta: contas[rede]?.nome || null,
    expiraEm: contas[rede]?.expiraEm || null,
  }]));
}
export const conectada = (rede) => Boolean(lerContas()[rede]?.token);

// ---------- 1) Link de login ----------
const estados = new Map(); // state -> { rede, retorno, criado } (proteção contra CSRF)
export function linkDeLogin(rede, base) {
  if (!REDES[rede]) throw new Error('Rede desconhecida.');
  const app = lerApps()[rede];
  if (!app?.clientId || !app?.clientSecret) throw new Error(`Primeiro cole o Client ID e o Client Secret do app do ${REDES[rede].nome}.`);
  const state = crypto.randomBytes(16).toString('hex');
  const retorno = enderecoRetorno(rede, base);
  estados.set(state, { rede, retorno, criado: Date.now() });
  for (const [k, v] of estados) if (Date.now() - v.criado > 15 * 60000) estados.delete(k);
  const p = new URLSearchParams();
  if (rede === 'youtube') {
    Object.entries({ client_id: app.clientId, redirect_uri: retorno, response_type: 'code', access_type: 'offline', prompt: 'consent', state,
      scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly' }).forEach(([k, v]) => p.set(k, v));
    return `${url('googleAuth')}/o/oauth2/v2/auth?${p}`;
  }
  if (rede === 'instagram' && opcoesDa('instagram').metodo === 'instagram') {
    Object.entries({ client_id: app.clientId, redirect_uri: retorno, response_type: 'code', state,
      scope: 'instagram_business_basic,instagram_business_content_publish' }).forEach(([k, v]) => p.set(k, v));
    return `${url('instagramAuth')}/oauth/authorize?${p}`;
  }
  if (rede === 'instagram') {
    Object.entries({ client_id: app.clientId, redirect_uri: retorno, response_type: 'code', state,
      scope: 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,business_management' }).forEach(([k, v]) => p.set(k, v));
    return `${url('facebook')}/${VERSAO_GRAPH}/dialog/oauth?${p}`;
  }
  Object.entries({ client_key: app.clientId, redirect_uri: retorno, response_type: 'code', state, scope: 'user.info.basic,video.upload,video.publish' }).forEach(([k, v]) => p.set(k, v));
  return `${url('tiktok')}/v2/auth/authorize/?${p}`;
}

// Pedido HTTP com mensagem de erro humana
export async function pedir(endereco, op = {}, rede = '') {
  const { sinal, limiteMs, ...resto } = op;
  const tempo = AbortSignal.timeout(limiteMs || 120000);
  let resp;
  try { resp = await fetch(endereco, { ...resto, signal: sinal ? AbortSignal.any([sinal, tempo]) : tempo }); } catch (e) {
    if (sinal?.aborted) throw new Error('Cancelado.');
    throw new Error(`Não consegui falar com o ${rede || 'servidor da rede'} (${e.cause?.code || e.name}). Confira a internet.`);
  }
  const texto = await resp.text();
  let dados = {};
  try { dados = texto ? JSON.parse(texto) : {}; } catch { dados = { bruto: texto.slice(0, 300) }; }
  if (!resp.ok || (rede === 'TikTok' && dados.error?.code && dados.error.code !== 'ok')) {
    const msg = dados.error?.message || dados.error_description || dados.error?.code || dados.message || dados.bruto || `erro ${resp.status}`;
    const e = new Error(`${rede || 'A rede'} respondeu: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
    e.status = resp.status;
    throw e;
  }
  return { dados, resp };
}
const formulario = (obj) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(obj).toString() });

// ---------- 2) Volta do login: troca o "code" pelo token ----------
export async function concluirLogin(rede, { code, state, error, error_description: desc }) {
  if (!REDES[rede]) throw new Error('Rede desconhecida.');
  if (error) throw new Error(`Você não autorizou (ou a rede recusou): ${desc || error}`);
  const st = estados.get(state);
  if (!st || st.rede !== rede) throw new Error('Esse link de login expirou. Clique em "Conectar conta" de novo.');
  estados.delete(state);
  const app = lerApps()[rede];
  const agora = Date.now();

  if (rede === 'youtube') {
    const { dados: t } = await pedir(`${url('googleToken')}/token`, formulario({ code, client_id: app.clientId, client_secret: app.clientSecret, redirect_uri: st.retorno, grant_type: 'authorization_code' }), 'Google');
    const { dados: canal } = await pedir(`${url('googleApi')}/youtube/v3/channels?part=snippet&mine=true`, { headers: { Authorization: `Bearer ${t.access_token}` } }, 'YouTube');
    const c = canal.items?.[0];
    if (!c) throw new Error('Essa conta Google não tem um canal do YouTube. Crie o canal e conecte de novo.');
    return salvarConta('youtube', { token: t.access_token, refresh: t.refresh_token || lerContas().youtube?.refresh, expiraEm: agora + (t.expires_in || 3600) * 1000, id: c.id, nome: c.snippet?.title });
  }

  if (rede === 'instagram' && opcoesDa('instagram').metodo === 'instagram') {
    // Login do Instagram: troca o code (o Instagram às vezes cola "#_" no fim) → token curto → token de 60 dias
    const { dados: curto } = await pedir(`${url('instagramApi')}/oauth/access_token`, formulario({ client_id: app.clientId, client_secret: app.clientSecret, grant_type: 'authorization_code', redirect_uri: st.retorno, code: String(code).replace(/#_$/, '') }), 'Instagram');
    const q = new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: app.clientSecret, access_token: curto.access_token });
    const { dados: longo } = await pedir(`${url('instagramGraph')}/access_token?${q}`, {}, 'Instagram');
    const { dados: eu } = await pedir(`${url('instagramGraph')}/${VERSAO_GRAPH}/me?fields=user_id,username&access_token=${encodeURIComponent(longo.access_token)}`, {}, 'Instagram');
    return salvarConta('instagram', { metodo: 'instagram', token: longo.access_token, expiraEm: agora + (longo.expires_in || 5184000) * 1000, igUserId: String(eu.user_id || curto.user_id), nome: `@${eu.username}` });
  }
  if (rede === 'instagram') {
    const q = new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, redirect_uri: st.retorno, code });
    const { dados: curto } = await pedir(`${graph()}/oauth/access_token?${q}`, {}, 'Meta');
    const longo = await trocarTokenLongoMeta(app, curto.access_token);
    const { dados: paginas } = await pedir(`${graph()}/me/accounts?fields=name,instagram_business_account{id,username}&access_token=${encodeURIComponent(longo.access_token)}`, {}, 'Meta');
    const pg = (paginas.data || []).find((p) => p.instagram_business_account);
    if (!pg) throw new Error('Não achei uma conta Instagram Profissional ligada às suas Páginas do Facebook. Veja o passo 2 do guia (docs/APIS-REAIS.md).');
    return salvarConta('instagram', { metodo: 'facebook', token: longo.access_token, expiraEm: agora + (longo.expires_in || 5184000) * 1000, igUserId: pg.instagram_business_account.id, nome: `@${pg.instagram_business_account.username}` });
  }

  const { dados: t } = await pedir(`${url('tiktokApi')}/v2/oauth/token/`, formulario({ client_key: app.clientId, client_secret: app.clientSecret, code, grant_type: 'authorization_code', redirect_uri: st.retorno }), 'TikTok');
  let nome = 'conta TikTok';
  try {
    const { dados: u } = await pedir(`${url('tiktokApi')}/v2/user/info/?fields=display_name`, { headers: { Authorization: `Bearer ${t.access_token}` } }, 'TikTok');
    nome = u.data?.user?.display_name || nome;
  } catch { /* o nome é só enfeite */ }
  return salvarConta('tiktok', { token: t.access_token, refresh: t.refresh_token, expiraEm: agora + (t.expires_in || 86400) * 1000, openId: t.open_id, nome, escopos: t.scope });
}

async function trocarTokenLongoMeta(app, token) {
  const q = new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: app.clientId, client_secret: app.clientSecret, fb_exchange_token: token });
  const { dados } = await pedir(`${graph()}/oauth/access_token?${q}`, {}, 'Meta');
  return dados;
}

// ---------- 3) Token sempre válido (renova sozinho quando vai vencer) ----------
export async function tokenValido(rede) {
  const conta = lerContas()[rede];
  if (!conta?.token) throw new Error(`Conecte sua conta do ${REDES[rede].nome} em Configurações → Contas das redes.`);
  const app = lerApps()[rede];
  const margem = rede === 'instagram' ? 7 * 86400000 : 5 * 60000;
  if (!conta.expiraEm || conta.expiraEm - Date.now() > margem) return conta;
  const agora = Date.now();
  if (rede === 'youtube') {
    if (!conta.refresh) throw new Error('O acesso ao YouTube venceu. Conecte a conta de novo.');
    const { dados: t } = await pedir(`${url('googleToken')}/token`, formulario({ client_id: app.clientId, client_secret: app.clientSecret, refresh_token: conta.refresh, grant_type: 'refresh_token' }), 'Google');
    return salvarConta('youtube', { token: t.access_token, expiraEm: agora + (t.expires_in || 3600) * 1000 });
  }
  if (rede === 'tiktok') {
    const { dados: t } = await pedir(`${url('tiktokApi')}/v2/oauth/token/`, formulario({ client_key: app.clientId, client_secret: app.clientSecret, refresh_token: conta.refresh, grant_type: 'refresh_token' }), 'TikTok');
    return salvarConta('tiktok', { token: t.access_token, refresh: t.refresh_token || conta.refresh, expiraEm: agora + (t.expires_in || 86400) * 1000 });
  }
  // Instagram: token de 60 dias; perto de vencer, troca por outro de 60 dias
  if (conta.expiraEm < agora) throw new Error('O acesso ao Instagram venceu (60 dias). Conecte a conta de novo.');
  if (conta.metodo !== 'facebook') {
    const { dados } = await pedir(`${url('instagramGraph')}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(conta.token)}`, {}, 'Instagram');
    return salvarConta('instagram', { token: dados.access_token, expiraEm: agora + (dados.expires_in || 5184000) * 1000 });
  }
  const longo = await trocarTokenLongoMeta(app, conta.token);
  return salvarConta('instagram', { token: longo.access_token, expiraEm: agora + (longo.expires_in || 5184000) * 1000 });
}
