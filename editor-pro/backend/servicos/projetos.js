// ============================================================
// servicos/projetos.js — Salva e abre projetos (no banco SQLite: tabela "projetos")
// O projeto é só a "receita" da edição: os vídeos originais nunca são alterados.
// ============================================================
import { normalizarProjeto } from '../../shared/modelo.js';
import { todas } from './midias.js';
import { listarProjetosBrutos, buscarProjetoBruto, gravarProjeto, apagarProjetoBruto } from './banco.js';

const idLimpo = (id) => String(id).replace(/[^\w-]/g, '');

export function listarProjetos() {
  return listarProjetosBrutos().map((p) => ({ id: p.id, nome: p.nome, formato: p.formato, atualizadoEm: p.atualizadoEm || 0 }))
    .sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}

export function abrirProjeto(id) {
  const p = buscarProjetoBruto(idLimpo(id));
  return p ? normalizarProjeto(p, todas()) : null;
}

export function salvarProjeto(bruto) {
  // Salva SEM descartar clipes de mídias apagadas (assim nada some sem aviso)
  const p = { ...normalizarProjeto(bruto), atualizadoEm: Date.now() };
  p.id = idLimpo(p.id);
  gravarProjeto(p);
  return p;
}

export function apagarProjeto(id) {
  apagarProjetoBruto(idLimpo(id));
}
