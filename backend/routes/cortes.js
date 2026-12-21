// ============================================================
// routes/cortes.js — Um vídeo, vários cortes
// Fluxo: link ou vídeo da biblioteca -> transcrição -> sugestões
// de trechos -> você escolhe -> MP4 9:16 com legenda -> agendador
// ============================================================
import { Router } from 'express';
import { randomUUID } from 'crypto';
import path from 'path';
import { db } from '../db.js';
import { opcoesDeEdicao } from '../services/opcoesEdicao.js';
import { criarTarefa } from '../services/tarefas.js';
import { tarefaDownload } from './midias.js';
import { analisarMidia, gerarCortes } from '../services/producao.js';

const r = Router();

// Analisa uma mídia já baixada e salva as sugestões (lógica em services/producao.js)
const analisar = analisarMidia;

// GET /api/cortes -> análises (com miniatura da mídia)
r.get('/', (req, res) => {
  const lista = db.listar('cortes').slice().reverse().map((c) => {
    const m = db.buscar('midias', c.midiaId);
    return { ...c, miniatura: m ? `/arquivos/midias/${m.miniatura}` : null, duracao: m?.duracao || 0, url: m?.url || '' };
  });
  res.json(lista);
});

// GET /api/cortes/:id
r.get('/:id', (req, res) => {
  const c = db.buscar('cortes', req.params.id);
  if (!c) return res.status(404).json({ erro: 'Análise não encontrada.' });
  const m = db.buscar('midias', c.midiaId);
  res.json({ ...c, midia: m, video: m ? `/arquivos/midias/${m.arquivo}` : null });
});

// POST /api/cortes/analisar { url } ou { midiaId }  -> tarefa
r.post('/analisar', (req, res) => {
  const { url, midiaId, quantidade } = req.body;
  try {
    if (midiaId) {
      const midia = db.buscar('midias', midiaId);
      if (!midia) return res.status(404).json({ erro: 'Vídeo não encontrado na biblioteca.' });
      return res.status(202).json(criarTarefa('analise', `Analisar ${midia.titulo}`, (at) => analisar(midia, quantidade, at)));
    }
    if (!url) return res.status(400).json({ erro: 'Cole o link do vídeo.' });
    res.status(202).json(tarefaDownload(url, (midia, at) => analisar(midia, quantidade, at)));
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/cortes/:id/sugestoes { inicio, fim, titulo } -> você marca um trecho que a análise não viu
r.post('/:id/sugestoes', (req, res) => {
  const c = db.buscar('cortes', req.params.id);
  if (!c) return res.status(404).json({ erro: 'Análise não encontrada.' });
  const duracao = db.buscar('midias', c.midiaId)?.duracao || Infinity;
  const inicio = Math.max(0, Number(req.body.inicio) || 0);
  const fim = Math.min(duracao, Number(req.body.fim) || inicio + 30);
  if (!(fim - inicio >= 3)) return res.status(400).json({ erro: 'O trecho precisa ter pelo menos 3 segundos dentro do vídeo.' });
  const s = {
    id: randomUUID(), inicio, fim, fonte: 'manual', nota: null,
    titulo: String(req.body.titulo || `Trecho ${c.sugestoes.length + 1}`).slice(0, 100),
    motivo: 'Trecho marcado por você.',
  };
  c.sugestoes.push(s);
  c.sugestoes.sort((a, b) => a.inicio - b.inicio);
  db.atualizar('cortes', c.id, { sugestoes: c.sugestoes });
  res.status(201).json(s);
});

// PATCH /api/cortes/:id/sugestoes/:sid { titulo, inicio, fim } -> ajuste manual
r.patch('/:id/sugestoes/:sid', (req, res) => {
  const c = db.buscar('cortes', req.params.id);
  const s = c?.sugestoes.find((x) => x.id === req.params.sid);
  if (!s) return res.status(404).json({ erro: 'Corte não encontrado.' });
  if (req.body.titulo !== undefined) s.titulo = String(req.body.titulo).slice(0, 100);
  if (req.body.inicio !== undefined) s.inicio = Math.max(0, Number(req.body.inicio));
  if (req.body.fim !== undefined) s.fim = Math.max(s.inicio + 3, Number(req.body.fim));
  db.atualizar('cortes', c.id, { sugestoes: c.sugestoes });
  res.json(s);
});

// POST /api/cortes/:id/gerar { ids:[...], legendas:true, rodape:'@pagina' } -> tarefa
r.post('/:id/gerar', (req, res) => {
  const c = db.buscar('cortes', req.params.id);
  if (!c) return res.status(404).json({ erro: 'Análise não encontrada.' });
  const midia = db.buscar('midias', c.midiaId);
  if (!midia) return res.status(404).json({ erro: 'O vídeo original foi apagado da biblioteca.' });
  const escolhidos = c.sugestoes.filter((s) => (req.body.ids || []).includes(s.id));
  if (!escolhidos.length) return res.status(400).json({ erro: 'Marque pelo menos um corte.' });

  const tarefa = criarTarefa('cortes', `Gerar ${escolhidos.length} corte(s)`, async (atualizar) => {
    const videos = await gerarCortes({
      corteId: c.id, midia, ids: escolhidos.map((s) => s.id), op: opcoesDeEdicao(req.body),
      legendas: req.body.legendas !== false, usarTitulo: req.body.titulo !== false, rodape: req.body.rodape, atualizar,
    });
    return { videos };
  });
  res.status(202).json(tarefa);
});

// DELETE /api/cortes/:id (apaga só a análise; vídeos gerados continuam)
r.delete('/:id', (req, res) => {
  db.remover('cortes', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrada.' });
});

export default r;
