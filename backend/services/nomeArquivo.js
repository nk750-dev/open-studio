// ============================================================
// nomeArquivo.js — Corrige acentos no nome de arquivos enviados
// O multer (busboy) entrega o nome como latin1: "BILHÃO" chega como "BILHÃ\x83O".
// Como o título do vídeo vem do nome do arquivo, isso quebraria todo acento.
// ============================================================

/**
 * Reinterpreta o nome (lido como latin1) como UTF-8.
 * Se não for UTF-8 válido, devolve o nome original sem mexer.
 * @param {string} nome
 * @returns {string}
 */
export function corrigirNome(nome = '') {
  try {
    const utf8 = Buffer.from(nome, 'latin1').toString('utf8');
    return utf8.includes('\uFFFD') ? nome : utf8;
  } catch {
    return nome;
  }
}

/**
 * Envolve o fileFilter do multer: corrige o nome ANTES de qualquer uso
 * (o multer chama o fileFilter antes de salvar o arquivo).
 */
export const comNomeCorrigido = (filtro) => (req, file, cb) => {
  file.originalname = corrigirNome(file.originalname);
  return filtro(req, file, cb);
};
