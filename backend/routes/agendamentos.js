// ============================================================
// routes/agendamentos.js — Agendar posts (vídeo + legenda + página + horário)
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';

const r = Router();

// GET /api/agendamentos -> todos, ordenados por data
r.get('/', (req, res) => {
  const lista = db.listar('agendamentos').map((a) => ({
    ...a,
    pagina: db.buscar('paginas', a.paginaId)?.nome || '(apagada)',
    video: db.buscar('videos', a.videoId)?.nome || '(apagado)',
  }));
  res.json(lista.sort((a, b) => a.dataHora.localeCompare(b.dataHora)));
});

// POST /api/agendamentos -> cria agendamento
r.post('/', (req, res) => {
  const { paginaId, videoId, dataHora, legenda, hashtags } = req.body;
  if (!paginaId || !videoId || !dataHora) {
    return res.status(400).json({ erro: 'Escolha página, vídeo e data/hora.' });
  }
  const data = new Date(dataHora);
  if (isNaN(data)) return res.status(400).json({ erro: 'Data/hora inválida.' });

  const ag = db.criar('agendamentos', {
    paginaId,
    videoId,
    dataHora: data.toISOString(),
    legenda: legenda || '',
    // aceita hashtags como lista ou como texto "#a #b"
    hashtags: Array.isArray(hashtags) ? hashtags : String(hashtags || '').split(/\s+/).filter(Boolean),
    status: 'agendado',
  });
  db.log('agenda', `Post agendado para ${data.toLocaleString('pt-BR')}`);
  res.status(201).json(ag);
});

// DELETE /api/agendamentos/:id -> cancela
r.delete('/:id', (req, res) => {
  db.remover('agendamentos', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrado.' });
});

export default r;
