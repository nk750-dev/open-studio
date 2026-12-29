// ============================================================
// servicos/publicacao.js — Postar os vídeos nas redes (manual ou automático)
// ------------------------------------------------------------
// Cada post tem: vídeo pronto, legenda, hashtags, plataformas, horário e MODO.
//
//  • MODO MANUAL (assistido): na hora marcada o post muda para "aguardando você".
//    O editor avisa na tela e abre o assistente: baixar vídeo, copiar legenda,
//    abrir a página de envio da plataforma e marcar como postado. Zero risco.
//
//  • MODO AUTOMÁTICO: na hora marcada o servidor ENVIA o vídeo + legenda para o seu
//    automatizador (n8n ou Make) por um webhook. Ele publica pelas APIs OFICIAIS
//    (YouTube Data API, Instagram Graph API, TikTok Content Posting API).
//    Por que assim? Essas APIs exigem login da sua conta (OAuth) e aprovação de app;
//    o n8n/Make já cuidam disso com segurança e sem você programar nada.
//    Se o envio falhar, tentamos de novo (até 3 vezes, com intervalo crescente).
//
// O post só é publicado porque VOCÊ agendou: nada sai sem sua ordem.
// Dados em storage/publicacoes.json e storage/publicacao-config.json
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { lerDocumento, gravarDocumento } from './banco.js';
import { novoId } from '../../shared/modelo.js';
import { PUBLICADORES } from './redes.js';
import { buscarConta, lerContas } from './contas.js';
const listarContasRede = (rede) => lerContas().filter((c) => c.rede === rede);

const ARQ = path.join(config.pastas.storage, 'publicacoes.json');
const ARQ_CONFIG = path.join(config.pastas.storage, 'publicacao-config.json');

// automatico: true = o fluxo pronto do n8n (automacoes/n8n-editor-pro.json) já publica nessa rede
export const PLATAFORMAS = {
  tiktok: { nome: 'TikTok', limiteLegenda: 2200, envio: 'https://www.tiktok.com/tiktokstudio/upload', automatico: true },
  instagram: { nome: 'Instagram Reels', limiteLegenda: 2200, envio: 'https://www.instagram.com/', automatico: true },
  youtube: { nome: 'YouTube Shorts', limiteLegenda: 5000, envio: 'https://studio.youtube.com/', automatico: true },
  facebook: { nome: 'Facebook Reels', limiteLegenda: 2200, envio: 'https://www.facebook.com/reels/create', automatico: false },
  kwai: { nome: 'Kwai', limiteLegenda: 2000, envio: 'https://www.kwai.com/', automatico: false },
};
const MAX_TENTATIVAS = 3;

// ---------- ARQUIVOS ----------
// Banco SQLite (documentos "publicacoes" e "publicacao-config"; antes eram .json)
const DOC = { [ARQ]: 'publicacoes', [ARQ_CONFIG]: 'publicacao-config' };
const lerJSON = (arq, padrao) => lerDocumento(DOC[arq], padrao);
const gravarJSON = (arq, dados) => gravarDocumento(DOC[arq], dados);
const lerPosts = () => lerJSON(ARQ, []);
const gravarPosts = (lista) => gravarJSON(ARQ, lista);

// ---------- CONFIGURAÇÃO DO AUTOMÁTICO ----------
export function lerConfigPublicacao() {
  return { webhook: '', token: '', urlPublica: '', enviarArquivo: true, ...lerJSON(ARQ_CONFIG, {}) };
}
// Para o navegador: nunca devolve o token inteiro
export function configPublicacaoPublica() {
  const c = lerConfigPublicacao();
  return { webhook: c.webhook, temToken: Boolean(c.token), urlPublica: c.urlPublica, enviarArquivo: c.enviarArquivo, automaticoPronto: Boolean(c.webhook) };
}
export function salvarConfigPublicacao({ webhook = '', token, urlPublica = '', enviarArquivo = true }) {
  const atual = lerConfigPublicacao();
  const w = String(webhook).trim();
  const u = String(urlPublica).trim().replace(/\/+$/, '');
  if (w && !/^https?:\/\/[^\s]+$/i.test(w)) throw new Error('O endereço do webhook precisa começar com http:// ou https://');
  if (u && !/^https?:\/\/[^\s]+$/i.test(u)) throw new Error('A URL pública precisa começar com http:// ou https://');
  const novo = {
    webhook: w, urlPublica: u, enviarArquivo: Boolean(enviarArquivo),
    token: token === undefined ? atual.token : String(token).trim().slice(0, 200), // undefined = mantém o atual
  };
  gravarJSON(ARQ_CONFIG, novo);
  return configPublicacaoPublica();
}

// ---------- POSTS ----------
export const listarPosts = () => lerPosts().sort((a, b) => a.quando.localeCompare(b.quando));

/**
 * Cria um post (agendado ou para agora).
 * @param dados { video, legenda, hashtags, titulo, plataformas[], quando (ISO ou vazio = agora), modo }
 */
export function criarPost(dados) {
  const video = path.basename(String(dados.video || ''));
  if (!video || !fs.existsSync(path.join(config.pastas.exportacoes, video))) throw new Error('Escolha um vídeo pronto (exporte o vídeo antes de postar).');
  const plataformas = [...new Set((Array.isArray(dados.plataformas) ? dados.plataformas : []).filter((p) => PLATAFORMAS[p]))];
  if (!plataformas.length && dados.modo !== 'direto') throw new Error('Marque pelo menos uma plataforma.');
  const modo = ['automatico', 'direto'].includes(dados.modo) ? dados.modo : 'manual';
  let contasPost = [];
  if (modo === 'direto') {
    // Direto pelas suas contas: escolha uma ou várias (até de redes diferentes); todas postam ao mesmo tempo
    contasPost = [...new Set(Array.isArray(dados.contas) ? dados.contas.map(String) : [])];
    if (!contasPost.length) throw new Error('Escolha pelo menos uma conta conectada para postar direto.');
    if (contasPost.length > 30) throw new Error('No máximo 30 contas por post.');
    for (const id of contasPost) if (!buscarConta(id)) throw new Error('Uma das contas escolhidas foi desconectada. Atualize a janela e escolha de novo.');
    plataformas.splice(0, plataformas.length, ...new Set(contasPost.map((id) => buscarConta(id).rede)));
  }
  if (modo === 'automatico' && !lerConfigPublicacao().webhook) {
    throw new Error('Para postar sozinho, primeiro conecte seu n8n ou Make em Configurações → Publicação automática.');
  }
  const semApi = plataformas.filter((p) => !PLATAFORMAS[p].automatico);
  if (modo === 'automatico' && semApi.length) {
    throw new Error(`${semApi.map((p) => PLATAFORMAS[p].nome).join(' e ')} ${semApi.length > 1 ? 'não têm' : 'não tem'} postagem automática. Crie um post manual só para ${semApi.length > 1 ? 'elas' : 'ela'}.`);
  }
  const quando = dados.quando ? new Date(dados.quando) : new Date();
  if (Number.isNaN(quando.getTime())) throw new Error('Data e hora inválidas.');
  const legenda = String(dados.legenda || '').slice(0, 5000);
  const hashtags = (Array.isArray(dados.hashtags) ? dados.hashtags : String(dados.hashtags || '').split(/[\s,]+/))
    .map((h) => h.trim()).filter(Boolean).map((h) => (h.startsWith('#') ? h : `#${h}`)).slice(0, 30);
  // Aviso de tamanho: a legenda + hashtags precisa caber na plataforma mais exigente
  const textoFinal = `${legenda}\n\n${hashtags.join(' ')}`.trim();
  const limite = Math.min(...plataformas.map((p) => PLATAFORMAS[p].limiteLegenda));
  if (textoFinal.length > limite) throw new Error(`Legenda + hashtags têm ${textoFinal.length} caracteres; o limite aqui é ${limite}. Encurte um pouco.`);

  const post = {
    id: novoId('post'), video, legenda, hashtags, titulo: String(dados.titulo || '').slice(0, 100),
    plataformas, contas: contasPost, quando: quando.toISOString(), modo, estado: 'agendado', tentativas: 0, proximaTentativa: null,
    resultado: '', criadoEm: new Date().toISOString(), publicadoEm: null,
  };
  const lista = lerPosts();
  lista.push(post);
  gravarPosts(lista);
  setImmediate(verificar); // se for "agora", já processa
  return post;
}

function atualizar(id, mudancas) {
  const lista = lerPosts();
  const p = lista.find((x) => x.id === id);
  if (!p) return null;
  Object.assign(p, mudancas);
  gravarPosts(lista);
  return p;
}
export function cancelarPost(id) {
  const p = lerPosts().find((x) => x.id === id);
  if (!p) return null;
  if (p.estado === 'publicado') throw new Error('Esse post já foi publicado. Apague direto na plataforma, se quiser.');
  return atualizar(id, { estado: 'cancelado', resultado: 'Cancelado por você.' });
}
export function marcarPostado(id) {
  return atualizar(id, { estado: 'publicado', publicadoEm: new Date().toISOString(), resultado: 'Postado por você (modo manual).' });
}
export function apagarPost(id) {
  gravarPosts(lerPosts().filter((x) => x.id !== id));
}
export function tentarDeNovo(id) {
  return atualizar(id, { estado: 'agendado', tentativas: 0, proximaTentativa: null, quando: new Date().toISOString(), resultado: '' });
}

// ---------- ENVIO AUTOMÁTICO ----------
/**
 * Manda o post para o webhook do n8n/Make.
 * Formato: multipart/form-data com os campos abaixo + o arquivo "video" (binário).
 * Assim o n8n recebe o vídeo inteiro, mesmo que seu computador não tenha endereço público.
 */
export async function enviarParaWebhook(post, cfg = lerConfigPublicacao(), { teste = false } = {}) {
  const form = new FormData();
  const legendaCompleta = `${post.legenda}\n\n${post.hashtags.join(' ')}`.trim();
  const campos = {
    id: post.id, teste: String(teste), plataformas: JSON.stringify(post.plataformas), legenda: post.legenda,
    hashtags: post.hashtags.join(' '), legenda_completa: legendaCompleta, titulo: post.titulo || post.legenda.split('\n')[0].slice(0, 100),
    agendado_para: post.quando, arquivo: post.video,
    video_bytes: post.video && fs.existsSync(path.join(config.pastas.exportacoes, post.video)) ? String(fs.statSync(path.join(config.pastas.exportacoes, post.video)).size) : '0',
    video_url: cfg.urlPublica && post.video ? `${cfg.urlPublica}/arquivos/exportacoes/${encodeURIComponent(post.video)}` : '',
  };
  for (const [k, v] of Object.entries(campos)) form.append(k, v);
  const arquivo = post.video ? path.join(config.pastas.exportacoes, post.video) : null;
  if (cfg.enviarArquivo && arquivo && fs.existsSync(arquivo)) {
    form.append('video', new Blob([fs.readFileSync(arquivo)], { type: 'video/mp4' }), post.video);
  }
  const headers = cfg.token ? { 'X-Editor-Token': cfg.token, Authorization: `Bearer ${cfg.token}` } : {};
  let resp;
  try {
    resp = await fetch(cfg.webhook, { method: 'POST', headers, body: form, signal: AbortSignal.timeout(120000) });
  } catch (e) {
    throw new Error(`Não consegui falar com o automatizador (${e.cause?.code || e.name}). Ele está ligado? O endereço está certo?`);
  }
  const corpo = (await resp.text().catch(() => '')).slice(0, 300);
  if (!resp.ok) throw new Error(`O automatizador respondeu com erro ${resp.status}${corpo ? `: ${corpo}` : ''}`);
  return `Entregue ao automatizador (resposta ${resp.status}).`;
}

// Teste da conexão (sem vídeo)
export function testarWebhook() {
  const cfg = lerConfigPublicacao();
  if (!cfg.webhook) throw new Error('Cole o endereço do webhook primeiro.');
  return enviarParaWebhook({ id: 'teste', legenda: 'Teste de conexão do Editor PRO', hashtags: ['#teste'], plataformas: ['tiktok'], quando: new Date().toISOString(), video: '' }, { ...cfg, enviarArquivo: false }, { teste: true });
}

// ---------- AGENDADOR ----------
// Se já está verificando, quem chamou espera a MESMA verificação terminar (nunca envia o mesmo post duas vezes)
let emAndamento = null;
export function verificar() {
  if (!emAndamento) emAndamento = verificarAgora().finally(() => { emAndamento = null; });
  return emAndamento;
}
async function verificarAgora() {
  const agora = Date.now();
  for (const post of lerPosts()) {
    if (post.estado !== 'agendado' || new Date(post.quando).getTime() > agora) continue;
    if (post.proximaTentativa && new Date(post.proximaTentativa).getTime() > agora) continue;
    if (!fs.existsSync(path.join(config.pastas.exportacoes, post.video))) {
      atualizar(post.id, { estado: 'erro', resultado: 'O arquivo do vídeo foi apagado da pasta de prontos.' });
      continue;
    }
    if (post.modo === 'manual') {
      atualizar(post.id, { estado: 'aguardando-voce', resultado: 'Chegou a hora! Abra o assistente para postar.' });
      continue;
    }
    atualizar(post.id, { estado: 'enviando' });
    try {
      if (post.modo === 'direto') await publicarDireto(post);
      else {
        const r = await enviarParaWebhook(post);
        atualizar(post.id, { estado: 'publicado', publicadoEm: new Date().toISOString(), resultado: r });
      }
    } catch (e) {
      const tentativas = post.tentativas + 1;
      const desiste = tentativas >= MAX_TENTATIVAS;
      atualizar(post.id, {
        estado: desiste ? 'erro' : 'agendado', tentativas,
        proximaTentativa: desiste ? null : new Date(Date.now() + tentativas * 5 * 60000).toISOString(), // 5 min, depois 10 min
        resultado: desiste ? `${e.message} (desisti depois de ${tentativas} tentativas)` : `${e.message} — vou tentar de novo em ${tentativas * 5} min.`,
      });
    }
  }
}

/**
 * MODO DIRETO: publica em cada rede pelas suas contas conectadas.
 * Guarda o resultado de cada rede; numa nova tentativa, só refaz as que falharam.
 */
async function publicarDireto(post) {
  const arquivo = path.join(config.pastas.exportacoes, post.video);
  const legenda = `${post.legenda}\n\n${post.hashtags.join(' ')}`.trim();
  const resultados = { ...(post.resultados || {}) };
  // Posts antigos (antes das várias contas): usa a primeira conta de cada rede
  const contasPost = post.contas?.length ? post.contas : post.plataformas.map((r) => lerContasPorRede(r)).filter(Boolean);
  const pendentes = contasPost.filter((id) => !resultados[id]?.ok);
  // TODAS AO MESMO TEMPO: cada conta publica em paralelo; a falha de uma não atrapalha as outras
  const respostas = await Promise.allSettled(pendentes.map(async (id) => {
    const conta = buscarConta(id);
    if (!conta) throw new Error('conta desconectada');
    return { conta, r: await PUBLICADORES[conta.rede](id, arquivo, { titulo: post.titulo, legenda }) };
  }));
  const erros = [];
  respostas.forEach((res, k) => {
    const id = pendentes[k];
    const conta = buscarConta(id);
    const rotulo = `${PLATAFORMAS[conta?.rede]?.nome || 'Conta'} ${conta?.nome || ''}`.trim();
    if (res.status === 'fulfilled') resultados[id] = { ok: true, rede: conta.rede, nome: conta.nome, ...res.value.r, em: new Date().toISOString() };
    else { resultados[id] = { ok: false, rede: conta?.rede, nome: conta?.nome, erro: res.reason.message }; erros.push(`${rotulo}: ${res.reason.message}`); }
  });
  atualizar(post.id, { resultados });
  const ok = contasPost.filter((id) => resultados[id]?.ok).length;
  const resumo = `${ok} de ${contasPost.length} contas publicadas`;
  if (erros.length) { const e = new Error(`${resumo}. ${erros.join(' | ')}`); throw e; }
  atualizar(post.id, { estado: 'publicado', publicadoEm: new Date().toISOString(), resultado: resumo });
}
function lerContasPorRede(rede) {
  return listarContasRede(rede)[0]?.id;
}

// Ao ligar o servidor: posts que ficaram "enviando" (servidor caiu no meio) voltam para a fila
export function iniciarAgendador(intervaloMs = 20000) {
  const lista = lerPosts();
  let mudou = false;
  for (const p of lista) if (p.estado === 'enviando') { p.estado = 'agendado'; mudou = true; }
  if (mudou) gravarPosts(lista);
  verificar();
  return setInterval(verificar, intervaloMs);
}
