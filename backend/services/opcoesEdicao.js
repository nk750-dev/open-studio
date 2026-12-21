// ============================================================
// opcoesEdicao.js — Traduz o que veio do painel em opções do editor
// Editor e Cortes usam as MESMAS opções; por isso ficam num lugar só.
// Só passa o que é permitido (lista branca): nada estranho chega no FFmpeg.
// ============================================================
import path from 'path';
import fs from 'fs';
import { db } from '../db.js';
import { config } from '../config.js';
import { settings } from './settings.js';

// Valores aceitos em cada campo de escolha
const PERMITIDOS = {
  formato: ['vertical', 'vertical-preencher', 'quadrado', 'horizontal'],
  zoom: ['nenhum', 'suave', 'pulsos', 'respirar'],
  cor: ['nenhum', 'vivo', 'cinema', 'teal', 'filme', 'quente', 'frio', 'sonho', 'pb', 'noir'],
  grao: ['nao', 'leve', 'forte'],
  entrada: ['nenhuma', 'fade', 'zoom'],
  saida: ['nenhuma', 'fade'],
  legendaEstilo: ['emalta', 'karaoke', 'pop', 'caixa', 'neon', 'impacto', 'classico'],
  legendaPosicao: ['cima', 'centro', 'baixo'],
  legendaTamanho: ['p', 'm', 'g', 'gg'],
  removerSilencios: ['nao', 'natural', 'agressivo'],
  tituloDuracao: ['sempre', 'gancho'],
  qualidade: ['alta', 'normal', 'leve'],
};
const LIVRES = ['inicio', 'duracao', 'velocidade', 'volume', 'enquadramento', 'musicaVolume', 'legendaPalavras'];
const SIM_NAO = ['removerVicios', 'melhorarAudio', 'normalizar', 'barraProgresso', 'legendaMaiusculas', 'legendaEmojis'];

/**
 * @param {object} corpo  dados do formulário (JSON ou FormData)
 * @returns {object}      opções prontas para editarVideo()
 */
export function opcoesDeEdicao(corpo = {}) {
  const op = {};
  for (const [campo, lista] of Object.entries(PERMITIDOS)) {
    if (lista.includes(corpo[campo])) op[campo] = corpo[campo];
  }
  for (const campo of LIVRES) if (corpo[campo] !== undefined && corpo[campo] !== '') op[campo] = Number(corpo[campo]);
  for (const campo of SIM_NAO) {
    if (corpo[campo] === undefined) continue;
    op[campo] = [true, 'sim', 'true', 'on', '1'].includes(corpo[campo]) ? 'sim' : 'nao';
  }
  if (/^#[0-9a-f]{6}$/i.test(corpo.legendaCor || '')) op.legendaCor = corpo.legendaCor;
  if (typeof corpo.titulo === 'string') op.titulo = corpo.titulo.slice(0, 120);
  if (typeof corpo.rodape === 'string') op.rodape = corpo.rodape.slice(0, 80);

  // Música da biblioteca (pelo id, nunca por caminho digitado)
  if (corpo.musicaId) {
    const m = db.buscar('musicas', corpo.musicaId);
    if (m) op.musica = path.join(config.paths.musicas, m.arquivo);
  }
  // Logo da marca (configurada em Configurações)
  if ([true, 'sim', 'true', 'on', '1'].includes(corpo.usarLogo) && settings.get('logoArquivo')) {
    const logo = path.join(config.paths.marca, path.basename(settings.get('logoArquivo')));
    if (fs.existsSync(logo)) op.logo = logo;
  }
  return op;
}
