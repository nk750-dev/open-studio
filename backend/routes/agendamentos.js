// ============================================================
// routes/agendamentos.js — Agendador, Calendário e Histórico
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { settings } from '../services/settings.js';
import { postsQueVaoBem } from '../services/variacoes.js';

// Post novo: vai direto para a fila ou espera revisão (Configurações → Exigir aprovação)
const statusInicial = (agora) => (settings.get('exigirAprovacao') === 'sim' && !agora ? 'revisao' : 'agendado');

const r = Router();

// Junta nome da página e do vídeo em cada agendamento
const completar = (a) => {
  const v = db.buscar('videos', a.videoId);
  const p = db.buscar('paginas', a.paginaId);
  return { ...a, pagina: p?.nome || '(página apagada)', rede: p?.rede || '', video: v?.nome || '(vídeo apagado)', miniatura: v?.miniatura || null };
};

// GET /api/agendamentos?status=agendado&de=2026-12-01&ate=2026-12-31
r.get('/', (req, res) => {
  let lista = db.listar('agendamentos');
  if (req.query.status) lista = lista.filter((a) => req.query.status.split(',').includes(a.status));
  if (req.query.de) lista = lista.filter((a) => a.dataHora >= req.query.de);
  if (req.query.ate) lista = lista.filter((a) => a.dataHora <= req.query.ate);
  // "vaiBem": quantas vezes a mediana de views da página (só quando passa de 2x)
  const bem = postsQueVaoBem(db.listar('agendamentos'));
  res.json(lista.map((a) => ({ ...completar(a), vaiBem: bem[a.id] || null })).sort((a, b) => a.dataHora.localeCompare(b.dataHora)));
});

// POST /api/agendamentos { paginaId, videoId, dataHora, legenda, hashtags, agora? }
r.post('/', (req, res) => {
  const { paginaId, videoId, legenda, hashtags, agora } = req.body;
  if (!paginaId || !videoId) return res.status(400).json({ erro: 'Escolha a página e o vídeo.' });
  if (!db.buscar('paginas', paginaId) || !db.buscar('videos', videoId)) return res.status(404).json({ erro: 'Página ou vídeo não existe mais.' });
  const data = agora ? new Date() : new Date(req.body.dataHora);
  if (isNaN(data)) return res.status(400).json({ erro: 'Escolha data e hora.' });

  const ag = db.criar('agendamentos', {
    paginaId,
    videoId,
    dataHora: data.toISOString(),
    legenda: String(legenda || '').slice(0, 2200),
    hashtags: Array.isArray(hashtags) ? hashtags : String(hashtags || '').split(/\s+/).filter(Boolean),
    status: statusInicial(agora),
  });
  db.log('agenda', agora ? 'Post enviado para publicação imediata' : `Post agendado para ${data.toLocaleString('pt-BR')}`);
  res.status(201).json(completar(ag));
});

// POST /api/agendamentos/varios { paginaId, videoIds[], inicio, intervaloMin, legenda, hashtags }
// Agenda uma fila de vídeos: o 1º no horário de início, os outros a cada "intervaloMin" minutos
r.post('/varios', (req, res) => {
  const { paginaId, legenda, hashtags } = req.body;
  const ids = Array.isArray(req.body.videoIds) ? [...new Set(req.body.videoIds)] : [];
  if (!paginaId || !db.buscar('paginas', paginaId)) return res.status(400).json({ erro: 'Escolha a página.' });
  const videos = ids.map((id) => db.buscar('videos', id)).filter(Boolean);
  if (!videos.length) return res.status(400).json({ erro: 'Nenhum vídeo para agendar.' });
  const inicio = new Date(req.body.inicio);
  if (isNaN(inicio)) return res.status(400).json({ erro: 'Escolha data e hora do primeiro post.' });
  const intervalo = Math.min(Math.max(Number(req.body.intervaloMin) || 180, 10), 7 * 24 * 60);
  const tags = Array.isArray(hashtags) ? hashtags : String(hashtags || '').split(/\s+/).filter(Boolean);
  const criados = videos.map((v, i) => db.criar('agendamentos', {
    paginaId, videoId: v.id,
    dataHora: new Date(inicio.getTime() + i * intervalo * 60000).toISOString(),
    legenda: String(legenda || v.titulo || v.nome || '').slice(0, 2200),
    hashtags: tags, status: statusInicial(false),
  }));
  db.log('agenda', `${criados.length} posts agendados em sequência (a cada ${intervalo} min)`);
  res.status(201).json({ total: criados.length, primeiro: criados[0].dataHora, ultimo: criados.at(-1).dataHora });
});

// POST /api/agendamentos/aprovar { ids?: [] } -> libera posts em revisão (sem ids = todos)
// Se a hora já passou, o post sai na próxima verificação do agendador (até 30 s).
r.post('/aprovar', (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : null;
  const alvo = db.listar('agendamentos').filter((a) => a.status === 'revisao' && (!ids || ids.includes(a.id)));
  for (const a of alvo) db.atualizar('agendamentos', a.id, { status: 'agendado', aprovadoEm: new Date().toISOString() });
  if (alvo.length) db.log('agenda', `${alvo.length} post(s) aprovado(s) para publicar`);
  res.json({ aprovados: alvo.length });
});

// POST /api/agendamentos/:id/reprovar -> volta para revisão (não publica)
r.post('/:id/reprovar', (req, res) => {
  const a = db.buscar('agendamentos', req.params.id);
  if (!a) return res.status(404).json({ erro: 'Agendamento não encontrado.' });
  if (a.status !== 'agendado') return res.status(409).json({ erro: 'Só dá para segurar um post que ainda não saiu.' });
  res.json(completar(db.atualizar('agendamentos', a.id, { status: 'revisao' })));
});

// PATCH /api/agendamentos/:id -> reagendar, editar legenda/hashtags, tentar de novo ou anotar métricas
r.patch('/:id', (req, res) => {
  const a = db.buscar('agendamentos', req.params.id);
  if (!a) return res.status(404).json({ erro: 'Agendamento não encontrado.' });
  const mud = {};
  if (req.body.dataHora) {
    const d = new Date(req.body.dataHora);
    if (isNaN(d)) return res.status(400).json({ erro: 'Data inválida.' });
    mud.dataHora = d.toISOString();
    if (a.status === 'erro') mud.status = 'agendado'; // reagendar um erro = tentar de novo (em revisão continua esperando)
  }
  // Legenda e hashtags: dá para corrigir até a hora de publicar
  if (a.status !== 'publicado') {
    if (req.body.legenda !== undefined) mud.legenda = String(req.body.legenda).slice(0, 2200);
    if (req.body.hashtags !== undefined) {
      mud.hashtags = Array.isArray(req.body.hashtags) ? req.body.hashtags : String(req.body.hashtags).split(/\s+/).filter(Boolean);
    }
  }
  for (const k of ['views', 'curtidas', 'comentarios']) if (req.body[k] !== undefined) mud[k] = Math.max(0, Number(req.body[k]) || 0);
  res.json(completar(db.atualizar('agendamentos', a.id, mud)));
});

// DELETE /api/agendamentos/:id
r.delete('/:id', (req, res) => {
  db.remover('agendamentos', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrado.' });
});

export default r;
