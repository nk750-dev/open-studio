// ============================================================
// servicos/limpeza.js — Limpeza de metadados + versões editadas de um vídeo
//
// 1) LIMPAR METADADOS: tira do arquivo o que ele "conta" sobre você
//    (localização GPS, modelo do celular, data de gravação, programa usado),
//    sem mexer na imagem nem no som (cópia direta, sem perder qualidade).
//
// 2) VERSÕES: gera cópias com edições VISÍVEIS diferentes (reenquadramento,
//    cor, velocidade, espelho, corte, gancho de texto) — útil para postar o
//    SEU conteúdo em várias contas sem que todas fiquem idênticas.
//    Todas as versões também saem sem metadados.
//
// Tudo vai para a pasta de exportações: aparece na aba Postar do editor.
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { ffmpeg, ffprobe, rodar } from './ffmpeg.js';
import * as midias from './midias.js';

const pastaExp = () => config.pastas.exportacoes;

// ---------- De onde vêm os vídeos ----------
// "midia:<id>" = vídeo importado no editor · "export:<arquivo>" = vídeo já exportado
export function listarFontes() {
  const daBiblioteca = midias.listar().filter((m) => m.tipo === 'video').map((m) => ({
    id: `midia:${m.id}`, nome: m.nome, url: `/arquivos/midias/${encodeURIComponent(path.basename(m.arquivo))}`, origem: 'Biblioteca', duracao: m.duracao,
  }));
  const exportados = fs.readdirSync(pastaExp()).filter((f) => f.endsWith('.mp4')).map((f) => ({
    id: `export:${f}`, nome: f, url: `/arquivos/exportacoes/${encodeURIComponent(f)}`, origem: 'Exportados', criadoEm: fs.statSync(path.join(pastaExp(), f)).mtimeMs,
  })).sort((a, b) => b.criadoEm - a.criadoEm);
  return [...exportados, ...daBiblioteca];
}

export function resolverFonte(id) {
  const [tipo, ...resto] = String(id || '').split(':');
  const valor = resto.join(':');
  let arquivo = null;
  let nome = valor;
  if (tipo === 'midia') {
    const m = midias.buscar(valor);
    if (m) { arquivo = midias.caminho(m); nome = m.nome; }
  } else if (tipo === 'export') {
    arquivo = path.join(pastaExp(), path.basename(valor)); // basename: impede sair da pasta
  }
  if (!arquivo || !fs.existsSync(arquivo)) throw Object.assign(new Error('Não achei esse vídeo. Atualize a lista e escolha de novo.'), { status: 404 });
  return { arquivo, nome };
}

// Nome de saída sem repetir: "meu-video-limpo.mp4", "meu-video-limpo-2.mp4"…
export function nomeLivre(base, sufixo, destino = pastaExp()) {
  const limpo = path.parse(base).name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'video';
  let n = 1;
  const fim = sufixo ? `-${sufixo}` : '';
  let nome = `${limpo}${fim}.mp4`;
  while (fs.existsSync(path.join(destino, nome))) nome = `${limpo}${fim}-${++n}.mp4`;
  return nome;
}

// ---------- Segundo motor: ExifTool ----------
// O FFmpeg remonta o vídeo; o ExifTool enxerga (e apaga) campos que o FFmpeg não lê:
// XMP, dados do fabricante da câmera, campos da Apple/Android. Se não estiver instalado,
// a limpeza continua só com o FFmpeg (e a tela avisa como instalar).
let exiftoolOk = null;
export async function temExiftool() {
  if (exiftoolOk === null) exiftoolOk = await rodar(config.exiftool, ['-ver']).then(() => true, () => false);
  return exiftoolOk;
}
// Grupos que guardam dados pessoais. (Track1/Track2 = detalhes técnicos das faixas: só entram se o nome indicar algo pessoal.)
const GRUPOS_EXIF = /^(GPS|XMP|Keys|ItemList|UserData|EXIF|IFD|MakerNotes|Apple|Android|Microsoft|Samsung|Composite)/i;
const IGNORAR_EXIF = /^(File|System|ExifTool)/i;
async function lerComExiftool(arquivo) {
  if (!(await temExiftool())) return [];
  try {
    const [dados] = JSON.parse(await rodar(config.exiftool, ['-j', '-G1', '-a', '-s', '-n', arquivo]));
    return Object.entries(dados || {}).filter(([k, v]) => {
      const [grupo, nome = ''] = k.split(':');
      if (!nome || IGNORAR_EXIF.test(grupo)) return false;
      if (/^0+[:\s0]*$/.test(String(v))) return false; // datas zeradas = já limpas
      if (grupo === 'Composite') return /GPS/i.test(nome);
      return GRUPOS_EXIF.test(grupo) || /location|gps|make|model|software|author|artist|encoder|serial|lens/i.test(nome);
    }).map(([k, v]) => ({ chave: k.split(':')[1], grupo: k.split(':')[0], valor: v }));
  } catch { return []; }
}

// ---------- 1) INSPECIONAR: o que o arquivo revela ----------
const CATEGORIAS = [
  { id: 'local', nome: 'Localização (GPS)', risco: 'alto', teste: /location|gps|iso6709|xyz/i },
  { id: 'aparelho', nome: 'Aparelho', risco: 'medio', teste: /make|model|camera|device|lens|android\.version|com\.android/i },
  { id: 'data', nome: 'Data de gravação', risco: 'medio', teste: /creation_?time|creationdate|^date$|datetime/i },
  { id: 'programa', nome: 'Programa / edição', risco: 'baixo', teste: /encoder|software|handler|vendor|tool|comment|compatible_brands|major_brand|minor_version/i },
  { id: 'autor', nome: 'Autor e textos', risco: 'medio', teste: /artist|author|copyright|title|album|description|synopsis|keywords|email/i },
];
// Itens técnicos que todo MP4 tem e não identificam ninguém
const NEUTROS = /^(major_?brand|minor_?version|compatible_?brands|language)$/i;
// Valores padrão que qualquer MP4 limpo tem (não dizem nada sobre você)
const VALORES_NEUTROS = /^(VideoHandler|SoundHandler|\[0\]\[0\]\[0\]\[0\]|und)$/;

export async function inspecionar(arquivo) {
  const json = JSON.parse(await ffprobe(['-v', 'error', '-show_format', '-show_streams', '-of', 'json', arquivo]));
  const itens = [];
  const juntar = (tags, onde) => {
    for (const [chave, valor] of Object.entries(tags || {})) {
      if (NEUTROS.test(chave) || VALORES_NEUTROS.test(String(valor))) continue;
      const cat = CATEGORIAS.find((c) => c.teste.test(chave)) || { id: 'outros', nome: 'Outros', risco: 'baixo' };
      itens.push({ chave, valor: String(valor).slice(0, 140), onde, categoria: cat.id, nomeCategoria: cat.nome, risco: cat.risco });
    }
  };
  juntar(json.format?.tags, 'arquivo');
  (json.streams || []).forEach((s, i) => juntar(s.tags, s.codec_type === 'video' ? 'vídeo' : s.codec_type === 'audio' ? 'áudio' : `faixa ${i + 1}`));
  // Segunda leitura com o ExifTool (sem repetir o que o FFmpeg já achou)
  const vistos = new Set(itens.map((i) => i.chave.toLowerCase().replace(/[^a-z]/g, '')));
  for (const e of await lerComExiftool(arquivo)) {
    const chaveSimples = e.chave.toLowerCase().replace(/[^a-z]/g, '');
    if (vistos.has(chaveSimples) || /^(track\d*|duration|imagewidth|imageheight)/i.test(e.chave)) continue;
    vistos.add(chaveSimples);
    juntar({ [e.chave]: e.valor }, `ExifTool · ${e.grupo}`);
  }
  const extras = (json.streams || []).filter((s) => !['video', 'audio'].includes(s.codec_type)).length;
  if (extras) itens.push({ chave: 'faixas extras', valor: `${extras} faixa(s) de dados (ex.: GPS, códigos do celular)`, onde: 'arquivo', categoria: 'local', nomeCategoria: 'Faixas escondidas', risco: 'alto' });
  const video = (json.streams || []).find((s) => s.codec_type === 'video');
  const giro = Number(video?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? video?.tags?.rotate ?? 0);
  const deLado = Math.abs(giro) % 180 === 90;
  return {
    itens,
    total: itens.length,
    riscos: { alto: itens.filter((i) => i.risco === 'alto').length, medio: itens.filter((i) => i.risco === 'medio').length, baixo: itens.filter((i) => i.risco === 'baixo').length },
    video: video ? { largura: deLado ? video.height : video.width, altura: deLado ? video.width : video.height, duracao: Number(json.format?.duration) || 0, temAudio: (json.streams || []).some((s) => s.codec_type === 'audio') } : null,
  };
}

// Opções do FFmpeg que zeram metadados na saída
const SEM_METADADOS = [
  '-map_metadata', '-1', '-map_chapters', '-1',
  '-metadata', 'creation_time=', '-metadata:s:v', 'handler_name=', '-metadata:s:a', 'handler_name=',
  '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact', // sem a "assinatura" do programa
  '-movflags', '+faststart', // abre mais rápido nas redes
];

// Segunda passada: o ExifTool apaga tudo o que ainda for apagável no MP4
export async function passadaExiftool(arquivo, progresso = () => {}) {
  if (!(await temExiftool())) return false;
  progresso(70, 'Segunda varredura (ExifTool)…');
  await rodar(config.exiftool, ['-all=', '-overwrite_original', '-q', '-m', arquivo]).catch(() => {});
  return true;
}

export async function limparArquivo(arquivo, saida, progresso = () => {}, sinal) {
  progresso(10, 'Lendo o que o arquivo revela…');
  const antes = await inspecionar(arquivo);
  progresso(40, 'Removendo localização, aparelho e datas…');
  await ffmpeg(['-y', '-i', arquivo, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', ...SEM_METADADOS, saida], { sinal });
  await passadaExiftool(saida, progresso);
  progresso(85, 'Conferindo o resultado…');
  return { antes, depois: await inspecionar(saida) };
}

// ---------- 1) LIMPAR METADADOS (sem perder qualidade) ----------
export async function limparMetadados(fonteId, progresso = () => {}, sinal) {
  const { arquivo, nome } = resolverFonte(fonteId);
  const saida = nomeLivre(nome, 'limpo');
  const { antes, depois } = await limparArquivo(arquivo, path.join(pastaExp(), saida), progresso, sinal);
  return { arquivo: saida, url: `/arquivos/exportacoes/${encodeURIComponent(saida)}`, antes: antes.total, depois: depois.total, restantes: depois.itens, removidos: antes.itens, motores: (await temExiftool()) ? ['FFmpeg', 'ExifTool'] : ['FFmpeg'] };
}

// Mensagens cruas do FFmpeg ("[mov,mp4 @ 0x...] moov atom not found") viram português claro
export function erroAmigavel(e) {
  const m = String(e?.message || e);
  if (/^\[|moov atom|Invalid data|could not find codec|End of file/i.test(m)) return 'Arquivo corrompido ou que não é um vídeo válido.';
  return m.split('\n')[0].slice(0, 200);
}

// ---------- 1b) LIMPAR EM MASSA ----------
// Um vídeo depois do outro (o computador não trava). Se um falhar, os outros continuam.
export async function limparEmMassa(fontes, progresso = () => {}, sinal) {
  const lista = [...new Set((Array.isArray(fontes) ? fontes : []).map(String))];
  if (!lista.length) throw Object.assign(new Error('Escolha pelo menos um vídeo.'), { status: 400 });
  if (lista.length > 300) throw Object.assign(new Error('Até 300 vídeos por vez.'), { status: 400 });
  const resultados = [];
  for (let i = 0; i < lista.length; i++) {
    if (sinal?.aborted) throw new Error('Cancelado.');
    const parte = (p) => ((i + p / 100) / lista.length) * 100;
    progresso(parte(0), `Limpando ${i + 1} de ${lista.length}…`);
    let nome = lista[i];
    try {
      nome = resolverFonte(lista[i]).nome;
      const r = await limparMetadados(lista[i], (p) => progresso(parte(p), `Limpando ${i + 1} de ${lista.length}: ${nome}`), sinal);
      resultados.push({ fonte: lista[i], nome, ok: true, arquivo: r.arquivo, url: r.url, antes: r.antes, depois: r.depois });
    } catch (e) {
      if (sinal?.aborted) throw e;
      resultados.push({ fonte: lista[i], nome, ok: false, erro: erroAmigavel(e) });
    }
  }
  const ok = resultados.filter((r) => r.ok);
  return {
    resultados,
    limpos: ok.length,
    falhas: resultados.length - ok.length,
    removidas: ok.reduce((t, r) => t + r.antes - r.depois, 0),
    motores: (await temExiftool()) ? ['FFmpeg', 'ExifTool'] : ['FFmpeg'],
  };
}

// ---------- 2) VERSÕES ----------
// Looks de cor (filtro eq/colorbalance do FFmpeg). Os mesmos nomes aparecem na tela.
export const LOOKS = {
  natural: { nome: 'Natural', filtro: null },
  vivo: { nome: 'Vivo', filtro: 'eq=contrast=1.08:saturation=1.22' },
  quente: { nome: 'Quente', filtro: 'colorbalance=rs=.06:gs=.01:bs=-.06,eq=saturation=1.08' },
  frio: { nome: 'Frio', filtro: 'colorbalance=rs=-.05:bs=.07,eq=saturation=1.02' },
  cinema: { nome: 'Cinema', filtro: 'eq=contrast=1.12:saturation=.86:brightness=-.02,colorbalance=rs=.03:bh=.05' },
  claro: { nome: 'Claro', filtro: 'eq=brightness=.05:contrast=.96:saturation=1.05' },
  pb: { nome: 'Preto e branco', filtro: 'hue=s=0,eq=contrast=1.1' },
};

// Estilos de movimento (o "3D" do vídeo). Tudo feito com o filtro perspective do FFmpeg,
// que move os 4 cantos da imagem com precisão de subpixel: movimento liso, sem tremido.
export const ESTILOS = {
  nenhum: 'Sem movimento',
  camera: 'Câmera na mão',
  aproximacao: 'Aproximação lenta',
  cartao3d: 'Cartão 3D',
};
// Acabamento: os toques que tiram a cara "seca" de vídeo cru
export const ACABAMENTOS = { brilho: 'Brilho suave', vinheta: 'Vinheta', grao: 'Grão de filme', nitidez: 'Nitidez', flash: 'Entrada com flash' };
const ACABAMENTO_COMPLETO = { brilho: true, vinheta: true, grao: false, nitidez: true, flash: true };

// Receitas do modo automático: cada versão com uma combinação VISIVELMENTE diferente
const AUTOMATICO = [
  { zoom: 1.04, x: -0.5, y: 0, velocidade: 1.03, look: 'vivo', espelhar: false, estilo: 'camera', acabamento: ACABAMENTO_COMPLETO },
  { zoom: 1.0, x: 0, y: 0, velocidade: 0.97, look: 'quente', espelhar: false, estilo: 'aproximacao', acabamento: { ...ACABAMENTO_COMPLETO, grao: true } },
  { zoom: 1.0, x: 0, y: 0, velocidade: 1.04, look: 'cinema', espelhar: true, estilo: 'cartao3d', acabamento: ACABAMENTO_COMPLETO },
  { zoom: 1.1, x: -0.3, y: -0.4, velocidade: 1.0, look: 'frio', espelhar: false, estilo: 'camera', acabamento: { ...ACABAMENTO_COMPLETO, grao: true } },
  { zoom: 1.0, x: 0.4, y: 0.3, velocidade: 1.02, look: 'claro', espelhar: true, estilo: 'aproximacao', acabamento: ACABAMENTO_COMPLETO },
];

const limitar = (v, min, max, padrao) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : padrao);
export function normalizarOpcoes(o = {}) {
  const ac = o.acabamento && typeof o.acabamento === 'object' ? o.acabamento : {};
  return {
    zoom: limitar(o.zoom, 1, 1.3, 1),
    x: limitar(o.x, -1, 1, 0),
    y: limitar(o.y, -1, 1, 0),
    velocidade: limitar(o.velocidade, 0.8, 1.25, 1),
    look: LOOKS[o.look] ? o.look : 'natural',
    espelhar: Boolean(o.espelhar),
    estilo: ESTILOS[o.estilo] ? o.estilo : 'nenhum',
    acabamento: Object.fromEntries(Object.keys(ACABAMENTOS).map((k) => [k, Boolean(ac[k])])),
    cortarInicio: limitar(o.cortarInicio, 0, 30, 0),
    cortarFim: limitar(o.cortarFim, 0, 30, 0),
  };
}

// Os 4 cantos (destino) de uma imagem com centro (cx, cy), metade da largura/altura (hw, hh)
// e uma rotaçãozinha "a" (em radianos, pequena). Devolve o texto do filtro perspective.
function cantos(cx, cy, hw, hh, a = '0') {
  const p = (x, y) => [`'${x}'`, `'${y}'`];
  const [x0, y0] = p(`${cx}-${hw}+(${a})*${hh}`, `${cy}-${hh}-(${a})*${hw}`);
  const [x1, y1] = p(`${cx}+${hw}+(${a})*${hh}`, `${cy}-${hh}+(${a})*${hw}`);
  const [x2, y2] = p(`${cx}-${hw}-(${a})*${hh}`, `${cy}+${hh}-(${a})*${hw}`);
  const [x3, y3] = p(`${cx}+${hw}-(${a})*${hh}`, `${cy}+${hh}+(${a})*${hw}`);
  return `perspective=x0=${x0}:y0=${y0}:x1=${x1}:y1=${y1}:x2=${x2}:y2=${y2}:x3=${x3}:y3=${y3}:sense=destination:eval=frame:interpolation=linear`;
}

// Monta o filtro do FFmpeg para uma versão
// duracao = segundos do trecho usado (antes de mudar a velocidade): a aproximação dura o vídeo todo
export function filtroDaVersao(o, largura, altura, temGancho, duracao = 10) {
  const W = largura - (largura % 2);
  const H = altura - (altura % 2);
  const t = '(on/30)'; // tempo em segundos (o vídeo é fixado em 30 quadros por segundo antes)
  const v = [];
  if (o.zoom > 1.001) {
    // Corta um pedaço menor (zoom) na posição escolhida e volta ao tamanho original
    const cw = `trunc(iw/${o.zoom}/2)*2`;
    const ch = `trunc(ih/${o.zoom}/2)*2`;
    v.push(`crop=${cw}:${ch}:(iw-${cw})*${(0.5 + o.x / 2).toFixed(3)}:(ih-${ch})*${(0.5 + o.y / 2).toFixed(3)}`, `scale=${W}:${H}:flags=lanczos`);
  } else if (W !== largura || H !== altura) v.push(`scale=${W}:${H}`);
  if (o.espelhar) v.push('hflip');
  if (LOOKS[o.look].filtro) v.push(LOOKS[o.look].filtro);
  v.push('fps=30');

  // ----- Movimento -----
  if (o.estilo === 'camera') {
    // Câmera na mão: um pouco maior que a tela, balançando devagar em duas frequências + leve giro
    const z = 1.08;
    const cx = `${W / 2}+${(W * 0.022).toFixed(1)}*sin(${t}*0.9)+${(W * 0.009).toFixed(1)}*sin(${t}*2.3)`;
    const cy = `${H / 2}+${(H * 0.016).toFixed(1)}*cos(${t}*0.7)`;
    v.push(cantos(cx, cy, (W / 2) * z, (H / 2) * z, `0.007*sin(${t}*0.5)`));
  } else if (o.estilo === 'aproximacao') {
    // Aproximação lenta e contínua (1.00 → 1.14) com desaceleração no fim
    const d = Math.max(1, duracao).toFixed(2);
    const z = `(1+0.14*(1-pow(1-min(1,${t}/${d}),2)))`;
    v.push(cantos(W / 2, H / 2, `${W / 2}*${z}`, `${H / 2}*${z}`));
  }
  if (o.acabamento.nitidez) v.push('unsharp=5:5:0.55:5:5:0');
  let grafo = `[0:v]${v.join(',')}[m0]`;
  let atual = 'm0';

  if (o.estilo === 'cartao3d') {
    // Cartão 3D: o vídeo vira uma placa que gira em perspectiva, com sombra, sobre o próprio vídeo desfocado
    const fw = Math.round(W * 0.8 / 2) * 2;
    const fh = Math.round(H * 0.8 / 2) * 2;
    const mx = (W - fw) / 2;
    const my = (H - fh) / 2;
    const giro = `${(H * 0.035).toFixed(1)}*sin(${t}*1.1)`;
    const pers = `perspective=x0=${mx}:y0='${my}+${giro}':x1=${W - mx}:y1='${my}-${giro}':x2=${mx}:y2='${H - my}-${giro}':x3=${W - mx}:y3='${H - my}+${giro}':sense=destination:eval=frame`;
    grafo += `;[${atual}]split[ca][cb]`
      + `;[ca]scale=${Math.round(W / 4 / 2) * 2}:${Math.round(H / 4 / 2) * 2},boxblur=8:2,scale=${W}:${H},eq=brightness=-0.14:saturation=1.25[cfundo]`
      + `;[cb]scale=${fw}:${fh},format=yuva444p,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black@0,${pers}[cplaca]`
      + `;[cplaca]split[cp1][cp2];[cp2]colorchannelmixer=rr=0:gg=0:bb=0:aa=0.65,boxblur=${Math.round(W / 26)}:2[csombra]`
      + `;[cfundo][csombra]overlay=${Math.round(W * 0.025)}:${Math.round(H * 0.03)}[cbase];[cbase][cp1]overlay=0:0,format=yuv420p[m1]`;
    atual = 'm1';
  }

  // ----- Acabamento -----
  const fim = [];
  if (o.acabamento.brilho) {
    // Brilho suave (glow): cópia desfocada somada por cima em modo "tela", em RGB para não mexer nas cores
    grafo += `;[${atual}]format=gbrp,split[gb1][gb2];[gb2]gblur=sigma=${Math.max(6, Math.round(W / 40))}[gb3];[gb1][gb3]blend=all_mode=screen:all_opacity=0.22,format=yuv420p[m2]`;
    atual = 'm2';
  }
  if (o.acabamento.vinheta) fim.push('vignette=angle=PI/5');
  if (o.acabamento.grao) fim.push('noise=alls=7:allf=t');
  if (o.acabamento.flash) fim.push('fade=t=in:st=0:d=0.45:color=white');
  if (Math.abs(o.velocidade - 1) > 0.001) fim.push(`setpts=PTS/${o.velocidade}`);
  fim.push('format=yuv420p');
  grafo += `;[${atual}]${fim.join(',')}[v0]`;
  // Gancho: imagem PNG do texto (desenhada no navegador) por cima nos primeiros segundos
  grafo += temGancho ? `;[1:v]format=rgba,scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black@0[g];[v0][g]overlay=0:0:enable='lt(t,3.5)'[vout]` : ';[v0]null[vout]';
  return grafo;
}

export async function editarArquivo(arquivo, info, opcoes, ganchoPng, destino, aoProgredir = () => {}, sinal, qualidade = 'rapida') {
  const o = normalizarOpcoes(opcoes);
  const inicio = o.cortarInicio;
  const fim = Math.max(inicio + 1, info.duracao - o.cortarFim);
  const duracaoFinal = (fim - inicio) / o.velocidade;
  const args = ['-y', '-ss', String(inicio), '-to', String(fim), '-i', arquivo];
  if (ganchoPng) args.push('-i', ganchoPng);
  args.push('-filter_complex', filtroDaVersao(o, info.largura, info.altura, Boolean(ganchoPng), fim - inicio), '-map', '[vout]');
  if (info.temAudio) {
    args.push('-map', '0:a:0');
    if (Math.abs(o.velocidade - 1) > 0.001) args.push('-af', `atempo=${o.velocidade}`); // mesmo ritmo do vídeo
    args.push('-c:a', 'aac', '-b:a', '160k');
  }
    // Rápida: boa para testar. Máxima: mais lenta, imagem mais limpa e arquivo bem aproveitado.
  const [preset, crf] = qualidade === 'maxima' ? ['slow', '17'] : ['veryfast', '20'];
  args.push('-c:v', 'libx264', '-preset', preset, '-crf', crf, '-profile:v', 'high', '-r', '30', ...SEM_METADADOS, destino);
  await ffmpeg(args, {
    sinal,
    onLinha: (l) => {
      const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
      if (m) aoProgredir(Math.min(1, (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) / duracaoFinal));
    },
  });
  await passadaExiftool(destino);
  return { opcoes: o, duracao: duracaoFinal };
}
async function gerarUma(arquivo, info, opcoes, ganchoPng, saida, ...resto) {
  const r = await editarArquivo(arquivo, info, opcoes, ganchoPng, path.join(pastaExp(), saida), ...resto);
  return { arquivo: saida, url: `/arquivos/exportacoes/${encodeURIComponent(saida)}`, ...r };
}

/**
 * Gera várias versões de um vídeo.
 * @param dados.fonte       "midia:<id>" ou "export:<arquivo>"
 * @param dados.quantidade  1 a 5
 * @param dados.modo        'auto' (cada versão diferente) | 'manual' (mesmas opções; versões extras variam um pouco)
 * @param dados.opcoes      opções do modo manual
 * @param dados.qualidade   'rapida' | 'maxima'
 * @param dados.gancho      PNG em base64 (data:image/png;base64,...) ou vazio
 */
export async function gerarVersoes(dados, progresso = () => {}, sinal) {
  const { arquivo, nome } = resolverFonte(dados.fonte);
  const quantidade = Math.round(limitar(dados.quantidade, 1, 5, 1));
  const info = (await inspecionar(arquivo)).video;
  if (!info) throw Object.assign(new Error('Esse arquivo não tem imagem de vídeo.'), { status: 400 });

  // Gancho de texto: salva o PNG que veio do navegador numa pasta temporária
  let ganchoPng = null;
  const m = String(dados.gancho || '').match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (m) {
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length > 8 * 1024 * 1024) throw Object.assign(new Error('Imagem do gancho grande demais.'), { status: 400 });
    ganchoPng = path.join(config.pastas.temp, `gancho-${Date.now()}.png`);
    fs.writeFileSync(ganchoPng, buf);
  }

  const receitas = [...Array(quantidade)].map((_, i) => {
    if (dados.modo !== 'manual') return { ...AUTOMATICO[i % AUTOMATICO.length], cortarInicio: dados.opcoes?.cortarInicio, cortarFim: dados.opcoes?.cortarFim };
    const base = normalizarOpcoes(dados.opcoes);
    if (i === 0) return base;
    // Manual com mais de 1 versão: a partir da 2ª, varia posição e cor para não sair igual
    const alt = AUTOMATICO[i % AUTOMATICO.length];
    return { ...base, x: alt.x, y: alt.y, zoom: Math.max(base.zoom, 1.04), look: base.look === 'natural' ? alt.look : base.look, estilo: base.estilo === 'nenhum' ? alt.estilo : base.estilo };
  });

  const resultados = [];
  try {
    for (let i = 0; i < receitas.length; i++) {
      progresso((i / receitas.length) * 100, `Versão ${i + 1} de ${receitas.length}…`);
      const saida = nomeLivre(nome, `v${i + 1}`);
      resultados.push(await gerarUma(arquivo, info, receitas[i], ganchoPng, saida,
        (p) => progresso(((i + p) / receitas.length) * 100), sinal, dados.qualidade));
    }
  } finally {
    if (ganchoPng) fs.rmSync(ganchoPng, { force: true });
  }
  return { versoes: resultados };
}

// ---------- 2b) VERSÕES EM MASSA ----------
// Mesmas opções para vários vídeos: cada um ganha as suas versões. Um falhar não para os outros.
export async function gerarVersoesEmMassa(dados, progresso = () => {}, sinal) {
  const lista = [...new Set((Array.isArray(dados?.fontes) ? dados.fontes : []).map(String))];
  if (!lista.length) throw Object.assign(new Error('Escolha pelo menos um vídeo.'), { status: 400 });
  if (lista.length > 100) throw Object.assign(new Error('Até 100 vídeos por vez nas versões.'), { status: 400 });
  const resultados = [];
  for (let i = 0; i < lista.length; i++) {
    if (sinal?.aborted) throw new Error('Cancelado.');
    let nome = lista[i];
    try {
      nome = resolverFonte(lista[i]).nome;
      const r = await gerarVersoes({ ...dados, fonte: lista[i] },
        (p, msg) => progresso(((i + p / 100) / lista.length) * 100, `Vídeo ${i + 1} de ${lista.length} · ${msg || nome}`), sinal);
      resultados.push({ fonte: lista[i], nome, ok: true, versoes: r.versoes });
    } catch (e) {
      if (sinal?.aborted) throw e;
      resultados.push({ fonte: lista[i], nome, ok: false, erro: erroAmigavel(e) });
    }
  }
  return { resultados, videos: resultados.filter((r) => r.ok).length, falhas: resultados.filter((r) => !r.ok).length, versoes: resultados.reduce((t, r) => t + (r.versoes?.length || 0), 0) };
}
