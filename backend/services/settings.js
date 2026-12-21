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
  fonteCJK: '',               // fonte para legendas em japonês/chinês/coreano (vazio = procura Noto Sans JP em storage/marca)
  ytdlpPath: process.env.YTDLP_PATH || 'yt-dlp',
  ytdlpCookies: '',           // cookies.txt do navegador (perfis que pedem login, ex.: Instagram)
  rodapePadrao: '',
  // Transcrição automática (fala -> texto com o horário de cada palavra)
  transcricaoProvedor: process.env.TRANSCRICAO_PROVEDOR || 'groq', // 'groq' (barato/rápido) ou 'openai'
  groqKey: process.env.GROQ_API_KEY || '',
  openaiKey: process.env.OPENAI_API_KEY || '',
  transcricaoUrl: process.env.TRANSCRICAO_URL || '', // servidor Whisper próprio (compatível com a API da OpenAI)
  // Kit da marca: aplicado em todos os vídeos
  corDestaque: '#FFE14D',     // cor da palavra em destaque nas legendas
  logoArquivo: '',            // logo enviada em Configurações (fica em storage/marca)
  // Revisão humana: com "sim", todo post novo espera você aprovar antes de publicar
  exigirAprovacao: 'nao',
  // Narração com IA: 'kokoro' (grátis, roda no PC) ou 'elevenlabs' (pago, aceita a SUA voz clonada)
  narracaoProvedor: 'kokoro',
  kokoroVoz: 'pm_alex',
  kokoroPython: process.env.KOKORO_PYTHON || 'python',
  elevenlabsKey: process.env.ELEVENLABS_API_KEY || '',
  elevenlabsVoz: '',          // id da voz (a sua voz clonada aparece aqui depois de criada)
});

// Campos secretos: nunca voltam inteiros para o navegador
const SECRETOS = ['anthropicKey', 'groqKey', 'openaiKey', 'elevenlabsKey'];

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
    tudo.logoUrl = tudo.logoArquivo ? `/arquivos/marca/${tudo.logoArquivo}` : '';
    tudo.transcricaoAtiva = Boolean(this.transcricao());
    return tudo;
  },

  // Salva só os campos permitidos. Segredo vazio = mantém o atual.
  salvar(dados) {
    const permitidos = ['anthropicKey', 'groqKey', 'openaiKey', 'transcricaoProvedor', 'transcricaoUrl', 'webhookUrl', 'fontFile', 'fonteCJK', 'ytdlpPath', 'ytdlpCookies', 'rodapePadrao', 'corDestaque',
      'exigirAprovacao', 'narracaoProvedor', 'kokoroVoz', 'kokoroPython', 'elevenlabsKey', 'elevenlabsVoz']; // a logo só muda pela rota de upload
    const limpos = {};
    for (const k of permitidos) {
      if (dados[k] === undefined) continue;
      const v = String(dados[k]).trim();
      if (SECRETOS.includes(k) && (v === '' || v.includes('…'))) continue; // não apaga a chave sem querer
      limpos[k] = v;
    }
    if (dados.removerChave) limpos.anthropicKey = '';
    if (dados.removerGroq) limpos.groqKey = '';
    if (dados.removerOpenai) limpos.openaiKey = '';
    if (dados.removerElevenlabs) limpos.elevenlabsKey = '';
    if (limpos.exigirAprovacao !== undefined && !['sim', 'nao'].includes(limpos.exigirAprovacao)) delete limpos.exigirAprovacao;
    if (limpos.narracaoProvedor !== undefined && !['kokoro', 'elevenlabs'].includes(limpos.narracaoProvedor)) delete limpos.narracaoProvedor;
    // Validações simples (evita valores que quebrariam o FFmpeg)
    if (limpos.corDestaque !== undefined && !/^#[0-9a-f]{6}$/i.test(limpos.corDestaque)) delete limpos.corDestaque;
    if (limpos.transcricaoProvedor !== undefined && !['groq', 'openai', 'local'].includes(limpos.transcricaoProvedor)) delete limpos.transcricaoProvedor;
    return db.salvarConfig(limpos);
  },

  // Existe alguma forma de transcrever? Devolve { provedor, chave, url } ou null
  transcricao() {
    const preferido = this.get('transcricaoProvedor');
    if (preferido === 'local') {
      const url = this.get('transcricaoUrl');
      return url ? { provedor: 'local', chave: 'local', url: url.replace(/\/+$/, '') } : null; // nunca envia suas chaves para um servidor qualquer
    }
    const ordem = preferido === 'openai' ? ['openai', 'groq'] : ['groq', 'openai'];
    for (const p of ordem) {
      const chave = this.get(p + 'Key');
      if (chave) return { provedor: p, chave, url: p === 'groq' ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1' };
    }
    return null;
  },
};
