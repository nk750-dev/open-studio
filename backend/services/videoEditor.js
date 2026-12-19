// ============================================================
// videoEditor.js — Editor automático de vídeos (usa o FFmpeg)
// Recursos (os mesmos dos planos PRO dos apps de edição):
//  • Formatos: 9:16 com fundo desfocado, 9:16 preenchido (com enquadramento),
//    1:1 quadrado e 16:9 horizontal
//  • Corte (início/duração) e velocidade
//  • Remover silêncios e vícios de linguagem ("é…", "hum…")  → jump cuts automáticos
//  • Zoom dinâmico (suave ou em pulsos)
//  • Legendas animadas palavra por palavra (6 estilos, ver legendas.js)
//  • Título-gancho animado no topo + @ da página no rodapé
//  • Filtros de cor (vivo, cinema, quente, frio, P&B)
//  • Áudio de estúdio (tira ruído + compressor) e volume padrão das redes (-14 LUFS)
//  • Música de fundo com "ducking" (abaixa sozinha quando alguém fala)
//  • Barra de progresso (aumenta retenção) e logo/marca d'água
// ============================================================
import fs from 'fs';
import path from 'path';
import os from 'os';
import { rodar, temAudio, duracaoVideo, tamanhoVideo } from './exec.js';
import { settings } from './settings.js';
import { nomeDaFonte } from './fontInfo.js';
import { gerarASS, palavrasDasFalas } from './legendas.js';

// Caminho dentro de um filtro do FFmpeg ("C:\pasta" -> 'C\:/pasta')
const caminhoFiltro = (p) => `'${p.replace(/\\/g, '/').replace(/:/g, '\\:')}'`;
const num = (v, padrao, min, max) => {
  const n = v === undefined || v === '' || v === null ? padrao : Number(v);
  return Math.min(Math.max(Number.isFinite(n) ? n : padrao, min), max);
};
const sim = (v) => v === true || v === 'sim' || v === 'true' || v === 'on' || v === '1';

// Tamanho de saída de cada formato
export const FORMATOS = {
  'vertical': { W: 1080, H: 1920 },          // 9:16 com fundo desfocado
  'vertical-preencher': { W: 1080, H: 1920 }, // 9:16 cortando as laterais
  'quadrado': { W: 1080, H: 1080 },
  'horizontal': { W: 1920, H: 1080 },
};

// Filtros de cor prontos
const CORES = {
  vivo: 'eq=saturation=1.35:contrast=1.06',
  cinema: 'eq=contrast=1.1:saturation=0.88,colorbalance=rs=-0.05:bs=0.06:rh=0.06:bh=-0.04,vignette=PI/5',
  quente: 'colorbalance=rm=0.08:gm=0.02:bm=-0.08,eq=saturation=1.1',
  frio: 'colorbalance=rm=-0.06:bm=0.08,eq=saturation=1.05',
  pb: 'hue=s=0,eq=contrast=1.15',
};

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
 * Filtro drawtext. O texto vai num arquivo temporário: acentos, aspas,
 * % e emojis não quebram o comando.
 */
function drawtext(texto, estilo, temporarios) {
  const fonte = settings.fonte();
  if (!texto || !fonte) return null;
  const arq = path.join(os.tmpdir(), `os-${process.pid}-${temporarios.length}-${Date.now()}.txt`);
  fs.writeFileSync(arq, quebrarLinhas(texto, estilo.max || 22), 'utf8');
  temporarios.push(arq);
  return [
    `drawtext=fontfile=${caminhoFiltro(fonte)}`,
    `textfile=${caminhoFiltro(arq)}`,
    'expansion=none',
    `fontcolor=${estilo.cor || 'white'}`,
    `fontsize=${estilo.tamanho}`,
    'line_spacing=10',
    'box=1:boxcolor=black@0.6:boxborderw=24',
    'x=(w-text_w)/2',
    `y='${estilo.y}'`,                   // entre aspas: a expressão pode ter vírgulas
    estilo.alpha ? `alpha='${estilo.alpha}'` : null,
    estilo.quando ? `enable='between(t,${estilo.quando[0].toFixed(2)},${estilo.quando[1].toFixed(2)})'` : null,
  ].filter(Boolean).join(':');
}

// ---------- JUMP CUTS ----------
/**
 * Descobre os trechos de SILÊNCIO dentro do corte.
 * @returns [{ini, fim}] em segundos relativos ao início do corte
 */
async function silenciosDoTrecho(entrada, inicio, duracao, minimo) {
  let log = '';
  const args = ['-hide_banner'];
  if (inicio > 0) args.push('-ss', String(inicio));
  if (duracao > 0) args.push('-t', String(duracao));
  args.push('-i', entrada, '-vn', '-af', `silencedetect=noise=-33dB:d=${minimo}`, '-f', 'null', '-');
  await rodar('ffmpeg', args, { onLinha: (l) => (log += l + '\n') });
  const ini = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const fim = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  return ini.map((s, i) => ({ ini: s, fim: fim[i] ?? Infinity }));
}

// Vícios de linguagem: SÓ hesitações puras e alongadas ("éééé", "hummm", "ahn").
// Atenção: "é" sozinho é verbo e "um" é artigo — nunca podem ser cortados!
const VICIO_BASE = /^(é{2,}|e{2,}h*|eh{2,}|h+u+m+|hm+|a+h+n+|ã{2,}|u+h+m*|uhum)$/i;
const ehVicio = (texto) => VICIO_BASE.test(String(texto).toLowerCase().replace(/[.,!?…;:"]+/g, '').trim());

/**
 * Monta a lista de trechos que FICAM no vídeo (o resto é cortado).
 * @param cortes  [{ini, fim}] partes a remover (relativas ao início)
 * @param total   duração do trecho
 */
function trechosMantidos(cortes, total) {
  const margem = 0.12; // deixa um respiro antes/depois da fala (corte natural)
  const remover = cortes
    .map((c) => ({ ini: Math.max(0, c.ini + margem), fim: Math.min(total, c.fim - margem) }))
    .filter((c) => c.fim - c.ini > 0.15)
    .sort((a, b) => a.ini - b.ini);
  const ficam = [];
  let cursor = 0;
  for (const c of remover) {
    if (c.ini > cursor) ficam.push({ ini: cursor, fim: c.ini });
    cursor = Math.max(cursor, c.fim);
  }
  if (cursor < total) ficam.push({ ini: cursor, fim: total });
  return ficam.filter((t) => t.fim - t.ini > 0.05);
}

// Converte um horário do trecho original para o horário depois dos cortes
function mapearTempo(t, ficam) {
  let acumulado = 0;
  for (const f of ficam) {
    if (t < f.ini) return { t: acumulado, dentro: false };
    if (t <= f.fim) return { t: acumulado + (t - f.ini), dentro: true };
    acumulado += f.fim - f.ini;
  }
  return { t: acumulado, dentro: false };
}

/**
 * Edita um vídeo.
 * @param {string} entrada  vídeo original
 * @param {string} saida    onde salvar (.mp4)
 * @param {object} op       opções (todas opcionais):
 *   inicio, duracao, velocidade, volume, titulo, tituloDuracao('sempre'|'gancho'), rodape,
 *   formato, enquadramento(0–1), zoom('nenhum'|'suave'|'pulsos'), cor,
 *   legendas: falas [{inicio,fim,texto,palavras?}] no tempo do vídeo ORIGINAL,
 *   legendaEstilo, legendaCor, legendaPosicao, legendaPalavras, legendaMaiusculas,
 *   removerSilencios('nao'|'natural'|'agressivo'), removerVicios, melhorarAudio, normalizar,
 *   musica (caminho), musicaVolume(0–1), barraProgresso, logo (caminho), qualidade('alta'|'normal'|'leve'),
 *   onProgresso(0–100)
 */
export async function editarVideo(entrada, saida, op = {}) {
  const temporarios = [];
  try {
    const velocidade = num(op.velocidade, 1, 0.5, 2);
    const volume = num(op.volume, 1, 0, 2);
    const inicio = num(op.inicio, 0, 0, 1e7);
    const duracaoArquivo = await duracaoVideo(entrada);
    const duracao = num(op.duracao, 0, 0, 1e7) || Math.max(0.5, duracaoArquivo - inicio);
    const formato = FORMATOS[op.formato] ? op.formato : 'vertical';
    const { W, H } = FORMATOS[formato];
    const audio = await temAudio(entrada);

    // ---------- 1) O QUE SERÁ CORTADO (silêncios e vícios) ----------
    const cortes = [];
    if (audio && ['natural', 'agressivo'].includes(op.removerSilencios)) {
      cortes.push(...(await silenciosDoTrecho(entrada, inicio, duracao, op.removerSilencios === 'agressivo' ? 0.35 : 0.6)));
    }
    const palavrasOrigem = Array.isArray(op.legendas) ? palavrasDasFalas(op.legendas) : [];
    if (sim(op.removerVicios)) {
      for (const p of palavrasOrigem) {
        if (ehVicio(p.texto) && p.inicio >= inicio && p.fim <= inicio + duracao) {
          cortes.push({ ini: p.inicio - inicio - 0.1, fim: p.fim - inicio + 0.1 });
        }
      }
    }
    const ficam = cortes.length ? trechosMantidos(cortes, duracao) : [{ ini: 0, fim: duracao }];
    const duracaoCortada = ficam.reduce((t, f) => t + f.fim - f.ini, 0);
    const D = duracaoCortada / velocidade; // duração final do vídeo
    const temCortes = ficam.length > 1 || ficam[0].ini > 0.01 || ficam[0].fim < duracao - 0.01;
    const selecao = ficam.map((f) => `between(t,${f.ini.toFixed(3)},${f.fim.toFixed(3)})`).join('+');

    // ---------- 2) VÍDEO ----------
    const partes = [];
    let base = `[0:v]fps=30${temCortes ? `,select='${selecao}',setpts=N/FRAME_RATE/TB` : ''},setpts=PTS/${velocidade}`;
    // Zoom: "pulsos" alterna 100%/108% a cada 2,5s (parece corte de câmera); "suave" aproxima devagar
    const Z = { suave: `(1+0.10*min(t/${D.toFixed(2)},1))`, pulsos: `(1+0.08*mod(floor(t/2.5),2))` }[op.zoom];
    const zoom = (w, h) => (Z ? `,scale=w='trunc(${w}*${Z}/2)*2':h='trunc(${h}*${Z}/2)*2':eval=frame,crop=${w}:${h}` : '');

    if (formato === 'vertical-preencher') {
      const f = num(op.enquadramento, 0.5, 0, 1);
      partes.push(`${base},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-ow)*${f}:(ih-oh)/2${zoom(W, H)},setsar=1[comp]`);
    } else {
      // Calcula o tamanho exato do vídeo da frente (para o zoom não "pular")
      const { largura, altura } = await tamanhoVideo(entrada);
      let fw = W, fh = Math.round((W * altura) / largura / 2) * 2;
      if (fh > H) { fh = H; fw = Math.round((H * largura) / altura / 2) * 2; }
      partes.push(
        `${base},split[a][b]`,
        `[a]scale=${Math.round(W / 4)}:${Math.round(H / 4)}:force_original_aspect_ratio=increase,crop=${Math.round(W / 4)}:${Math.round(H / 4)},boxblur=10:3,scale=${W}:${H},eq=brightness=-0.08[fundo]`,
        `[b]scale=${fw}:${fh}${zoom(fw, fh)}[frente]`,
        `[fundo][frente]overlay=(W-w)/2:(H-h)/2,setsar=1[comp]`
      );
    }

    // Efeitos por cima: cor -> legendas -> textos
    const efeitos = [];
    if (CORES[op.cor]) efeitos.push(CORES[op.cor]);

    // Legendas animadas (.ass)
    const fonte = settings.fonte();
    if (palavrasOrigem.length && fonte && !op.legendaSomenteCortes) { // legendaSomenteCortes: usa as palavras só para cortar vícios
      const palavras = palavrasOrigem
        .filter((p) => p.fim > inicio && p.inicio < inicio + duracao)
        .map((p) => {
          const a = mapearTempo(Math.max(p.inicio, inicio) - inicio, ficam);
          const b = mapearTempo(Math.min(p.fim, inicio + duracao) - inicio, ficam);
          return { texto: p.texto, inicio: a.t / velocidade, fim: b.t / velocidade, conta: a.dentro || b.dentro };
        })
        .filter((p) => p.conta && p.fim - p.inicio > 0.02 && !(sim(op.removerVicios) && ehVicio(p.texto)));
      if (palavras.length) {
        const arqASS = path.join(os.tmpdir(), `os-legenda-${process.pid}-${Date.now()}.ass`);
        fs.writeFileSync(arqASS, gerarASS(palavras, {
          estilo: op.legendaEstilo, cor: op.legendaCor || settings.get('corDestaque'), posicao: op.legendaPosicao,
          porBloco: op.legendaPalavras, maiusculas: op.legendaMaiusculas === undefined ? true : sim(op.legendaMaiusculas),
          fonte: nomeDaFonte(fonte), largura: W, altura: H,
        }), 'utf8');
        temporarios.push(arqASS);
        efeitos.push(`ass=filename=${caminhoFiltro(arqASS)}:fontsdir=${caminhoFiltro(path.dirname(fonte))}`);
      }
    }

    // Título-gancho: entra deslizando e aparecendo (0,35s). "gancho" = só nos 4 primeiros segundos
    const yTitulo = formato === 'horizontal' ? 70 : formato === 'quadrado' ? 80 : 170;
    efeitos.push(drawtext(op.titulo, {
      y: `${yTitulo}-40*max(0,1-t/0.35)`, tamanho: formato === 'horizontal' ? 54 : 64, alpha: 'min(1,t/0.35)',
      max: formato === 'horizontal' ? 40 : 22, quando: op.tituloDuracao === 'gancho' ? [0, Math.min(4, D)] : null,
    }, temporarios));
    efeitos.push(drawtext(op.rodape, { y: `h-text_h-${formato === 'vertical' || formato === 'vertical-preencher' ? 150 : 60}`, tamanho: 40, max: 40 }, temporarios));

    const efeitosOk = efeitos.filter(Boolean);
    let ultimo = '[comp]';
    if (efeitosOk.length) { partes.push(`[comp]${efeitosOk.join(',')}[txt]`); ultimo = '[txt]'; }

    // Entradas extras: música e logo
    const entradas = [];
    const musica = op.musica && fs.existsSync(op.musica) ? op.musica : null;
    const logo = op.logo && fs.existsSync(op.logo) ? op.logo : null;
    let idx = 1;
    const idxMusica = musica ? idx++ : null;
    const idxLogo = logo ? idx++ : null;
    if (musica) entradas.push('-stream_loop', '-1', '-i', musica);
    if (logo) entradas.push('-i', logo);

    // Barra de progresso: uma faixa da cor da marca que cresce até o fim
    if (sim(op.barraProgresso)) {
      partes.push(`color=c=0xFF7A3D:s=${W}x10:r=30[barra]`);
      partes.push(`${ultimo}[barra]overlay=x='-w+w*t/${D.toFixed(3)}':y=H-h:shortest=1[comBarra]`);
      ultimo = '[comBarra]';
    }
    // Logo / marca d'água no canto superior direito (85% de opacidade)
    if (logo) {
      partes.push(`[${idxLogo}:v]scale=${Math.round(Math.min(W, H) * 0.16)}:-1,format=rgba,colorchannelmixer=aa=0.85[logo]`);
      partes.push(`${ultimo}[logo]overlay=W-w-40:48[comLogo]`);
      ultimo = '[comLogo]';
    }
    partes.push(`${ultimo}format=yuv420p[v]`);

    // ---------- 3) ÁUDIO ----------
    let saidaAudio = null;
    if (audio) {
      const filtros = [];
      if (temCortes) filtros.push(`aselect='${selecao}'`, 'asetpts=N/SR/TB');
      filtros.push(`atempo=${velocidade}`, `volume=${volume}`);
      if (sim(op.melhorarAudio)) filtros.push('highpass=f=80', 'afftdn=nf=-25', 'acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2');
      if (sim(op.normalizar) || sim(op.melhorarAudio)) filtros.push('loudnorm=I=-14:TP=-1.5:LRA=11');
      filtros.push('aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo');
      if (D > 1) filtros.push(`afade=t=out:st=${(D - 0.3).toFixed(2)}:d=0.3`);
      partes.push(`[0:a]${filtros.join(',')}[voz]`);
      saidaAudio = '[voz]';
    }
    if (musica) {
      const vm = num(op.musicaVolume, 0.25, 0, 1);
      partes.push(`[${idxMusica}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${vm},atrim=0:${D.toFixed(3)},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, D - 1.2).toFixed(2)}:d=1.2[mus]`);
      if (saidaAudio) {
        // Ducking: a música "abaixa" sozinha quando a voz aparece
        partes.push('[voz]asplit=2[v1][v2]', '[mus][v1]sidechaincompress=threshold=0.03:ratio=12:attack=15:release=350[duck]', '[v2][duck]amix=inputs=2:duration=first:normalize=0[mix]');
        saidaAudio = '[mix]';
      } else saidaAudio = '[mus]';
    }

    // O filtro vai num arquivo (o Windows tem limite de tamanho de comando)
    const arqFiltro = path.join(os.tmpdir(), `os-filtro-${process.pid}-${Date.now()}.txt`);
    fs.writeFileSync(arqFiltro, partes.join(';\n'), 'utf8');
    temporarios.push(arqFiltro);

    const qualidade = { alta: ['-preset', 'medium', '-crf', '18'], leve: ['-preset', 'veryfast', '-crf', '28'] }[op.qualidade] || ['-preset', 'veryfast', '-crf', '23'];
    const args = ['-y', '-hide_banner'];
    if (inicio > 0) args.push('-ss', String(inicio));
    args.push('-t', String(duracao), '-i', entrada, ...entradas, '-filter_complex_script', arqFiltro, '-map', '[v]');
    if (saidaAudio) args.push('-map', saidaAudio, '-c:a', 'aac', '-b:a', '160k');
    args.push('-c:v', 'libx264', ...qualidade, '-r', '30', '-t', D.toFixed(3), '-movflags', '+faststart', saida);

    // Progresso: o ffmpeg escreve "time=00:00:12.34"
    await rodar('ffmpeg', args, {
      onLinha: (l) => {
        const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
        if (m && op.onProgresso) op.onProgresso(Math.min(99, ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / D) * 100));
      },
    });
    return { saida, duracao: D, cortados: duracao - duracaoCortada };
  } finally {
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
}

// Miniatura .jpg do vídeo (para mostrar no painel)
export async function gerarMiniatura(video, imagem, segundo = 1) {
  const dur = await duracaoVideo(video).catch(() => 0);
  const s = dur ? Math.min(segundo, Math.max(0, dur - 0.1)) : 0;
  await rodar('ffmpeg', ['-y', '-ss', String(s), '-i', video, '-frames:v', '1', '-vf', 'scale=360:-2', imagem]);
  return imagem;
}

/**
 * Capa (thumbnail) para o post: um quadro do vídeo + título grande.
 * Sai no mesmo formato do vídeo, pronta para usar como capa no TikTok/Reels.
 */
export async function gerarCapa(video, imagem, { segundo = 1, titulo = '', cor = '#FFE14D' } = {}) {
  const temporarios = [];
  try {
    const dur = await duracaoVideo(video);
    const s = Math.min(Math.max(0, Number(segundo) || 0), Math.max(0, dur - 0.1));
    const filtros = ['eq=brightness=-0.06:saturation=1.15'];
    const t = drawtext(titulo, { y: '(h-text_h)/2', tamanho: 92, cor, max: 16 }, temporarios);
    if (t) filtros.push(t);
    await rodar('ffmpeg', ['-y', '-hide_banner', '-ss', String(s), '-i', video, '-frames:v', '1', '-vf', filtros.join(','), '-q:v', '2', imagem]);
    return imagem;
  } finally {
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
}
