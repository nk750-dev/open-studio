// ============================================================
// clipFinder.js — Encontra os melhores trechos de um vídeo
// 3 níveis (usa o melhor disponível):
//  1) Com legenda + IA: o Claude lê a transcrição e escolhe os trechos
//     com gancho forte, história completa e final de impacto.
//  2) Com legenda, sem IA: pontuação por palavras de impacto.
//  3) Sem legenda: corta nas pausas naturais da fala.
// ============================================================
import Anthropic from '@anthropic-ai/sdk';
import { settings } from './settings.js';
import { textoEntre } from './transcript.js';

const MODELO = 'claude-opus-5-5';
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Garante que cada corte é válido: dentro do vídeo, entre 15s e 120s, sem sobreposição
function limpar(cortes, duracao) {
  const ok = [];
  for (const c of cortes.sort((a, b) => b.nota - a.nota)) {
    c.inicio = Math.max(0, Number(c.inicio) || 0);
    c.fim = Math.min(duracao || Infinity, Number(c.fim) || 0);
    if (c.fim - c.inicio < 10 || c.fim - c.inicio > 180) continue;
    if (ok.some((o) => c.inicio < o.fim && c.fim > o.inicio)) continue; // sobrepõe outro
    ok.push({ ...c, nota: Math.round(Math.min(Math.max(Number(c.nota) || 50, 1), 99)) });
  }
  return ok.sort((a, b) => a.inicio - b.inicio);
}

// ---------- NÍVEL 1: IA ----------
async function comIA(falas, duracao, qtd) {
  const transcricao = falas.map((f) => `[${fmt(f.inicio)}] ${f.texto}`).join('\n');
  const cliente = new Anthropic({ apiKey: settings.get('anthropicKey') });
  const resposta = await cliente.beta.messages.create({
    model: MODELO,
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    betas: ['server-side-fallback-2026-07-01'],   // se o modelo recusar, outro tenta
    fallbacks: 'default',
    system: `Você é editor de cortes virais para TikTok, Reels e Shorts, em português do Brasil.
Você recebe a transcrição de um vídeo com horários [mm:ss].
Escolha os trechos que funcionam SOZINHOS como vídeo curto: gancho forte nos primeiros 3 segundos,
uma ideia/história completa e um final que dá vontade de comentar ou compartilhar.
Cada corte deve ter entre 20 e 90 segundos e não pode sobrepor outro.
Responda APENAS com JSON válido:
{"cortes":[{"titulo":"título curto e chamativo (máx 60 caracteres)","inicio":segundos,"fim":segundos,"motivo":"por que esse trecho viraliza (1 frase)","nota":1-99}]}`,
    messages: [{ role: 'user', content: `Duração total: ${Math.round(duracao)}s. Quero até ${qtd} cortes.\n\nTRANSCRIÇÃO:\n${transcricao}` }],
  });
  if (resposta.stop_reason === 'refusal') throw new Error('A IA recusou analisar este vídeo.');
  const texto = resposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const json = JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1));
  return json.cortes.map((c) => ({ ...c, fonte: 'ia' }));
}

// ---------- NÍVEL 2: PONTUAÇÃO POR PALAVRAS ----------
const IMPACTO = /\b(nunca|ningu[eé]m|segredo|verdade|incr[ií]vel|absurdo|dinheiro|milh[aãõ]|erro|cuidado|olha|imagina|descobri|ningu|melhor|pior|primeira vez|hist[oó]ria|aconteceu|porque|por que)\b/gi;

function porPalavras(falas, duracao, qtd) {
  const candidatos = [];
  // Janela deslizante: começa em cada fala, vai até ~45s
  for (let i = 0; i < falas.length; i += 2) {
    const inicio = falas[i].inicio;
    let j = i;
    while (j < falas.length - 1 && falas[j].fim - inicio < 45) j++;
    const fim = falas[j].fim;
    const texto = textoEntre(falas, inicio, fim);
    const pontos =
      (texto.match(IMPACTO) || []).length * 3 +
      (texto.match(/[?!]/g) || []).length * 2 +
      (texto.match(/\d+/g) || []).length;
    const palavras = texto.split(/\s+/).length;
    candidatos.push({
      inicio,
      fim,
      titulo: falas[i].texto.slice(0, 60),
      motivo: 'Trecho com mais palavras de impacto e perguntas.',
      nota: 30 + Math.round(Math.min(1, (pontos / Math.max(palavras, 1)) * 2.5) * 65), // 30 a 95
      fonte: 'palavras',
    });
  }
  return limpar(candidatos, duracao).sort((a, b) => b.nota - a.nota).slice(0, qtd);
}

// ---------- NÍVEL 3: PAUSAS ----------
function porPausas(pausas, duracao, qtd) {
  const pontos = [0, ...pausas.filter((p) => p > 1), duracao];
  const cortes = [];
  let inicio = 0;
  for (const p of pontos) {
    if (p - inicio >= 30) {                      // fecha um corte de ~30–60s na próxima pausa
      cortes.push({ inicio, fim: Math.min(p, inicio + 60), titulo: `Corte ${cortes.length + 1}`, motivo: 'Termina numa pausa natural da fala.', nota: 50, fonte: 'pausas' });
      inicio = p;
    }
  }
  // Vídeo curto (ou sem pausas claras): sugere o vídeo inteiro como um corte só
  if (!cortes.length && duracao >= 8) {
    cortes.push({ inicio: 0, fim: Math.min(duracao, 60), titulo: 'Vídeo completo', motivo: 'Vídeo curto: vale postar inteiro.', nota: 50, fonte: 'pausas' });
  }
  return cortes.slice(0, qtd);
}

/**
 * Função principal.
 * @returns {Promise<Array<{inicio, fim, titulo, motivo, nota, fonte}>>}
 */
export async function encontrarCortes({ falas, pausas, duracao, quantidade = 8 }) {
  const qtd = Math.min(Math.max(Number(quantidade) || 8, 1), 15);
  if (falas.length >= 5) {
    if (settings.get('anthropicKey')) {
      try {
        return limpar(await comIA(falas, duracao, qtd), duracao).slice(0, qtd);
      } catch (e) {
        console.warn('IA falhou, usando pontuação por palavras:', e.message);
      }
    }
    return porPalavras(falas, duracao, qtd).sort((a, b) => a.inicio - b.inicio);
  }
  return porPausas(pausas, duracao, qtd);
}
