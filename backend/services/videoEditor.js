// ============================================================
// videoEditor.js — Editor automático de vídeos (usa o FFmpeg)
// Transforma qualquer vídeo em vertical 9:16 (TikTok/Reels/Shorts):
//  • fundo desfocado + vídeo inteiro no centro
//  • corte (início/duração) e velocidade
//  • título em cima, @ da página embaixo
//  • legendas grandes estilo TikTok (3 palavras por vez)
// ============================================================
import fs from 'fs';
import path from 'path';
import os from 'os';
import { rodar } from './exec.js';
import { settings } from './settings.js';

// Pergunta ao ffprobe se o vídeo tem áudio
async function temAudio(arquivo) {
  const out = await rodar('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', arquivo]);
  return out.trim().length > 0;
}

// Caminho dentro de um filtro do FFmpeg ("C:\pasta" -> 'C\:/pasta')
const caminhoFiltro = (p) => `'${p.replace(/\\/g, '/').replace(/:/g, '\\:')}'`;

// Quebra um texto em linhas de no máximo N caracteres
function quebrarLinhas(texto, max = 22) {
  const linhas = [];
  let atual = '';
  for (const p of texto.trim().split(/\s+/)) {
    if ((atual + ' ' + p).trim().length > max && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = (atual + ' ' + p).trim();
  }
  if (atual) linhas.push(atual);
  return linhas.join('\n');
}

/**
 * Cria um filtro drawtext. O texto vai num arquivo temporário,
 * assim acentos, aspas, % e emojis não quebram o comando.
 */
function drawtext(texto, estilo, temporarios) {
  const fonte = settings.fonte();
  if (!texto || !fonte) return null;
  const arq = path.join(os.tmpdir(), `vf-${process.pid}-${temporarios.length}-${Date.now()}.txt`);
  fs.writeFileSync(arq, estilo.semQuebra ? texto : quebrarLinhas(texto, estilo.max || 22), 'utf8');
  temporarios.push(arq);
  return [
    `drawtext=fontfile=${caminhoFiltro(fonte)}`,
    `textfile=${caminhoFiltro(arq)}`,
    'expansion=none',                     // texto literal
    `fontcolor=${estilo.cor || 'white'}`,
    `fontsize=${estilo.tamanho}`,
    'line_spacing=10',
    estilo.caixa ? 'box=1:boxcolor=black@0.55:boxborderw=24' : 'borderw=7:bordercolor=black', // fundo ou contorno
    'x=(w-text_w)/2',
    `y=${estilo.y}`,
    estilo.quando ? `enable='between(t,${estilo.quando[0].toFixed(2)},${estilo.quando[1].toFixed(2)})'` : null,
  ].filter(Boolean).join(':');
}

/**
 * Transforma falas em blocos de 3 palavras com horário próprio
 * (a duração de cada fala é dividida pelas palavras).
 */
function blocosDeLegenda(falas, palavrasPorBloco = 3) {
  const blocos = [];
  for (const f of falas) {
    const palavras = f.texto.split(/\s+/).filter(Boolean);
    if (!palavras.length) continue;
    const porPalavra = (f.fim - f.inicio) / palavras.length;
    for (let i = 0; i < palavras.length; i += palavrasPorBloco) {
      const ini = f.inicio + i * porPalavra;
      const fim = f.inicio + Math.min(i + palavrasPorBloco, palavras.length) * porPalavra;
      blocos.push({ inicio: ini, fim, texto: palavras.slice(i, i + palavrasPorBloco).join(' ').toUpperCase() });
    }
  }
  return blocos;
}

/**
 * Edita um vídeo.
 * @param {string} entrada  vídeo original
 * @param {string} saida    onde salvar (.mp4)
 * @param {object} op       { inicio, duracao, velocidade, volume, titulo, rodape,
 *                            legendas: [{inicio, fim, texto}] com horários DO VÍDEO ORIGINAL,
 *                            onProgresso: (0-100) => {} }
 */
export async function editarVideo(entrada, saida, op = {}) {
  const temporarios = [];
  try {
    const velocidade = Math.min(Math.max(Number(op.velocidade) || 1, 0.5), 2);
    const volume = Math.min(Math.max(op.volume === undefined || op.volume === '' ? 1 : Number(op.volume), 0), 2);
    const inicio = Math.max(Number(op.inicio) || 0, 0);
    const duracao = Math.max(Number(op.duracao) || 0, 0);

    // ---------- VÍDEO: fundo desfocado + frente centralizada ----------
    const partes = [
      `[0:v]setpts=PTS/${velocidade},split[a][b]`,
      `[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[fundo]`,
      `[b]scale=1080:1920:force_original_aspect_ratio=decrease[frente]`,
    ];

    // ---------- TEXTOS ----------
    const textos = [
      drawtext(op.titulo, { y: 170, tamanho: 64, caixa: true }, temporarios),
      drawtext(op.rodape, { y: 'h-text_h-150', tamanho: 42, caixa: true, max: 40 }, temporarios),
    ];

    // Legendas: converte horário do vídeo original -> horário do corte (considerando velocidade)
    if (Array.isArray(op.legendas) && op.legendas.length) {
      const fimCorte = duracao ? inicio + duracao : Infinity;
      const doCorte = op.legendas
        .filter((f) => f.fim > inicio && f.inicio < fimCorte)
        .map((f) => ({
          texto: f.texto,
          inicio: (Math.max(f.inicio, inicio) - inicio) / velocidade,
          fim: (Math.min(f.fim, fimCorte) - inicio) / velocidade,
        }));
      for (const b of blocosDeLegenda(doCorte)) {
        textos.push(drawtext(b.texto, { y: '(h*0.68)', tamanho: 76, cor: '#FFE14D', semQuebra: true, quando: [b.inicio, b.fim] }, temporarios));
      }
    }

    const filtrosTexto = textos.filter(Boolean);
    partes.push(`[fundo][frente]overlay=(W-w)/2:(H-h)/2${filtrosTexto.length ? ',' + filtrosTexto.join(',') : ''}[v]`);

    // ---------- ÁUDIO ----------
    const audio = await temAudio(entrada);
    if (audio) partes.push(`[0:a]atempo=${velocidade},volume=${volume}[a2]`);

    // Muitos filtros (legendas longas) passam do limite da linha de comando do Windows:
    // por isso o filtro vai num arquivo (-filter_complex_script).
    const arqFiltro = path.join(os.tmpdir(), `vf-filtro-${process.pid}-${Date.now()}.txt`);
    fs.writeFileSync(arqFiltro, partes.join(';\n'), 'utf8');
    temporarios.push(arqFiltro);

    const args = ['-y', '-hide_banner'];
    if (inicio > 0) args.push('-ss', String(inicio));
    if (duracao > 0) args.push('-t', String(duracao));
    args.push('-i', entrada, '-filter_complex_script', arqFiltro, '-map', '[v]');
    if (audio) args.push('-map', '[a2]', '-c:a', 'aac', '-b:a', '128k');
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', saida);

    // Progresso: o ffmpeg escreve "time=00:00:12.34"; comparamos com a duração final
    const total = (duracao || Number(op.duracaoTotal) || 0) / velocidade;
    await rodar('ffmpeg', args, {
      onLinha: (l) => {
        const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
        if (m && total && op.onProgresso) op.onProgresso(Math.min(99, ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / total) * 100));
      },
    });
    return saida;
  } finally {
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
}

// Miniatura .jpg do vídeo (para mostrar no painel)
export async function gerarMiniatura(video, imagem, segundo = 1) {
  await rodar('ffmpeg', ['-y', '-ss', String(segundo), '-i', video, '-frames:v', '1', '-vf', 'scale=360:-2', imagem]);
  return imagem;
}
