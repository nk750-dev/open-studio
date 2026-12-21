// ============================================================
// routes/narracao.js — Narração com IA (Kokoro grátis ou ElevenLabs com voz clonada)
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import os from 'os';
import fs from 'fs';
import { db } from '../db.js';
import { settings } from '../services/settings.js';
import { criarTarefa } from '../services/tarefas.js';
import { narrarRoteiro, clonarVoz, VOZES_KOKORO } from '../services/narracao.js';
import { comNomeCorrigido } from '../services/nomeArquivo.js';

const r = Router();
const amostras = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 30 * 1024 * 1024, files: 25 },
  fileFilter: comNomeCorrigido((req, f, cb) => cb(null, /\.(mp3|wav|m4a|ogg|flac|webm)$/i.test(f.originalname))),
});

// GET /api/narracao/config -> provedor atual e vozes
r.get('/config', (req, res) => {
  res.json({
    provedor: settings.get('narracaoProvedor'), vozesKokoro: VOZES_KOKORO, kokoroVoz: settings.get('kokoroVoz'),
    elevenlabs: { chave: Boolean(settings.get('elevenlabsKey')), voz: settings.get('elevenlabsVoz') || '' },
  });
});

// POST /api/narracao { roteiroId, fundo: { tipo: 'cor'|'midia', cor, midiaId } } -> tarefa
r.post('/', (req, res) => {
  const roteiro = db.buscar('roteiros', req.body.roteiroId);
  if (!roteiro) return res.status(404).json({ erro: 'Roteiro não encontrado. Gere um roteiro primeiro.' });
  const fundo = req.body.fundo?.tipo === 'midia' ? { tipo: 'midia', midiaId: req.body.fundo.midiaId } : { tipo: 'cor', cor: String(req.body.fundo?.cor || 'noite') };
  const tarefa = criarTarefa('narracao', `Narrar: ${roteiro.titulo || roteiro.tema}`, (atualizar) => narrarRoteiro({ roteiro, fundo, atualizar }));
  res.status(202).json(tarefa);
});

// POST /api/narracao/clonar (amostras de áudio da SUA voz) -> cria a voz na ElevenLabs e já deixa escolhida
r.post('/clonar', amostras.array('amostras', 25), async (req, res) => {
  const arquivos = req.files || [];
  try {
    if (!arquivos.length) return res.status(400).json({ erro: 'Envie de 1 a 25 áudios da sua voz (mp3, wav, m4a). Total de 1 a 3 minutos é o ideal.' });
    if (!req.body.autorizo) return res.status(400).json({ erro: 'Confirme que a voz é sua (ou que você tem autorização para clonar).' });
    const id = await clonarVoz(req.body.nome || 'Minha voz', arquivos);
    settings.salvar({ elevenlabsVoz: id, narracaoProvedor: 'elevenlabs' });
    db.log('narracao', 'Voz clonada criada na ElevenLabs');
    res.json({ voz: id });
  } catch (e) {
    res.status(400).json({ erro: e.message });
  } finally {
    for (const a of arquivos) fs.rmSync(a.path, { force: true });
  }
});

export default r;
