// ============================================================
// narracao.js — Roteiro -> vídeo narrado (voz de IA ou a SUA voz clonada)
// Provedores:
//  • kokoro     → grátis, roda no seu PC (Python). Vozes PT-BR: pm_alex, pf_dora, pm_santa
//  • elevenlabs → pago, aceita voz clonada e devolve o horário de cada letra (legenda exata)
// O vídeo sai com fundo (um vídeo seu em loop ou um degradê animado) e entra
// na biblioteca JÁ com a legenda pronta: é só editar em massa e agendar.
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { db } from '../db.js';
import { config } from '../config.js';
import { settings } from './settings.js';
import { rodar, duracaoVideo } from './exec.js';
import { gerarMiniatura } from './videoEditor.js';
import { arquivoTranscricao } from './falas.js';

const SCRIPT_KOKORO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'narracao', 'kokoro_tts.py');
export const VOZES_KOKORO = [['pm_alex', 'Alex (masculina, grave)'], ['pm_santa', 'Santa (masculina)'], ['pf_dora', 'Dora (feminina)']];

// ---------- KOKORO (Python local) ----------
function narrarKokoro(falas, saida, atualizar) {
  return new Promise((ok, falha) => {
    const proc = spawn(settings.get('kokoroPython') || 'python', [SCRIPT_KOKORO], { windowsHide: true });
    let out = '';
    let err = '';
    proc.stdout.on('data', (d) => (out += d));
    proc.stderr.on('data', (d) => {
      err += d;
      const p = String(d).match(/progresso (\d+)/);
      if (p) atualizar(10 + Number(p[1]) * 0.5, 'Gerando a narração…');
      if (/baixando/.test(String(d))) atualizar(5, 'Baixando a voz (só na primeira vez, ~350 MB)…');
    });
    proc.on('error', () => falha(new Error('Não encontrei o Python. Instale o Python 3 e rode: pip install kokoro-onnx soundfile numpy')));
    proc.on('close', (c) => {
      if (c !== 0) {
        if (/No module named/.test(err)) return falha(new Error('Falta instalar a voz: no terminal, rode  pip install kokoro-onnx soundfile numpy'));
        return falha(new Error(`A narração falhou: ${err.trim().split('\n').slice(-2).join(' ')}`));
      }
      try { ok(JSON.parse(out.trim().split('\n').pop())); } catch { falha(new Error('A narração não devolveu os horários das falas.')); }
    });
    proc.stdin.end(JSON.stringify({ falas, saida, voz: settings.get('kokoroVoz') || 'pm_alex', velocidade: 1.05, modelos: path.join(config.paths.modelos, 'kokoro') }));
  });
}

// ---------- ELEVENLABS (API, voz clonada) ----------
const API_11 = 'https://api.elevenlabs.io/v1';
function chave11() {
  const k = settings.get('elevenlabsKey');
  if (!k) throw new Error('Coloque a chave da ElevenLabs em Configurações → Narração.');
  return k;
}
async function erro11(resp) {
  const corpo = await resp.json().catch(() => ({}));
  const msg = corpo?.detail?.message || corpo?.detail || resp.statusText;
  if (resp.status === 401) return new Error('Chave da ElevenLabs inválida. Confira em Configurações.');
  if (resp.status === 429) return new Error('Limite da ElevenLabs atingido. Espere um pouco ou aumente o plano.');
  return new Error(`ElevenLabs: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
}

/**
 * Cria a SUA voz clonada a partir de amostras (1 a 25 arquivos de áudio, ~1–3 min no total).
 * @returns {Promise<string>} voice_id
 */
export async function clonarVoz(nome, arquivos) {
  const form = new FormData();
  form.append('name', String(nome || 'Minha voz').slice(0, 60));
  form.append('remove_background_noise', 'true');
  for (const a of arquivos) form.append('files', new Blob([fs.readFileSync(a.path)]), a.originalname || path.basename(a.path));
  const resp = await fetch(`${API_11}/voices/add`, { method: 'POST', headers: { 'xi-api-key': chave11() }, body: form });
  if (!resp.ok) throw await erro11(resp);
  const { voice_id: id } = await resp.json();
  return id;
}

// Gera fala por fala (com o horário de cada palavra) e junta tudo num .wav
async function narrarElevenLabs(falas, saida, atualizar) {
  const voz = settings.get('elevenlabsVoz');
  if (!voz) throw new Error('Escolha ou clone uma voz em Configurações → Narração (ElevenLabs).');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'os-11-'));
  try {
    const arquivos = [];
    const saidaFalas = [];
    let t = 0.3;
    for (const [i, f] of falas.entries()) {
      atualizar(10 + (i / falas.length) * 50, `Narrando ${i + 1} de ${falas.length}…`);
      const resp = await fetch(`${API_11}/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': chave11(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: f.fala || f.texto, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.45, similarity_boost: 0.8 } }),
      });
      if (!resp.ok) throw await erro11(resp);
      const r = await resp.json();
      const mp3 = path.join(tmp, `${i}.mp3`);
      fs.writeFileSync(mp3, Buffer.from(r.audio_base64, 'base64'));
      const dur = await duracaoVideo(mp3);
      // letras com horário -> palavras com horário (legenda exata)
      const al = r.alignment || r.normalized_alignment;
      const palavras = [];
      if (al?.characters?.length) {
        let atual = null;
        al.characters.forEach((c, k) => {
          if (/\s/.test(c)) { if (atual) palavras.push(atual); atual = null; return; }
          if (!atual) atual = { inicio: t + al.character_start_times_seconds[k], fim: 0, texto: '' };
          atual.texto += c;
          atual.fim = t + al.character_end_times_seconds[k];
        });
        if (atual) palavras.push(atual);
      }
      // a legenda mostra o "texto" (ex.: 1977) mesmo que a voz tenha lido a "fala" (mil novecentos…)
      const usarPalavras = palavras.length && !f.fala;
      saidaFalas.push({ inicio: t, fim: t + dur, texto: f.texto, ...(usarPalavras ? { palavras } : {}) });
      arquivos.push(mp3);
      t += dur + 0.3;
    }
    // junta as falas com 0,3 s de respiro entre elas
    const lista = path.join(tmp, 'lista.txt');
    const silencio = path.join(tmp, 'silencio.wav');
    await rodar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.3', silencio]);
    fs.writeFileSync(lista, [silencio, ...arquivos.flatMap((a) => [a, silencio])].map((a) => `file '${a.replace(/'/g, "'\\''")}'`).join('\n'));
    await rodar('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', lista, '-ar', '44100', '-ac', '1', saida]);
    return { duracao: t + 0.1, falas: saidaFalas };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// ---------- FUNDO ----------
const DEGRADES = {
  noite: ['0x0b0a1a', '0x2a1050', '0x0a2a4a'], brasa: ['0x1b0a05', '0x5a1e08', '0x2a0a1a'],
  oceano: ['0x02121f', '0x08405a', '0x0b1f3a'], neon: ['0x10031f', '0x3a0a5a', '0x02303a'],
};
async function montarVideo(audio, duracao, fundo, saida) {
  const D = duracao.toFixed(3);
  if (fundo?.tipo === 'midia') {
    const m = db.buscar('midias', fundo.midiaId);
    if (!m) throw new Error('O vídeo de fundo não existe mais na biblioteca.');
    // vídeo seu em loop, preenchendo a tela vertical; o som dele sai (fica só a narração)
    await rodar('ffmpeg', ['-y', '-stream_loop', '-1', '-i', path.join(config.paths.midias, m.arquivo), '-i', audio,
      '-filter_complex', '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=yuv420p[v]',
      '-map', '[v]', '-map', '1:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-t', D, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', saida]);
    return;
  }
  const [c0, c1, c2] = DEGRADES[fundo?.cor] || DEGRADES.noite;
  // degradê que gira devagar + grão leve (não fica "chapado")
  await rodar('ffmpeg', ['-y', '-f', 'lavfi', '-i', `gradients=s=1080x1920:r=30:c0=${c0}:c1=${c1}:c2=${c2}:nb_colors=3:speed=0.008:d=${D}`, '-i', audio,
    '-filter_complex', '[0:v]noise=alls=6:allf=t,format=yuv420p[v]', '-map', '[v]', '-map', '1:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-t', D,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', saida]);
}

/**
 * Roteiro -> vídeo narrado na biblioteca.
 * @param {object} p { roteiro, fundo: { tipo: 'cor'|'midia', cor, midiaId }, atualizar }
 */
export async function narrarRoteiro({ roteiro, fundo, atualizar = () => {} }) {
  const falas = (roteiro.falas || []).map((f) => ({ texto: String(f.texto).trim(), fala: f.fala })).filter((f) => f.texto);
  if (!falas.length) throw new Error('O roteiro está vazio.');
  const pendente = falas.find((f) => /\[[^\]]+\]/.test(f.texto));
  if (pendente) throw new Error(`Complete o roteiro antes de narrar: "${pendente.texto.slice(0, 60)}"`);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'os-narra-'));
  try {
    const provedor = settings.get('narracaoProvedor') === 'elevenlabs' ? 'elevenlabs' : 'kokoro';
    atualizar(5, provedor === 'kokoro' ? 'Preparando a voz…' : 'Falando com a ElevenLabs…');
    const audio = path.join(tmp, 'narracao.wav');
    const r = provedor === 'elevenlabs' ? await narrarElevenLabs(falas, audio, atualizar) : await narrarKokoro(falas, audio, atualizar);

    atualizar(65, 'Montando o vídeo com o fundo…');
    const id = crypto.randomUUID();
    const arquivo = `${id}.mp4`;
    await montarVideo(audio, r.duracao, fundo, path.join(config.paths.midias, arquivo));
    await gerarMiniatura(path.join(config.paths.midias, arquivo), path.join(config.paths.midias, `${id}.jpg`), 1);

    // A legenda já sai pronta (transcrição com o horário de cada fala)
    const titulo = String(roteiro.titulo || roteiro.tema || 'Vídeo narrado').slice(0, 100);
    const midia = db.criar('midias', {
      id, titulo, arquivo, legenda: null, miniatura: `${id}.jpg`, duracao: r.duracao, origem: 'narracao', url: '', roteiroId: roteiro.id || null,
    });
    const arq = arquivoTranscricao(midia);
    fs.writeFileSync(arq, JSON.stringify({ provedor: `narracao-${provedor}`, criadoEm: new Date().toISOString(), falas: r.falas }));
    db.atualizar('midias', id, { transcricao: path.basename(arq) });
    db.log('narracao', `Vídeo narrado (${provedor}): ${titulo}`);
    atualizar(100, 'Narração pronta');
    return { midia: db.buscar('midias', id) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
