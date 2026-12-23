// ============================================================
// servicos/ffmpeg.js — Roda o FFmpeg e o FFprobe com segurança
// Usamos lista de argumentos (sem "shell"): nada que o usuário digita
// consegue virar um comando perigoso no computador.
// ============================================================
import { spawn } from 'child_process';
import { config } from '../config.js';

/**
 * Roda um programa e devolve o que ele escreveu na saída.
 * @param {string}   programa  caminho do ffmpeg/ffprobe
 * @param {string[]} args      argumentos
 * @param {object}   op        { onLinha(linha), binario: true para receber Buffer, sinal: AbortSignal }
 */
export function rodar(programa, args, op = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(programa, args, { windowsHide: true });
    const saida = [];
    let erro = '';
    let resto = '';
    if (op.sinal) op.sinal.addEventListener('abort', () => proc.kill('SIGKILL'), { once: true });

    proc.stdout.on('data', (d) => saida.push(d));
    proc.stderr.on('data', (d) => {
      const texto = String(d);
      erro = (erro + texto).slice(-20000); // guarda só o final (é onde o erro aparece)
      if (!op.onLinha) return;
      const linhas = (resto + texto).split(/\r|\n/);
      resto = linhas.pop();
      linhas.filter(Boolean).forEach(op.onLinha);
    });
    proc.on('error', (e) => reject(new Error(
      e.code === 'ENOENT'
        ? `Não encontrei o programa "${programa}". Instale o FFmpeg (veja o README, passo 1) e abra o editor de novo.`
        : `Não consegui rodar ${programa}: ${e.message}`,
    )));
    proc.on('close', (codigo) => {
      if (op.sinal?.aborted) return reject(new Error('Cancelado.'));
      const buf = Buffer.concat(saida);
      if (codigo === 0) return resolve(op.binario ? buf : buf.toString('utf8'));
      const ultimas = erro.trim().split('\n').filter((l) => !/^\s*(frame=|size=)/.test(l)).slice(-6).join('\n');
      const e = new Error(ultimas || `${programa} terminou com erro ${codigo}`);
      e.logCompleto = erro;
      reject(e);
    });
  });
}

export const ffmpeg = (args, op) => rodar(config.ffmpeg, args, op);
export const ffprobe = (args, op) => rodar(config.ffprobe, args, op);

// Versão instalada (ou null se não estiver instalado)
export async function versaoFFmpeg() {
  try {
    const out = await ffmpeg(['-hide_banner', '-version']);
    return (out.match(/version\s+(\S+)/) || [])[1] || 'desconhecida';
  } catch {
    return null;
  }
}

// ---------- LATÊNCIA DO REDUTOR DE RUÍDO ----------
// O filtro "afftdn" atrasa o som alguns milissegundos. Parece pouco,
// mas a boca fica fora de sincronia com a voz. Medimos o atraso UMA vez
// (um "clique" de teste passa pelo filtro) e compensamos na exportação.
export const FILTRO_RUIDO = 'afftdn=nf=-25';
let latencia = null;
export function latenciaRuido() {
  if (latencia !== null) return Promise.resolve(latencia);
  return ffmpeg(['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', "aevalsrc='if(eq(n,24000),0.9,0)':s=48000:d=1.5",
    '-af', FILTRO_RUIDO, '-f', 'f32le', '-ac', '1', 'pipe:1'], { binario: true })
    .then((b) => {
      const amostras = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + Math.floor(b.length / 4) * 4));
      let maior = 0;
      let pos = 24000;
      for (let i = 0; i < amostras.length; i++) if (Math.abs(amostras[i]) > maior) { maior = Math.abs(amostras[i]); pos = i; }
      const atraso = pos - 24000;
      latencia = atraso > 0 && atraso < 9600 ? atraso : 0; // valor absurdo? não compensa
      return latencia;
    })
    .catch(() => (latencia = 0));
}
