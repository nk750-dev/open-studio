// ============================================================
// servicos/redes.js — Publica um vídeo pronto direto nas redes (APIs oficiais)
//   YouTube   → upload "resumable" da YouTube Data API v3
//   Instagram → Reels com upload "resumable" (não precisa de link público)
//   TikTok    → Content Posting API: rascunho (padrão) ou postagem direta
// Cada função recebe o id da CONTA (pode haver várias por rede) e devolve { id, link, aviso? }.
// ============================================================
import fs from 'fs';
import { url, igBase, pedir, tokenValido, opcoesDa } from './contas.js';

const MB = 1024 * 1024;
const espera = (ms, sinal) => new Promise((ok, falha) => {
  const t = setTimeout(ok, ms);
  sinal?.addEventListener('abort', () => { clearTimeout(t); falha(new Error('Cancelado.')); }, { once: true });
});

// ---------- YouTube ----------
export async function postarYouTube(contaId, arquivo, { titulo, legenda }, sinal) {
  const conta = await tokenValido(contaId);
  const tamanho = fs.statSync(arquivo).size;
  const { privacidade } = opcoesDa('youtube');
  // 1) Pede um endereço de envio
  const { resp } = await pedir(`${url('googleApi')}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: 'POST', sinal,
    headers: { Authorization: `Bearer ${conta.token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(tamanho) },
    body: JSON.stringify({
      snippet: { title: (titulo || legenda.split('\n')[0] || 'Vídeo').slice(0, 100), description: legenda.slice(0, 5000), categoryId: '22' },
      status: { privacyStatus: privacidade, selfDeclaredMadeForKids: false },
    }),
  }, 'YouTube');
  const destino = resp.headers.get('location');
  if (!destino) throw new Error('O YouTube não devolveu o endereço de envio.');
  // 2) Envia o arquivo
  const { dados } = await pedir(destino, { method: 'PUT', sinal, limiteMs: 30 * 60000, headers: { Authorization: `Bearer ${conta.token}`, 'Content-Type': 'video/mp4' }, body: fs.readFileSync(arquivo) }, 'YouTube');
  return { id: dados.id, link: `https://youtube.com/shorts/${dados.id}`, aviso: privacidade === 'private' ? 'Enviado como PRIVADO (mude em Configurações quando quiser público).' : undefined };
}

// ---------- Instagram (Reels) ----------
export async function postarInstagram(contaId, arquivo, { legenda }, sinal) {
  const conta = await tokenValido(contaId);
  const tamanho = fs.statSync(arquivo).size;
  const tk = encodeURIComponent(conta.token);
  const ig = igBase(conta);
  // 1) Cria o "container" do Reel
  const q = new URLSearchParams({ media_type: 'REELS', upload_type: 'resumable', caption: legenda.slice(0, 2200), share_to_feed: 'true', access_token: conta.token });
  const { dados: cont } = await pedir(`${ig}/${conta.igUserId}/media?${q}`, { method: 'POST', sinal }, 'Instagram');
  // 2) Envia o vídeo
  const destinoUpload = cont.uri || `${url('rupload')}/ig-api-upload/v21.0/${cont.id}`;
  await pedir(destinoUpload, { method: 'POST', sinal, limiteMs: 30 * 60000, headers: { Authorization: `OAuth ${conta.token}`, offset: '0', file_size: String(tamanho) }, body: fs.readFileSync(arquivo) }, 'Instagram');
  // 3) Espera o Instagram processar (até ~5 min)
  let status = 'IN_PROGRESS';
  for (let i = 0; i < 60 && status !== 'FINISHED'; i++) {
    const intervalo = Number(process.env.REDES_INTERVALO_MS || 5000);
    await espera(i === 0 ? Math.min(3000, intervalo) : intervalo, sinal);
    const { dados } = await pedir(`${ig}/${cont.id}?fields=status_code,status&access_token=${tk}`, { sinal }, 'Instagram');
    status = dados.status_code;
    if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`O Instagram recusou o vídeo (${dados.status || status}). Confira: 9:16, de 3 s a 15 min.`);
  }
  if (status !== 'FINISHED') throw new Error('O Instagram demorou demais para processar o vídeo. Tente de novo em alguns minutos.');
  // 4) Publica
  const { dados: pub } = await pedir(`${ig}/${conta.igUserId}/media_publish?creation_id=${cont.id}&access_token=${tk}`, { method: 'POST', sinal }, 'Instagram');
  let link = null;
  try { link = (await pedir(`${ig}/${pub.id}?fields=permalink&access_token=${tk}`, { sinal }, 'Instagram')).dados.permalink || null; } catch { /* o link é opcional */ }
  return { id: pub.id, link };
}

// ---------- TikTok ----------
// O TikTok recebe o vídeo em pedaços: cada um entre 5 e 64 MB; o último pode ser maior.
export function pedacosTikTok(tamanho) {
  if (tamanho <= 64 * MB) return { tamanhoPedaco: tamanho, total: 1 };
  const tamanhoPedaco = 10 * MB;
  return { tamanhoPedaco, total: Math.floor(tamanho / tamanhoPedaco) };
}
export async function postarTikTok(contaId, arquivo, { legenda }, sinal) {
  const conta = await tokenValido(contaId);
  const tamanho = fs.statSync(arquivo).size;
  const { modo, privacidade } = opcoesDa('tiktok');
  const { tamanhoPedaco, total } = pedacosTikTok(tamanho);
  const corpo = { source_info: { source: 'FILE_UPLOAD', video_size: tamanho, chunk_size: tamanhoPedaco, total_chunk_count: total } };
  if (modo === 'direto') corpo.post_info = { title: legenda.slice(0, 2200), privacy_level: privacidade, disable_duet: false, disable_comment: false, disable_stitch: false };
  const caminho = modo === 'direto' ? '/v2/post/publish/video/init/' : '/v2/post/publish/inbox/video/init/';
  const { dados } = await pedir(`${url('tiktokApi')}${caminho}`, {
    method: 'POST', sinal, headers: { Authorization: `Bearer ${conta.token}`, 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(corpo),
  }, 'TikTok');
  const { publish_id: id, upload_url: destino } = dados.data || {};
  if (!destino) throw new Error('O TikTok não devolveu o endereço de envio.');
  const buffer = fs.readFileSync(arquivo);
  for (let k = 0; k < total; k++) {
    const ini = k * tamanhoPedaco;
    const fim = k === total - 1 ? tamanho - 1 : ini + tamanhoPedaco - 1; // o último pedaço leva o resto
    await pedir(destino, {
      method: 'PUT', sinal, limiteMs: 15 * 60000,
      headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${ini}-${fim}/${tamanho}` }, body: buffer.subarray(ini, fim + 1),
    }, 'TikTok');
  }
  return {
    id, link: null,
    aviso: modo === 'direto' ? `Publicado com privacidade ${privacidade}.` : 'Está na caixa de entrada do app TikTok: abra o app para revisar e publicar.',
  };
}

export const PUBLICADORES = { youtube: postarYouTube, instagram: postarInstagram, tiktok: postarTikTok };
