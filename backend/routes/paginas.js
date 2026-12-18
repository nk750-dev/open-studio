// ============================================================
// routes/paginas.js — Cadastro das suas páginas (perfis)
// Ex.: "Curiosidades BR" no TikTok, @curiosidadesbr, nicho curiosidades
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';

const r = Router();

// GET /api/paginas -> lista todas
r.get('/', (req, res) => res.json(db.listar('paginas')));

// POST /api/paginas -> cria uma página nova
r.post('/', (req, res) => {
  const { nome, rede, usuario, nicho } = req.body;
  if (!nome || !rede) return res.status(400).json({ erro: 'Preencha pelo menos nome e rede.' });
  const pagina = db.criar('paginas', { nome, rede, usuario: usuario || '', nicho: nicho || '' });
  db.log('pagina', `Página criada: ${nome} (${rede})`);
  res.status(201).json(pagina);
});

// DELETE /api/paginas/:id -> apaga
r.delete('/:id', (req, res) => {
  db.remover('paginas', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrada.' });
});

export default r;
