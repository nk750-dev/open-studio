// ============================================================
// routes/ia.js — Estúdio IA, análise de cortes e insights
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { FERRAMENTAS, rodarFerramenta, analisarCorte, insightsDesempenho } from '../services/aiTools.js';
import { iaLigada } from '../services/claude.js';
import { carregarFalas } from '../services/falas.js';
import { textoEntre } from '../services/transcript.js';

const r = Router();

// GET /api/ia/ferramentas -> lista para o painel montar os formulários
r.get('/ferramentas', (req, res) => {
  res.json({
    ia: iaLigada(),
    ferramentas: Object.entries(FERRAMENTAS).map(([id, f]) => ({ id, nome: f.nome, descricao: f.descricao, campos: f.campos })),
  });
});

// POST /api/ia/ferramentas/:id { ...campos }
r.post('/ferramentas/:id', async (req, res) => {
  try {
    const resposta = await rodarFerramenta(req.params.id, req.body);
    db.log('ia', `Estúdio IA: ${FERRAMENTAS[req.params.id].nome}`);
    res.json(resposta);
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/ia/cortes/:corteId/:sugestaoId -> nota de viralização detalhada
r.post('/cortes/:corteId/:sid', async (req, res) => {
  const c = db.buscar('cortes', req.params.corteId);
  const s = c?.sugestoes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ erro: 'Corte não encontrado.' });
  const { falas } = carregarFalas(db.buscar('midias', c.midiaId));
  const texto = textoEntre(falas, s.inicio, s.fim);
  try {
    const analise = await analisarCorte({ titulo: s.titulo, texto, duracao: s.fim - s.inicio });
    s.analise = { ...analise, quando: new Date().toISOString() };
    db.atualizar('cortes', c.id, { sugestoes: c.sugestoes });
    res.json(s.analise);
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

// GET /api/ia/insights -> desempenho dos posts publicados
r.get('/insights', async (req, res) => {
  const posts = db.listar('agendamentos')
    .filter((a) => a.status === 'publicado')
    .map((a) => ({ ...a, titulo: db.buscar('videos', a.videoId)?.nome || a.legenda?.slice(0, 60) || 'post', pagina: db.buscar('paginas', a.paginaId)?.nome }));
  res.json(await insightsDesempenho(posts));
});

export default r;
