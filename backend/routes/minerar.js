// ============================================================
// routes/minerar.js — Encontrar vídeos em alta por palavra-chave
// ============================================================
import { Router } from 'express';
import { buscar } from '../services/ytdlp.js';
import { db } from '../db.js';

const r = Router();

// GET /api/minerar?termo=...&formato=curtos&ordem=views&quantidade=20
r.get('/', async (req, res) => {
  const termo = String(req.query.termo || '').trim();
  if (termo.length < 2) return res.status(400).json({ erro: 'Digite pelo menos 2 letras para buscar.' });
  try {
    const resultados = await buscar(termo, req.query);
    db.log('minerar', `Busca "${termo}": ${resultados.length} vídeos`);
    res.json(resultados);
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

export default r;
