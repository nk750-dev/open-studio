// ============================================================
// routes/afiliados.js — Seus links de afiliado com contador de cliques
// Você cadastra o link da Hotmart/Kiwify/Shopee etc. e ganha um link curto:
//   http://seu-site/r/curso-ingles?src=tiktok
// Cada clique é contado (e de qual rede veio) antes de redirecionar.
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';

const r = Router();

// "Curso de Inglês!" -> "curso-de-ingles"
const criarSlug = (t) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// GET /api/afiliados -> lista com total de cliques e cliques dos últimos 7 dias
r.get('/', (req, res) => {
  const cliques = db.listar('cliques');
  const semana = Date.now() - 7 * 864e5;
  res.json(
    db.listar('afiliados').map((a) => {
      const meus = cliques.filter((c) => c.afiliadoId === a.id);
      return { ...a, cliques: meus.length, cliques7d: meus.filter((c) => new Date(c.quando) > semana).length };
    })
  );
});

// POST /api/afiliados { nome, url, comissao, slug? }
r.post('/', (req, res) => {
  const { nome, url, comissao } = req.body;
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
  } catch {
    return res.status(400).json({ erro: 'O link de afiliado precisa começar com https://' });
  }
  if (!nome) return res.status(400).json({ erro: 'Dê um nome para o produto.' });
  const slug = criarSlug(req.body.slug || nome);
  if (db.listar('afiliados').some((a) => a.slug === slug)) return res.status(409).json({ erro: `Já existe um link com o apelido "${slug}".` });
  const a = db.criar('afiliados', { nome, url, slug, comissao: Number(comissao) || 0 });
  db.log('afiliados', `Link criado: /r/${slug}`);
  res.status(201).json(a);
});

// DELETE /api/afiliados/:id
r.delete('/:id', (req, res) => {
  db.remover('afiliados', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrado.' });
});

// Redirecionador público: GET /r/:slug  (montado direto no server.js)
export function redirecionar(req, res) {
  const a = db.listar('afiliados').find((x) => x.slug === req.params.slug);
  if (!a) return res.status(404).send('Link não encontrado.');
  db.criar('cliques', { afiliadoId: a.id, quando: new Date().toISOString(), origem: String(req.query.src || 'direto').slice(0, 30) });
  res.redirect(302, a.url);
}

export default r;
