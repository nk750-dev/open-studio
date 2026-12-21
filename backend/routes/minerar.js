// ============================================================
// routes/minerar.js — Encontrar vídeos em alta por palavra-chave
// ============================================================
import { Router } from 'express';
import { buscar, listarPerfil, acharVirais, validarLink } from '../services/ytdlp.js';
import { criarTarefa } from '../services/tarefas.js';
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

// ---------- PERFIS VIGIADOS ("furou a bolha") ----------
const redeDoLink = (u) => (/tiktok/i.test(u) ? 'TikTok' : /instagram/i.test(u) ? 'Instagram' : /youtu/i.test(u) ? 'YouTube' : 'Outro');

// GET /api/minerar/perfis
r.get('/perfis', (req, res) => res.json(db.listar('perfis').slice().reverse()));

// POST /api/minerar/perfis { url }
r.post('/perfis', (req, res) => {
  let url;
  try { url = validarLink(req.body.url); } catch (e) { return res.status(400).json({ erro: e.message }); }
  if (db.listar('perfis').some((p) => p.url === url)) return res.status(409).json({ erro: 'Esse perfil já está na lista.' });
  if (db.listar('perfis').length >= 40) return res.status(400).json({ erro: 'Limite de 40 perfis. Apague alguns antes.' });
  res.status(201).json(db.criar('perfis', { url, rede: redeDoLink(url), nome: '', mediana: 0, virais: [], lidoEm: null, erro: null }));
});

// DELETE /api/minerar/perfis/:id
r.delete('/perfis/:id', (req, res) => (db.remover('perfis', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Perfil não encontrado.' })));

// POST /api/minerar/perfis/varrer { fator, quantidade } -> tarefa: lê todos e marca os que furaram a bolha
r.post('/perfis/varrer', (req, res) => {
  const perfis = db.listar('perfis');
  if (!perfis.length) return res.status(400).json({ erro: 'Adicione pelo menos um perfil.' });
  const fator = Math.min(Math.max(Number(req.body.fator) || 3, 1.5), 20);
  const quantidade = Number(req.body.quantidade) || 30;
  const tarefa = criarTarefa('minerar', `Varrer ${perfis.length} perfil(is)`, async (atualizar) => {
    let lidos = 0;
    let achados = 0;
    for (const [i, p] of perfis.entries()) {
      atualizar((i / perfis.length) * 100, `Lendo ${p.url}…`);
      try {
        const { perfil, posts } = await listarPerfil(p.url, quantidade);
        const r2 = acharVirais(posts, fator);
        const virais = r2.posts.filter((x) => x.furou).sort((a, b) => b.vezes - a.vezes);
        db.atualizar('perfis', p.id, { nome: perfil, mediana: r2.mediana, lidos: posts.length, virais, lidoEm: new Date().toISOString(), erro: null });
        lidos += posts.length;
        achados += virais.length;
      } catch (e) {
        db.atualizar('perfis', p.id, { erro: e.message, lidoEm: new Date().toISOString() });
      }
    }
    db.log('minerar', `Perfis varridos: ${lidos} posts lidos, ${achados} furaram a bolha`);
    return { lidos, achados };
  });
  res.status(202).json(tarefa);
});

export default r;
