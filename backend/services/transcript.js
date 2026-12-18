// ============================================================
// transcript.js — Transforma legendas em "falas com horário"
// Resultado: [{ inicio: 12.3, fim: 15.8, texto: "olha só isso" }, ...]
// Também detecta pausas no áudio (para vídeos sem legenda).
// ============================================================
import fs from 'fs';
import { rodar } from './exec.js';

// "00:01:02.500" -> 62.5 segundos
function paraSegundos(t) {
  const partes = t.trim().replace(',', '.').split(':').map(Number);
  return partes.reduce((total, p) => total * 60 + p, 0);
}

/**
 * Lê um arquivo .vtt (legenda do YouTube/TikTok) e devolve as falas.
 * As legendas automáticas do YouTube repetem linhas ("efeito rolagem"),
 * então removemos as repetições.
 */
export function lerVTT(arquivo) {
  const texto = fs.readFileSync(arquivo, 'utf8');
  const blocos = texto.split(/\r?\n\r?\n/);
  const falas = [];
  let ultima = '';

  for (const bloco of blocos) {
    const linhas = bloco.split(/\r?\n/);
    const iTempo = linhas.findIndex((l) => l.includes('-->'));
    if (iTempo === -1) continue;
    const [ini, fim] = linhas[iTempo].split('-->').map((p) => paraSegundos(p.trim().split(' ')[0]));
    // Limpa marcações como <00:00:01.000> e <c>
    const conteudo = linhas
      .slice(iTempo + 1)
      .map((l) => l.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())
      .filter(Boolean);

    for (const linha of conteudo) {
      if (linha === ultima) continue;          // repetição da rolagem
      falas.push({ inicio: ini, fim, texto: linha });
      ultima = linha;
    }
  }

  // Junta falas que ficaram com o mesmo horário e corrige fins sobrepostos
  for (let i = 0; i < falas.length - 1; i++) {
    if (falas[i].fim > falas[i + 1].inicio) falas[i].fim = Math.max(falas[i].inicio + 0.3, falas[i + 1].inicio);
  }
  return falas.filter((f) => f.fim > f.inicio);
}

/**
 * Vídeo sem legenda: encontra as pausas no áudio.
 * Devolve os segundos em que cada pausa termina (bons pontos de corte).
 */
export async function pausasDoAudio(arquivo) {
  let saida = '';
  try {
    await rodar('ffmpeg', ['-hide_banner', '-i', arquivo, '-af', 'silencedetect=noise=-32dB:d=0.45', '-f', 'null', '-'], {
      onLinha: (l) => (saida += l + '\n'),
    });
  } catch {
    return []; // vídeo sem áudio
  }
  return [...saida.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
}

// Texto das falas entre dois horários (para títulos e para a IA)
export function textoEntre(falas, inicio, fim) {
  return falas
    .filter((f) => f.inicio >= inicio - 0.5 && f.fim <= fim + 0.5)
    .map((f) => f.texto)
    .join(' ');
}
