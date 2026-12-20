// ============================================================
// routes/lotes.js — Produção em massa (API)
//   GET    /api/lotes              -> lista (mais novo primeiro)
//   GET    /api/lotes/:id          -> um lote com progresso
//   POST   /api/lotes              -> cria { tipo, midiaIds[], ...opções }
//   POST   /api/lotes/:id/cancelar -> para depois do vídeo atual
//   POST   /api/lotes/:id/retomar  -> continua o que faltou
//   DELETE /api/lotes/:id          -> apaga o registro (os vídeos ficam)
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { criarLote, cancelarLote, retomarLote, resumo } from '../services/lotes.js';

const r = Router();

r.get('/', (req, res) => res.json(db.listar('lotes').slice().reverse().map(resumo)));

r.get('/:id', (req, res) => {
  const l = db.buscar('lotes', req.params.id);
  l ? res.json(resumo(l)) : res.status(404).json({ erro: 'Lote não encontrado.' });
});

r.post('/', (req, res) => {
  try {
    res.status(201).json(resumo(criarLote(req.body || {})));
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

r.post('/:id/cancelar', (req, res) => {
  const l = cancelarLote(req.params.id);
  l ? res.json(resumo(l)) : res.status(404).json({ erro: 'Lote não encontrado.' });
});

r.post('/:id/retomar', (req, res) => {
  const l = retomarLote(req.params.id);
  l ? res.json(resumo(l)) : res.status(404).json({ erro: 'Lote não encontrado.' });
});

r.delete('/:id', (req, res) => {
  const l = db.buscar('lotes', req.params.id);
  if (!l) return res.status(404).json({ erro: 'Lote não encontrado.' });
  if (['rodando', 'fila'].includes(l.status)) return res.status(409).json({ erro: 'Cancele o lote antes de apagar.' });
  db.remover('lotes', l.id);
  res.json({ ok: true });
});

export default r;
