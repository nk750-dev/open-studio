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
import { editarVideo, gerarMiniatura } from '../services/videoEditor.js';
import { duracaoVideo } from '../services/exec.js';
import { criarTarefa } from '../services/tarefas.js';
import { lerVTT } from '../services/transcript.js';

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
  let apagarDepois = false;
  let falas = [];
  let nomePadrao = 'Vídeo editado';

  if (req.file) {
    entrada = req.file.path;
    apagarDepois = true;
    nomePadrao = path.parse(req.file.originalname).name;
  } else if (req.body.midiaId) {
    const m = db.buscar('midias', req.body.midiaId);
    if (!m) return res.status(404).json({ erro: 'Vídeo da biblioteca não encontrado.' });
    entrada = path.join(config.paths.midias, m.arquivo);
    nomePadrao = m.titulo;
    if (req.body.legendas === 'sim' && m.legenda) falas = lerVTT(path.join(config.paths.midias, m.legenda));
  } else {
    return res.status(400).json({ erro: 'Escolha um vídeo da biblioteca ou envie um arquivo.' });
  }

  const nome = req.body.nome || nomePadrao;
  const tarefa = criarTarefa('edicao', `Editar ${nome}`, async (atualizar) => {
    try {
      const id = crypto.randomUUID();
      const saida = path.join(config.paths.editados, `${id}.mp4`);
      const duracaoTotal = await duracaoVideo(entrada);
      atualizar(1, 'Editando…');
      await editarVideo(entrada, saida, {
        ...req.body,
        legendas: falas,
        duracaoTotal: Math.max(0, duracaoTotal - (Number(req.body.inicio) || 0)),
        onProgresso: (p) => atualizar(p, 'Editando…'),
      });
      await gerarMiniatura(saida, path.join(config.paths.editados, `${id}.jpg`));
      const video = db.criar('videos', { id, nome, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'editor', duracao: await duracaoVideo(saida) });
      db.log('video', `Vídeo editado: ${nome}`);
      return { videoId: video.id };
    } finally {
      if (apagarDepois) fs.rmSync(entrada, { force: true });
    }
  });
  res.status(202).json(tarefa);
});

// DELETE /api/videos/:id
r.delete('/:id', (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Não encontrado.' });
  fs.rmSync(path.join(config.paths.editados, v.arquivo), { force: true });
  fs.rmSync(path.join(config.paths.editados, v.miniatura), { force: true });
  db.remover('videos', v.id);
  res.json({ ok: true });
});

export default r;
