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
import { criarTarefa, verTarefa, cancelarTarefa, registrarAcao, retomarPendentes } from './servicos/tarefas.js';
import { banco } from './servicos/banco.js';
import { transcrever, configPublica, salvarChave } from './servicos/transcricao.js';
import { versaoFFmpeg } from './servicos/ffmpeg.js';
import * as publicacao from './servicos/publicacao.js';
import * as contas from './servicos/contas.js';
import { dadosDoPainel } from './servicos/painel.js';
import * as limpeza from './servicos/limpeza.js';
import { enviarZip } from './servicos/zip.js';
import * as instagram from './servicos/instagram.js';
import * as pasta from './servicos/pasta.js';
import { gerarPost, configIA, salvarChaveIA } from './servicos/ia.js';
import * as projetosServ from './servicos/projetos.js';
import { trechosComFala } from '../shared/operacoes.js';

// ---------- AÇÕES QUE SABEM CONTINUAR DEPOIS DE RELIGAR O EDITOR ----------
// Cada tarefa da fila guarda { acao, dados } no banco; ao ligar, retomarPendentes() refaz com estes.
async function rodarExportacao(d, prog, sinal) {
  try {
    prog(1, 'Preparando as camadas…');
    const r = await exportar(d.projeto, midias.todas(), { textos: d.arquivosTexto, qualidade: d.qualidade, preset: d.preset, saida: d.saida, sinal }, (p) => prog(p, 'Renderizando o vídeo…'));
    return { ...r, arquivo: d.nomeSaida, url: `/arquivos/exportacoes/${encodeURIComponent(d.nomeSaida)}` };
  } catch (e) {
    fs.rmSync(d.saida, { force: true }); // não deixa vídeo pela metade
    throw e;
  } finally {
    fs.rmSync(d.pastaTextos, { recursive: true, force: true });
  }
}
async function rodarLote(d, prog, sinal) {
  try { return await pasta.executarLote(d, prog, sinal); } finally {
    if (d.pastaTextos) fs.rmSync(d.pastaTextos, { recursive: true, force: true });
  }
}
function salvarPNGs(imagens) {
  const pastaTextos = fs.mkdtempSync(path.join(config.pastas.temp, 'textos_'));
  const arquivos = {};
  for (const [id, dataURL] of Object.entries(imagens || {})) {
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataURL));
    if (!m || !/^[\w-]{1,40}$/.test(id)) continue;
    const buf = Buffer.from(m[1], 'base64');
    const arquivo = path.join(pastaTextos, `${id}.png`);
    fs.writeFileSync(arquivo, buf);
    arquivos[id] = { arquivo, ...medidasPNG(buf) };
  }
  return { pastaTextos, arquivos };
}
const ENDERECOS_LOCAIS = ['localhost', '127.0.0.1', '::1', '[::1]', 'penguin.linux.test'];
const pedidoLocal = (req) => ENDERECOS_LOCAIS.includes(req.hostname) && !req.get('x-forwarded-for') && !req.get('cf-connecting-ip');

function registrarAcoes() {
  registrarAcao('pasta', rodarLote);
  registrarAcao('exportar', rodarExportacao);
  registrarAcao('transcrever', (d, p, s) => transcrever(d.id, { inicio: d.inicio, fim: d.fim, idioma: d.idioma }, p, s));
  registrarAcao('limpar', (d, p, s) => limpeza.limparMetadados(d.fonte, p, s));
  registrarAcao('limpar-massa', (d, p, s) => limpeza.limparEmMassa(d.fontes, p, s));
  registrarAcao('versoes', (d, p, s) => limpeza.gerarVersoes(d, p, s));
  registrarAcao('versoes-massa', (d, p, s) => limpeza.gerarVersoesEmMassa(d, p, s));
  registrarAcao('instagram', async (d, p, s) => instagram.baixarPosts(d.conta, d.tudo ? await instagram.todosOsIds(d.conta) : d.ids, p, s));
}
export { retomarPendentes };

export function criarApp() {
  registrarAcoes();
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
  // Página inicial: layout D (Obra 3D). Os outros layouts continuam em /inicio/a … /inicio/g e /inicio/escolher
  app.get('/', (req, res) => res.sendFile(path.join(config.raiz, 'frontend', 'inicio', 'd.html')));
  app.get('/editor', (req, res) => res.sendFile(path.join(config.raiz, 'frontend', 'editor.html')));
  app.get('/painel', (req, res) => res.sendFile(path.join(config.raiz, 'frontend', 'painel.html')));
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
    const dados = { id: req.params.id, inicio, fim, idioma };
    res.json(criarTarefa('transcrever', (prog, sinal) => transcrever(dados.id, dados, prog, sinal), { acao: 'transcrever', dados }));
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
    const { pastaTextos, arquivos: arquivosTexto } = salvarPNGs(textos);
    const nomeLimpo = String(projeto.nome || 'video').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';
    const nomeSaida = `${nomeLimpo}_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.mp4`;
    const saida = path.join(config.pastas.exportacoes, nomeSaida);
    const dados = { projeto, arquivosTexto, qualidade, preset, saida, nomeSaida, pastaTextos };
    const tarefa = criarTarefa('exportar', (prog, sinal) => rodarExportacao(dados, prog, sinal), { acao: 'exportar', dados });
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
  // Atalho "Editar": copia o vídeo pronto para a biblioteca (o original continua em Prontos)
  app.post('/api/exportacoes/:arquivo/importar', rota(async (req, res) => {
    const nome = path.basename(req.params.arquivo);
    const origem = path.join(config.pastas.exportacoes, nome);
    if (!nome.endsWith('.mp4') || !fs.existsSync(origem)) { const e = new Error('Não achei esse vídeo pronto.'); e.status = 404; throw e; }
    const temp = path.join(config.pastas.temp, `importar-${Date.now()}.mp4`);
    fs.copyFileSync(origem, temp);
    res.json(await midias.registrar(temp, nome));
  }));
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

  // ---------- PASTA EM LOTE ----------
  app.use('/api/pasta', (req, res, next) => (pedidoLocal(req) ? next() : res.status(403).json({ erro: 'As pastas só podem ser abertas no próprio computador (localhost).' })));
  app.get('/api/pasta/navegar', rota(async (req, res) => res.json({ ...pasta.navegar(req.query.caminho), recentes: pasta.recentes() })));
  app.get('/api/pasta/abrir', rota(async (req, res) => res.json(pasta.abrirPasta(req.query.caminho))));
  app.get('/api/pasta/miniatura', rota(async (req, res) => res.sendFile(await pasta.miniatura(req.query.pasta, req.query.nome), { dotfiles: 'allow', maxAge: '1h' })));
  app.get('/api/pasta/video', rota(async (req, res) => res.sendFile(pasta.videoSeguro(req.query.pasta, req.query.nome), { dotfiles: 'allow' })));
  app.post('/api/pasta/enviar', upload.single('arquivo'), rota(async (req, res) => {
    if (!req.file) throw new Error('Nenhum vídeo chegou.');
    res.json({ caminho: pasta.guardarEnviado(req.file.path, req.body.pasta, req.body.nome) });
  }));
  app.delete('/api/pasta/enviada', rota(async (req, res) => { pasta.apagarEnviada(req.query.caminho); res.json({ ok: true }); }));
  app.post('/api/pasta/modelo', rota(async (req, res) => res.json(await pasta.criarModelo(req.body || {}))));
  app.get('/api/pasta/modelo/:id', rota(async (req, res) => res.json(pasta.verModelo(req.params.id))));
  app.post('/api/pasta/executar', rota(async (req, res) => {
    const dados = pasta.prepararLote(req.body || {});
    const { pastaTextos, arquivos } = salvarPNGs(req.body.imagens);
    Object.assign(dados, { pastaTextos, [dados.acao === 'padrao' ? 'textos' : 'ganchos']: arquivos });
    res.json(criarTarefa('pasta', (prog, sinal) => rodarLote(dados, prog, sinal), { acao: 'pasta', dados }));
  }));

  // ---------- LIMPEZA DE METADADOS + VERSÕES ----------
  app.get('/api/limpeza/fontes', rota(async (req, res) => res.json({ fontes: limpeza.listarFontes(), looks: Object.fromEntries(Object.entries(limpeza.LOOKS).map(([k, v]) => [k, v.nome])), estilos: limpeza.ESTILOS, acabamentos: limpeza.ACABAMENTOS, exiftool: await limpeza.temExiftool() })));
  app.post('/api/limpeza/inspecionar', rota(async (req, res) => res.json(await limpeza.inspecionar(limpeza.resolverFonte(req.body?.fonte).arquivo))));
  app.post('/api/limpeza/limpar', rota(async (req, res) => {
    limpeza.resolverFonte(req.body?.fonte); // erro 404 já aqui, antes de entrar na fila
    res.json(criarTarefa('limpar', (progresso, sinal) => limpeza.limparMetadados(req.body.fonte, progresso, sinal), { acao: 'limpar', dados: { fonte: req.body.fonte } }));
  }));
  app.post('/api/limpeza/limpar-massa', rota(async (req, res) => {
    const fontes = req.body?.fontes;
    if (!Array.isArray(fontes) || !fontes.length) throw new Error('Escolha pelo menos um vídeo.');
    if (fontes.length > 300) throw new Error('Até 300 vídeos por vez.');
    res.json(criarTarefa('limpar-massa', (progresso, sinal) => limpeza.limparEmMassa(fontes, progresso, sinal), { acao: 'limpar-massa', dados: { fontes } }));
  }));
  app.post('/api/limpeza/versoes-massa', rota(async (req, res) => {
    const fontes = req.body?.fontes;
    if (!Array.isArray(fontes) || !fontes.length) throw new Error('Escolha pelo menos um vídeo.');
    if (fontes.length > 100) throw new Error('Até 100 vídeos por vez nas versões.');
    res.json(criarTarefa('versoes-massa', (progresso, sinal) => limpeza.gerarVersoesEmMassa(req.body, progresso, sinal), { acao: 'versoes-massa', dados: req.body }));
  }));
  // Baixar vários vídeos prontos num .zip: /api/limpeza/zip?arquivos=["a.mp4","b.mp4"]
  app.get('/api/limpeza/zip', rota(async (req, res) => {
    let nomes = [];
    try { nomes = JSON.parse(String(req.query.arquivos || '[]')); } catch { /* lista inválida */ }
    const arquivos = (Array.isArray(nomes) ? nomes : []).map((n) => path.basename(String(n)))
      .filter((n) => n.endsWith('.mp4') && fs.existsSync(path.join(config.pastas.exportacoes, n)))
      .map((n) => ({ nome: n, caminho: path.join(config.pastas.exportacoes, n) }));
    if (!arquivos.length) throw new Error('Nenhum vídeo para baixar.');
    const quando = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="videos-limpos-${quando}.zip"`);
    await enviarZip(res, arquivos);
  }));
  app.post('/api/limpeza/versoes', rota(async (req, res) => {
    limpeza.resolverFonte(req.body?.fonte);
    res.json(criarTarefa('versoes', (progresso, sinal) => limpeza.gerarVersoes(req.body, progresso, sinal), { acao: 'versoes', dados: req.body }));
  }));

  // ---------- BAIXAR DO SEU INSTAGRAM (API oficial, contas conectadas) ----------
  app.get('/api/instagram/contas', (req, res) => res.json(instagram.contasInstagram()));
  app.get('/api/instagram/posts', rota(async (req, res) => res.json(await instagram.listarPosts(String(req.query.conta || ''), String(req.query.depois || '')))));
  app.post('/api/instagram/baixar', rota(async (req, res) => {
    const { conta, ids, tudo } = req.body || {};
    await instagram.listarPosts(conta); // confere a conta antes de entrar na fila
    res.json(criarTarefa('instagram', async (progresso, sinal) => {
      const lista = tudo ? await instagram.todosOsIds(conta) : ids;
      return instagram.baixarPosts(conta, lista, progresso, sinal);
    }, { acao: 'instagram', dados: { conta, ids, tudo: Boolean(tudo) } }));
  }));

  // ---------- PAINEL (métricas do Editor PRO + Open Studio) ----------
  app.get('/api/painel', rota(async (req, res) => res.json(await dadosDoPainel())));

  // ---------- CONTAS DAS REDES (login oficial OAuth) ----------
  // Endereço base para o retorno do login: a URL pública (se configurada) ou o endereço atual
  const baseRetorno = (req) => publicacao.lerConfigPublicacao().urlPublica || `${req.protocol}://${req.get('host')}`;
  app.get('/api/contas', (req, res) => {
    const r = contas.resumo();
    for (const rede of Object.keys(r)) r[rede].retorno = contas.enderecoRetorno(rede, baseRetorno(req));
    res.json(r);
  });
  app.put('/api/contas/:rede/app', rota(async (req, res) => res.json(contas.salvarApp(req.params.rede, req.body || {}))));
  app.post('/api/contas/instagram/token', rota(async (req, res) => res.json(await contas.conectarInstagramComToken(req.body?.token, req.body?.igId))));
  app.get('/api/contas/lista', (req, res) => res.json(contas.contasPublicas()));
  app.delete('/api/contas/conta/:id', (req, res) => { contas.desconectar(req.params.id); res.json({ ok: true }); });
  const paginaRetorno = (ok, msg) => `<!DOCTYPE html><meta charset="utf-8"><title>Editor PRO</title><body style="font:16px system-ui;background:#14161b;color:#ece7de;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h1 style="color:${ok ? '#36c5b0' : '#ff6b6b'}">${ok ? 'Conta conectada!' : 'Não deu certo'}</h1><p>${msg.replace(/[<>&]/g, '')}</p><p>Pode fechar esta janela.</p></div><script>try{opener&&opener.postMessage({tipo:'conta-redes',ok:${ok}},location.origin)}catch(e){};${ok ? 'setTimeout(()=>close(),1500)' : ''}</script>`;
  app.get('/api/contas/:rede/conectar', (req, res) => {
    try { res.redirect(contas.linkDeLogin(req.params.rede, baseRetorno(req))); } catch (e) { res.status(400).send(paginaRetorno(false, e.message)); }
  });
  app.get('/api/contas/:rede/retorno', async (req, res) => {
    try {
      const c = await contas.concluirLogin(req.params.rede, req.query);
      res.send(paginaRetorno(true, `${contas.REDES[req.params.rede].nome}: ${c.nome}. Para adicionar outra conta, saia dela na rede e clique em "Adicionar outra conta".`));
    } catch (e) { res.status(400).send(paginaRetorno(false, e.message)); }
  });

  // ---------- IA DE CONTEÚDO (Claude) ----------
  app.get('/api/ia/config', (req, res) => res.json(configIA()));
  app.put('/api/ia/config', rota(async (req, res) => res.json(salvarChaveIA(req.body?.chave))));
  app.post('/api/ia/post', rota(async (req, res) => {
    const { projetoId, descricao = '', plataformas = [] } = req.body || {};
    const p = projetoId ? projetosServ.abrirProjeto(projetoId) : null;
    // Textos do vídeo em ordem de tempo (títulos e legendas), sem repetir os blocos do karaokê
    const textos = [];
    if (p) {
      const clipes = p.trilhas.filter((t) => t.tipo === 'texto').flatMap((t) => t.clipes).sort((a, b) => a.inicio - b.inicio);
      for (const c of clipes) { const t = String(c.texto).trim(); if (t && textos.at(-1) !== t) textos.push(t); }
    }
    res.json(await gerarPost({ textosDoVideo: textos.slice(0, 80), descricao: String(descricao).slice(0, 1000), plataformas: plataformas.slice(0, 5) }));
  }));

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
  // Limpa sobras de execuções antigas na pasta temporária, MENOS o que uma tarefa pendente ainda vai usar
  const emUso = new Set(banco().prepare("SELECT dados FROM tarefas WHERE estado IN ('na-fila', 'rodando') AND dados IS NOT NULL").all()
    .map((l) => JSON.parse(l.dados)?.pastaTextos).filter(Boolean).map((p) => path.basename(p)));
  for (const f of fs.readdirSync(config.pastas.temp)) if (!emUso.has(f)) fs.rmSync(path.join(config.pastas.temp, f), { recursive: true, force: true });
  publicacao.iniciarAgendador(); // confere a cada 20 s se chegou a hora de algum post
  criarApp().listen(config.porta, config.host, async () => {
    retomarPendentes(); // recomeça exportações/limpezas que ficaram pela metade
    const v = await versaoFFmpeg();
    console.log('\n  🎬  Editor PRO no ar!');
    console.log(`  ➜  Abra no navegador: http://localhost:${config.porta}\n`);
    if (!v) console.log('  ⚠  FFmpeg não encontrado. Sem ele não dá para exportar. Veja o README, passo 1.\n');
  });
}
