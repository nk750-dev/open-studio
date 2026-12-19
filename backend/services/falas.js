// ============================================================
// falas.js — Um lugar só para pegar "o que é falado" num vídeo
// Ordem de qualidade:
//  1) transcrição automática (Whisper) → horário de CADA palavra
//  2) legenda baixada junto com o vídeo (.vtt) → horário por frase
//  3) nada (vídeo sem fala/legenda)
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { lerVTT } from './transcript.js';

// Caminho do arquivo de transcrição de uma mídia
export const arquivoTranscricao = (midia) => path.join(config.paths.midias, `${midia.id}.transcricao.json`);

/**
 * @param {object} midia item da tabela "midias"
 * @returns {{ falas: Array, tipo: 'transcricao'|'legenda'|null }}
 */
export function carregarFalas(midia) {
  if (!midia) return { falas: [], tipo: null };
  if (midia.transcricao) {
    const arq = path.join(config.paths.midias, midia.transcricao);
    if (fs.existsSync(arq)) {
      try {
        return { falas: JSON.parse(fs.readFileSync(arq, 'utf8')).falas || [], tipo: 'transcricao' };
      } catch { /* arquivo corrompido: tenta a legenda */ }
    }
  }
  if (midia.legenda) {
    const arq = path.join(config.paths.midias, midia.legenda);
    if (fs.existsSync(arq)) return { falas: lerVTT(arq), tipo: 'legenda' };
  }
  return { falas: [], tipo: null };
}
