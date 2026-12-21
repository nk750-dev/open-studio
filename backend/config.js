// ============================================================
// config.js — Central de configurações do sistema
// Tudo que pode mudar (porta, pastas, chaves) fica aqui,
// assim o resto do código nunca precisa ser alterado.
// ============================================================
import 'dotenv/config';                 // Lê o arquivo .env e coloca os valores em process.env
import path from 'path';                // Módulo do Node para montar caminhos de pastas
import fs from 'fs';                    // Módulo do Node para mexer com arquivos
import { fileURLToPath } from 'url';    // Converte a URL do arquivo atual em caminho normal

// Descobre a pasta raiz do projeto (uma pasta acima de /backend)
const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');

// Procura uma fonte que exista no computador (Windows, Linux ou Mac)
function acharFonte() {
  const candidatas = [
    process.env.FONT_FILE,                                        // a que você escolheu no .env
    'C:/Windows/Fonts/arialbd.ttf',                               // Windows (Arial negrito)
    'C:/Windows/Fonts/arial.ttf',                                 // Windows (Arial)
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',       // Linux
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',          // Mac
  ];
  // Retorna a primeira que realmente existe no disco
  return candidatas.find((f) => f && fs.existsSync(f)) || null;
}

export { acharFonte };

export const config = {
  port: Number(process.env.PORT) || 3000,                  // Porta do servidor
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',       // Chave da IA (opcional)
  webhookUrl: process.env.WEBHOOK_URL || '',               // Webhook de publicação (opcional)
  fontFile: acharFonte(),                                  // Fonte para escrever no vídeo
  paths: {
    raiz,
    frontend: path.join(raiz, 'frontend'),                 // Arquivos do painel
    uploads: path.join(raiz, 'storage', 'uploads'),        // Vídeos originais enviados
    editados: path.join(raiz, 'storage', 'editados'),      // Vídeos já editados
    prontos: path.join(raiz, 'storage', 'prontos'),        // Vídeos "publicados" (modo manual)
    midias: path.join(raiz, 'storage', 'midias'),          // Vídeos baixados (matéria-prima dos cortes)
    musicas: path.join(raiz, 'storage', 'musicas'),        // Músicas de fundo (biblioteca de áudio)
    marca: path.join(raiz, 'storage', 'marca'),            // Logo da marca (marca d'água)
    modelos: path.join(raiz, 'storage', 'modelos'),        // Modelos de IA locais (ex.: voz do Kokoro)
    banco: path.join(raiz, 'database', 'db.json'),         // Nosso banco de dados (arquivo JSON)
  },
};

// Garante que todas as pastas existam (cria se faltar)
for (const p of [config.paths.musicas, config.paths.marca, config.paths.modelos, config.paths.midias, config.paths.uploads, config.paths.editados, config.paths.prontos, path.dirname(config.paths.banco)]) {
  fs.mkdirSync(p, { recursive: true });
}
