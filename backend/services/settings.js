// ============================================================
// settings.js — Configurações que você muda pelo painel
// Ordem de prioridade: 1) o que foi salvo no painel  2) o arquivo .env
// Assim você não precisa abrir o .env para trocar a chave da IA.
// ============================================================
import fs from 'fs';
import { db } from '../db.js';
import { config } from '../config.js';

// Valores vindos do .env (usados quando o painel não tem nada salvo)
const padrao = () => ({
  anthropicKey: config.anthropicKey,
  webhookUrl: config.webhookUrl,
  fontFile: config.fontFile || '',
  ytdlpPath: process.env.YTDLP_PATH || 'yt-dlp',
  rodapePadrao: '',
});

// Campos secretos: nunca voltam inteiros para o navegador
const SECRETOS = ['anthropicKey'];

export const settings = {
  // Pega UM valor (ex.: settings.get('anthropicKey'))
  get(chave) {
    const salvo = db.config()[chave];
    return salvo !== undefined && salvo !== '' ? salvo : padrao()[chave];
  },

  // Fonte para escrever nos vídeos: só vale se o arquivo existir
  fonte() {
    const f = this.get('fontFile');
    if (f && fs.existsSync(f)) return f;
    return config.fontFile && fs.existsSync(config.fontFile) ? config.fontFile : null;
  },

  // Todas as configurações, com os segredos mascarados ("sk-ant-...a1B2")
  publicas() {
    const tudo = { ...padrao(), ...Object.fromEntries(Object.entries(db.config()).filter(([, v]) => v !== '')) };
    for (const s of SECRETOS) {
      tudo[s + 'Definida'] = Boolean(tudo[s]);
      tudo[s] = tudo[s] ? `${tudo[s].slice(0, 7)}…${tudo[s].slice(-4)}` : '';
    }
    return tudo;
  },

  // Salva só os campos permitidos. Segredo vazio = mantém o atual.
  salvar(dados) {
    const permitidos = ['anthropicKey', 'webhookUrl', 'fontFile', 'ytdlpPath', 'rodapePadrao'];
    const limpos = {};
    for (const k of permitidos) {
      if (dados[k] === undefined) continue;
      const v = String(dados[k]).trim();
      if (SECRETOS.includes(k) && (v === '' || v.includes('…'))) continue; // não apaga a chave sem querer
      limpos[k] = v;
    }
    if (dados.removerChave) limpos.anthropicKey = '';
    return db.salvarConfig(limpos);
  },
};
