// ============================================================
// routes/agendamentos.js — Agendador, Calendário e Histórico
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';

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
  res.json(lista.map(completar).sort((a, b) => a.dataHora.localeCompare(b.dataHora)));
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
    status: 'agendado',
  });
  db.log('agenda', agora ? 'Post enviado para publicação imediata' : `Post agendado para ${data.toLocaleString('pt-BR')}`);
  res.status(201).json(completar(ag));
});

// PATCH /api/agendamentos/:id -> reagendar, tentar de novo ou anotar métricas
r.patch('/:id', (req, res) => {
  const a = db.buscar('agendamentos', req.params.id);
  if (!a) return res.status(404).json({ erro: 'Agendamento não encontrado.' });
  const mud = {};
  if (req.body.dataHora) {
    const d = new Date(req.body.dataHora);
    if (isNaN(d)) return res.status(400).json({ erro: 'Data inválida.' });
    mud.dataHora = d.toISOString();
    if (a.status !== 'publicado') mud.status = 'agendado'; // reagendar um erro = tentar de novo
  }
  for (const k of ['views', 'curtidas', 'comentarios']) if (req.body[k] !== undefined) mud[k] = Math.max(0, Number(req.body[k]) || 0);
  res.json(completar(db.atualizar('agendamentos', a.id, mud)));
});

// DELETE /api/agendamentos/:id
r.delete('/:id', (req, res) => {
  db.remover('agendamentos', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrado.' });
});

export default r;
