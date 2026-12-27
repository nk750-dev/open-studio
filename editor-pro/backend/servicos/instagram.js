// ============================================================
// servicos/instagram.js — Baixar o conteúdo do SEU perfil do Instagram
// Usa a API oficial com a conta conectada em Configurações → Contas das redes
// (a mesma usada para postar). Lista posts, Reels e carrosséis e baixa os arquivos
// originais para a biblioteca do editor.
// Só funciona com contas que VOCÊ conectou: o Instagram não libera o conteúdo de
// outros perfis pela API, e raspar páginas é contra os termos dele.
// ============================================================
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { config } from '../config.js';
import { buscarConta, lerContas, igBase, tokenValido, pedir } from './contas.js';
import * as midias from './midias.js';

const CAMPOS = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count,children{id,media_type,media_url,thumbnail_url}';

export const contasInstagram = () => lerContas().filter((c) => c.rede === 'instagram').map(({ id, nome }) => ({ id, nome }));

async function contaInstagram(contaId) {
  const c = buscarConta(contaId);
  if (!c || c.rede !== 'instagram') throw Object.assign(new Error('Conecte a conta do Instagram em Configurações → Contas das redes.'), { status: 400 });
  return tokenValido(contaId); // renova o token se estiver vencendo
}

// Um post como a tela precisa (o token nunca vai para o navegador)
function resumir(m) {
  const filhos = m.children?.data || [];
  return {
    id: m.id,
    tipo: m.media_product_type === 'REELS' ? 'reel' : m.media_type === 'CAROUSEL_ALBUM' ? 'carrossel' : m.media_type === 'VIDEO' ? 'video' : 'foto',
    legenda: (m.caption || '').slice(0, 300),
    capa: m.thumbnail_url || m.media_url || filhos[0]?.thumbnail_url || filhos[0]?.media_url || null,
    link: m.permalink,
    quando: m.timestamp,
    curtidas: m.like_count ?? null,
    comentarios: m.comments_count ?? null,
    itens: filhos.length || 1,
  };
}

/** Lista uma página de posts (24 por vez). "depois" = cursor da página seguinte. */
export async function listarPosts(contaId, depois = '') {
  const conta = await contaInstagram(contaId);
  const q = new URLSearchParams({ fields: CAMPOS, limit: '24', access_token: conta.token });
  if (depois) q.set('after', depois);
  const { dados } = await pedir(`${igBase(conta)}/${conta.igUserId}/media?${q}`, {}, 'Instagram');
  return { conta: { id: conta.id, nome: conta.nome }, posts: (dados.data || []).map(resumir), depois: dados.paging?.next ? dados.paging?.cursors?.after || '' : '' };
}

// Baixa um endereço (CDN do Instagram) para um arquivo, aos poucos
async function baixarArquivo(endereco, destino, sinal) {
  const r = await fetch(endereco, { signal: sinal ? AbortSignal.any([sinal, AbortSignal.timeout(10 * 60000)]) : AbortSignal.timeout(10 * 60000) });
  if (!r.ok || !r.body) throw new Error(`O Instagram não entregou o arquivo (erro ${r.status}). Tente de novo.`);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(destino));
}

const limparNome = (s) => String(s).replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/**
 * Baixa posts escolhidos para a biblioteca do editor.
 * Carrossel: baixa cada foto/vídeo dele. Os links do Instagram expiram, então
 * buscamos o endereço novo de cada post na hora de baixar.
 */
export async function baixarPosts(contaId, ids, progresso = () => {}, sinal) {
  const lista = [...new Set((Array.isArray(ids) ? ids : []).map(String).filter((x) => /^\d+$/.test(x)))];
  if (!lista.length) throw Object.assign(new Error('Escolha pelo menos um post.'), { status: 400 });
  if (lista.length > 500) throw Object.assign(new Error('Até 500 posts por vez.'), { status: 400 });
  const conta = await contaInstagram(contaId);
  const perfil = limparNome(String(conta.nome || 'instagram').replace(/^@/, ''));
  const resultados = [];
  for (let i = 0; i < lista.length; i++) {
    if (sinal?.aborted) throw new Error('Cancelado.');
    progresso((i / lista.length) * 100, `Baixando ${i + 1} de ${lista.length}…`);
    try {
      const q = new URLSearchParams({ fields: CAMPOS, access_token: conta.token });
      const { dados: m } = await pedir(`${igBase(conta)}/${lista[i]}?${q}`, {}, 'Instagram');
      const partes = m.media_type === 'CAROUSEL_ALBUM' ? (m.children?.data || []) : [m];
      const dia = String(m.timestamp || '').slice(0, 10) || 'post';
      const arquivos = [];
      for (let k = 0; k < partes.length; k++) {
        const p = partes[k];
        if (!p.media_url) continue; // vídeo com direitos autorais de música às vezes vem sem link
        const ext = p.media_type === 'VIDEO' ? '.mp4' : '.jpg';
        const nome = `${perfil}-${dia}-${m.id}${partes.length > 1 ? `-${k + 1}` : ''}${ext}`;
        const temp = path.join(config.pastas.temp, `ig-${m.id}-${k}${ext}`);
        try {
          await baixarArquivo(p.media_url, temp, sinal);
          const midia = await midias.registrar(temp, nome);
          arquivos.push({ id: midia.id, nome: midia.nome, tipo: midia.tipo });
        } finally { fs.rmSync(temp, { force: true }); }
      }
      if (!arquivos.length) throw new Error('O Instagram não liberou o arquivo deste post (comum em Reels com música protegida).');
      resultados.push({ id: m.id, ok: true, link: m.permalink, legenda: (m.caption || '').slice(0, 120), arquivos });
    } catch (e) {
      if (sinal?.aborted) throw e;
      resultados.push({ id: lista[i], ok: false, erro: e.message.split('\n')[0] });
    }
  }
  return { conta: conta.nome, resultados, baixados: resultados.reduce((t, r) => t + (r.arquivos?.length || 0), 0), falhas: resultados.filter((r) => !r.ok).length };
}

/** Todos os ids do perfil (para "Baixar tudo"), página por página. */
export async function todosOsIds(contaId, limite = 500) {
  const ids = [];
  let depois = '';
  do {
    const r = await listarPosts(contaId, depois);
    ids.push(...r.posts.map((p) => p.id));
    depois = r.depois;
  } while (depois && ids.length < limite);
  return ids.slice(0, limite);
}
