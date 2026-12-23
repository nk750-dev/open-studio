// ============================================================
// servicos/projetos.js — Salva e abre projetos (um arquivo .json por projeto)
// O projeto é só a "receita" da edição: os vídeos originais nunca são alterados.
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { normalizarProjeto } from '../../shared/modelo.js';
import { todas } from './midias.js';

const pasta = config.pastas.projetos;
const arquivo = (id) => path.join(pasta, `${String(id).replace(/[^\w-]/g, '')}.json`);

export function listarProjetos() {
  return fs.readdirSync(pasta).filter((f) => f.endsWith('.json')).map((f) => {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8'));
      return { id: p.id, nome: p.nome, formato: p.formato, atualizadoEm: p.atualizadoEm || 0 };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}

export function abrirProjeto(id) {
  try {
    return normalizarProjeto(JSON.parse(fs.readFileSync(arquivo(id), 'utf8')), todas());
  } catch { return null; }
}

export function salvarProjeto(bruto) {
  // Salva SEM descartar clipes de mídias apagadas (assim nada some sem aviso)
  const p = { ...normalizarProjeto(bruto), atualizadoEm: Date.now() };
  fs.writeFileSync(arquivo(p.id) + '.tmp', JSON.stringify(p));
  fs.renameSync(arquivo(p.id) + '.tmp', arquivo(p.id));
  return p;
}

export function apagarProjeto(id) {
  fs.rmSync(arquivo(id), { force: true });
}
