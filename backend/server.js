// ============================================================
// server.js — Ponto de entrada (é este arquivo que o "npm start" roda)
// Liga o servidor web, o painel e o agendador.
// ============================================================
import express from 'express';
import { config } from './config.js';
import { db } from './db.js';
import { settings } from './services/settings.js';
import paginas from './routes/paginas.js';
import ideias from './routes/ideias.js';
import videos from './routes/videos.js';
import agendamentos from './routes/agendamentos.js';
import midias from './routes/midias.js';
import minerar from './routes/minerar.js';
import cortes from './routes/cortes.js';
import afiliados, { redirecionar } from './routes/afiliados.js';
import sistema from './routes/sistema.js';
import musicas from './routes/musicas.js';
import ia from './routes/ia.js';
import { iniciarAgendador } from './services/scheduler.js';
import { limparTarefasOrfas } from './services/tarefas.js';
import { lotesInterrompidos } from './services/lotes.js';
import lotes from './routes/lotes.js';
import moldes from './routes/moldes.js';
import narracao from './routes/narracao.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

// ---------- ARQUIVOS ----------
app.use('/', express.static(config.paths.frontend));
app.use('/arquivos/editados', express.static(config.paths.editados));
app.use('/arquivos/midias', express.static(config.paths.midias));
app.use('/arquivos/musicas', express.static(config.paths.musicas));
app.use('/arquivos/marca', express.static(config.paths.marca));

// ---------- LINK CURTO DE AFILIADO (público) ----------
app.get('/r/:slug', redirecionar);

// ---------- API ----------
app.use('/api/paginas', paginas);
app.use('/api/ideias', ideias);
app.use('/api/videos', videos);
app.use('/api/agendamentos', agendamentos);
app.use('/api/midias', midias);
app.use('/api/minerar', minerar);
app.use('/api/cortes', cortes);
app.use('/api/afiliados', afiliados);
app.use('/api/ia', ia);
app.use('/api/lotes', lotes);
app.use('/api/moldes', moldes);
app.use('/api/narracao', narracao);
app.use('/api', musicas);
app.use('/api', sistema);

// Endereço de API que não existe
app.use('/api', (req, res) => res.status(404).json({ erro: `Rota ${req.method} ${req.path} não existe.` }));

// Erros inesperados viram mensagem amigável
app.use((err, req, res, next) => {
  db.log('erro', err.message);
  const grande = err.code === 'LIMIT_FILE_SIZE';
  const muitos = err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT';
  if (muitos) return res.status(400).json({ erro: 'Arquivos demais de uma vez (máximo 30). Envie em partes.' });
  res.status(grande ? 413 : 500).json({ erro: grande ? 'Arquivo grande demais.' : err.message });
});

app.listen(config.port, () => {
  console.log(`🚀 Open Studio rodando em http://localhost:${config.port}`);
  if (!settings.get('anthropicKey')) console.log('ℹ️  IA desligada: configure a chave em Configurações.');
  if (!settings.fonte()) console.log('⚠️  Nenhuma fonte encontrada: vídeos sairão sem texto.');
  limparTarefasOrfas();
  lotesInterrompidos();
  iniciarAgendador();
});
