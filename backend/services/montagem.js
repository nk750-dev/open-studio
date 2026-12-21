// ============================================================
// montagem.js — Junta vários vídeos num só, com transições
//
// Como funciona (FFmpeg):
//  1) Cada vídeo é "padronizado": mesmo tamanho, 30 qps, mesmo formato de cor
//     e de áudio (sem isso o FFmpeg se recusa a emendar).
//  2) As imagens se misturam com o filtro "xfade" (58 transições prontas).
//  3) O som se mistura com "acrossfade" (um some enquanto o outro entra),
//     então não existe corte seco nem "clique" na emenda.
//  4) Opcional: um "whoosh" (som de passagem) sintetizado na hora em cada
//     transição — sem arquivos de terceiros, sem direitos autorais.
// ============================================================
import fs from 'fs';
import os from 'os';
import path from 'path';
import { rodar, temAudio, duracaoVideo, tamanhoVideo } from './exec.js';

// Transições oferecidas no painel (nomes do FFmpeg) — as que mais aparecem em vídeos virais
export const TRANSICOES = {
  corte: 'Corte seco',
  fade: 'Dissolver',
  fadeblack: 'Fade preto',
  fadewhite: 'Flash branco',
  smoothleft: 'Deslizar ←',
  smoothup: 'Deslizar ↑',
  slideleft: 'Empurrar ←',
  coverup: 'Cobrir ↑',
  zoomin: 'Zoom',
  circleopen: 'Círculo',
  wipeleft: 'Cortina',
  hblur: 'Desfoque',
  pixelize: 'Pixelizar',
  radial: 'Radial',
  squeezeh: 'Espremer',
  aleatoria: 'Variar',
};
// Ordem usada quando a escolha é "Variar"
const VARIACAO = ['smoothleft', 'zoomin', 'fadeblack', 'smoothup', 'circleopen', 'slideleft', 'hblur', 'coverup'];

// Quais transições ESTE FFmpeg conhece (versões antigas têm menos). Lido uma vez.
let suportadas = null;
async function transicoesSuportadas() {
  if (suportadas) return suportadas;
  try {
    const ajuda = await rodar('ffmpeg', ['-hide_banner', '-h', 'filter=xfade']);
    suportadas = new Set([...ajuda.matchAll(/^\s+(\w+)\s+-?\d+\s/gm)].map((m) => m[1]));
  } catch {
    suportadas = new Set();
  }
  return suportadas;
}

/**
 * @param {string[]} arquivos   vídeos na ordem
 * @param {string}   saida      .mp4 final
 * @param {object}   op         { transicao, duracao (s), whoosh (bool), onProgresso }
 * @returns {{ duracao: number }}
 */
export async function montarVideos(arquivos, saida, op = {}) {
  if (arquivos.length < 2) throw new Error('Escolha pelo menos 2 vídeos para montar.');
  const temporarios = [];
  try {
    // ---- Informações de cada vídeo ----
    const infos = [];
    for (const a of arquivos) {
      infos.push({ duracao: await duracaoVideo(a), audio: await temAudio(a) });
    }
    if (infos.some((i) => i.duracao < 0.5)) throw new Error('Um dos vídeos é curto demais (menos de meio segundo).');
    // Tamanho final = tamanho do PRIMEIRO vídeo (os outros se encaixam nele)
    const { largura, altura } = await tamanhoVideo(arquivos[0]);
    const W = Math.round(largura / 2) * 2;
    const H = Math.round(altura / 2) * 2;

    // ---- Transição e duração (nunca maior que metade do vídeo mais curto) ----
    const conhecidas = await transicoesSuportadas();
    const pedida = TRANSICOES[op.transicao] ? op.transicao : 'fade';
    const seco = pedida === 'corte';
    const menor = Math.min(...infos.map((i) => i.duracao));
    const T = seco ? 0 : Math.max(0.1, Math.min(Number(op.duracao) || 0.5, 1.5, menor / 2 - 0.05));
    const nomeDaTransicao = (i) => {
      const t = pedida === 'aleatoria' ? VARIACAO[i % VARIACAO.length] : pedida;
      return conhecidas.has(t) ? t : 'fade'; // FFmpeg antigo sem essa transição? usa "dissolver"
    };

    // ---- Padroniza cada entrada ----
    const partes = [];
    infos.forEach((inf, i) => {
      partes.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,` +
        `fps=30,format=yuv420p,setsar=1,settb=AVTB,trim=duration=${inf.duracao.toFixed(3)},setpts=PTS-STARTPTS[v${i}]`);
      // Sem áudio? cria silêncio do mesmo tamanho (para emendar igual aos outros)
      partes.push(inf.audio
        ? `[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=duration=${inf.duracao.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`
        : `anullsrc=r=48000:cl=stereo,atrim=duration=${inf.duracao.toFixed(3)}[a${i}]`);
    });

    // ---- Emendas ----
    let total;
    const momentos = []; // segundo em que cada transição acontece (para o whoosh)
    if (seco) {
      partes.push(`${infos.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${infos.length}:v=1:a=1[vx][ax]`);
      total = infos.reduce((t, i) => t + i.duracao, 0);
    } else {
      let v = '[v0]', a = '[a0]';
      let acumulado = infos[0].duracao;
      for (let i = 1; i < infos.length; i++) {
        const offset = acumulado - T;            // a transição começa T segundos antes do fim
        const vOut = i === infos.length - 1 ? '[vx]' : `[vm${i}]`;
        const aOut = i === infos.length - 1 ? '[ax]' : `[am${i}]`;
        partes.push(`${v}[v${i}]xfade=transition=${nomeDaTransicao(i - 1)}:duration=${T.toFixed(3)}:offset=${offset.toFixed(3)}${vOut}`);
        partes.push(`${a}[a${i}]acrossfade=d=${T.toFixed(3)}:c1=tri:c2=tri${aOut}`);
        momentos.push(offset);
        acumulado = acumulado + infos[i].duracao - T;
        v = vOut; a = aOut;
      }
      total = acumulado;
    }

    // ---- Whoosh: ruído rosa filtrado que sobe e some (som de "passagem") ----
    let audioFinal = '[ax]';
    if (op.whoosh && momentos.length) {
      momentos.forEach((m, k) => {
        const atraso = Math.max(0, Math.round((m + T / 2 - 0.3) * 1000)); // pico no meio da transição
        partes.push(`anoisesrc=d=0.6:c=pink:r=48000:a=1,highpass=f=300,lowpass=f=6000,` +
          `afade=t=in:d=0.3:curve=exp,afade=t=out:st=0.3:d=0.3:curve=log,volume=1.1,` +
          `aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${atraso}|${atraso}[w${k}]`);
      });
      partes.push(`[ax]${momentos.map((_, k) => `[w${k}]`).join('')}amix=inputs=${momentos.length + 1}:duration=first:normalize=0,alimiter=limit=0.95[aw]`);
      audioFinal = '[aw]';
    }

    const arqFiltro = path.join(os.tmpdir(), `os-montagem-${process.pid}-${Date.now()}.txt`);
    fs.writeFileSync(arqFiltro, partes.join(';\n'), 'utf8');
    temporarios.push(arqFiltro);

    const args = ['-y', '-hide_banner'];
    for (const a of arquivos) args.push('-i', a);
    args.push('-filter_complex_script', arqFiltro, '-map', '[vx]', '-map', audioFinal,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-maxrate', '12M', '-bufsize', '24M', '-r', '30', '-c:a', 'aac', '-b:a', '160k',
      '-t', total.toFixed(3), '-movflags', '+faststart', saida);
    await rodar('ffmpeg', args, {
      onLinha: (l) => {
        const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
        if (m && op.onProgresso) op.onProgresso(Math.min(99, ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / total) * 100));
      },
    });
    return { duracao: total };
  } finally {
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
}
