// ============================================================
// claude.js — Um jeito único de pedir JSON para a IA (Claude)
// Todas as ferramentas de IA novas usam esta função:
// mesmo modelo, mesmo tratamento de erro, mesmo "plano B".
// ============================================================
import Anthropic from '@anthropic-ai/sdk';
import { settings } from './settings.js';

const MODELO = 'claude-opus-5-5';

// A IA está ligada? (tem chave salva)
export const iaLigada = () => Boolean(settings.get('anthropicKey'));

// Tira o JSON de dentro do texto (mesmo se vier com ```json em volta)
export function extrairJSON(texto) {
  const ini = texto.indexOf('{');
  const fim = texto.lastIndexOf('}');
  if (ini === -1 || fim <= ini) throw new Error('A IA não devolveu uma resposta no formato esperado. Tente de novo.');
  return JSON.parse(texto.slice(ini, fim + 1));
}

/**
 * Pede uma resposta em JSON.
 * @param {object} p { sistema, pedido, esforco: 'low'|'medium'|'high' }
 */
export async function pedirJSON({ sistema, pedido, esforco = 'low' }) {
  const cliente = new Anthropic({ apiKey: settings.get('anthropicKey') });
  let resposta;
  try {
    resposta = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: esforco },
      betas: ['server-side-fallback-2026-07-01'], // se este modelo recusar, outro modelo tenta sozinho
      fallbacks: 'default',
      system: `${sistema}\nResponda APENAS com JSON válido, sem texto antes ou depois. Escreva em português do Brasil.`,
      messages: [{ role: 'user', content: pedido }],
    });
  } catch (e) {
    if (e.status === 401) throw new Error('Chave da IA inválida. Confira em Configurações.');
    if (e.status === 429) throw new Error('Limite de uso da IA atingido. Espere um minuto e tente de novo.');
    if (e.status === 529 || e.status >= 500) throw new Error('A IA está sobrecarregada agora. Tente de novo em instantes.');
    throw new Error(`Falha ao falar com a IA: ${e.message}`);
  }
  if (resposta.stop_reason === 'refusal') throw new Error('A IA recusou este pedido. Reformule o texto e tente de novo.');
  const texto = resposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return extrairJSON(texto);
}
