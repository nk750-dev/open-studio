// ============================================================
// routes/videos.js — Editor: vídeos finais prontos para postar
// Entrada: um vídeo da biblioteca (midiaId) OU um arquivo enviado.
// A edição roda em segundo plano (tarefa) e o painel acompanha.
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import os from 'os';
import fs from 'fs';
import crypto from 'crypto';
import { db } from '../db.js';
import { config } from '../config.js';
import { gerarCapa, trechoLimpo, instanteNaFonte } from '../services/videoEditor.js';
import { criarTarefa } from '../services/tarefas.js';
import { opcoesDeEdicao } from '../services/opcoesEdicao.js';
import { settings } from '../services/settings.js';
import { editarArquivo } from '../services/producao.js';
import { gerarMiniatura } from '../services/videoEditor.js';
import { montarVideos, TRANSICOES } from '../services/montagem.js';
import { criarVariacoes, TIPOS as TIPOS_TESTE } from '../services/variacoes.js';

import { comNomeCorrigido } from '../services/nomeArquivo.js';
import { duracaoVideo, tamanhoVideo } from '../services/exec.js';

const r = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: config.paths.uploads,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
  fileFilter: comNomeCorrigido((req, file, cb) =>
    cb(null, file.mimetype.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.originalname))),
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
      const { video, cortados } = await editarArquivo({ entrada, midia, nome, op, querLegendas, atualizar });
      return { videoId: video.id, cortados };
    } finally {
      if (req.file) fs.rmSync(entrada, { force: true });
    }
  });
  res.status(202).json(tarefa);
});

// POST /api/videos/importar (arquivo "video" + "nome") -> vídeo PRONTO direto para Agendar
// Sem passar pelo editor: o arquivo não é recodificado, então a qualidade fica 100% a original.
// Use para vídeos feitos fora do app (Remotion, CapCut, After Effects...).
r.post('/importar', upload.single('video'), async (req, res) => {
  if (!req.file) return res.status(400).json({ erro: 'Envie o arquivo de vídeo pronto (mp4).' });
  try {
    const id = crypto.randomUUID();
    const ext = path.extname(req.file.originalname).toLowerCase() || '.mp4';
    if (ext !== '.mp4') { fs.rmSync(req.file.path, { force: true }); return res.status(400).json({ erro: 'Para importar pronto, envie MP4 (as redes pedem esse formato).' }); }
    const destino = path.join(config.paths.editados, `${id}.mp4`);
    fs.renameSync(req.file.path, destino);
    const [duracao, tam] = await Promise.all([duracaoVideo(destino), tamanhoVideo(destino).catch(() => null)]);
    await gerarMiniatura(destino, path.join(config.paths.editados, `${id}.jpg`));
    const w = tam?.largura || tam?.width || 0, h = tam?.altura || tam?.height || 0;
    const formato = !w || !h ? 'vertical' : h > w ? 'vertical' : w > h ? 'horizontal' : 'quadrado';
    const nome = String(req.body.nome || path.parse(req.file.originalname).name).slice(0, 120);
    const video = db.criar('videos', { id, nome, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'importado', duracao, formato, titulo: String(req.body.titulo || '').slice(0, 120) });
    db.log('video', `Vídeo pronto importado: ${nome}`);
    res.status(201).json(video);
  } catch (e) {
    fs.rmSync(req.file.path, { force: true });
    res.status(500).json({ erro: e.message });
  }
});

// GET /api/videos/transicoes -> lista para o painel
r.get('/transicoes', (req, res) => res.json(Object.entries(TRANSICOES).map(([id, nome]) => ({ id, nome }))));

// POST /api/videos/montagem { ids[], transicao, duracao, whoosh, nome } -> tarefa
r.post('/montagem', (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  const videos = ids.map((id) => db.buscar('videos', id)).filter(Boolean);
  if (videos.length < 2) return res.status(400).json({ erro: 'Escolha pelo menos 2 vídeos prontos (na ordem em que devem aparecer).' });
  if (videos.length > 50) return res.status(400).json({ erro: 'Máximo de 50 vídeos por montagem.' });
  const faltando = videos.find((v) => !fs.existsSync(path.join(config.paths.editados, v.arquivo)));
  if (faltando) return res.status(404).json({ erro: `O arquivo de "${faltando.nome}" não existe mais.` });
  const nome = String(req.body.nome || '').slice(0, 120) || `Montagem de ${videos.length} vídeos`;
  const transicao = TRANSICOES[req.body.transicao] ? req.body.transicao : 'fade';

  const tarefa = criarTarefa('montagem', `Montar ${nome}`, async (atualizar) => {
    const id = crypto.randomUUID();
    const saida = path.join(config.paths.editados, `${id}.mp4`);
    atualizar(1, 'Juntando os vídeos…');
    const r2 = await montarVideos(videos.map((v) => path.join(config.paths.editados, v.arquivo)), saida, {
      transicao, duracao: Number(req.body.duracao) || 0.5, whoosh: [true, 'sim', 'true'].includes(req.body.whoosh),
      onProgresso: (p) => atualizar(p, 'Aplicando transições…'),
    });
    await gerarMiniatura(saida, path.join(config.paths.editados, `${id}.jpg`));
    db.criar('videos', {
      id, nome, arquivo: `${id}.mp4`, miniatura: `${id}.jpg`, origem: 'montagem', duracao: r2.duracao,
      formato: videos[0].formato || 'vertical', titulo: '', partes: videos.map((v) => v.id), transicao,
    });
    db.log('video', `Montagem criada: ${nome} (${videos.length} vídeos, transição ${TRANSICOES[transicao]})`);
    return { videoId: id };
  });
  res.status(202).json(tarefa);
});

// Como achar o quadro original de um vídeo (para a capa sem legenda).
// Vídeos novos guardam isso ao serem gerados; para os antigos, deduz quando é seguro.
function fonteDoVideo(v) {
  const midia = v.midiaId && db.buscar('midias', v.midiaId);
  const arquivo = midia && path.join(config.paths.midias, midia.arquivo);
  if (!arquivo || !fs.existsSync(arquivo)) return null;
  if (v.fonte) return { arquivo, fonte: v.fonte, visual: v.visual || { formato: v.formato } };
  // Antigos: corte sem silêncios removidos (duração bate com o trecho) ou vídeo inteiro editado sem cortes
  if (v.origem === 'corte') {
    const s = db.buscar('cortes', v.corteId)?.sugestoes.find((x) => x.videoId === v.id);
    if (s && Math.abs(s.fim - s.inicio - v.duracao) < 0.4) return { arquivo, fonte: { inicio: s.inicio, velocidade: 1, trechos: [[0, v.duracao]] }, visual: { formato: v.formato } };
  } else if (Math.abs((midia.duracao || 0) - v.duracao) < 0.4) {
    return { arquivo, fonte: { inicio: 0, velocidade: 1, trechos: [[0, v.duracao]] }, visual: { formato: v.formato } };
  }
  return null;
}

// GET /api/videos/:id/capa-limpa -> dá para fazer capa sem legenda?
r.get('/:id/capa-limpa', (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  res.json({ disponivel: Boolean(fonteDoVideo(v)) });
});

// POST /api/videos/:id/capa { segundo, titulo, limpo } -> imagem de capa (thumbnail)
// limpo (padrão): usa o quadro do vídeo ORIGINAL com o mesmo visual, sem legenda/título/logo por baixo do texto da capa
r.post('/:id/capa', async (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  const temporarios = [];
  try {
    const capa = `${v.id}-capa-${Date.now()}.jpg`;
    let origem = path.join(config.paths.editados, v.arquivo);
    let segundo = req.body.segundo;
    const f = req.body.limpo !== false && req.body.limpo !== 'nao' ? fonteDoVideo(v) : null;
    if (f) {
      const tmp = path.join(os.tmpdir(), `os-capa-${v.id}-${Date.now()}.mp4`);
      temporarios.push(tmp);
      await trechoLimpo(f.arquivo, instanteNaFonte(f.fonte, segundo), f.visual, tmp);
      origem = tmp;
      segundo = 0.1;
    }
    await gerarCapa(origem, path.join(config.paths.editados, capa), {
      segundo, titulo: String(req.body.titulo || '').slice(0, 80), cor: settings.get('corDestaque'), horizontal: v.formato === 'horizontal',
    });
    if (v.capa) fs.rmSync(path.join(config.paths.editados, v.capa), { force: true });
    db.atualizar('videos', v.id, { capa });
    res.json({ capa: `/arquivos/editados/${capa}`, limpo: Boolean(f) });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  } finally {
    for (const t of temporarios) fs.rmSync(t, { force: true });
  }
});

// POST /api/videos/:id/variacoes { tipos: ['gancho','ritmo','visual'] } -> "Reels de teste" do mesmo vídeo
r.post('/:id/variacoes', (req, res) => {
  const v = db.buscar('videos', req.params.id);
  if (!v) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  if (!v.midiaId || !db.buscar('midias', v.midiaId)) return res.status(400).json({ erro: 'O vídeo original não está na biblioteca: não dá para refazer.' });
  const tipos = (Array.isArray(req.body.tipos) ? req.body.tipos : Object.keys(TIPOS_TESTE)).filter((t) => TIPOS_TESTE[t]);
  if (!tipos.length) return res.status(400).json({ erro: 'Escolha pelo menos um tipo de teste.' });
  const tarefa = criarTarefa('editar', `Reels de teste: ${v.nome}`, (atualizar) => criarVariacoes(v, tipos, atualizar));
  res.status(202).json(tarefa);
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
