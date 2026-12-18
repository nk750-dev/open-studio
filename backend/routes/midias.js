// ============================================================
// routes/midias.js — Biblioteca de vídeos brutos (Baixar)
// Vídeos baixados por link ou enviados do computador.
// É daqui que saem os Cortes e as edições.
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { baixar, info, validarLink } from '../services/ytdlp.js';
import { duracaoVideo } from '../services/exec.js';
import { gerarMiniatura } from '../services/videoEditor.js';
import { criarTarefa } from '../services/tarefas.js';

const r = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: config.paths.midias,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2 GB
  fileFilter: (req, file, cb) =>
    cb(null, file.mimetype.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.originalname)),
});

// Registra uma mídia pronta no banco (com miniatura e duração)
async function registrar({ id, arquivo, legenda, titulo, origem, url = '' }) {
  const caminho = path.join(config.paths.midias, arquivo);
  const duracao = await duracaoVideo(caminho);
  const miniatura = `${id}.jpg`;
  await gerarMiniatura(caminho, path.join(config.paths.midias, miniatura), Math.min(3, duracao / 2)).catch(() => {});
  return db.criar('midias', { id, titulo, arquivo, legenda, miniatura, duracao, origem, url });
}

// Download com legenda em segundo plano (usado aqui e pelos Cortes)
export function tarefaDownload(url, aoTerminar) {
  const link = validarLink(url);
  return criarTarefa('download', `Baixar ${link}`, async (atualizar) => {
    atualizar(2, 'Lendo informações do vídeo…');
    const dados = await info(link);
    const id = crypto.randomUUID();
    atualizar(5, `Baixando "${dados.titulo}"…`);
    const { arquivo, legenda } = await baixar(link, id, (p) => atualizar(5 + p * 0.85, `Baixando "${dados.titulo}"…`));
    atualizar(92, 'Gerando miniatura…');
    const midia = await registrar({ id, arquivo, legenda, titulo: dados.titulo, origem: dados.site || 'link', url: link });
    db.log('download', `Baixado: ${dados.titulo}`);
    return aoTerminar ? aoTerminar(midia, atualizar) : { midiaId: midia.id };
  });
}

// GET /api/midias
r.get('/', (req, res) => res.json(db.listar('midias').slice().reverse()));

// POST /api/midias/baixar { url }
r.post('/baixar', (req, res) => {
  try {
    res.status(202).json(tarefaDownload(req.body.url));
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/midias/enviar (arquivo do computador)
r.post('/enviar', upload.single('video'), async (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Escolha um arquivo de vídeo (mp4, mov, webm, mkv ou avi).' });
  try {
    const id = path.parse(req.file.filename).name;
    const midia = await registrar({ id, arquivo: req.file.filename, legenda: null, titulo: req.body.titulo || path.parse(req.file.originalname).name, origem: 'upload' });
    db.log('upload', `Vídeo enviado: ${midia.titulo}`);
    res.status(201).json(midia);
  } catch (e) {
    fs.rmSync(req.file.path, { force: true });
    res.status(500).json({ erro: e.message });
  }
});

// DELETE /api/midias/:id (apaga vídeo, legenda e miniatura)
r.delete('/:id', (req, res) => {
  const m = db.buscar('midias', req.params.id);
  if (!m) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  for (const f of fs.readdirSync(config.paths.midias).filter((f) => f.startsWith(m.id))) {
    fs.rmSync(path.join(config.paths.midias, f), { force: true });
  }
  db.remover('midias', m.id);
  res.json({ ok: true });
});

export default r;
