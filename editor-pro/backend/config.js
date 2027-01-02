// ============================================================
// backend/config.js — Endereços de pastas e opções do servidor
// Tudo que muda de um computador para outro fica no arquivo .env
// ============================================================
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Pasta raiz do editor (onde fica o package.json)
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(RAIZ, '.env') });

// STORAGE_DIR permite guardar os arquivos em outro lugar (ex.: um HD externo)
const STORAGE = path.resolve(RAIZ, process.env.STORAGE_DIR || 'storage');

export const config = {
  raiz: RAIZ,
  porta: Number(process.env.PORT) || 3001,
  // 127.0.0.1 = só o seu computador acessa. Use 0.0.0.0 apenas se souber o que está fazendo.
  host: process.env.HOST || '127.0.0.1',
  ffmpeg: process.env.FFMPEG_PATH || 'ffmpeg',
  ffprobe: process.env.FFPROBE_PATH || 'ffprobe',
  // ExifTool (opcional, recomendado): segundo motor de limpeza de metadados, mais completo
  exiftool: process.env.EXIFTOOL_PATH || 'exiftool',
  pastas: {
    storage: STORAGE,
    midias: path.join(STORAGE, 'midias'),
    projetos: path.join(STORAGE, 'projetos'),
    exportacoes: path.join(STORAGE, 'exportacoes'),
    temp: path.join(STORAGE, 'temp'),
    pastas: path.join(STORAGE, 'pastas'),
  },
  // Tamanho máximo de cada arquivo enviado (em MB)
  uploadMaxMB: Number(process.env.UPLOAD_MAX_MB) || 2048,
};

// Garante que as pastas existem (na primeira vez que o editor abre)
for (const p of Object.values(config.pastas)) fs.mkdirSync(p, { recursive: true });
