// ============================================================
// routes/cortes.js — Um vídeo, vários cortes
// Fluxo: link ou vídeo da biblioteca -> transcrição -> sugestões
// de trechos -> você escolhe -> MP4 9:16 com legenda -> agendador
// ============================================================
import { Router } from 'express';
import path from 'path';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { lerVTT, pausasDoAudio } from '../services/transcript.js';
import { encontrarCortes } from '../services/clipFinder.js';
import { editarVideo, gerarMiniatura } from '../services/videoEditor.js';
import { criarTarefa } from '../services/tarefas.js';
import { tarefaDownload } from './midias.js';
import { settings } from '../services/settings.js';

const r = Router();

// Analisa uma mídia já baixada e salva as sugestões
async function analisar(midia, quantidade, atualizar) {
  const corte = db.criar('cortes', { midiaId: midia.id, titulo: midia.titulo, status: 'analisando', sugestoes: [] });
  try {
    atualizar(93, 'Lendo a transcrição…');
    const falas = midia.legenda ? lerVTT(path.join(config.paths.midias, midia.legenda)) : [];
    const pausas = falas.length ? [] : await pausasDoAudio(path.join(config.paths.midias, midia.arquivo));
    atualizar(95, settings.get('anthropicKey') && falas.length ? 'A IA está escolhendo os melhores trechos…' : 'Escolhendo os melhores trechos…');
    const sugestoes = await encontrarCortes({ falas, pausas, duracao: midia.duracao, quantidade });
    db.atualizar('cortes', corte.id, {
      status: 'pronto',
      temTranscricao: falas.length > 0,
      sugestoes: sugestoes.map((s) => ({ ...s, id: crypto.randomUUID(), videoId: null })),
    });
    db.log('cortes', `${sugestoes.length} cortes encontrados em "${midia.titulo}"`);
    return { corteId: corte.id };
  } catch (e) {
    db.atualizar('cortes', corte.id, { status: 'erro', erro: e.message });
    throw e;
  }
}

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
    const entrada = path.join(config.paths.midias, midia.arquivo);
    const falas = req.body.legendas !== false && midia.legenda ? lerVTT(path.join(config.paths.midias, midia.legenda)) : [];
    const gerados = [];
    for (const [i, s] of escolhidos.entries()) {
      const id = crypto.randomUUID();
      const passo = 100 / escolhidos.length;
      atualizar(i * passo, `Corte ${i + 1} de ${escolhidos.length}: ${s.titulo}`);
      await editarVideo(entrada, path.join(config.paths.editados, `${id}.mp4`), {
        inicio: s.inicio,
        duracao: s.fim - s.inicio,
        titulo: req.body.titulo !== false ? s.titulo : '',
        rodape: req.body.rodape ?? settings.get('rodapePadrao'),
        legendas: falas,
        onProgresso: (p) => atualizar(i * passo + (p / 100) * passo, `Corte ${i + 1} de ${escolhidos.length}: ${s.titulo}`),
      });
      await gerarMiniatura(path.join(config.paths.editados, `${id}.mp4`), path.join(config.paths.editados, `${id}.jpg`));
      db.criar('videos', { id, nome: s.titulo, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'corte', corteId: c.id, duracao: s.fim - s.inicio });
      s.videoId = id;
      db.atualizar('cortes', c.id, { sugestoes: c.sugestoes });
      gerados.push(id);
    }
    db.log('cortes', `${gerados.length} corte(s) gerado(s) de "${midia.titulo}"`);
    return { videos: gerados };
  });
  res.status(202).json(tarefa);
});

// DELETE /api/cortes/:id (apaga só a análise; vídeos gerados continuam)
r.delete('/:id', (req, res) => {
  db.remover('cortes', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Não encontrada.' });
});

export default r;
