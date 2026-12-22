// ============================================================
// producao.mjs — Leva os episódios prontos para o Open Studio e faz tudo pelo app:
//   1) junta vídeo + trilha (volume padrão de rede social, -14 LUFS)
//   2) cria as páginas "Mundo Blokito" (YouTube e Instagram)
//   3) envia vídeo + legenda .srt para a Biblioteca
//   4) Edição em massa: versão horizontal (título-gancho + legenda "Em alta")
//   5) Cortes: 3 trechos de 5 s das cenas ★ -> vertical; Montagem -> Reels de ~15 s
//   6) capa do YouTube (quadro limpo, sem legenda)
//   7) agenda: YouTube 12h e Instagram 18h (São Paulo), de 28/12 a 10/01
// Uso: node producao.mjs 1 2 3 ...   (o servidor do Open Studio precisa estar rodando)
// ============================================================
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const API = 'http://127.0.0.1:3000/api';
const PASTA = path.dirname(new URL(import.meta.url).pathname);
const posts = JSON.parse(fs.readFileSync(path.join(PASTA, 'posts.json'), 'utf8'));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(metodo, rota, corpo) {
  const op = { method: metodo, headers: {} };
  if (corpo instanceof FormData) op.body = corpo;
  else if (corpo) { op.body = JSON.stringify(corpo); op.headers['Content-Type'] = 'application/json'; }
  // 3 tentativas: a conexão guardada pode ter fechado enquanto o FFmpeg rodava
  let r;
  for (let k = 0; ; k++) {
    try { r = await fetch(API + rota, op); break; } catch (e) { if (k >= 2) throw new Error(`${metodo} ${rota}: ${e.message} ${e.cause?.code || ''}`); await esperar(500); }
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${metodo} ${rota}: ${j.erro || r.status}`);
  return j;
}
// acompanha uma tarefa até terminar e devolve o resultado
async function tarefa(t) {
  for (;;) {
    const x = await api('GET', `/tarefas/${t.id}`);
    if (x.status === 'concluida' || x.status === 'ok') return x.resultado;
    if (x.status === 'erro') throw new Error(`Tarefa ${t.titulo}: ${x.erro || x.mensagem}`);
    await esperar(2000);
  }
}
async function lote(l) {
  for (;;) {
    const x = await api('GET', `/lotes/${l.id}`);
    if (!['fila', 'rodando'].includes(x.status)) return x;
    await esperar(3000);
  }
}

const n2 = (n) => String(n).padStart(2, '0');
const dataSP = (dia, hora) => new Date(`${dia}T${hora}:00-03:00`).toISOString();

async function pagina(nome, rede, usuario) {
  const todas = await api('GET', '/paginas');
  return todas.find((p) => p.nome === nome && p.rede === rede) || api('POST', '/paginas', { nome, rede, usuario, nicho: 'Animação infantil 8-13 anos (mistério leve, blocos 3D)' });
}

async function main() {
  const eps = process.argv.slice(2).map(Number);
  const yt = await pagina('Mundo Blokito', 'YouTube', '@MundoBlokito');
  const ig = await pagina('Mundo Blokito', 'Instagram', '@mundoblokito');
  fs.mkdirSync(path.join(PASTA, 'final'), { recursive: true });

  for (const ep of eps) {
    const info = JSON.parse(fs.readFileSync(path.join(PASTA, `raw/ep${n2(ep)}.json`), 'utf8'));
    const post = posts.find((p) => p.ep === ep);
    const titulo = `Ep. ${ep} — ${info.titulo}`;
    console.log(`\n=== ${titulo} ===`);

    // 1) vídeo + trilha
    const final = path.join(PASTA, `final/Mundo Blokito Ep ${n2(ep)}.mp4`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(PASTA, `raw/ep${n2(ep)}.mp4`), '-i', path.join(PASTA, `raw/ep${n2(ep)}.wav`),
      '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', final]);

    // 2) envia vídeo + legenda (o app já liga a legenda ao vídeo)
    const ja = (await api('GET', '/midias')).find((m) => m.titulo === titulo);
    const midia = ja || JSON.parse(execFileSync('curl', ['-s', '-F', `titulo=${titulo}`, '-F', `video=@${final}`, '-F', `legenda=@${path.join(PASTA, `raw/ep${n2(ep)}.srt`)}`, `${API}/midias/enviar`]).toString());
    if (!midia.id) throw new Error('Envio falhou: ' + (midia.erro || 'sem resposta'));
    if (midia.aviso) console.log('  aviso da legenda:', midia.aviso);
    console.log('  biblioteca ok:', midia.id);

    // 3) versão horizontal (Edição em massa)
    const l = await lote(await api('POST', '/lotes', {
      tipo: 'editar', nome: `Horizontal ${titulo}`, midiaIds: [midia.id], usarTitulo: 'sim', legendas: 'sim',
      formato: 'horizontal', tituloDuracao: 'gancho', legendaEstilo: 'emalta', legendaPosicao: 'baixo', legendaTamanho: 'm',
      legendaEmojis: 'sim', removerSilencios: 'nao', cor: 'nenhum', zoom: 'nenhum', entrada: 'nenhuma', saida: 'fade', qualidade: 'alta',
    }));
    const horizontal = l.itens[0].videos?.[0];
    if (!horizontal) throw new Error('Edição horizontal falhou: ' + l.itens[0].mensagem);
    const hid = typeof horizontal === 'string' ? horizontal : horizontal.id;
    console.log('  horizontal ok:', hid);

    // 4) capa do YouTube: quadro limpo da cena ★ do susto (cena 4), com o título curto
    const capaTitulo = post.yt.split(/ [^\p{L}\p{N}\s!?]+ /u)[0].replace(/\s*Mundo Blokito.*$/, '').toUpperCase();
    const c4 = info.cenas[3].reels;
    await api('POST', `/videos/${hid}/capa`, { segundo: post.capa ?? 30 + (c4[0] + c4[1]) / 2, titulo: capaTitulo, limpo: true }).catch((e) => console.log('  capa:', e.message));

    // 5) Reels: 3 trechos das cenas ★ (1, 4 e 6) -> vertical -> montagem de ~15 s
    const analise = await tarefa(await api('POST', '/cortes/analisar', { midiaId: midia.id, quantidade: 1 }));
    const corteId = analise?.corteId || analise?.id || (await api('GET', '/cortes')).find((c) => c.midiaId === midia.id)?.id;
    const ids = [];
    for (const [k, i] of [0, 3, 5].entries()) {
      const [a] = info.cenas[i].reels;
      const s = await api('POST', `/cortes/${corteId}/sugestoes`, { inicio: i * 10 + a, fim: i * 10 + a + 5.3, titulo: `Reels ${ep} parte ${k + 1}` });
      ids.push(s.id);
    }
    const gerados = await tarefa(await api('POST', `/cortes/${corteId}/gerar`, {
      ids, legendas: true, titulo: false, formato: 'vertical-preencher', legendaEstilo: 'emalta', legendaPosicao: 'centro',
      legendaTamanho: 'g', legendaEmojis: 'sim', removerSilencios: 'nao', qualidade: 'alta',
    }));
    const partes = (gerados.videos || []).map((v) => (typeof v === 'string' ? v : v.id));
    const ordem = ids.map((sid) => partes.find((vid) => (gerados.videos.find((v) => (v.id || v) === vid)?.sugestaoId || '') === sid) || null);
    const reelsPartes = ordem.every(Boolean) ? ordem : partes;
    const mont = await tarefa(await api('POST', '/videos/montagem', { ids: reelsPartes, nome: `Reels ${titulo}`, transicao: 'pixelize', duracao: 0.4, whoosh: true }));
    console.log('  reels ok:', mont.videoId);
    await api('POST', `/videos/${mont.videoId}/capa`, { segundo: 1.5, titulo: '', limpo: false }).catch(() => {});

    // 6) agenda (YouTube 12h, Instagram 18h)
    await api('POST', '/agendamentos', { paginaId: yt.id, videoId: hid, dataHora: dataSP(post.data, '12:00'), legenda: `${post.yt}\n\n${post.desc}`, hashtags: ['#MundoBlokito', '#roblox', '#animacao', ...post.tags] });
    await api('POST', '/agendamentos', { paginaId: ig.id, videoId: mont.videoId, dataHora: dataSP(post.data, '18:00'), legenda: post.reels, hashtags: ['#MundoBlokito', '#roblox', '#robloxbrasil', ...post.tags] });
    console.log('  agendado:', post.data, '12h YouTube e 18h Instagram');
  }
}
main().catch((e) => { console.error('ERRO:', e.message); process.exit(1); });
