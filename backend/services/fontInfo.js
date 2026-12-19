// ============================================================
// fontInfo.js — Descobre o NOME de uma fonte lendo o arquivo .ttf/.otf
// As legendas animadas (formato .ass) pedem o nome da família
// ("Arial", "DejaVu Sans"…), não o caminho do arquivo.
// O nome fica gravado dentro do arquivo, numa tabela chamada "name".
// ============================================================
import fs from 'fs';
import path from 'path';

const cache = new Map();

/**
 * Lê o nome da família de uma fonte.
 * @param {string} arquivo caminho do .ttf / .otf
 * @returns {string} ex.: "Arial" (ou um nome tirado do arquivo, se não conseguir ler)
 */
export function nomeDaFonte(arquivo) {
  if (cache.has(arquivo)) return cache.get(arquivo);
  let nome = null;
  try {
    const buf = fs.readFileSync(arquivo);
    const numTabelas = buf.readUInt16BE(4);
    // Procura a tabela "name" no índice de tabelas da fonte
    for (let i = 0; i < numTabelas; i++) {
      const reg = 12 + i * 16;
      if (buf.toString('ascii', reg, reg + 4) !== 'name') continue;
      const inicio = buf.readUInt32BE(reg + 8);
      const qtd = buf.readUInt16BE(inicio + 2);
      const textos = inicio + buf.readUInt16BE(inicio + 4);
      const achados = {};
      for (let j = 0; j < qtd; j++) {
        const r = inicio + 6 + j * 12;
        const plataforma = buf.readUInt16BE(r);
        const idioma = buf.readUInt16BE(r + 4);
        const id = buf.readUInt16BE(r + 6);
        if (id !== 1 && id !== 16) continue;                       // 1 = família, 16 = família "tipográfica"
        const tam = buf.readUInt16BE(r + 8);
        const pos = textos + buf.readUInt16BE(r + 10);
        const bruto = buf.subarray(pos, pos + tam);
        let texto;
        if (plataforma === 3 || plataforma === 0) {
          // Windows/Unicode: UTF-16 big-endian -> troca os bytes e lê como UTF-16LE
          const troca = Buffer.from(bruto);
          troca.swap16();
          texto = troca.toString('utf16le');
        } else texto = bruto.toString('latin1');
        // Prefere inglês (0x409) da plataforma Windows
        const prioridade = (plataforma === 3 && idioma === 0x409 ? 0 : plataforma === 3 ? 1 : 2) + (id === 1 ? 0 : 10);
        if (texto && (achados.p === undefined || prioridade < achados.p)) Object.assign(achados, { p: prioridade, texto });
      }
      nome = achados.texto?.trim() || null;
      break;
    }
  } catch {
    nome = null;
  }
  // Plano B: "DejaVuSans-Bold.ttf" -> "DejaVuSans"
  if (!nome) nome = path.basename(arquivo).replace(/\.(ttf|otf)$/i, '').replace(/[-_](bold|regular|black|bd).*$/i, '');
  cache.set(arquivo, nome);
  return nome;
}
