// ============================================================
// backend/server.js — O servidor do Editor PRO
// Abra com:  npm start   →   depois acesse http://localhost:3001
// ------------------------------------------------------------
// Rotas (todas começam com /api):
//   GET    /saude                    FFmpeg instalado? versão
//   GET    /midias                   lista a biblioteca
//   POST   /midias                   envia arquivos (campo "arquivos")
//   DELETE /midias/:id               apaga uma mídia
//   POST   /midias/:id/quadro        congela um quadro (vira imagem)
//   POST   /midias/:id/silencios     acha as pausas para cortar
//   POST   /midias/:id/transcrever   legendas automáticas (tarefa)
//   GET/PUT/DELETE /projetos[/:id]   projetos salvos
//   POST   /exportar                 gera o MP4 (tarefa)
//   GET    /tarefas/:id              progresso de uma tarefa
//   POST   /tarefas/:id/cancelar     cancela
//   GET    /exportacoes              vídeos prontos
//   GET/PUT /config                  chave de transcrição
// ============================================================
import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import * as midias from './servicos/midias.js';
import * as projetos from './servicos/projetos.js';
import { exportar, medidasPNG } from './servicos/render.js';
import { criarTarefa, verTarefa, cancelarTarefa } from './servicos/tarefas.js';
import { transcrever, configPublica, salvarChave } from './servicos/transcricao.js';
import { versaoFFmpeg } from './servicos/ffmpeg.js';
import * as publicacao from './servicos/publicacao.js';
import { trechosComFala } from '../shared/operacoes.js';

export function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '80mb' })); // textos do vídeo vão como imagens PNG

  // Pequena proteção: só aceita pedidos que vêm do próprio editor (evita que um site
  // aberto em outra aba mande comandos para o seu servidor local)
  app.use('/api', (req, res, next) => {
    const origem = req.get('origin');
    if (req.method !== 'GET' && origem && new URL(origem).host !== req.get('host')) {
      return res.status(403).json({ erro: 'Pedido recusado: ele não veio do editor.' });
    }
    next();
  });

  // Arquivos estáticos: a interface, as regras compartilhadas, as mídias e os vídeos prontos
  // Página inicial (vitrine do produto) e o editor em si
  app.get('/', (req, res) => res.sendFile(path.join(config.raiz, 'frontend', 'inicio', 'escolher.html')));
  app.get('/editor', (req, res) => res.sendFile(path.join(config.raiz, 'frontend', 'editor.html')));
  app.use('/', express.static(path.join(config.raiz, 'frontend'), { index: false, extensions: ['html'] }));
  app.use('/shared', express.static(path.join(config.raiz, 'shared')));
  app.use('/arquivos/midias', express.static(config.pastas.midias, { index: false }));
  app.use('/arquivos/exportacoes', express.static(config.pastas.exportacoes, { index: false }));

  // "embrulha" rotas async: qualquer erro vira uma resposta clara para o navegador
  const rota = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
    console.error('[erro]', e.message);
    if (!res.headersSent) res.status(e.status || 400).json({ erro: e.message });
  });
  const naoAchei = (o, msg = 'Não encontrei esse item. Ele pode ter sido apagado.') => {
    if (!o) { const e = new Error(msg); e.status = 404; throw e; }
    return o;
  };

  // ---------- SAÚDE ----------
  app.get('/api/saude', rota(async (req, res) => {
    res.json({ ok: true, ffmpeg: await versaoFFmpeg(), ...configPublica() });
  }));

  // ---------- MÍDIAS ----------
  const upload = multer({
    dest: config.pastas.temp,
    limits: { fileSize: config.uploadMaxMB * 1024 * 1024, files: 30 },
  });
  app.get('/api/midias', (req, res) => res.json(midias.listar()));
  app.post('/api/midias', upload.array('arquivos', 30), rota(async (req, res) => {
    if (!req.files?.length) throw new Error('Nenhum arquivo chegou. Escolha um vídeo, imagem ou áudio.');
    const ok = [];
    const falhas = [];
    for (const f of req.files) {
      // O multer entrega o nome em latin1; convertendo, "ção" não vira "Ã§Ã£o"
      const nome = Buffer.from(f.originalname, 'latin1').toString('utf8');
      try { ok.push(await midias.registrar(f.path, nome)); } catch (e) { falhas.push({ nome, erro: e.message }); }
    }
    res.json({ midias: ok, falhas });
  }));
  app.delete('/api/midias/:id', (req, res) => res.json({ ok: midias.apagar(req.params.id) }));
  app.post('/api/midias/:id/quadro', rota(async (req, res) => {
    res.json(await midias.congelarQuadro(req.params.id, req.body.segundo));
  }));
  app.post('/api/midias/:id/silencios', rota(async (req, res) => {
    const { inicio = 0, fim = null, sensibilidade = 'natural' } = req.body;
    const m = naoAchei(midias.buscar(req.params.id));
    const ate = fim === null ? m.duracao : Number(fim);
    const silencios = await midias.detectarSilencios(m.id, inicio, ate, sensibilidade);
    res.json({ silencios, trechos: trechosComFala(silencios, [Number(inicio) || 0, ate]) });
  }));
  app.post('/api/midias/:id/transcrever', rota(async (req, res) => {
    naoAchei(midias.buscar(req.params.id));
    const { inicio = 0, fim = null, idioma = 'pt' } = req.body;
    res.json(criarTarefa('transcrever', (prog, sinal) => transcrever(req.params.id, { inicio, fim, idioma }, prog, sinal)));
  }));

  // ---------- PROJETOS ----------
  app.get('/api/projetos', (req, res) => res.json(projetos.listarProjetos()));
  app.get('/api/projetos/:id', rota(async (req, res) => res.json(naoAchei(projetos.abrirProjeto(req.params.id)))));
  app.put('/api/projetos/:id', rota(async (req, res) => {
    res.json(projetos.salvarProjeto({ ...req.body, id: req.params.id }));
  }));
  app.delete('/api/projetos/:id', (req, res) => { projetos.apagarProjeto(req.params.id); res.json({ ok: true }); });

  // ---------- EXPORTAR ----------
  app.post('/api/exportar', rota(async (req, res) => {
    const { projeto, textos = {}, qualidade = '1080p', preset = 'equilibrado' } = req.body || {};
    if (!projeto) throw new Error('Nada para exportar.');
    // Salva cada texto (PNG desenhado pelo navegador) numa pasta temporária desta exportação
    const pastaTextos = fs.mkdtempSync(path.join(config.pastas.temp, 'textos_'));
    const arquivosTexto = {};
    for (const [clipId, dataURL] of Object.entries(textos)) {
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataURL));
      if (!m || !/^[\w-]{1,40}$/.test(clipId)) continue;
      const buf = Buffer.from(m[1], 'base64');
      const { w, h } = medidasPNG(buf);
      const arquivo = path.join(pastaTextos, `${clipId}.png`);
      fs.writeFileSync(arquivo, buf);
      arquivosTexto[clipId] = { arquivo, w, h };
    }
    const nomeLimpo = String(projeto.nome || 'video').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';
    const nomeSaida = `${nomeLimpo}_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.mp4`;
    const saida = path.join(config.pastas.exportacoes, nomeSaida);
    const tarefa = criarTarefa('exportar', async (prog, sinal) => {
      try {
        prog(1, 'Preparando as camadas…');
        const r = await exportar(projeto, midias.todas(), { textos: arquivosTexto, qualidade, preset, saida, sinal }, (p) => prog(p, 'Renderizando o vídeo…'));
        return { ...r, arquivo: nomeSaida, url: `/arquivos/exportacoes/${encodeURIComponent(nomeSaida)}` };
      } catch (e) {
        fs.rmSync(saida, { force: true }); // não deixa vídeo pela metade
        throw e;
      } finally {
        fs.rmSync(pastaTextos, { recursive: true, force: true });
      }
    });
    res.json(tarefa);
  }));
  app.get('/api/tarefas/:id', rota(async (req, res) => res.json(naoAchei(verTarefa(req.params.id)))));
  app.post('/api/tarefas/:id/cancelar', (req, res) => res.json({ ok: cancelarTarefa(req.params.id) }));
  app.get('/api/exportacoes', (req, res) => {
    const lista = fs.readdirSync(config.pastas.exportacoes).filter((f) => f.endsWith('.mp4')).map((f) => {
      const st = fs.statSync(path.join(config.pastas.exportacoes, f));
      return { arquivo: f, url: `/arquivos/exportacoes/${encodeURIComponent(f)}`, tamanho: st.size, criadoEm: st.mtimeMs };
    }).sort((a, b) => b.criadoEm - a.criadoEm);
    res.json(lista);
  });
  app.delete('/api/exportacoes/:arquivo', (req, res) => {
    fs.rmSync(path.join(config.pastas.exportacoes, path.basename(req.params.arquivo)), { force: true });
    res.json({ ok: true });
  });

  // ---------- PUBLICAÇÃO (postar nas redes) ----------
  app.get('/api/publicacoes', (req, res) => res.json({ posts: publicacao.listarPosts(), plataformas: publicacao.PLATAFORMAS }));
  app.post('/api/publicacoes', rota(async (req, res) => res.json(publicacao.criarPost(req.body || {}))));
  app.post('/api/publicacoes/:id/cancelar', rota(async (req, res) => res.json(naoAchei(publicacao.cancelarPost(req.params.id)))));
  app.post('/api/publicacoes/:id/postado', rota(async (req, res) => res.json(naoAchei(publicacao.marcarPostado(req.params.id)))));
  app.post('/api/publicacoes/:id/tentar', rota(async (req, res) => {
    const p = naoAchei(publicacao.tentarDeNovo(req.params.id));
    publicacao.verificar();
    res.json(p);
  }));
  app.delete('/api/publicacoes/:id', (req, res) => { publicacao.apagarPost(req.params.id); res.json({ ok: true }); });
  app.get('/api/publicacao/config', (req, res) => res.json(publicacao.configPublicacaoPublica()));
  app.put('/api/publicacao/config', rota(async (req, res) => res.json(publicacao.salvarConfigPublicacao(req.body || {}))));
  app.post('/api/publicacao/testar', rota(async (req, res) => res.json({ mensagem: await publicacao.testarWebhook() })));

  // ---------- CONFIGURAÇÕES ----------
  app.get('/api/config', (req, res) => res.json(configPublica()));
  app.put('/api/config', rota(async (req, res) => res.json(salvarChave(req.body.provedor, String(req.body.chave || '').trim()))));

  // Erro do upload (arquivo grande demais etc.) com mensagem humana
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? `Arquivo grande demais (máximo ${config.uploadMaxMB} MB).` : `Problema no envio: ${err.message}`;
      return res.status(400).json({ erro: msg });
    }
    if (err?.type === 'entity.too.large') return res.status(413).json({ erro: 'Projeto grande demais para enviar de uma vez.' });
    next(err);
  });
  return app;
}

// Só liga o servidor quando este arquivo é executado direto (os testes importam sem ligar)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Limpa sobras de execuções antigas na pasta temporária
  for (const f of fs.readdirSync(config.pastas.temp)) fs.rmSync(path.join(config.pastas.temp, f), { recursive: true, force: true });
  publicacao.iniciarAgendador(); // confere a cada 20 s se chegou a hora de algum post
  criarApp().listen(config.porta, config.host, async () => {
    const v = await versaoFFmpeg();
    console.log('\n  🎬  Editor PRO no ar!');
    console.log(`  ➜  Abra no navegador: http://localhost:${config.porta}\n`);
    if (!v) console.log('  ⚠  FFmpeg não encontrado. Sem ele não dá para exportar. Veja o README, passo 1.\n');
  });
}
