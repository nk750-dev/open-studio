// ============================================================
// routes/ideias.js — Gerar e guardar ideias de conteúdo (IA)
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { gerarIdeias } from '../services/aiContent.js';

const r = Router();

// GET /api/ideias -> ideias já salvas (mais novas primeiro)
r.get('/', (req, res) => res.json(db.listar('ideias').slice().reverse()));

// POST /api/ideias/gerar -> pede ideias novas para a IA e salva todas
r.post('/gerar', async (req, res) => {
  const { nicho, rede, quantidade, tom } = req.body;
  if (!nicho) return res.status(400).json({ erro: 'Informe o nicho.' });
  try {
    const { fonte, ideias } = await gerarIdeias({ nicho, rede, quantidade, tom });
    const salvas = ideias.map((i) => db.criar('ideias', { ...i, nicho, rede, fonte }));
    db.log('ideias', `${salvas.length} ideias geradas para "${nicho}" (${fonte})`);
    res.json({ fonte, ideias: salvas });
  } catch (e) {
    db.log('erro', `Falha ao gerar ideias: ${e.message}`);
    res.status(500).json({ erro: e.message });
  }
});

// DELETE /api/ideias/:id
r.delete('/:id', (req, res) => {
  db.remover('ideias', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrada.' });
});

export default r;
