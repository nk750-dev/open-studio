// ============================================================
// aiContent.js — Gerador de ideias virais com IA (Claude)
// Para um nicho (ex.: "curiosidades", "finanças", "motivação")
// gera: título, gancho dos 3 primeiros segundos, roteiro,
// legenda com CTA e hashtags.
// Sem chave de API, usa modelos prontos (funciona offline).
// ============================================================
import Anthropic from '@anthropic-ai/sdk';
import { settings } from './settings.js';

const MODELO = 'claude-opus-5-5';

// Instruções fixas para a IA (o "papel" dela)
const INSTRUCOES = `Você é um estrategista de conteúdo viral para páginas sem rosto ("páginas dark")
no TikTok, Instagram Reels e YouTube Shorts, escrevendo em português do Brasil.
Crie conteúdo ORIGINAL (nada copiado de outros criadores), com gancho forte nos 3 primeiros segundos,
frases curtas e um CTA no final (seguir a página / link da bio).
Responda APENAS com JSON válido, sem texto antes ou depois, no formato:
{"ideias":[{"titulo":"...","gancho":"...","roteiro":"...","legenda":"...","hashtags":["#..."]}]}
- "titulo": texto curto (máx. 60 caracteres) que vai escrito em cima do vídeo
- "roteiro": narração de 20 a 40 segundos
- "hashtags": de 5 a 8 hashtags`;

// Converte a resposta da IA em objeto, mesmo se vier com ```json ... ``` em volta
function extrairJSON(texto) {
  const inicio = texto.indexOf('{');
  const fim = texto.lastIndexOf('}');
  if (inicio === -1 || fim === -1) throw new Error('A IA não devolveu JSON.');
  return JSON.parse(texto.slice(inicio, fim + 1));
}

// Modo sem IA: modelos de ideias prontos que só trocam o nicho
function ideiasModelo(nicho, quantidade) {
  const modelos = [
    { titulo: `3 fatos sobre ${nicho} que ninguém te conta`, gancho: `O terceiro fato sobre ${nicho} vai mudar sua cabeça.` },
    { titulo: `O erro nº 1 em ${nicho}`, gancho: `90% das pessoas erram isso em ${nicho}...` },
    { titulo: `${nicho}: antes x depois`, gancho: `Olha a diferença que isso faz em ${nicho}.` },
    { titulo: `Ninguém fala disso sobre ${nicho}`, gancho: `Por que ninguém comenta isso sobre ${nicho}?` },
    { titulo: `Faça isso hoje (${nicho})`, gancho: `Se você gosta de ${nicho}, salva esse vídeo agora.` },
  ];
  const tag = '#' + nicho.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  return Array.from({ length: quantidade }, (_, i) => {
    const m = modelos[i % modelos.length];
    return {
      ...m,
      roteiro: `${m.gancho} [Explique o ponto principal em 3 frases curtas.] [Mostre um exemplo rápido.] Segue a página para mais sobre ${nicho}!`,
      legenda: `${m.titulo} 👀 Salva pra não esquecer e segue para mais! Link na bio 🔗`,
      hashtags: [tag, '#viral', '#fyp', '#curiosidades', '#dicas'],
    };
  });
}

/**
 * Gera ideias de conteúdo.
 * @returns {Promise<{fonte: 'ia'|'modelo', ideias: Array}>}
 */
export async function gerarIdeias({ nicho, rede = 'TikTok', quantidade = 5, tom = 'curioso' }) {
  quantidade = Math.min(Math.max(Number(quantidade) || 5, 1), 10); // entre 1 e 10

  // Sem chave configurada: usa os modelos prontos
  if (!settings.get('anthropicKey')) {
    return { fonte: 'modelo', ideias: ideiasModelo(nicho, quantidade) };
  }

  const cliente = new Anthropic({ apiKey: settings.get('anthropicKey') });
  const resposta = await cliente.beta.messages.create({
    model: MODELO,
    max_tokens: 16000,
    output_config: { effort: 'low' },              // tarefa simples: esforço baixo = mais rápido e barato
    betas: ['server-side-fallback-2026-07-01'],    // se o modelo recusar, outro modelo tenta automaticamente
    fallbacks: 'default',
    system: INSTRUCOES,
    messages: [
      {
        role: 'user',
        content: `Nicho: ${nicho}\nRede: ${rede}\nTom: ${tom}\nQuantidade de ideias: ${quantidade}`,
      },
    ],
  });

  // Se a IA recusou o pedido, avisa de forma clara
  if (resposta.stop_reason === 'refusal') {
    throw new Error('A IA recusou gerar esse conteúdo. Tente outro nicho ou tom.');
  }

  // Junta todos os blocos de texto da resposta
  const texto = resposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const { ideias } = extrairJSON(texto);
  return { fonte: 'ia', ideias };
}
