// ============================================================
// transcriber.js — Transcrição automática (Whisper)
// Transforma a FALA do vídeo em texto, com o horário de CADA PALAVRA.
// É isso que permite legendas "palavra por palavra" (estilo CapCut/Submagic)
// e cortes inteligentes mesmo em vídeos sem legenda.
//
// Provedores (escolha em Configurações):
//  • groq   → Whisper large-v3 turbo, muito rápido e barato (tem plano grátis)
//  • openai → whisper-1
//  • local  → seu próprio servidor Whisper compatível com a API da OpenAI
//             (ex.: faster-whisper-server / Speaches) = grátis, roda no seu PC
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import { rodar, duracaoVideo, temAudio } from './exec.js';
import { settings } from './settings.js';

const MODELOS = { groq: 'whisper-large-v3-turbo', openai: 'whisper-1', local: 'Systran/faster-whisper-small' };
const PEDACO = 20 * 60; // envia o áudio em pedaços de 20 min (os provedores aceitam até ~25 MB por arquivo)

/**
 * Extrai um pedaço do áudio em MP3 leve (mono, 16 kHz).
 * 20 min ≈ 7 MB — bem abaixo do limite dos provedores.
 */
async function extrairAudio(video, inicio, duracao, destino) {
  await rodar('ffmpeg', ['-y', '-hide_banner', '-ss', String(inicio), '-t', String(duracao), '-i', video, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', destino]);
  return destino;
}

// Envia um arquivo de áudio para o provedor e devolve a resposta "verbose_json"
async function enviar(arquivo, { provedor, chave, url }, idioma) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(arquivo)], { type: 'audio/mpeg' }), 'audio.mp3');
  form.append('model', MODELOS[provedor]);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');     // horário de cada palavra
  form.append('timestamp_granularities[]', 'segment');  // e de cada frase
  if (idioma) form.append('language', idioma);

  let resp;
  try {
    resp = await fetch(`${url}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${chave}` }, body: form });
  } catch (e) {
    throw new Error(`Não consegui falar com o serviço de transcrição (${provedor}). Verifique a internet. (${e.cause?.code || e.message})`);
  }
  const corpo = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = corpo.error?.message || `erro ${resp.status}`;
    if (resp.status === 401) throw new Error(`Chave de transcrição inválida (${provedor}). Confira em Configurações.`);
    if (resp.status === 413) throw new Error('Áudio grande demais para o provedor. Tente um vídeo menor.');
    if (resp.status === 429) throw new Error(`Limite de uso do ${provedor} atingido. Espere alguns minutos e tente de novo.`);
    throw new Error(`Transcrição falhou (${provedor}): ${msg}`);
  }
  return corpo;
}

/**
 * Junta frases + palavras numa lista de "falas".
 * Cada fala: { inicio, fim, texto, palavras: [{ inicio, fim, texto }] }
 */
export function montarFalas(resposta, deslocamento = 0) {
  const palavras = (resposta.words || [])
    .map((w) => ({ inicio: w.start + deslocamento, fim: w.end + deslocamento, texto: String(w.word || '').trim() }))
    .filter((w) => w.texto && w.fim >= w.inicio);
  const segmentos = resposta.segments?.length
    ? resposta.segments
    : [{ start: 0, end: resposta.duration || palavras.at(-1)?.fim || 0, text: resposta.text || '' }];

  let k = 0; // percorre as palavras uma vez só
  return segmentos
    .map((s) => {
      const fala = { inicio: s.start + deslocamento, fim: s.end + deslocamento, texto: String(s.text || '').trim(), palavras: [] };
      while (k < palavras.length && palavras[k].inicio < fala.fim - 0.01) fala.palavras.push(palavras[k++]);
      return fala;
    })
    .filter((f) => f.texto);
}

/**
 * Transcreve um vídeo inteiro.
 * @param {string}   video        caminho do vídeo
 * @param {Function} onProgresso  (0-100, mensagem) => {}
 * @returns {Promise<{provedor, idioma, falas}>}
 */
export async function transcrever(video, onProgresso = () => {}, idioma = '') {
  const prov = settings.transcricao();
  if (!prov) throw new Error('Transcrição desligada: cole uma chave do Groq ou da OpenAI em Configurações.');

  if (!(await temAudio(video))) throw new Error('Este vídeo não tem áudio: não há fala para transcrever.');
  const total = await duracaoVideo(video);
  const partes = Math.max(1, Math.ceil(total / PEDACO));
  const falas = [];
  let idiomaDetectado = idioma;

  for (let i = 0; i < partes; i++) {
    const tmp = path.join(os.tmpdir(), `os-audio-${process.pid}-${Date.now()}-${i}.mp3`);
    try {
      onProgresso((i / partes) * 100, partes > 1 ? `Transcrevendo parte ${i + 1} de ${partes}…` : 'Transcrevendo a fala…');
      await extrairAudio(video, i * PEDACO, PEDACO, tmp);
      const r = await enviar(tmp, prov, idioma);
      idiomaDetectado ||= r.language || '';
      falas.push(...montarFalas(r, i * PEDACO));
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  }
  return { provedor: prov.provedor, idioma: idiomaDetectado, falas };
}
