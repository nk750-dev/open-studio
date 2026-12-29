// ============================================================
// servicos/ia.js — IA de conteúdo com o Claude (Anthropic)
// Escreve o título, a legenda e as hashtags do post a partir do que tem no vídeo
// (textos e legendas da linha do tempo) e de uma descrição sua.
// Chave: Configurações → IA (fica em storage/ia-config.json) ou ANTHROPIC_API_KEY no .env.
// Também funciona com o login "ant auth login" no seu computador.
// ============================================================
import fs from 'fs';
import path from 'path';
import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { lerDocumento, gravarDocumento } from './banco.js';

const ARQ = path.join(config.pastas.storage, 'ia-config.json');
const MODELO = 'claude-opus-5-6';
const lerCfg = () => lerDocumento('ia-config', {}); // banco SQLite (antes: ia-config.json)
void ARQ;

export function configIA() {
  const c = lerCfg();
  return { temChave: Boolean(c.chave || process.env.ANTHROPIC_API_KEY), final: (c.chave || process.env.ANTHROPIC_API_KEY || '').slice(-4) };
}
export function salvarChaveIA(chave) {
  const k = String(chave || '').trim();
  if (!k) { gravarDocumento('ia-config', {}); return configIA(); }
  if (!/^sk-ant-[\w-]{20,300}$/.test(k)) throw new Error('Essa chave não parece da Anthropic (começa com sk-ant-). Copie de novo.');
  gravarDocumento('ia-config', { chave: k });
  return configIA();
}
// Sem chave salva, o SDK procura sozinho (ANTHROPIC_API_KEY ou login do "ant")
const cliente = () => { const c = lerCfg(); return c.chave ? new Anthropic({ apiKey: c.chave }) : new Anthropic(); };

const SCHEMA = {
  type: 'object',
  properties: {
    titulo: { type: 'string', description: 'Título curto para YouTube Shorts, até 90 caracteres' },
    legenda: { type: 'string', description: 'Legenda do post, sem hashtags' },
    hashtags: { type: 'array', items: { type: 'string' }, description: 'De 5 a 10 hashtags começando com #' },
  },
  required: ['titulo', 'legenda', 'hashtags'],
  additionalProperties: false,
};

/**
 * Gera título, legenda e hashtags.
 * @param textosDoVideo textos que aparecem no vídeo (títulos, legendas)
 * @param descricao     o que a pessoa contou sobre o vídeo (pode ser vazio)
 */
export async function gerarPost({ textosDoVideo = [], descricao = '', plataformas = [] }) {
  const contexto = [
    descricao && `O que o criador disse sobre o vídeo: ${descricao}`,
    textosDoVideo.length && `Textos que aparecem no vídeo, em ordem: ${textosDoVideo.join(' | ')}`,
  ].filter(Boolean).join('\n');
  if (!contexto) throw new Error('Conte em uma frase do que é o vídeo (ou coloque textos nele) para a IA escrever a legenda.');

  let resposta;
  try {
    resposta = await cliente().beta.messages.create({
      model: MODELO,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // se o modelo recusar por engano, outro modelo tenta na mesma chamada
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: 'Você escreve posts para vídeos curtos (Reels, TikTok, Shorts) em português do Brasil, com linguagem natural de criador de conteúdo: frases curtas, um gancho na primeira linha e uma chamada para ação no fim. Não invente fatos que não estão no contexto. No máximo 2 emojis.',
      messages: [{ role: 'user', content: `${contexto}\nRedes: ${plataformas.join(', ') || 'TikTok, Instagram e YouTube'}.\nEscreva o título, a legenda (até 400 caracteres, sem hashtags) e as hashtags.` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('A chave da Anthropic foi recusada. Confira em Configurações → IA.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Limite de uso da IA atingido. Espere um minuto e tente de novo.');
    if (e instanceof Anthropic.APIError) throw new Error(`A IA respondeu com erro (${e.status ?? 'sem código'}). Tente de novo.`);
    if (/credential|api key|apiKey|authentication/i.test(String(e.message))) throw new Error('Cole sua chave da Anthropic em Configurações → IA (console.anthropic.com → API Keys).');
    throw e;
  }
  if (resposta.stop_reason === 'refusal') throw new Error('A IA preferiu não escrever esse texto. Mude a descrição e tente de novo.');
  if (resposta.stop_reason !== 'end_turn') throw new Error('A IA não terminou a resposta. Tente de novo.');
  const blocos = resposta.content.filter((b) => b.type === 'text');
  const dados = JSON.parse(blocos.at(-1)?.text || '{}');
  return {
    titulo: String(dados.titulo || '').slice(0, 100),
    legenda: String(dados.legenda || '').slice(0, 2000),
    hashtags: (Array.isArray(dados.hashtags) ? dados.hashtags : []).map((h) => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`).filter((h) => h.length > 1).slice(0, 12),
  };
}
