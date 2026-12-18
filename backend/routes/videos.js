// ============================================================
// routes/videos.js — Upload e edição automática de vídeos
// ============================================================
import { Router } from 'express';
import multer from 'multer';            // Biblioteca que recebe arquivos enviados pelo navegador
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { editarVideo, gerarMiniatura } from '../services/videoEditor.js';

const r = Router();

// Configura o upload: salva em storage/uploads com nome aleatório, máx. 500 MB, só vídeos
const upload = multer({
  storage: multer.diskStorage({
    destination: config.paths.uploads,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 500 * 1024 * 1024 },
  // aceita se o navegador disser que é vídeo OU se a extensão for de vídeo
  fileFilter: (req, file, cb) =>
    cb(null, file.mimetype.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.originalname)),
});

// GET /api/videos -> lista dos vídeos editados
r.get('/', (req, res) => res.json(db.listar('videos').slice().reverse()));

// POST /api/videos/editar -> recebe o vídeo + opções e devolve o vídeo editado
r.post('/editar', upload.single('video'), async (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Envie um arquivo de vídeo (mp4, mov...).' });

  const id = crypto.randomUUID();
  const arquivo = `${id}.mp4`;
  const miniatura = `${id}.jpg`;
  const saida = path.join(config.paths.editados, arquivo);
  const opcoes = {
    inicio: req.body.inicio,
    duracao: req.body.duracao,
    velocidade: req.body.velocidade,
    volume: req.body.volume,
    titulo: req.body.titulo,
    rodape: req.body.rodape,
  };

  try {
    const t0 = Date.now();
    await editarVideo(req.file.path, saida, opcoes);
    await gerarMiniatura(saida, path.join(config.paths.editados, miniatura));
    const video = db.criar('videos', {
      nome: req.body.nome || req.file.originalname,
      arquivo,
      miniatura,
      opcoes,
    });
    db.log('video', `Vídeo editado: ${video.nome} em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    res.status(201).json(video);
  } catch (e) {
    db.log('erro', `Falha ao editar vídeo: ${e.message}`);
    res.status(500).json({ erro: e.message });
  } finally {
    fs.rmSync(req.file.path, { force: true }); // apaga o original para não lotar o disco
  }
});

// DELETE /api/videos/:id -> apaga registro e arquivos
r.delete('/:id', (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Não encontrado.' });
  fs.rmSync(path.join(config.paths.editados, v.arquivo), { force: true });
  fs.rmSync(path.join(config.paths.editados, v.miniatura), { force: true });
  db.remover('videos', v.id);
  res.json({ ok: true });
});

export default r;
