// ============================================================
// servicos/transcricao.js — Legendas automáticas (fala → texto com horário de cada palavra)
// Usa o Whisper pela internet:
//   • Groq   (recomendado: muito rápido e tem plano grátis) → https://console.groq.com
//   • OpenAI (whisper-1)                                       → https://platform.openai.com
// A chave fica em storage/config.json (só no seu computador) ou no arquivo .env.
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { lerDocumento, gravarDocumento } from './banco.js';
import { ffmpeg } from './ffmpeg.js';
import { buscar, caminho } from './midias.js';

// TRANSCRICAO_URL troca o endereço (útil para testes ou para um Whisper próprio compatível com a OpenAI)
const PROVEDORES = {
  groq: { url: process.env.TRANSCRICAO_URL || 'https://api.groq.com/openai/v1', modelo: 'whisper-large-v3-turbo' },
  openai: { url: process.env.TRANSCRICAO_URL || 'https://api.openai.com/v1', modelo: 'whisper-1' },
};
const ARQ_CONFIG = path.join(config.pastas.storage, 'config.json');

// ---------- CONFIGURAÇÃO (chave da API) ----------
// Banco SQLite, documento "config" (antes: config.json)
const lerConfig = () => lerDocumento('config', {});
void ARQ_CONFIG;
export function provedorAtivo() {
  const c = lerConfig();
  if (c.provedor && c.chave && PROVEDORES[c.provedor]) return { provedor: c.provedor, chave: c.chave };
  if (process.env.GROQ_API_KEY) return { provedor: 'groq', chave: process.env.GROQ_API_KEY };
  if (process.env.OPENAI_API_KEY) return { provedor: 'openai', chave: process.env.OPENAI_API_KEY };
  return null;
}
// Nunca devolvemos a chave inteira para o navegador: só os 4 últimos caracteres
export function configPublica() {
  const p = provedorAtivo();
  return { transcricao: p ? { provedor: p.provedor, final: p.chave.slice(-4) } : null };
}
export function salvarChave(provedor, chave) {
  if (!chave) { gravarDocumento('config', {}); return configPublica(); }
  if (!PROVEDORES[provedor]) throw new Error('Escolha Groq ou OpenAI.');
  if (!/^[\w-]{20,200}$/.test(chave)) throw new Error('Essa chave não parece certa. Copie de novo, sem espaços.');
  gravarDocumento('config', { provedor, chave });
  return configPublica();
}

// ---------- RESPOSTA DO WHISPER → PALAVRAS ----------
/**
 * Converte a resposta "verbose_json" em palavras com horário do ARQUIVO.
 * Se o provedor não mandar palavras, divide cada frase proporcionalmente.
 */
export function palavrasDaResposta(resposta, deslocamento = 0) {
  const palavras = (resposta.words || [])
    .map((w) => ({ texto: String(w.word || '').trim(), inicio: Number(w.start) + deslocamento, fim: Number(w.end) + deslocamento }))
    .filter((w) => w.texto && Number.isFinite(w.inicio) && w.fim >= w.inicio);
  if (palavras.length) return palavras;
  const saida = [];
  for (const s of resposta.segments || []) {
    const ps = String(s.text || '').trim().split(/\s+/).filter(Boolean);
    const total = ps.reduce((a, p) => a + p.length + 1, 0) || 1;
    let t = Number(s.start) + deslocamento;
    for (const p of ps) {
      const d = ((p.length + 1) / total) * (Number(s.end) - Number(s.start));
      saida.push({ texto: p, inicio: t, fim: t + d });
      t += d;
    }
  }
  return saida;
}

/**
 * Transcreve um trecho de uma mídia.
 * @returns [{texto, inicio, fim}] em segundos DO ARQUIVO
 */
export async function transcrever(midiaId, { inicio = 0, fim = null, idioma = 'pt' } = {}, onProgresso = () => {}, sinal) {
  const prov = provedorAtivo();
  if (!prov) throw new Error('Para gerar legendas automáticas, cole uma chave do Groq (grátis) em Configurações (ícone de engrenagem).');
  const m = buscar(midiaId);
  if (!m?.temAudio) throw new Error('Esse clipe não tem som. Não há fala para virar legenda.');
  const ini = Math.max(0, Number(inicio) || 0);
  const ate = Math.min(m.duracao, fim === null ? m.duracao : Number(fim));
  if (ate - ini > 20 * 60) throw new Error('Trecho longo demais (máximo 20 minutos por vez). Divida o clipe e tente de novo.');

  // MP3 leve (mono, 16 kHz): 20 min ≈ 7 MB, abaixo do limite de 25 MB dos provedores
  const tmp = path.join(config.pastas.temp, `fala_${Date.now()}.mp3`);
  onProgresso(10, 'Separando a fala do vídeo…');
  await ffmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(ini), '-t', String(ate - ini), '-i', caminho(m), '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', tmp], { sinal });
  try {
    onProgresso(35, 'Ouvindo e escrevendo as palavras…');
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(tmp)], { type: 'audio/mpeg' }), 'fala.mp3');
    form.append('model', PROVEDORES[prov.provedor].modelo);
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('timestamp_granularities[]', 'segment');
    if (/^[a-z]{2}$/.test(idioma)) form.append('language', idioma);
    let resp;
    try {
      resp = await fetch(`${PROVEDORES[prov.provedor].url}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${prov.chave}` }, body: form, signal: sinal });
    } catch (e) {
      throw new Error(`Não consegui falar com o ${prov.provedor}. Confira a internet e tente de novo. (${e.cause?.code || e.message})`);
    }
    const corpo = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      if (resp.status === 401) throw new Error('A chave de transcrição foi recusada. Confira em Configurações.');
      if (resp.status === 429) throw new Error('Limite de uso atingido no provedor. Espere alguns minutos e tente de novo.');
      if (resp.status === 413) throw new Error('Áudio grande demais para o provedor. Divida o clipe em partes menores.');
      throw new Error(`O provedor de transcrição respondeu com erro: ${corpo.error?.message || resp.status}`);
    }
    onProgresso(95, 'Montando as legendas…');
    return palavrasDaResposta(corpo, ini);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
