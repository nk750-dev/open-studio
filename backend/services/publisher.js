// ============================================================
// publisher.js — Publicador de posts
// Dois modos:
//  1) WEBHOOK: envia os dados do post para o n8n/Make (que publica
//     de verdade no TikTok/Instagram usando as APIs oficiais).
//  2) MANUAL (padrão): copia o vídeo + legenda para
//     storage/prontos/<página>/ — você só abre a pasta e posta.
// Trocar ou adicionar modos no futuro = mexer só neste arquivo.
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { settings } from './settings.js';

// Remove caracteres que não podem ir em nome de pasta
const nomeSeguro = (t) => t.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60);

export async function publicar({ agendamento, pagina, video }) {
  const arquivoVideo = path.join(config.paths.editados, video.arquivo);
  const textoPost = `${agendamento.legenda || ''}\n\n${(agendamento.hashtags || []).join(' ')}`.trim();

  // ---------- MODO WEBHOOK ----------
  const webhook = settings.get('webhookUrl');
  if (webhook) {
    const resposta = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pagina: { nome: pagina.nome, rede: pagina.rede, usuario: pagina.usuario },
        legenda: textoPost,
        videoArquivo: arquivoVideo,                   // caminho no seu computador/servidor
        videoUrl: `/arquivos/editados/${video.arquivo}`, // caminho web (some ao seu domínio no deploy)
        agendadoPara: agendamento.dataHora,
      }),
    });
    if (!resposta.ok) throw new Error(`Webhook respondeu com erro ${resposta.status}`);
    return { modo: 'webhook', detalhe: `Enviado para o webhook (${resposta.status})` };
  }

  // ---------- MODO MANUAL ----------
  const pasta = path.join(config.paths.prontos, nomeSeguro(pagina.nome));
  fs.mkdirSync(pasta, { recursive: true });
  const base = `${agendamento.dataHora.slice(0, 16).replace(/[:T]/g, '-')}_${nomeSeguro(video.nome)}`;
  fs.copyFileSync(arquivoVideo, path.join(pasta, base + '.mp4'));
  fs.writeFileSync(path.join(pasta, base + '_legenda.txt'), textoPost, 'utf8');
  return { modo: 'manual', detalhe: `Arquivos prontos em storage/prontos/${nomeSeguro(pagina.nome)}` };
}
