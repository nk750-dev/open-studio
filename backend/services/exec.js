// ============================================================
// exec.js — Roda programas externos (ffmpeg, ffprobe, yt-dlp)
// Usamos lista de argumentos (sem "shell"): nenhum texto digitado
// pelo usuário consegue virar um comando perigoso.
// ============================================================
import { spawn } from 'child_process';

/**
 * Roda um programa e devolve tudo que ele escreveu.
 * @param {string}   programa  ex.: 'ffmpeg'
 * @param {string[]} args      argumentos
 * @param {object}   op        { onLinha: função chamada a cada linha (para progresso) }
 */
export function rodar(programa, args, op = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(programa, args, { windowsHide: true });
    let saida = '';
    let erro = '';
    let resto = '';

    // Quebra a saída em linhas para quem quer acompanhar o progresso
    const porLinha = (pedaco) => {
      if (!op.onLinha) return;
      const linhas = (resto + pedaco).split(/\r|\n/);
      resto = linhas.pop();
      linhas.filter(Boolean).forEach(op.onLinha);
    };

    proc.stdout.on('data', (d) => { saida += d; porLinha(String(d)); });
    proc.stderr.on('data', (d) => { erro += d; porLinha(String(d)); });
    proc.on('error', (e) =>
      reject(new Error(`Não encontrei o programa "${programa}". Ele está instalado? Veja Tutoriais → Instalação. (${e.code})`))
    );
    proc.on('close', (codigo) => {
      if (codigo === 0) return resolve(saida);
      // Mostra só as últimas linhas do erro (as que importam)
      const ultimas = erro.trim().split('\n').slice(-4).join('\n');
      reject(new Error(ultimas || `${programa} terminou com erro ${codigo}`));
    });
  });
}

// Descobre a versão de um programa (ou null se não estiver instalado)
export async function versao(programa, args = ['-version']) {
  try {
    const out = await rodar(programa, args);
    const linha = out.split('\n')[0].trim();
    const v = linha.match(/version\s+([\w.\-]+)/); // "ffmpeg version 6.1.1-3ubuntu5 ..." -> "6.1.1-3ubuntu5"
    return (v ? v[1] : linha).slice(0, 40);
  } catch {
    return null;
  }
}

// Duração de um vídeo em segundos (usa o ffprobe)
export async function duracaoVideo(arquivo) {
  const out = await rodar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arquivo]);
  return Number(out.trim()) || 0;
}

// O vídeo tem faixa de áudio? (vídeos de tela/GIF muitas vezes não têm)
export async function temAudio(arquivo) {
  const out = await rodar('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', arquivo]);
  return out.trim().length > 0;
}

// Tamanho do vídeo em pixels: { largura, altura }
export async function tamanhoVideo(arquivo) {
  const out = await rodar('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', arquivo]);
  const [largura, altura] = out.trim().split('x').map(Number);
  return { largura: largura || 1920, altura: altura || 1080 };
}
