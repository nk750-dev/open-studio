// ============================================================
// aiTools.js — Ferramentas do "Estúdio IA"
// Cada ferramenta tem:
//   • campos       → o que o painel pergunta
//   • sistema      → o "papel" da IA
//   • pedido(d)    → monta a pergunta com os dados digitados
//   • offline(d)   → resposta SEM IA (regras + modelos), para o app nunca travar
// O resultado sempre tem o mesmo formato, então o painel mostra
// qualquer ferramenta do mesmo jeito.
// ============================================================
import { iaLigada, pedirJSON } from './claude.js';

// ---------- AJUDANTES DO MODO OFFLINE ----------
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const hashtag = (t) => '#' + semAcento(String(t).toLowerCase()).replace(/[^a-z0-9]/g, '');
const palavrasChave = (t) =>
  [...new Set(semAcento(String(t).toLowerCase()).split(/[^a-z0-9]+/).filter((p) => p.length > 3))].slice(0, 4);

const IMPACTO = /\b(nunca|ningu[eé]m|segredo|verdade|incr[ií]vel|absurdo|erro|cuidado|pare|descobri|ningu[eé]m|proibido|chocante|real|sério|serio|grátis|gratis|rápido|rapido|fácil|facil)\b/i;
const EMOCAO = /\b(medo|amor|raiva|chorei|feliz|triste|vergonha|orgulho|choque|surpresa|inacredit|emocion|incr[ií]vel|absurdo|perdi|ganhei)\w*/gi;
const CTA = /\b(segue|siga|comenta|comente|salva|salve|compartilha|link na bio|clica|clique|inscreva|curte|curta|manda pra)\b/i;

/**
 * Pontua um roteiro/trecho por regras simples (0 a 10 em cada critério).
 * Usado no modo offline e como "segunda opinião".
 */
export function pontuarTexto(texto, duracao = 0) {
  const t = String(texto || '').trim();
  const frases = t.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const primeira = frases[0] || t.slice(0, 120);
  const palavras = t.split(/\s+/).filter(Boolean).length;
  const ppm = duracao ? (palavras / duracao) * 60 : 0; // palavras por minuto

  const gancho = Math.min(10, 3 + (IMPACTO.test(primeira) ? 3 : 0) + (/\?/.test(primeira) ? 2 : 0) + (/\d/.test(primeira) ? 1 : 0) + (primeira.split(/\s+/).length <= 14 ? 1 : 0));
  const ritmo = duracao
    ? Math.round(Math.max(2, 10 - Math.abs(ppm - 165) / 15))           // ~165 palavras/min é o ritmo ideal de vídeo curto
    : Math.min(10, Math.max(3, 10 - Math.max(0, frases.reduce((m, f) => Math.max(m, f.split(/\s+/).length), 0) - 18) / 2));
  const emocao = Math.min(10, 3 + (t.match(EMOCAO) || []).length * 2 + (t.match(/!/g) || []).length);
  const clareza = Math.min(10, Math.max(3, 10 - Math.max(0, palavras / Math.max(frases.length, 1) - 15) / 2));
  const cta = CTA.test(t) ? 9 : 3;
  const nota = Math.round(((gancho * 0.35 + ritmo * 0.2 + emocao * 0.2 + clareza * 0.15 + cta * 0.1) / 10) * 99);

  const melhorias = [];
  if (gancho < 7) melhorias.push('Comece com algo que prenda: uma pergunta, um número ou uma promessa forte.');
  if (ritmo < 6) melhorias.push(duracao && ppm < 150 ? 'Está devagar: corte pausas (use "Remover silêncios") ou acelere para 1.1x.' : 'Use frases mais curtas: no máximo 12–15 palavras cada.');
  if (emocao < 6) melhorias.push('Adicione emoção: surpresa, curiosidade, medo de perder algo ou humor.');
  if (cta < 6) melhorias.push('Termine com um pedido claro: "segue para a parte 2", "comenta X", "link na bio".');
  if (duracao && (duracao < 15 || duracao > 75)) melhorias.push('Vídeos de 20 a 60 segundos costumam reter melhor.');
  return { nota, criterios: { gancho, ritmo, emocao, clareza, cta }, melhorias, palavrasPorMinuto: Math.round(ppm) };
}

// ---------- AS FERRAMENTAS ----------
export const FERRAMENTAS = {
  ganchos: {
    nome: 'Gerador de ganchos',
    descricao: 'Frases para os 3 primeiros segundos, que fazem a pessoa parar de rolar.',
    campos: [{ nome: 'tema', rotulo: 'Sobre o que é o vídeo?', exemplo: 'como juntar dinheiro ganhando pouco' }],
    sistema: `Você cria ganchos virais (3 primeiros segundos) para TikTok/Reels/Shorts.
Varie os tipos: curiosidade, polêmica, lista, história, pergunta, promessa, erro comum.
Formato: {"itens":[{"texto":"gancho","tipo":"curiosidade"}]} com 10 itens, cada um com no máximo 14 palavras.`,
    pedido: (d) => `Tema: ${d.tema}`,
    offline: (d) => ({
      itens: [
        ['Ninguém te conta isso sobre ' + d.tema, 'curiosidade'],
        ['Pare de errar em ' + d.tema + ' agora', 'erro comum'],
        ['3 coisas sobre ' + d.tema + ' que mudaram minha vida', 'lista'],
        ['Eu demorei anos para entender isso sobre ' + d.tema, 'história'],
        ['Você faria isso com ' + d.tema + '?', 'pergunta'],
        ['Se você gosta de ' + d.tema + ', salva esse vídeo', 'promessa'],
        ['A verdade sobre ' + d.tema + ' que ninguém quer ouvir', 'polêmica'],
        ['90% das pessoas fazem ' + d.tema + ' do jeito errado', 'erro comum'],
        ['Olha o que acontece quando você tenta ' + d.tema, 'curiosidade'],
        ['O jeito mais rápido de ' + d.tema + ' (sem gastar nada)', 'promessa'],
      ].map(([texto, tipo]) => ({ texto, tipo })),
    }),
  },

  legenda: {
    nome: 'Legenda + hashtags',
    descricao: 'Texto do post com chamada para ação e hashtags certas para o nicho.',
    campos: [
      { nome: 'assunto', rotulo: 'Do que fala o vídeo?', exemplo: '3 curiosidades sobre o espaço' },
      { nome: 'rede', rotulo: 'Rede', opcoes: ['TikTok', 'Instagram', 'YouTube Shorts', 'Kwai'] },
    ],
    sistema: `Você escreve legendas de post para vídeos curtos que geram comentários e salvamentos.
Formato: {"legenda":"texto com 1-3 linhas e emojis moderados","cta":"chamada para ação","hashtags":["#..."]} com 6 a 10 hashtags (misture amplas e de nicho).`,
    pedido: (d) => `Assunto: ${d.assunto}\nRede: ${d.rede || 'TikTok'}`,
    offline: (d) => ({
      legenda: `${d.assunto} 👀\nQual desses você não sabia? Comenta aqui 👇`,
      cta: 'Segue a página para a parte 2 e salva para não perder!',
      hashtags: [...new Set([...palavrasChave(d.assunto).map(hashtag), '#viral', '#fyp', '#curiosidades', '#foryou', '#aprendanotiktok'])].slice(0, 9),
    }),
  },

  titulos: {
    nome: 'Títulos A/B',
    descricao: 'Variações de título para testar qual traz mais visualizações.',
    campos: [{ nome: 'assunto', rotulo: 'Assunto ou título atual', exemplo: 'como ganhar dinheiro com cortes' }],
    sistema: `Você cria títulos curtos (máx. 60 caracteres) para escrever em cima de vídeos curtos.
Formato: {"itens":[{"texto":"título","porque":"gatilho usado em 1 frase curta"}]} com 8 itens bem diferentes entre si.`,
    pedido: (d) => `Assunto: ${d.assunto}`,
    offline: (d) => ({
      itens: [
        [`O segredo de ${d.assunto}`, 'Curiosidade'],
        [`${d.assunto}: o erro que todo mundo comete`, 'Medo de errar'],
        [`3 dicas de ${d.assunto} em 30 segundos`, 'Número + rapidez'],
        [`Ninguém fala disso: ${d.assunto}`, 'Exclusividade'],
        [`Testei ${d.assunto} por 7 dias`, 'Prova/experimento'],
        [`${d.assunto} (do jeito fácil)`, 'Facilidade'],
        [`Pare de ignorar ${d.assunto}`, 'Urgência'],
        [`Antes x depois: ${d.assunto}`, 'Transformação'],
      ].map(([texto, porque]) => ({ texto: texto.slice(0, 60), porque })),
    }),
  },

  analisar: {
    nome: 'Analisar roteiro',
    descricao: 'Nota de viralização com gancho, ritmo, emoção, clareza e CTA, e uma versão melhorada.',
    campos: [{ nome: 'roteiro', rotulo: 'Cole o roteiro ou a fala do vídeo', area: true, exemplo: 'Você sabia que…' }],
    sistema: `Você é um analista de retenção de vídeos curtos. Avalie o roteiro como um especialista em TikTok/Reels.
Formato: {"nota":1-99,"criterios":{"gancho":0-10,"ritmo":0-10,"emocao":0-10,"clareza":0-10,"cta":0-10},
"pontosFortes":["..."],"melhorias":["ação concreta"],"versaoMelhorada":"roteiro reescrito, mesmo assunto, mais forte"}`,
    pedido: (d) => `Roteiro:\n${d.roteiro}`,
    offline: (d) => {
      const r = pontuarTexto(d.roteiro);
      return { ...r, pontosFortes: Object.entries(r.criterios).filter(([, v]) => v >= 7).map(([k]) => `Bom ${k}`), versaoMelhorada: '' };
    },
  },

  reescrever: {
    nome: 'Reescrever',
    descricao: 'Mesma ideia em versões diferentes: mais curta, polêmica, storytelling…',
    campos: [
      { nome: 'texto', rotulo: 'Texto original', area: true, exemplo: 'Hoje vou te ensinar…' },
      { nome: 'estilo', rotulo: 'Estilo', opcoes: ['Mais curto e direto', 'Storytelling', 'Polêmico', 'Engraçado', 'Educativo'] },
    ],
    sistema: `Você reescreve textos para vídeos curtos mantendo a ideia original.
Formato: {"itens":[{"texto":"versão","porque":"o que mudou"}]} com 3 versões.`,
    pedido: (d) => `Estilo: ${d.estilo}\nTexto:\n${d.texto}`,
    offline: (d) => {
      const frases = String(d.texto).split(/(?<=[.!?…])\s+/).filter(Boolean);
      return {
        itens: [
          { texto: frases.slice(0, 2).join(' '), porque: 'Versão curta: só as 2 primeiras frases.' },
          { texto: `Presta atenção: ${frases.join(' ')}`, porque: 'Abertura que pede atenção.' },
          { texto: `${frases.join(' ')} Comenta o que você acha!`, porque: 'Termina pedindo comentário.' },
        ],
        aviso: 'Modo offline: para reescritas de verdade, ligue a IA em Configurações.',
      };
    },
  },

  plano: {
    nome: 'Plano de 7 dias',
    descricao: 'Uma semana de posts com formato e horário sugerido para o seu nicho.',
    campos: [{ nome: 'nicho', rotulo: 'Nicho da página', exemplo: 'curiosidades sobre animais' }],
    sistema: `Você é estrategista de páginas sem rosto. Monte uma semana de conteúdo (séries se repetem e criam hábito).
Formato: {"itens":[{"dia":"Segunda","titulo":"...","formato":"corte/narração/lista/top 3...","horario":"HH:MM","porque":"1 frase"}]} com 7 itens.`,
    pedido: (d) => `Nicho: ${d.nicho}`,
    offline: (d) => ({
      itens: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'].map((dia, i) => ({
        dia,
        titulo: [`Top 3 sobre ${d.nicho}`, `Mito ou verdade: ${d.nicho}`, `Curiosidade rápida de ${d.nicho}`, `O erro mais comum em ${d.nicho}`, `História real sobre ${d.nicho}`, `Você sabia? (${d.nicho})`, `Resumo da semana: ${d.nicho}`][i],
        formato: ['lista', 'pergunta', 'curiosidade', 'erro comum', 'storytelling', 'curiosidade', 'compilado'][i],
        horario: ['12:00', '19:00', '12:30', '20:00', '18:00', '11:00', '19:30'][i],
        porque: 'Horários de pico de almoço e noite; formatos alternados mantêm a página variada.',
      })),
    }),
  },
};

/**
 * Roda uma ferramenta. Com IA: resposta da IA. Sem IA (ou se a IA falhar): modo offline.
 * @returns {Promise<{fonte:'ia'|'offline', resultado:object, aviso?:string}>}
 */
export async function rodarFerramenta(id, dados = {}) {
  const f = FERRAMENTAS[id];
  if (!f) throw new Error('Ferramenta não encontrada.');
  // Confere os campos obrigatórios e corta textos enormes
  const d = {};
  for (const c of f.campos) {
    const v = String(dados[c.nome] ?? '').trim().slice(0, 6000);
    if (!v && !c.opcoes) throw new Error(`Preencha "${c.rotulo}".`);
    d[c.nome] = v || c.opcoes?.[0];
  }
  if (!iaLigada()) return { fonte: 'offline', resultado: f.offline(d) };
  try {
    return { fonte: 'ia', resultado: await pedirJSON({ sistema: f.sistema, pedido: f.pedido(d), esforco: id === 'analisar' ? 'medium' : 'low' }) };
  } catch (e) {
    return { fonte: 'offline', resultado: f.offline(d), aviso: `${e.message} Mostrando o resultado do modo offline.` };
  }
}

/**
 * Análise de viralização de UM corte (estilo "virality score" dos apps pagos).
 * @param {object} p { titulo, texto (fala do trecho), duracao }
 */
export async function analisarCorte({ titulo, texto, duracao }) {
  const regras = pontuarTexto(texto || titulo, duracao);
  const base = {
    ...regras,
    resumo: texto ? `Trecho de ${Math.round(duracao)}s com ${regras.palavrasPorMinuto} palavras por minuto.` : 'Sem transcrição: análise feita só pelo título.',
    titulos: [titulo],
    legenda: `${titulo} 👀 Comenta o que achou!`,
    hashtags: [...new Set([...palavrasChave(`${titulo} ${texto}`).map(hashtag), '#viral', '#fyp', '#cortes'])].slice(0, 8),
  };
  if (!iaLigada() || !texto) return { fonte: 'regras', ...base };
  try {
    const r = await pedirJSON({
      esforco: 'medium',
      sistema: `Você é analista de viralização de cortes (vídeos curtos tirados de vídeos longos).
Avalie se o trecho funciona sozinho no TikTok/Reels/Shorts: o gancho nos 3 primeiros segundos, ritmo, emoção, clareza e chamada para ação.
Formato: {"nota":1-99,"criterios":{"gancho":0-10,"ritmo":0-10,"emocao":0-10,"clareza":0-10,"cta":0-10},
"resumo":"1-2 frases","melhorias":["ação concreta de edição"],"titulos":["3 títulos melhores, máx 60 caracteres"],
"legenda":"legenda do post","hashtags":["#..."]}`,
      pedido: `Título atual: ${titulo}\nDuração: ${Math.round(duracao)}s (${regras.palavrasPorMinuto} palavras/min)\n\nFala do trecho:\n${texto.slice(0, 8000)}`,
    });
    return { fonte: 'ia', ...base, ...r, palavrasPorMinuto: regras.palavrasPorMinuto };
  } catch (e) {
    return { fonte: 'regras', ...base, aviso: e.message };
  }
}

/**
 * Insights de desempenho (página Métricas): números + recomendações.
 * @param {Array} posts publicados com views/curtidas/comentarios, dataHora, titulo, pagina
 */
export async function insightsDesempenho(posts) {
  const comViews = posts.filter((p) => Number(p.views) > 0);
  const media = (lista) => (lista.length ? lista.reduce((t, p) => t + Number(p.views || 0), 0) / lista.length : 0);
  const agrupar = (chave) => {
    const g = {};
    for (const p of comViews) (g[chave(p)] ||= []).push(p);
    return Object.entries(g).map(([k, ps]) => ({ chave: k, media: Math.round(media(ps)), posts: ps.length })).sort((a, b) => b.media - a.media);
  };
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const porHora = agrupar((p) => `${String(new Date(p.dataHora).getHours()).padStart(2, '0')}h`);
  const porDia = agrupar((p) => DIAS[new Date(p.dataHora).getDay()]);
  const porPagina = agrupar((p) => p.pagina || 'sem página');
  const melhores = [...comViews].sort((a, b) => b.views - a.views).slice(0, 3);
  const engajamento = comViews.length
    ? (comViews.reduce((t, p) => t + Number(p.curtidas || 0) + Number(p.comentarios || 0), 0) / comViews.reduce((t, p) => t + Number(p.views || 0), 0)) * 100
    : 0;

  const numeros = {
    posts: posts.length, comViews: comViews.length, mediaViews: Math.round(media(comViews)),
    engajamento: Number(engajamento.toFixed(2)),
    melhorHora: porHora[0] || null, melhorDia: porDia[0] || null, melhorPagina: porPagina[0] || null,
    porHora, porDia, melhores: melhores.map((p) => ({ titulo: p.titulo, views: Number(p.views), pagina: p.pagina })),
  };

  const recomendacoes = [];
  if (comViews.length < 5) recomendacoes.push('Anote as visualizações de pelo menos 5 posts no Histórico: com mais dados, as recomendações ficam precisas.');
  if (numeros.melhorHora) recomendacoes.push(`Seus posts às ${numeros.melhorHora.chave} têm a melhor média (${numeros.melhorHora.media} views). Agende mais nesse horário.`);
  if (numeros.melhorDia) recomendacoes.push(`${numeros.melhorDia.chave} é o seu melhor dia. Guarde os melhores cortes para ele.`);
  if (engajamento && engajamento < 4) recomendacoes.push('Engajamento abaixo de 4%: termine os vídeos com uma pergunta para gerar comentários.');
  if (engajamento >= 8) recomendacoes.push('Engajamento ótimo (acima de 8%): faça "parte 2" dos vídeos que mais performaram.');

  if (!iaLigada() || comViews.length < 3) return { fonte: 'regras', numeros, recomendacoes };
  try {
    const r = await pedirJSON({
      sistema: `Você é analista de crescimento de páginas de vídeos curtos. Com os dados reais abaixo, dê recomendações práticas e específicas.
Formato: {"resumo":"2 frases sobre o momento da página","recomendacoes":["5 ações concretas, cada uma com o porquê"]}`,
      pedido: JSON.stringify({ ...numeros, ultimos: comViews.slice(-30).map((p) => ({ titulo: p.titulo, views: p.views, curtidas: p.curtidas, comentarios: p.comentarios, quando: p.dataHora, pagina: p.pagina })) }),
    });
    return { fonte: 'ia', numeros, resumo: r.resumo, recomendacoes: r.recomendacoes?.length ? r.recomendacoes : recomendacoes };
  } catch (e) {
    return { fonte: 'regras', numeros, recomendacoes, aviso: e.message };
  }
}
