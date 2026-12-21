// ============================================================
// routes/sistema.js — Dashboard, métricas, tarefas e configurações
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { settings } from '../services/settings.js';
import { versao } from '../services/exec.js';

const r = Router();
const dia = (iso) => iso.slice(0, 10); // "2026-12-18T10:00" -> "2026-12-18"

// GET /api/dashboard -> números do topo + próximos posts + atividades
r.get('/dashboard', (req, res) => {
  const ags = db.listar('agendamentos');
  const agora = new Date().toISOString();
  res.json({
    paginas: db.listar('paginas').length,
    midias: db.listar('midias').length,
    videos: db.listar('videos').length,
    agendados: ags.filter((a) => a.status === 'agendado').length,
    emRevisao: ags.filter((a) => a.status === 'revisao').length,
    publicados: ags.filter((a) => a.status === 'publicado').length,
    erros: ags.filter((a) => a.status === 'erro').length,
    cliques: db.listar('cliques').length,
    proximos: ags.filter((a) => a.status === 'agendado' && a.dataHora >= agora).sort((a, b) => a.dataHora.localeCompare(b.dataHora)).slice(0, 5)
      .map((a) => ({ ...a, pagina: db.buscar('paginas', a.paginaId)?.nome, rede: db.buscar('paginas', a.paginaId)?.rede, video: db.buscar('videos', a.videoId)?.nome })),
    ia: Boolean(settings.get('anthropicKey')),
    transcricao: Boolean(settings.transcricao()),
    modoPublicacao: settings.get('webhookUrl') ? 'webhook' : 'manual',
    fonte: Boolean(settings.fonte()),
    logs: db.listar('logs').slice(0, 12),
  });
});

// GET /api/metricas -> séries dos últimos 14 dias e totais por página
r.get('/metricas', (req, res) => {
  const ags = db.listar('agendamentos');
  const cliques = db.listar('cliques');
  const dias = [...Array(14)].map((_, i) => dia(new Date(Date.now() - (13 - i) * 864e5).toISOString()));
  const publicados = ags.filter((a) => a.status === 'publicado');

  res.json({
    dias: dias.map((d) => ({
      dia: d,
      posts: publicados.filter((a) => dia(a.dataHora) === d).length,
      cliques: cliques.filter((c) => dia(c.quando) === d).length,
    })),
    paginas: db.listar('paginas').map((p) => {
      const meus = publicados.filter((a) => a.paginaId === p.id);
      return {
        nome: p.nome,
        rede: p.rede,
        posts: meus.length,
        views: meus.reduce((t, a) => t + (Number(a.views) || 0), 0),
        curtidas: meus.reduce((t, a) => t + (Number(a.curtidas) || 0), 0),
      };
    }),
    origens: Object.entries(cliques.reduce((m, c) => ((m[c.origem] = (m[c.origem] || 0) + 1), m), {})).map(([origem, total]) => ({ origem, total })),
    totais: {
      posts: publicados.length,
      views: publicados.reduce((t, a) => t + (Number(a.views) || 0), 0),
      cortes: db.listar('videos').filter((v) => v.origem === 'corte').length,
      cliques: cliques.length,
    },
  });
});

// GET /api/tarefas/:id -> progresso de uma tarefa (o painel pergunta a cada 2s)
r.get('/tarefas/:id', (req, res) => {
  const t = db.buscar('tarefas', req.params.id);
  t ? res.json(t) : res.status(404).json({ erro: 'Tarefa não encontrada.' });
});

// GET /api/tarefas -> as 20 mais recentes
r.get('/tarefas', (req, res) => res.json(db.listar('tarefas').slice(-20).reverse()));

// GET /api/config -> configurações (chave mascarada)
r.get('/config', (req, res) => res.json(settings.publicas()));

// PUT /api/config -> salva
r.put('/config', (req, res) => {
  settings.salvar(req.body);
  db.log('config', 'Configurações atualizadas');
  res.json(settings.publicas());
});

// GET /api/status -> quais programas estão instalados
r.get('/status', async (req, res) => {
  const [ffmpeg, ffprobe, ytdlp] = await Promise.all([
    versao('ffmpeg'),
    versao('ffprobe'),
    versao(settings.get('ytdlpPath') || 'yt-dlp', ['--version']),
  ]);
  res.json({ ffmpeg, ffprobe, ytdlp, ia: Boolean(settings.get('anthropicKey')), transcricao: settings.transcricao()?.provedor || null, fonte: settings.fonte(), webhook: Boolean(settings.get('webhookUrl')) });
});

export default r;
