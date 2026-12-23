// ============================================================
// servicos/midias.js — Biblioteca de mídias (vídeos, imagens, áudios)
// Ao receber um arquivo, descobre tudo sobre ele (duração, tamanho, se tem som)
// e prepara o que a linha do tempo mostra: miniatura, tira de quadros e onda do áudio.
// Os dados ficam em storage/midias/biblioteca.json
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { ffmpeg, ffprobe } from './ffmpeg.js';
import { novoId } from '../../shared/modelo.js';

const ARQ_DB = path.join(config.pastas.midias, 'biblioteca.json');
const pasta = config.pastas.midias;

// Extensões aceitas (o resto é recusado com uma mensagem clara)
export const EXTENSOES = {
  video: ['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi', '.gif', '.3gp'],
  imagem: ['.jpg', '.jpeg', '.png', '.webp', '.bmp'],
  audio: ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac'],
};
export const TODAS_EXTENSOES = Object.values(EXTENSOES).flat();

// ---------- "BANCO" SIMPLES EM ARQUIVO JSON ----------
function ler() {
  try { return JSON.parse(fs.readFileSync(ARQ_DB, 'utf8')); } catch { return {}; }
}
function gravar(db) {
  // Grava num arquivo temporário e renomeia: se a luz acabar no meio, o arquivo antigo continua inteiro
  fs.writeFileSync(ARQ_DB + '.tmp', JSON.stringify(db, null, 2));
  fs.renameSync(ARQ_DB + '.tmp', ARQ_DB);
}
export const listar = () => Object.values(ler()).sort((a, b) => b.criadoEm - a.criadoEm);
export const buscar = (id) => ler()[id] || null;
export const todas = () => ler();
export const caminho = (m) => path.join(pasta, path.basename(m.arquivo));

// ---------- ANÁLISE DO ARQUIVO ----------
/**
 * Usa o ffprobe para descobrir o tipo e as medidas.
 * Cuidado com vídeos de celular: muitos são gravados "deitados" com uma etiqueta
 * de rotação. Aqui trocamos largura e altura quando o vídeo está girado 90°.
 */
export async function analisar(arquivo) {
  const out = await ffprobe(['-v', 'error', '-show_streams', '-show_format', '-of', 'json', arquivo]);
  const info = JSON.parse(out);
  const streams = info.streams || [];
  const formato = info.format || {};
  // Capa de MP3 é um "vídeo" de 1 quadro marcado como attached_pic: não conta como vídeo
  const v = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const a = streams.find((s) => s.codec_type === 'audio');
  if (!v && !a) throw new Error('Esse arquivo não tem imagem nem som que eu consiga ler.');

  const ehImagem = v && (/image2|_pipe|png|webp/.test(formato.format_name || '') && !/gif/.test(formato.format_name || '')) && !a;
  const tipo = ehImagem ? 'imagem' : v ? 'video' : 'audio';

  let largura = v ? Number(v.width) || 0 : 0;
  let altura = v ? Number(v.height) || 0 : 0;
  const rot = Number(v?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? v?.tags?.rotate ?? 0);
  if (Math.abs(rot) % 180 === 90) [largura, altura] = [altura, largura];

  let duracao = Number(formato.duration) || Number(v?.duration) || Number(a?.duration) || 0;
  if (tipo === 'imagem') duracao = 0;
  const [n, d] = String(v?.avg_frame_rate || v?.r_frame_rate || '30/1').split('/').map(Number);
  const fps = d ? n / d : 30;
  if (tipo !== 'imagem' && !(duracao > 0)) throw new Error('Não consegui descobrir a duração desse arquivo. Ele pode estar corrompido.');
  return { tipo, largura, altura, duracao, temAudio: Boolean(a), fps: Number.isFinite(fps) && fps > 0 ? Math.round(fps * 100) / 100 : 30 };
}

// Miniatura (para a biblioteca) e tira de quadros (para a linha do tempo)
async function gerarImagens(m) {
  const origem = caminho(m);
  const mini = `${m.id}_mini.jpg`;
  const tira = `${m.id}_tira.jpg`;
  if (m.tipo === 'audio') return {};
  const seg = m.tipo === 'video' ? Math.min(1, m.duracao / 3) : 0;
  await ffmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(seg), '-i', origem, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', path.join(pasta, mini)]);
  if (m.tipo === 'imagem') return { miniatura: mini, tira: mini, quadrosTira: 1 };
  // 12 quadros espalhados pelo vídeo, lado a lado, 72 px de altura
  const N = 12;
  await ffmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-i', origem, '-vf',
    `fps=${(N / Math.max(0.5, m.duracao)).toFixed(5)},scale=-2:72,tile=${N}x1`, '-frames:v', '1', '-q:v', '5', path.join(pasta, tira)]);
  return { miniatura: mini, tira, quadrosTira: N };
}

// Onda do áudio: até 4000 picos (0–100) para desenhar na linha do tempo
async function gerarOnda(m) {
  if (!m.temAudio) return null;
  const pcm = await ffmpeg(['-hide_banner', '-loglevel', 'error', '-i', caminho(m), '-vn', '-ac', '1', '-ar', '4000', '-f', 's16le', 'pipe:1'], { binario: true });
  const amostras = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + Math.floor(pcm.length / 2) * 2));
  const total = Math.min(4000, Math.max(1, Math.round(m.duracao * 50)));
  const porPico = Math.max(1, Math.floor(amostras.length / total));
  const picos = [];
  for (let i = 0; i < total; i++) {
    let max = 0;
    for (let j = i * porPico; j < Math.min(amostras.length, (i + 1) * porPico); j++) max = Math.max(max, Math.abs(amostras[j]));
    picos.push(Math.round((max / 32768) * 100));
  }
  const arq = `${m.id}_onda.json`;
  fs.writeFileSync(path.join(pasta, arq), JSON.stringify(picos));
  return arq;
}

/**
 * Registra um arquivo que acabou de chegar.
 * @param temporario  caminho onde o upload foi salvo
 * @param nomeOriginal nome que o arquivo tinha no computador da pessoa
 */
export async function registrar(temporario, nomeOriginal) {
  const ext = path.extname(nomeOriginal || '').toLowerCase();
  if (!TODAS_EXTENSOES.includes(ext)) {
    fs.rmSync(temporario, { force: true });
    throw new Error(`O formato "${ext || 'sem extensão'}" não é aceito. Use vídeo (MP4, MOV, WEBM), imagem (JPG, PNG) ou áudio (MP3, WAV, M4A).`);
  }
  const id = novoId('m');
  const arquivo = `${id}${ext}`;
  fs.renameSync(temporario, path.join(pasta, arquivo));
  let m = { id, nome: String(nomeOriginal).slice(0, 120), arquivo, criadoEm: Date.now() };
  try {
    m = { ...m, ...(await analisar(path.join(pasta, arquivo))) };
    m = { ...m, ...(await gerarImagens(m)) };
    m.onda = await gerarOnda(m).catch(() => null);
  } catch (e) {
    fs.rmSync(path.join(pasta, arquivo), { force: true });
    throw e;
  }
  const db = ler();
  db[id] = m;
  gravar(db);
  return m;
}

// Apaga a mídia e tudo que foi gerado a partir dela
export function apagar(id) {
  const db = ler();
  const m = db[id];
  if (!m) return false;
  for (const a of [m.arquivo, m.miniatura, m.tira, m.onda]) if (a) fs.rmSync(path.join(pasta, path.basename(a)), { force: true });
  delete db[id];
  gravar(db);
  return true;
}

/**
 * CONGELAR QUADRO: tira uma foto (PNG) de um instante do vídeo e guarda como nova mídia.
 */
export async function congelarQuadro(id, segundo) {
  const m = buscar(id);
  if (!m || m.tipo !== 'video') throw new Error('Só dá para congelar quadros de vídeos.');
  const s = Math.min(Math.max(0, Number(segundo) || 0), Math.max(0, m.duracao - 0.05));
  const tmp = path.join(config.pastas.temp, `quadro_${Date.now()}.png`);
  await ffmpeg(['-y', '-hide_banner', '-loglevel', 'error', '-ss', s.toFixed(3), '-i', caminho(m), '-frames:v', '1', tmp]);
  return registrar(tmp, `${path.parse(m.nome).name} - quadro ${s.toFixed(1)}s.png`);
}

/**
 * SILÊNCIOS: descobre onde ninguém fala, dentro de um trecho do arquivo.
 * @param sensibilidade  'natural' (pausas ≥ 0,6 s) ou 'agressivo' (≥ 0,35 s)
 * @returns [{ini, fim}] em segundos do arquivo
 */
export async function detectarSilencios(id, inicio = 0, fim = null, sensibilidade = 'natural', limiarDb = -33) {
  const m = buscar(id);
  if (!m || !m.temAudio) throw new Error('Esse clipe não tem som, então não há silêncio para cortar.');
  const ini = Math.max(0, Number(inicio) || 0);
  const ate = Math.min(m.duracao, fim === null ? m.duracao : Number(fim));
  const minimo = sensibilidade === 'agressivo' ? 0.35 : 0.6;
  let log = '';
  await ffmpeg(['-hide_banner', '-ss', String(ini), '-t', String(Math.max(0.1, ate - ini)), '-i', caminho(m), '-vn',
    '-af', `silencedetect=noise=${Math.round(limiarDb)}dB:d=${minimo}`, '-f', 'null', '-'], { onLinha: (l) => (log += l + '\n') });
  const comeco = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((x) => Math.max(0, Number(x[1])));
  const final = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((x) => Number(x[1]));
  return comeco.map((s, i) => ({ ini: ini + s, fim: ini + (final[i] ?? ate - ini) }));
}
