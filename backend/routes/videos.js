// ============================================================
// routes/videos.js — Editor: vídeos finais prontos para postar
// Entrada: um vídeo da biblioteca (midiaId) OU um arquivo enviado.
// A edição roda em segundo plano (tarefa) e o painel acompanha.
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { editarVideo, gerarMiniatura, gerarCapa } from '../services/videoEditor.js';
import { criarTarefa } from '../services/tarefas.js';
import { carregarFalas } from '../services/falas.js';
import { opcoesDeEdicao } from '../services/opcoesEdicao.js';
import { transcrever } from '../services/transcriber.js';
import { settings } from '../services/settings.js';
import { transcreverMidia } from './midias.js';

const r = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: config.paths.uploads,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
  fileFilter: (req, file, cb) =>
    cb(null, file.mimetype.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.originalname)),
});

// GET /api/videos -> vídeos finais
r.get('/', (req, res) => res.json(db.listar('videos').slice().reverse()));

// POST /api/videos/editar -> tarefa de edição
r.post('/editar', upload.single('video'), async (req, res) => {
  // De onde vem o vídeo: arquivo enviado agora ou biblioteca
  let entrada;
  let midia = null;
  let nomePadrao = 'Vídeo editado';
  const querLegendas = req.body.legendas === 'sim';

  if (req.file) {
    entrada = req.file.path;
    nomePadrao = path.parse(req.file.originalname).name;
  } else if (req.body.midiaId) {
    midia = db.buscar('midias', req.body.midiaId);
    if (!midia) return res.status(404).json({ erro: 'Vídeo da biblioteca não encontrado.' });
    entrada = path.join(config.paths.midias, midia.arquivo);
    nomePadrao = midia.titulo;
  } else {
    return res.status(400).json({ erro: 'Escolha um vídeo da biblioteca ou envie um arquivo.' });
  }

  const nome = (req.body.nome || nomePadrao).slice(0, 120);
  const op = opcoesDeEdicao(req.body);
  const tarefa = criarTarefa('edicao', `Editar ${nome}`, async (atualizar) => {
    try {
      // 1) Fala do vídeo (para legendas e para cortar vícios de linguagem)
      let falas = [];
      if (querLegendas || op.removerVicios === 'sim') {
        if (midia) {
          falas = carregarFalas(midia).falas;
          if (!falas.length && settings.transcricao()) falas = await transcreverMidia(midia, atualizar, [0, 30]);
        } else if (settings.transcricao()) {
          falas = (await transcrever(entrada, (p, msg) => atualizar(p * 0.3, msg))).falas;
        }
      }
      // 2) Edição
      const id = crypto.randomUUID();
      const saida = path.join(config.paths.editados, `${id}.mp4`);
      const ini = falas.length ? 30 : 1;
      atualizar(ini, 'Editando…');
      const r2 = await editarVideo(entrada, saida, {
        ...op,
        legendas: querLegendas ? falas : [],
        // vícios precisam das palavras mesmo sem legenda na tela
        ...(op.removerVicios === 'sim' && !querLegendas ? { legendas: falas, legendaSomenteCortes: true } : {}),
        onProgresso: (p) => atualizar(ini + (p / 100) * (99 - ini), 'Editando…'),
      });
      await gerarMiniatura(saida, path.join(config.paths.editados, `${id}.jpg`));
      const video = db.criar('videos', {
        id, nome, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'editor', midiaId: midia?.id || null,
        duracao: r2.duracao, formato: op.formato || 'vertical', titulo: op.titulo || '',
      });
      db.log('video', `Vídeo editado: ${nome}${r2.cortados > 0.5 ? ` (${r2.cortados.toFixed(1)}s de silêncio removidos)` : ''}`);
      return { videoId: video.id, cortados: r2.cortados };
    } finally {
      if (req.file) fs.rmSync(entrada, { force: true });
    }
  });
  res.status(202).json(tarefa);
});

// POST /api/videos/:id/capa { segundo, titulo } -> imagem de capa (thumbnail)
r.post('/:id/capa', async (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  try {
    const capa = `${v.id}-capa-${Date.now()}.jpg`;
    await gerarCapa(path.join(config.paths.editados, v.arquivo), path.join(config.paths.editados, capa), {
      segundo: req.body.segundo, titulo: String(req.body.titulo || '').slice(0, 80), cor: settings.get('corDestaque'),
    });
    if (v.capa) fs.rmSync(path.join(config.paths.editados, v.capa), { force: true });
    db.atualizar('videos', v.id, { capa });
    res.json({ capa: `/arquivos/editados/${capa}` });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

// DELETE /api/videos/:id
r.delete('/:id', (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Não encontrado.' });
  fs.rmSync(path.join(config.paths.editados, v.arquivo), { force: true });
  fs.rmSync(path.join(config.paths.editados, v.miniatura), { force: true });
  if (v.capa) fs.rmSync(path.join(config.paths.editados, v.capa), { force: true });
  db.remover('videos', v.id);
  res.json({ ok: true });
});

export default r;
