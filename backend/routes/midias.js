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
import { transcrever } from '../services/transcriber.js';
import { carregarFalas, arquivoTranscricao } from '../services/falas.js';
import { lerVTT } from '../services/transcript.js';
import { settings } from '../services/settings.js';

import { comNomeCorrigido } from '../services/nomeArquivo.js';

const r = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: config.paths.midias,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2 GB
  // Aceita vídeos e também legendas (.srt/.vtt) enviadas junto
  fileFilter: comNomeCorrigido((req, file, cb) =>
    cb(null, file.mimetype.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi|srt|vtt)$/i.test(file.originalname))),
});

const ehLegenda = (nome) => /\.(srt|vtt)$/i.test(nome);
const baseNome = (nome) => path.parse(nome).name.toLowerCase();

/**
 * Liga um arquivo de legenda (.srt ou .vtt) a uma mídia.
 * Converte SRT para VTT (troca a vírgula dos horários por ponto) e confere se dá para ler.
 * Assim as legendas animadas e os Cortes funcionam sem pagar transcrição.
 * @returns {string} nome do arquivo .vtt salvo
 */
function anexarLegenda(midiaId, arquivoTemp) {
  const bruto = fs.readFileSync(arquivoTemp, 'utf8').replace(/^\uFEFF/, '');
  fs.rmSync(arquivoTemp, { force: true });
  const corpo = bruto.trimStart().startsWith('WEBVTT')
    ? bruto
    : 'WEBVTT\n\n' + bruto.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2'); // SRT -> VTT
  const nome = `${midiaId}.vtt`;
  const destino = path.join(config.paths.midias, nome);
  fs.writeFileSync(destino, corpo);
  if (!lerVTT(destino).length) {
    fs.rmSync(destino, { force: true });
    throw new Error('A legenda está vazia ou num formato que não reconheci (use .srt ou .vtt).');
  }
  // Se já existia uma transcrição, a legenda nova passa a valer
  fs.rmSync(arquivoTranscricao({ id: midiaId }), { force: true });
  db.atualizar('midias', midiaId, { legenda: nome, transcricao: null });
  return nome;
}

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

/**
 * Transcreve uma mídia e salva o resultado (usado aqui, nos Cortes e no Editor).
 * Devolve as falas. "atualizar(p, msg)" recebe o progresso.
 */
export async function transcreverMidia(midia, atualizar = () => {}, faixa = [0, 100]) {
  const [de, ate] = faixa;
  const r = await transcrever(path.join(config.paths.midias, midia.arquivo), (p, msg) => atualizar(de + (p / 100) * (ate - de), msg));
  if (!r.falas.length) throw new Error('Não encontrei fala neste vídeo.');
  const arq = arquivoTranscricao(midia);
  fs.writeFileSync(arq, JSON.stringify({ provedor: r.provedor, idioma: r.idioma, criadoEm: new Date().toISOString(), falas: r.falas }));
  db.atualizar('midias', midia.id, { transcricao: path.basename(arq), idioma: r.idioma });
  db.log('transcricao', `Transcrito (${r.provedor}): ${midia.titulo}`);
  return r.falas;
}

// POST /api/midias/:id/transcrever -> tarefa
r.post('/:id/transcrever', (req, res) => {
  const m = db.buscar('midias', req.params.id);
  if (!m) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  if (!settings.transcricao()) return res.status(400).json({ erro: 'Transcrição desligada: cole uma chave do Groq ou da OpenAI em Configurações.' });
  res.status(202).json(criarTarefa('transcricao', `Transcrever ${m.titulo}`, async (atualizar) => {
    const falas = await transcreverMidia(m, atualizar);
    return { midiaId: m.id, falas: falas.length };
  }));
});

// GET /api/midias/:id/falas -> o que é falado no vídeo (transcrição ou legenda)
r.get('/:id/falas', (req, res) => {
  const m = db.buscar('midias', req.params.id);
  if (!m) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  res.json(carregarFalas(m));
});

// PUT /api/midias/:id/falas { falas: [{ texto }] } -> corrige o texto (mantém os horários)
r.put('/:id/falas', (req, res) => {
  const m = db.buscar('midias', req.params.id);
  if (!m) return res.status(404).json({ erro: 'Vídeo não encontrado.' });
  const { falas } = carregarFalas(m);
  const novas = Array.isArray(req.body.falas) ? req.body.falas : [];
  if (!falas.length || novas.length !== falas.length) return res.status(400).json({ erro: 'A transcrição mudou. Recarregue a página.' });
  falas.forEach((f, i) => {
    const texto = String(novas[i]?.texto ?? f.texto).replace(/\s+/g, ' ').trim().slice(0, 2000);
    if (texto === f.texto) return;
    f.texto = texto;
    const ps = texto.split(' ').filter(Boolean);
    if (f.palavras?.length === ps.length) f.palavras.forEach((p, k) => (p.texto = ps[k])); // mesmo nº de palavras: só troca o texto
    else {
      // nº diferente: redistribui o tempo da frase entre as palavras novas
      const passo = (f.fim - f.inicio) / Math.max(ps.length, 1);
      f.palavras = ps.map((t, k) => ({ inicio: f.inicio + k * passo, fim: f.inicio + (k + 1) * passo, texto: t }));
    }
  });
  // Salva como transcrição (mesmo que tenha vindo de uma legenda .vtt)
  const arq = arquivoTranscricao(m);
  fs.writeFileSync(arq, JSON.stringify({ provedor: 'editado', criadoEm: new Date().toISOString(), falas }));
  db.atualizar('midias', m.id, { transcricao: path.basename(arq) });
  res.json({ ok: true, falas: falas.length });
});

// POST /api/midias/baixar { url }
r.post('/baixar', (req, res) => {
  try {
    res.status(202).json(tarefaDownload(req.body.url));
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/midias/enviar (arquivo do computador + legenda opcional .srt/.vtt)
r.post('/enviar', upload.fields([{ name: 'video', maxCount: 1 }, { name: 'legenda', maxCount: 1 }]), async (req, res) => {
  const video = req.files?.video?.[0];
  const leg = req.files?.legenda?.[0];
  if (!video || ehLegenda(video.originalname)) {
    for (const f of [video, leg]) if (f) fs.rmSync(f.path, { force: true });
    return res.status(400).json({ erro: 'Escolha um arquivo de vídeo (mp4, mov, webm, mkv ou avi).' });
  }
  try {
    const id = path.parse(video.filename).name;
    let midia = await registrar({ id, arquivo: video.filename, legenda: null, titulo: req.body.titulo || path.parse(video.originalname).name, origem: 'upload' });
    let aviso = '';
    if (leg) {
      try { anexarLegenda(id, leg.path); midia = db.buscar('midias', id); } catch (e) { aviso = e.message; }
    }
    db.log('upload', `Vídeo enviado: ${midia.titulo}${midia.legenda ? ' (com legenda)' : ''}`);
    res.status(201).json({ ...midia, aviso });
  } catch (e) {
    for (const f of [video, leg]) if (f) fs.rmSync(f.path, { force: true });
    res.status(500).json({ erro: e.message });
  }
});

// POST /api/midias/:id/legenda (anexa .srt/.vtt a um vídeo que já está na biblioteca)
r.post('/:id/legenda', upload.single('legenda'), (req, res) => {
  const m = db.buscar('midias', req.params.id);
  if (!req.file) return res.status(400).json({ erro: 'Escolha um arquivo .srt ou .vtt.' });
  if (!m || !ehLegenda(req.file.originalname)) {
    fs.rmSync(req.file.path, { force: true });
    return res.status(m ? 400 : 404).json({ erro: m ? 'A legenda precisa ser .srt ou .vtt.' : 'Vídeo não encontrado.' });
  }
  try {
    anexarLegenda(m.id, req.file.path);
    res.json({ ok: true, falas: carregarFalas(db.buscar('midias', m.id)).falas.length });
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// POST /api/midias/enviar-varios (até 30 arquivos de uma vez — para a produção em massa)
// Legendas .srt/.vtt com o MESMO nome do vídeo (ex.: fato1.mp4 + fato1.srt) são ligadas sozinhas.
r.post('/enviar-varios', upload.array('videos', 30), async (req, res) => {
  const todos = req.files || [];
  const legendas = todos.filter((f) => ehLegenda(f.originalname));
  const arquivos = todos.filter((f) => !ehLegenda(f.originalname));
  if (!arquivos.length) {
    legendas.forEach((f) => fs.rmSync(f.path, { force: true }));
    return res.status(400).json({ erro: 'Escolha um ou mais arquivos de vídeo (mp4, mov, webm, mkv ou avi).' });
  }
  const criadas = [];
  const falhas = [];
  const usadas = new Set();
  for (const f of arquivos) {
    try {
      const id = path.parse(f.filename).name;
      await registrar({ id, arquivo: f.filename, legenda: null, titulo: path.parse(f.originalname).name, origem: 'upload' });
      const par = legendas.find((l) => !usadas.has(l) && baseNome(l.originalname) === baseNome(f.originalname));
      if (par) {
        usadas.add(par);
        try { anexarLegenda(id, par.path); } catch (e) { falhas.push({ arquivo: par.originalname, erro: e.message }); }
      }
      criadas.push(db.buscar('midias', id));
    } catch (e) {
      fs.rmSync(f.path, { force: true });
      falhas.push({ arquivo: f.originalname, erro: e.message });
    }
  }
  // Legendas sem vídeo de mesmo nome: avisa e descarta
  for (const l of legendas.filter((l) => !usadas.has(l))) {
    fs.rmSync(l.path, { force: true });
    falhas.push({ arquivo: l.originalname, erro: 'Nenhum vídeo com o mesmo nome desta legenda.' });
  }
  const comLegenda = criadas.filter((m) => m.legenda).length;
  if (criadas.length) db.log('upload', `${criadas.length} vídeo(s) enviado(s) de uma vez${comLegenda ? `, ${comLegenda} com legenda` : ''}`);
  res.status(criadas.length ? 201 : 400).json({ midias: criadas, falhas, comLegenda, ...(criadas.length ? {} : { erro: 'Nenhum arquivo pôde ser lido como vídeo.' }) });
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
