// ============================================================
// routes/musicas.js — Biblioteca de músicas de fundo + logo da marca
// As músicas entram nos vídeos com "ducking" (abaixam quando há fala).
// Use músicas livres de direitos (ex.: biblioteca de áudio do YouTube,
// ou as músicas comerciais disponíveis dentro do próprio TikTok/Instagram).
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { duracaoVideo } from '../services/exec.js';
import { settings } from '../services/settings.js';

import { comNomeCorrigido } from '../services/nomeArquivo.js';

const r = Router();

// ---------- MÚSICAS ----------
const uploadMusica = multer({
  storage: multer.diskStorage({
    destination: config.paths.musicas,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: comNomeCorrigido((req, file, cb) => cb(null, /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.originalname))),
});

// GET /api/musicas
r.get('/musicas', (req, res) => res.json(db.listar('musicas').slice().reverse()));

// POST /api/musicas (arquivo de áudio)
r.post('/musicas', uploadMusica.single('musica'), async (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Escolha um arquivo de áudio (mp3, wav, m4a, aac, ogg ou flac).' });
  try {
    const duracao = await duracaoVideo(req.file.path); // o ffprobe também lê áudio
    if (!duracao) throw new Error('Não consegui ler este áudio.');
    const nome = (req.body.nome || path.parse(req.file.originalname).name).slice(0, 80);
    const m = db.criar('musicas', { nome, arquivo: req.file.filename, duracao });
    db.log('musica', `Música adicionada: ${nome}`);
    res.status(201).json(m);
  } catch (e) {
    fs.rmSync(req.file.path, { force: true });
    res.status(400).json({ erro: e.message });
  }
});

// DELETE /api/musicas/:id
r.delete('/musicas/:id', (req, res) => {
  const m = db.buscar('musicas', req.params.id);
  if (!m) return res.status(404).json({ erro: 'Música não encontrada.' });
  fs.rmSync(path.join(config.paths.musicas, m.arquivo), { force: true });
  db.remover('musicas', m.id);
  res.json({ ok: true });
});

// ---------- LOGO DA MARCA ----------
const uploadLogo = multer({
  storage: multer.diskStorage({
    destination: config.paths.marca,
    filename: (req, file, cb) => cb(null, `logo-${Date.now()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: comNomeCorrigido((req, file, cb) => cb(null, /\.(png|jpg|jpeg|webp)$/i.test(file.originalname))),
});

// POST /api/marca/logo
r.post('/marca/logo', uploadLogo.single('logo'), (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Envie uma imagem PNG (fundo transparente fica melhor), JPG ou WEBP.' });
  // Apaga a logo antiga
  const antiga = settings.get('logoArquivo');
  if (antiga) fs.rmSync(path.join(config.paths.marca, path.basename(antiga)), { force: true });
  db.salvarConfig({ logoArquivo: req.file.filename });
  res.status(201).json({ logo: `/arquivos/marca/${req.file.filename}` });
});

// DELETE /api/marca/logo
r.delete('/marca/logo', (req, res) => {
  const atual = settings.get('logoArquivo');
  if (atual) fs.rmSync(path.join(config.paths.marca, path.basename(atual)), { force: true });
  db.salvarConfig({ logoArquivo: '' });
  res.json({ ok: true });
});

export default r;
