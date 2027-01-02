// ============================================================
// servicos/render.js — Exportação: projeto → vídeo MP4
// ------------------------------------------------------------
// Como funciona (em português claro):
//   1. Começamos com um "fundo" da cor do projeto, do tamanho do vídeo.
//   2. Cada camada (vídeo, imagem, texto, flash de transição) é preparada
//      separadamente: cortada, acelerada, colorida, redimensionada, animada.
//   3. As camadas são empilhadas de baixo para cima com o filtro "overlay",
//      cada uma no seu horário. Fora do horário, ela simplesmente não aparece.
//   4. Todos os sons são ajustados (volume, fades, velocidade) e misturados.
// As regras de tempo e animação vêm de shared/modelo.js — as MESMAS da prévia.
// ============================================================
import fs from 'fs';
import path from 'path';
import {
  camadasVisuais, fontesDeAudio, duracaoTotal, tamanhoSaida, tamanhoBase, exprMov, escalaMaxima,
  exprMovimentoConteudo, filtrosCorFFmpeg, par, normalizarProjeto,
} from '../../shared/modelo.js';
import { ffmpeg, FILTRO_RUIDO, latenciaRuido } from './ffmpeg.js';
import { caminho as caminhoMidia } from './midias.js';
import { config } from '../config.js';

const f4 = (n) => (Math.round(n * 10000) / 10000).toString();
const hex = (c) => '0x' + String(c).replace('#', '');

// Velocidade do áudio: o filtro atempo aceita de 0,5 a 2 por vez; encadeamos quando precisa
function cadeiaAtempo(v) {
  if (Math.abs(v - 1) < 1e-6) return [];
  if (v < 0.5) return ['atempo=0.5', `atempo=${f4(v / 0.5)}`];
  if (v > 2) return ['atempo=2', `atempo=${f4(v / 2)}`];
  return [`atempo=${f4(v)}`];
}

// Lê largura e altura de um PNG direto do cabeçalho (bytes 16 a 23)
export function medidasPNG(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Imagem de texto inválida.');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/**
 * Monta TODO o comando do FFmpeg (sem rodar).
 * @param projetoBruto  projeto vindo do navegador
 * @param midias        { id: mídia } da biblioteca
 * @param opcoes        { qualidade:'1080p'|'720p', preset:'rapido'|'equilibrado'|'maximo', textos: { clipId: caminhoPNG }, saida }
 * @returns { args, filtro, duracao, W, H }
 */
export async function montarComando(projetoBruto, midias, opcoes = {}) {
  const projeto = normalizarProjeto(projetoBruto, midias);
  const { W, H } = tamanhoSaida(projeto.formato, opcoes.qualidade);
  const fps = projeto.fps;
  const D = duracaoTotal(projeto);
  if (D < 0.05) throw new Error('A linha do tempo está vazia. Coloque pelo menos um vídeo, imagem ou texto antes de exportar.');

  const entradas = []; // argumentos "-i" de cada entrada
  const partes = [];   // pedaços do filtro
  const indiceEntrada = (args) => { entradas.push(args); return entradas.length - 1; };
  const textos = opcoes.textos || {};

  // ---------- 1) FUNDO ----------
  partes.push(`color=c=${hex(projeto.fundo)}:s=${W}x${H}:r=${fps}:d=${f4(D)},format=yuv420p[base]`);
  let atual = '[base]';
  let n = 0; // contador para nomes únicos

  // Cada clipe com mídia ganha UMA entrada; se usar fundo desfocado, a imagem é dividida em duas
  const fontesClipe = new Map(); // clipId -> { idx, rotulos: [] }
  function fonteDoClipe(clip, midia) {
    if (fontesClipe.has(clip.id)) return fontesClipe.get(clip.id);
    const arq = caminhoMidia(midia);
    let idx;
    let cadeia;
    if (midia.tipo === 'imagem') {
      idx = indiceEntrada(['-loop', '1', '-framerate', String(fps), '-t', f4(clip.duracao + 0.5), '-i', arq]);
      cadeia = `[${idx}:v]fps=${fps},trim=duration=${f4(clip.duracao)},setpts=PTS-STARTPTS`;
    } else {
      const trecho = clip.duracao * clip.velocidade + 0.5;
      const args = [];
      if (clip.entrada > 0) args.push('-ss', f4(clip.entrada));
      args.push('-t', f4(trecho), '-i', arq);
      idx = indiceEntrada(args);
      // setpts/velocidade → 30 qps → completa com o último quadro se o arquivo acabar antes → corta no tamanho exato
      cadeia = `[${idx}:v]setpts=(PTS-STARTPTS)/${f4(clip.velocidade)},fps=${fps},tpad=stop_mode=clone:stop_duration=${f4(clip.duracao + 1)},trim=duration=${f4(clip.duracao)},setpts=PTS-STARTPTS`;
    }
    const desfocado = clip.ajuste === 'desfocado';
    const rotulos = desfocado ? [`[src${n}a]`, `[src${n}b]`] : [`[src${n}]`];
    partes.push(`${cadeia}${desfocado ? ',split=2' : ''}${rotulos.join('')}`);
    n++;
    const info = { idx, rotulos, usados: 0 };
    fontesClipe.set(clip.id, info);
    return info;
  }
  const proximoRotulo = (info) => info.rotulos[info.usados++];

  // Animação de escala: redimensiona a cada quadro e "enquadra" numa caixa fixa (o FFmpeg
  // não aceita que o tamanho mude no meio do caminho, então a caixa tem o maior tamanho possível)
  function filtroEscalaAnimada(mov, bw, bh) {
    if (!mov.some((m) => m.prop === 's')) return [];
    const S = exprMov(mov, 's');
    const max = escalaMaxima(mov);
    const cw = par(bw * max + 2);
    const ch = par(bh * max + 2);
    return [
      `scale=w='max(2,trunc(${bw}*${S}/2)*2)':h='max(2,trunc(${bh}*${S}/2)*2)':eval=frame`,
      `pad=w=${cw}:h=${ch}:x='(ow-iw)/2':y='(oh-ih)/2':color=0x00000000:eval=frame`,
    ];
  }
  const fades = (alfa) => alfa.map((a) => `fade=t=${a.tipo}:st=${f4(a.st)}:d=${f4(Math.max(0.001, a.d))}:alpha=1`);
  const sobrepor = (rotulo, cx, cy, mov) => {
    const x = `${f4(cx * W)}-w/2+${W}*(${exprMov(mov, 'dx')})`;
    const y = `${f4(cy * H)}-h/2+${H}*(${exprMov(mov, 'dy')})`;
    const saida = `[b${n++}]`;
    partes.push(`${atual}${rotulo}overlay=x='${x}':y='${y}':eof_action=pass:format=auto${saida}`);
    atual = saida;
  };

  // ---------- 2) CAMADAS VISUAIS ----------
  for (const cam of camadasVisuais(projeto, midias)) {
    const { clip } = cam;
    const deslocar = `setpts=PTS-STARTPTS+${f4(cam.inicio)}/TB`;

    if (cam.tipo === 'cor') {
      // Flash branco / passagem pelo preto (transições)
      const r = `[c${n++}]`;
      partes.push(`color=c=${hex(cam.cor)}:s=${W}x${H}:r=${fps}:d=${f4(cam.fim - cam.inicio)},format=rgba,${deslocar},${fades(cam.alfa).join(',')}${r}`);
      sobrepor(r, 0.5, 0.5, cam.mov);
      continue;
    }

    if (cam.tipo === 'texto') {
      const png = textos[clip.id];
      if (!png || !fs.existsSync(png.arquivo)) continue; // texto vazio ou sem imagem: pula
      const idx = indiceEntrada(['-loop', '1', '-framerate', String(fps), '-t', f4(clip.duracao + 0.5), '-i', png.arquivo]);
      const f = [`fps=${fps}`, `trim=duration=${f4(clip.duracao)}`, 'format=rgba', deslocar,
        ...filtroEscalaAnimada(cam.mov, png.w, png.h)];
      if (clip.opacidade < 1) f.push(`colorchannelmixer=aa=${f4(clip.opacidade)}`);
      f.push(...fades(cam.alfa));
      const r = `[t${n++}]`;
      partes.push(`[${idx}:v]${f.join(',')}${r}`);
      sobrepor(r, clip.x, clip.y, cam.mov);
      continue;
    }

    const midia = cam.midia;
    const fonte = fonteDoClipe(clip, midia);
    const entradaRotulo = proximoRotulo(fonte);
    const cores = filtrosCorFFmpeg(clip.cor, W / 1080);

    if (cam.tipo === 'fundoDesfocado') {
      // Fundo: cobre a tela, bem desfocado e um pouco mais escuro
      const w4 = par(W / 4);
      const h4 = par(H / 4);
      const raio = Math.max(2, Math.round(10 * W / 1080));
      const f = [`scale=${w4}:${h4}:force_original_aspect_ratio=increase`, `crop=${w4}:${h4}`, `boxblur=${raio}:3`, `scale=${W}:${H}`,
        'eq=brightness=-0.08', ...cores.filter((c) => !c.startsWith('gblur')), 'format=rgba', deslocar, ...filtroEscalaAnimada(cam.mov, W, H)];
      if (clip.opacidade < 1) f.push(`colorchannelmixer=aa=${f4(clip.opacidade)}`);
      f.push(...fades(cam.alfa));
      const r = `[f${n++}]`;
      partes.push(`${entradaRotulo}${f.join(',')}${r}`);
      sobrepor(r, 0.5, 0.5, cam.mov);
      continue;
    }

    // Camada normal de vídeo/imagem
    const { bw, bh } = tamanhoBase(clip, midia, W, H);
    const f = [];
    const mc = exprMovimentoConteudo(clip);
    if (mc) {
      // Movimento de câmera: aumenta e recorta na mesma medida (tempo local do clipe)
      f.push(`scale=w='max(${bw},trunc(${bw}*${mc.z}/2)*2)':h='max(${bh},trunc(${bh}*${mc.z}/2)*2)':eval=frame`,
        `crop=${bw}:${bh}:x='(iw-ow)*${mc.fx}':y='(ih-oh)*${mc.fy}'`);
    } else f.push(`scale=${bw}:${bh}`);
    f.push('setsar=1', ...cores);
    if (clip.chroma.ativo) f.push(`colorkey=color=${hex(clip.chroma.cor)}:similarity=${f4(clip.chroma.similaridade)}:blend=${f4(clip.chroma.suavidade)}`);
    f.push('format=rgba');
    if (clip.espelharH) f.push('hflip');
    if (clip.espelharV) f.push('vflip');
    f.push(deslocar, ...filtroEscalaAnimada(cam.mov, bw, bh));
    if (clip.rotacao) {
      const a = f4((clip.rotacao * Math.PI) / 180);
      f.push(`rotate=a=${a}:ow='rotw(${a})':oh='roth(${a})':c=none`);
    }
    if (clip.opacidade < 1) f.push(`colorchannelmixer=aa=${f4(clip.opacidade)}`);
    f.push(...fades(cam.alfa));
    const r = `[v${n++}]`;
    partes.push(`${entradaRotulo}${f.join(',')}${r}`);
    sobrepor(r, clip.x, clip.y, cam.mov);
  }

  // ---------- 3) BARRA DE PROGRESSO (aumenta a retenção) ----------
  if (projeto.barraProgresso) {
    const alturaBarra = par(Math.max(6, H * 0.006));
    partes.push(`color=c=${hex(projeto.corBarra)}:s=${W}x${alturaBarra}:r=${fps}:d=${f4(D)}[barra]`);
    partes.push(`${atual}[barra]overlay=x='-w+w*t/${f4(D)}':y=H-h:eof_action=pass[combarra]`);
    atual = '[combarra]';
  }
  partes.push(`${atual}format=yuv420p[vout]`);

  // ---------- 4) ÁUDIO ----------
  const fontes = fontesDeAudio(projeto, midias);
  const atraso = fontes.some((f) => f.melhorarVoz) ? await latenciaRuido() : 0;
  const grupos = { voz: [], abaixar: [], resto: [] };
  fontes.forEach((fa, k) => {
    // Reaproveita a entrada do vídeo (se já existe); senão abre o arquivo só para o som
    let idx = fontesClipe.get(fa.id)?.idx;
    if (idx === undefined) {
      const args = [];
      if (fa.entrada > 0) args.push('-ss', f4(fa.entrada));
      args.push('-t', f4(fa.duracao * fa.velocidade + 0.5), '-i', caminhoMidia(fa.midia));
      idx = indiceEntrada(args);
    }
    const f = ['asetpts=PTS-STARTPTS', 'aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo', ...cadeiaAtempo(fa.velocidade),
      `atrim=end=${f4(fa.duracao)}`, 'asetpts=PTS-STARTPTS', `volume=${f4(fa.volume)}`];
    if (fa.melhorarVoz) {
      // Voz de estúdio: corta o grave do vento, tira o chiado e iguala o volume
      f.push('highpass=f=80', FILTRO_RUIDO);
      if (atraso) f.push(`atrim=start_sample=${atraso}`, 'asetpts=PTS-STARTPTS');
      f.push('acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2');
    }
    if (fa.fadeIn > 0) f.push(`afade=t=in:st=0:d=${f4(fa.fadeIn)}`);
    if (fa.fadeOut > 0) f.push(`afade=t=out:st=${f4(Math.max(0, fa.duracao - fa.fadeOut))}:d=${f4(fa.fadeOut)}`);
    const ms = Math.round(fa.inicio * 1000);
    if (ms > 0) f.push(`adelay=${ms}:all=1`);
    const r = `[a${k}]`;
    partes.push(`[${idx}:a]${f.join(',')}${r}`);
    (fa.ehVoz ? grupos.voz : fa.abaixar ? grupos.abaixar : grupos.resto).push(r);
  });

  // Silêncio do tamanho do vídeo: garante que sempre existe uma faixa de som com a duração certa
  partes.push(`anullsrc=r=48000:cl=stereo,atrim=0:${f4(D)}[silencio]`);
  const finais = ['[silencio]', ...grupos.resto];
  const mixar = (lista, rotulo) => partes.push(`${lista.join('')}amix=inputs=${lista.length}:duration=longest:normalize=0${rotulo}`);
  if (grupos.abaixar.length && grupos.voz.length) {
    // DUCKING: a música abaixa sozinha quando a voz aparece
    mixar(grupos.voz, '[vozmix]');
    mixar(grupos.abaixar, '[musmix]');
    partes.push('[vozmix]asplit=2[vozchave][vozfinal]');
    partes.push('[musmix][vozchave]sidechaincompress=threshold=0.03:ratio=12:attack=15:release=350[musduck]');
    finais.push('[vozfinal]', '[musduck]');
  } else finais.push(...grupos.voz, ...grupos.abaixar);
  mixar(finais, '[mix]');
  const master = projeto.normalizarAudio
    ? ['loudnorm=I=-14:TP=-1.5:LRA=11', 'aresample=48000'] // volume padrão das redes sociais
    : ['alimiter=limit=0.97']; // evita estourar
  partes.push(`[mix]${master.join(',')},apad,atrim=0:${f4(D)}[aout]`);

  // ---------- 5) COMANDO FINAL ----------
  const qualidade = {
    rapido: ['-preset', 'veryfast', '-crf', '24', '-maxrate', '6M', '-bufsize', '12M'],
    equilibrado: ['-preset', 'fast', '-crf', '21', '-maxrate', '10M', '-bufsize', '20M'],
    maximo: ['-preset', 'medium', '-crf', '18', '-maxrate', '14M', '-bufsize', '28M'],
  }[opcoes.preset] || ['-preset', 'fast', '-crf', '21', '-maxrate', '10M', '-bufsize', '20M'];
  const filtro = partes.join(';\n');
  const arqFiltro = opcoes.arquivoFiltro || path.join(config.pastas.temp, `filtro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.txt`);
  fs.writeFileSync(arqFiltro, filtro, 'utf8');
  const args = ['-y', '-hide_banner', '-nostdin', ...entradas.flat(), '-filter_complex_script', arqFiltro,
    '-map', '[vout]', '-map', '[aout]', '-map_metadata', '-1', '-map_chapters', '-1', '-c:v', 'libx264', ...qualidade, '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-t', f4(D), '-movflags', '+faststart', opcoes.saida || 'saida.mp4'];
  return { args, filtro, arqFiltro, duracao: D, W, H, projeto };
}

/**
 * Exporta de verdade.
 * @param onProgresso (0–100) => {}
 */
export async function exportar(projeto, midias, opcoes = {}, onProgresso = () => {}) {
  const cmd = await montarComando(projeto, midias, opcoes);
  try {
    await ffmpeg(cmd.args, {
      sinal: opcoes.sinal,
      onLinha: (l) => {
        const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
        if (m) onProgresso(Math.min(99, ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / cmd.duracao) * 100));
      },
    });
  } finally {
    fs.rmSync(cmd.arqFiltro, { force: true });
  }
  onProgresso(100);
  return { arquivo: opcoes.saida, duracao: cmd.duracao, W: cmd.W, H: cmd.H };
}
