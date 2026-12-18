// ============================================================
// videoEditor.js — Editor automático de vídeos (usa o FFmpeg)
// Transforma qualquer vídeo em formato vertical 9:16 (TikTok/Reels/Shorts),
// corta o trecho desejado, muda a velocidade e escreve um título
// chamativo em cima + o @ da sua página embaixo.
// ============================================================
import { spawn } from 'child_process';  // Roda programas externos (ffmpeg) a partir do Node
import fs from 'fs';
import path from 'path';
import os from 'os';
import { config } from '../config.js';

// Roda um comando e devolve a saída. Usamos lista de argumentos (sem "shell"),
// assim nenhum texto digitado pelo usuário vira comando perigoso.
function rodar(programa, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(programa, args);
    let saida = '';
    let erro = '';
    proc.stdout.on('data', (d) => (saida += d));
    proc.stderr.on('data', (d) => (erro += d));
    proc.on('error', (e) =>
      reject(new Error(`Não encontrei o programa "${programa}". O FFmpeg está instalado? (${e.message})`))
    );
    proc.on('close', (codigo) =>
      codigo === 0 ? resolve(saida) : reject(new Error(erro.split('\n').slice(-6).join('\n')))
    );
  });
}

// Pergunta ao ffprobe se o vídeo tem áudio (alguns vídeos não têm)
async function temAudio(arquivo) {
  const out = await rodar('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', arquivo]);
  return out.trim().length > 0;
}

// Prepara um caminho para ser usado dentro de um filtro do FFmpeg
// (no Windows "C:\pasta" precisa virar "C\:/pasta")
function caminhoFiltro(p) {
  return `'${p.replace(/\\/g, '/').replace(/:/g, '\\:')}'`;
}

// Quebra um texto longo em várias linhas (para caber na tela do celular)
function quebrarLinhas(texto, max = 22) {
  const palavras = texto.trim().split(/\s+/);
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > max) {
      if (atual) linhas.push(atual);
      atual = p;
    } else {
      atual = (atual + ' ' + p).trim();
    }
  }
  if (atual) linhas.push(atual);
  return linhas.join('\n');
}

// Monta um "drawtext" (texto desenhado no vídeo). O texto vai num arquivo
// temporário — assim acentos, aspas e emojis não quebram o comando.
function filtroTexto(texto, { y, tamanho }, temporarios) {
  if (!texto || !config.fontFile) return null;
  const arq = path.join(os.tmpdir(), `vf-texto-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  fs.writeFileSync(arq, quebrarLinhas(texto), 'utf8');
  temporarios.push(arq);
  return [
    `drawtext=fontfile=${caminhoFiltro(config.fontFile)}`,
    `textfile=${caminhoFiltro(arq)}`,
    'expansion=none',                            // texto literal: "%" não vira código especial
    'fontcolor=white',
    `fontsize=${tamanho}`,
    'line_spacing=12',
    'box=1:boxcolor=black@0.55:boxborderw=24',   // fundo escuro atrás do texto = mais leitura
    'x=(w-text_w)/2',                            // centralizado na horizontal
    `y=${y}`,
  ].join(':');
}

/**
 * Edita um vídeo.
 * @param {string} entrada  caminho do vídeo original
 * @param {string} saida    caminho onde salvar o resultado (.mp4)
 * @param {object} op       opções: inicio, duracao, velocidade, titulo, rodape, volume
 */
export async function editarVideo(entrada, saida, op = {}) {
  const temporarios = [];
  try {
    const velocidade = Math.min(Math.max(Number(op.velocidade) || 1, 0.5), 2); // limita entre 0.5x e 2x
    const volume = Math.min(Math.max(op.volume === undefined ? 1 : Number(op.volume), 0), 2);

    // ---------- CADEIA DE VÍDEO ----------
    // 1) muda velocidade  2) duplica o vídeo em [a] e [b]
    // 3) [a] vira fundo desfocado em tela cheia 1080x1920
    // 4) [b] é o vídeo original inteiro, centralizado por cima
    const partes = [
      `[0:v]setpts=PTS/${velocidade},split[a][b]`,
      `[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[fundo]`,
      `[b]scale=1080:1920:force_original_aspect_ratio=decrease[frente]`,
    ];
    // 5) junta frente + fundo e escreve os textos
    const textos = [
      filtroTexto(op.titulo, { y: 160, tamanho: 64 }, temporarios),          // título no topo
      filtroTexto(op.rodape, { y: 'h-text_h-220', tamanho: 44 }, temporarios), // @ da página embaixo
    ].filter(Boolean);
    partes.push(`[fundo][frente]overlay=(W-w)/2:(H-h)/2${textos.length ? ',' + textos.join(',') : ''}[v]`);

    // ---------- CADEIA DE ÁUDIO ----------
    const audio = await temAudio(entrada);
    if (audio) partes.push(`[0:a]atempo=${velocidade},volume=${volume}[a2]`);

    // ---------- ARGUMENTOS DO FFMPEG ----------
    const args = ['-y'];                                                  // -y = sobrescreve se já existir
    if (Number(op.inicio) > 0) args.push('-ss', String(Number(op.inicio))); // começa no segundo X
    if (Number(op.duracao) > 0) args.push('-t', String(Number(op.duracao) * velocidade)); // dura Y segundos
    args.push('-i', entrada, '-filter_complex', partes.join(';'), '-map', '[v]');
    if (audio) args.push('-map', '[a2]', '-c:a', 'aac', '-b:a', '128k');
    args.push(
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', // compressão boa e rápida
      '-pix_fmt', 'yuv420p',                                  // compatível com celulares
      '-r', '30',                                             // 30 quadros por segundo
      '-movflags', '+faststart',                              // vídeo começa a tocar mais rápido na web
      saida
    );

    await rodar('ffmpeg', args);
    return saida;
  } finally {
    // Apaga os arquivos de texto temporários, dando certo ou errado
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
}

// Gera uma miniatura (imagem .jpg) do vídeo editado, para mostrar no painel
export async function gerarMiniatura(video, imagem) {
  await rodar('ffmpeg', ['-y', '-ss', '1', '-i', video, '-frames:v', '1', '-vf', 'scale=270:-1', imagem]);
  return imagem;
}
