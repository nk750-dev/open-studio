// ============================================================
// server.js — Ponto de entrada (é este arquivo que o "npm start" roda)
// Liga o servidor web, o painel e o agendador.
// ============================================================
import express from 'express';
import { config } from './config.js';
import { db } from './db.js';
import paginas from './routes/paginas.js';
import ideias from './routes/ideias.js';
import videos from './routes/videos.js';
import agendamentos from './routes/agendamentos.js';
import { iniciarAgendador } from './services/scheduler.js';

const app = express();
app.use(express.json());                                   // entende JSON enviado pelo painel

// ---------- ARQUIVOS ESTÁTICOS ----------
app.use('/', express.static(config.paths.frontend));                     // o painel (HTML/CSS/JS)
app.use('/arquivos/editados', express.static(config.paths.editados));    // vídeos e miniaturas

// ---------- API ----------
app.use('/api/paginas', paginas);
app.use('/api/ideias', ideias);
app.use('/api/videos', videos);
app.use('/api/agendamentos', agendamentos);

// Resumo para o dashboard (números do topo do painel)
app.get('/api/dashboard', (req, res) => {
  const ags = db.listar('agendamentos');
  res.json({
    paginas: db.listar('paginas').length,
    ideias: db.listar('ideias').length,
    videos: db.listar('videos').length,
    agendados: ags.filter((a) => a.status === 'agendado').length,
    publicados: ags.filter((a) => a.status === 'publicado').length,
    erros: ags.filter((a) => a.status === 'erro').length,
    ia: Boolean(config.anthropicKey),           // mostra no painel se a IA está ligada
    modoPublicacao: config.webhookUrl ? 'webhook' : 'manual',
    fonte: Boolean(config.fontFile),
    logs: db.listar('logs').slice(0, 30),
  });
});

// Erros inesperados (ex.: arquivo grande demais) viram mensagem amigável
app.use((err, req, res, next) => {
  db.log('erro', err.message);
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500).json({ erro: err.message });
});

app.listen(config.port, () => {
  console.log(`🚀 ViralForge Studio rodando em http://localhost:${config.port}`);
  if (!config.anthropicKey) console.log('ℹ️  Sem ANTHROPIC_API_KEY: ideias usarão modelos prontos.');
  if (!config.fontFile) console.log('⚠️  Nenhuma fonte encontrada: vídeos sairão sem texto. Configure FONT_FILE no .env.');
  iniciarAgendador();
});
