// ============================================================
// ytdlp.js — Busca e download de vídeos (usa o programa yt-dlp)
// O yt-dlp é gratuito e funciona com YouTube, TikTok, Twitch, Kick,
// Instagram e centenas de outros sites. Não precisa de chave de API.
// ============================================================
import fs from 'fs';
import path from 'path';
import { rodar } from './exec.js';
import { settings } from './settings.js';
import { config } from '../config.js';

const bin = () => settings.get('ytdlpPath') || 'yt-dlp';

// Aceita só links http/https (evita que alguém passe opções escondidas)
export function validarLink(url) {
  try {
    const u = new URL(String(url).trim());
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
    return u.toString();
  } catch {
    throw new Error('Cole um link completo, começando com https://');
  }
}

/**
 * Minerar: procura vídeos no YouTube por palavra-chave.
 * @param {string} termo   ex.: "curiosidades sobre o espaço"
 * @param {object} op      { quantidade, formato: 'todos'|'curtos'|'longos', ordem: 'views'|'relevancia' }
 */
export async function buscar(termo, op = {}) {
  const qtd = Math.min(Math.max(Number(op.quantidade) || 20, 5), 50);
  // ytsearchN:termo -> os N primeiros resultados da busca do YouTube
  const out = await rodar(bin(), ['--flat-playlist', '--dump-json', '--no-warnings', `ytsearch${qtd}:${termo}`]);

  let lista = out
    .split('\n')
    .filter(Boolean)
    .map((linha) => {
      const v = JSON.parse(linha);
      return {
        id: v.id,
        titulo: v.title,
        canal: v.channel || v.uploader || '',
        views: v.view_count || 0,
        duracao: v.duration || 0,
        url: v.url?.startsWith('http') ? v.url : `https://www.youtube.com/watch?v=${v.id}`,
        thumb: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      };
    });

  if (op.formato === 'curtos') lista = lista.filter((v) => v.duracao > 0 && v.duracao <= 60);
  if (op.formato === 'longos') lista = lista.filter((v) => v.duracao > 60);
  if (op.ordem !== 'relevancia') lista.sort((a, b) => b.views - a.views);
  return lista;
}

// Cookies do navegador (arquivo cookies.txt) para perfis que pedem login, como o Instagram
const cookies = () => {
  const c = settings.get('ytdlpCookies');
  return c && fs.existsSync(c) ? ['--cookies', c] : [];
};

/**
 * Últimos posts de um perfil (canal do YouTube, @ do TikTok, perfil do Instagram…).
 * @returns {Promise<{perfil, posts: Array<{id,titulo,views,duracao,url,thumb,data}>}>}
 */
export async function listarPerfil(url, quantidade = 30) {
  let alvo = validarLink(url);
  // Canal do YouTube sem aba: olha os Shorts (é onde estão os vídeos curtos)
  if (/youtube\.com\/(@|channel\/|c\/)[^/]+\/?$/.test(alvo)) alvo = alvo.replace(/\/?$/, '/shorts');
  const qtd = Math.min(Math.max(Number(quantidade) || 30, 5), 60);
  let out;
  try {
    out = await rodar(bin(), ['--flat-playlist', '--dump-json', '--no-warnings', '--playlist-end', String(qtd), ...cookies(), alvo]);
  } catch (e) {
    if (/instagram/i.test(alvo) && /login|cookie|rate|401|403/i.test(e.message)) {
      throw new Error('O Instagram pede login para listar perfis. Exporte os cookies do navegador (cookies.txt) e coloque o caminho em Configurações → Avançado.');
    }
    throw new Error(`Não consegui ler o perfil: ${e.message.split('\n').pop()}`);
  }
  const itens = out.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const perfil = itens[0]?.playlist_uploader || itens[0]?.uploader || itens[0]?.channel || itens[0]?.playlist_title || alvo;
  const posts = itens.map((v) => ({
    id: v.id,
    titulo: v.title || v.description?.slice(0, 80) || '(sem título)',
    views: v.view_count || 0,
    duracao: v.duration || 0,
    url: v.webpage_url || (v.url?.startsWith('http') ? v.url : /youtube/i.test(alvo) ? `https://www.youtube.com/shorts/${v.id}` : alvo),
    thumb: v.thumbnails?.at(-1)?.url || (/youtube/i.test(alvo) ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : ''),
    data: v.timestamp ? new Date(v.timestamp * 1000).toISOString() : v.upload_date ? `${v.upload_date.slice(0, 4)}-${v.upload_date.slice(4, 6)}-${v.upload_date.slice(6, 8)}` : null,
  }));
  return { perfil, posts };
}

/**
 * "Furou a bolha": views bem acima da mediana do PRÓPRIO perfil.
 * Usa a mediana (e não a média) para um viral não esconder os outros.
 */
export function acharVirais(posts, fator = 3) {
  const comViews = posts.filter((p) => p.views > 0).map((p) => p.views).sort((a, b) => a - b);
  if (comViews.length < 3) return { mediana: 0, posts: posts.map((p) => ({ ...p, vezes: null, furou: false })) };
  const meio = Math.floor(comViews.length / 2);
  const mediana = comViews.length % 2 ? comViews[meio] : (comViews[meio - 1] + comViews[meio]) / 2;
  return {
    mediana,
    posts: posts.map((p) => {
      const vezes = mediana ? Number((p.views / mediana).toFixed(1)) : null;
      return { ...p, vezes, furou: vezes !== null && vezes >= fator };
    }),
  };
}

// Informações de um vídeo (título, duração, canal) sem baixar
export async function info(url) {
  const out = await rodar(bin(), ['-J', '--no-playlist', '--no-warnings', validarLink(url)]);
  const v = JSON.parse(out);
  return { titulo: v.title || 'Vídeo', duracao: v.duration || 0, canal: v.channel || v.uploader || '', site: v.extractor_key || '' };
}

/**
 * Baixa um vídeo em MP4 (até 1080p) + legendas automáticas (para os cortes).
 * @param {string} url
 * @param {string} id        nome base do arquivo
 * @param {function} onProgresso  recebe um número de 0 a 100
 * @returns {{arquivo: string, legenda: string|null}}
 */
export async function baixar(url, id, onProgresso = () => {}) {
  const pasta = config.paths.midias;
  await rodar(
    bin(),
    [
      '--no-playlist', '--no-warnings', '--newline',
      '-f', 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*[height<=1080]+ba/b',
      '--merge-output-format', 'mp4',
      '--write-subs', '--write-auto-subs',          // legendas (manuais ou automáticas)
      '--sub-langs', 'pt.*,pt,en.*,en', '--sub-format', 'vtt',
      '--ignore-errors',                            // se a legenda falhar, o vídeo continua
      '-o', path.join(pasta, `${id}.%(ext)s`),
      validarLink(url),
    ],
    {
      // Linhas do tipo "[download]  42.3% of ..." viram progresso
      onLinha: (l) => {
        const m = l.match(/\[download\]\s+([\d.]+)%/);
        if (m) onProgresso(Number(m[1]));
      },
    }
  );

  const arquivos = fs.readdirSync(pasta).filter((f) => f.startsWith(id));
  const video = arquivos.find((f) => f.endsWith('.mp4')) || arquivos.find((f) => /\.(mkv|webm)$/.test(f));
  if (!video) throw new Error('O download terminou, mas o arquivo de vídeo não apareceu. O link é público?');
  // Prefere legenda em português
  const vtts = arquivos.filter((f) => f.endsWith('.vtt'));
  const legenda = vtts.find((f) => /\.pt/.test(f)) || vtts[0] || null;
  return { arquivo: video, legenda };
}
