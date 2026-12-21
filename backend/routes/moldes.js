// ============================================================
// routes/moldes.js — Banco de moldes, gerador de roteiro e extrator de molde
// ============================================================
import { Router } from 'express';
import { db } from '../db.js';
import { ESTRUTURAS, GANCHOS, CHAMADAS, totalMoldes, aplicarTema, roteiroOffline, sortearGancho } from '../services/moldes.js';
import { iaLigada, pedirJSON } from '../services/claude.js';
import { criarTarefa } from '../services/tarefas.js';
import { extrairMolde } from '../services/extratorMolde.js';

const r = Router();

// Desempenho de cada molde: vídeos que nasceram de um roteiro -> posts com views anotadas
function desempenho() {
  const porChave = {};
  const somar = (chave, views) => {
    if (!chave) return;
    const d = (porChave[chave] ||= { posts: 0, soma: 0 });
    d.posts += 1;
    d.soma += views;
  };
  const roteiroDaMidia = Object.fromEntries(db.listar('midias').filter((m) => m.roteiroId).map((m) => [m.id, m.roteiroId]));
  const roteiros = Object.fromEntries(db.listar('roteiros').map((x) => [x.id, x]));
  for (const a of db.listar('agendamentos')) {
    if (a.status !== 'publicado' || a.views === undefined) continue;
    const v = db.buscar('videos', a.videoId);
    const rt = v && roteiros[roteiroDaMidia[v.midiaId]];
    if (!rt) continue;
    const views = Number(a.views) || 0;
    somar(rt.estruturaId, views); somar(rt.ganchoId, views); somar(rt.moldeId, views);
  }
  return Object.fromEntries(Object.entries(porChave).map(([k, d]) => [k, { posts: d.posts, media: Math.round(d.soma / d.posts) }]));
}

// GET /api/moldes -> tudo do banco + seus moldes + desempenho
r.get('/', (req, res) => {
  res.json({
    estruturas: ESTRUTURAS, ganchos: GANCHOS, chamadas: CHAMADAS, total: totalMoldes() + db.listar('moldes').length,
    meus: db.listar('moldes').slice().reverse(), desempenho: desempenho(), ia: iaLigada(),
  });
});

// GET /api/moldes/roteiros -> roteiros já gerados (mais novos primeiro)
r.get('/roteiros', (req, res) => res.json(db.listar('roteiros').slice().reverse().slice(0, 50)));

// POST /api/moldes/roteiro { tema, estruturaId, ganchoId ('auto' = sorteia), pontos: [], chamada, moldeId? }
r.post('/roteiro', async (req, res) => {
  const tema = String(req.body.tema || '').trim().slice(0, 200);
  if (tema.length < 3) return res.status(400).json({ erro: 'Escreva o tema do vídeo (ex.: "buracos negros").' });
  const meu = req.body.moldeId ? db.buscar('moldes', req.body.moldeId) : null;
  const estrutura = meu ? { id: meu.id, nome: meu.nome, blocos: meu.blocos } : ESTRUTURAS.find((e) => e.id === req.body.estruturaId) || ESTRUTURAS[0];
  const gancho = req.body.ganchoId && req.body.ganchoId !== 'auto'
    ? GANCHOS.find((g) => g.id === req.body.ganchoId) || GANCHOS[0]
    : meu?.gancho ? { id: null, formula: meu.gancho } : sortearGancho(estrutura);
  const pontos = (Array.isArray(req.body.pontos) ? req.body.pontos : String(req.body.pontos || '').split('\n'))
    .map((p) => String(p).trim()).filter(Boolean).slice(0, 12);
  const chamada = String(req.body.chamada || '').trim() || CHAMADAS[Math.floor(Math.random() * CHAMADAS.length)];

  let resultado;
  let fonte = 'offline';
  if (iaLigada()) {
    try {
      resultado = await pedirJSON({
        esforco: 'medium',
        sistema: 'Você é roteirista de vídeos curtos virais (TikTok, Reels, Shorts) em português do Brasil. Escreve frases curtas, faladas, com ritmo. '
          + 'Use SOMENTE os fatos fornecidos pelo usuário; se faltar informação, escreva de forma geral, sem inventar números, nomes ou datas.',
        pedido: JSON.stringify({
          tema, gancho_modelo: aplicarTema(gancho.formula, tema), fatos: pontos, chamada_final: chamada,
          estrutura: estrutura.blocos.map(([nome, seg, dica, fixo]) => ({ bloco: nome, segundos: seg, objetivo: dica, ...(fixo ? { frase_sugerida: fixo } : {}) })),
          formato_resposta: { titulo: 'título curto para o topo do vídeo (máx. 50 caracteres)', falas: [{ bloco: 'nome do bloco', texto: 'o que falar' }], legenda: 'descrição do post', hashtags: ['5 hashtags'] },
        }),
      });
      fonte = 'ia';
    } catch (e) {
      resultado = null; // sem internet/limite: cai no modo offline, sem travar
    }
  }
  if (!resultado?.falas?.length) {
    resultado = { titulo: aplicarTema(gancho.formula, tema).slice(0, 60), falas: roteiroOffline({ tema, estrutura, gancho, pontos, chamada }), legenda: '', hashtags: [] };
  }
  const falas = resultado.falas.map((f) => ({ bloco: String(f.bloco || '').slice(0, 40), texto: String(f.texto || '').slice(0, 600) })).filter((f) => f.texto);
  const roteiro = db.criar('roteiros', {
    tema, fonte, estruturaId: meu ? null : estrutura.id, moldeId: meu?.id || null, ganchoId: gancho.id || null, estruturaNome: estrutura.nome,
    titulo: String(resultado.titulo || '').slice(0, 80), falas, legenda: String(resultado.legenda || '').slice(0, 2200),
    hashtags: Array.isArray(resultado.hashtags) ? resultado.hashtags.slice(0, 5).map(String) : [],
  });
  db.log('roteiro', `Roteiro criado: "${tema}" (${estrutura.nome})`);
  res.status(201).json(roteiro);
});

// PUT /api/moldes/roteiros/:id { titulo, falas } -> você corrige o texto antes de narrar
r.put('/roteiros/:id', (req, res) => {
  const rt = db.buscar('roteiros', req.params.id);
  if (!rt) return res.status(404).json({ erro: 'Roteiro não encontrado.' });
  const mud = {};
  if (typeof req.body.titulo === 'string') mud.titulo = req.body.titulo.slice(0, 80);
  if (Array.isArray(req.body.falas)) mud.falas = req.body.falas.map((f) => ({ bloco: String(f.bloco || '').slice(0, 40), texto: String(f.texto || '').slice(0, 600) })).filter((f) => f.texto.trim());
  res.json(db.atualizar('roteiros', rt.id, mud));
});

// POST /api/moldes { nome, blocos: [[nome, seg, dica]], gancho, origem } -> salva um molde seu
r.post('/', (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 80);
  const blocos = Array.isArray(req.body.blocos) ? req.body.blocos.filter((b) => Array.isArray(b) && b[0]).slice(0, 12)
    .map(([n, s, d]) => [String(n).slice(0, 40), Math.max(1, Math.min(60, Number(s) || 5)), String(d || '').slice(0, 200)]) : [];
  if (!nome || blocos.length < 2) return res.status(400).json({ erro: 'Dê um nome e pelo menos 2 blocos ao molde.' });
  const m = db.criar('moldes', { nome, blocos, gancho: String(req.body.gancho || '').slice(0, 200), origem: req.body.origem || null, notas: req.body.notas || null });
  db.log('roteiro', `Molde salvo: ${nome}`);
  res.status(201).json(m);
});

// DELETE /api/moldes/:id
r.delete('/:id', (req, res) => (db.remover('moldes', req.params.id) ? res.json({ ok: true }) : res.status(404).json({ erro: 'Molde não encontrado.' })));

// POST /api/moldes/extrair { midiaId } -> tarefa: devolve a receita do vídeo de referência
r.post('/extrair', (req, res) => {
  const midia = db.buscar('midias', req.body.midiaId);
  if (!midia) return res.status(404).json({ erro: 'Escolha um vídeo da biblioteca.' });
  const tarefa = criarTarefa('molde', `Extrair molde: ${midia.titulo}`, (atualizar) => extrairMolde(midia, atualizar));
  res.status(202).json(tarefa);
});

export default r;
