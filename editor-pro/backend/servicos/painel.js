// ============================================================
// servicos/painel.js — Números do Painel (a tela depois da página inicial)
// Junta os dados do Editor PRO (projetos, vídeos prontos, posts, contas) com os do
// Open Studio (páginas, vídeos brutos, posts e cliques de afiliados), se ele estiver ligado.
// ============================================================
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { listarProjetos } from './projetos.js';
import { listarPosts } from './publicacao.js';
import { resumo as resumoContas } from './contas.js';

export const OPEN_STUDIO_URL = (process.env.OPEN_STUDIO_URL || 'http://localhost:3000').replace(/\/$/, '');
const DIAS = 14;
const REDES = ['instagram', 'youtube', 'tiktok'];

// "2026-12-27" no fuso do computador (o gráfico conta por dia local)
const diaLocal = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ultimosDias = () => [...Array(DIAS)].map((_, i) => diaLocal(Date.now() - (DIAS - 1 - i) * 864e5));

async function buscarOpenStudio() {
  const pedir = async (rota) => (await fetch(`${OPEN_STUDIO_URL}${rota}`, { signal: AbortSignal.timeout(1500) })).json();
  try {
    const [dash, met] = await Promise.all([pedir('/api/dashboard'), pedir('/api/metricas')]);
    return { online: true, url: OPEN_STUDIO_URL, dash, met };
  } catch {
    return { online: false, url: OPEN_STUDIO_URL };
  }
}

export async function dadosDoPainel() {
  const dias = ultimosDias();
  const indice = Object.fromEntries(dias.map((d, i) => [d, i]));

  // ---------- Vídeos prontos (exportados) ----------
  const pastaExp = config.pastas.exportacoes;
  const exportados = fs.existsSync(pastaExp) ? fs.readdirSync(pastaExp).filter((f) => f.endsWith('.mp4')).map((f) => fs.statSync(path.join(pastaExp, f))) : [];
  const exportPorDia = dias.map(() => 0);
  for (const st of exportados) { const i = indice[diaLocal(st.mtimeMs)]; if (i !== undefined) exportPorDia[i]++; }

  // ---------- Posts (Editor PRO) ----------
  const posts = listarPosts();
  const porDia = Object.fromEntries([...REDES, 'openstudio'].map((r) => [r, dias.map(() => 0)]));
  const porRede = { instagram: 0, youtube: 0, tiktok: 0, facebook: 0, kwai: 0 };
  for (const p of posts) {
    if (p.modo === 'direto') {
      for (const r of Object.values(p.resultados || {})) {
        if (!r.ok) continue;
        porRede[r.rede] = (porRede[r.rede] || 0) + 1;
        const i = indice[diaLocal(r.em || p.publicadoEm || p.quando)];
        if (i !== undefined && porDia[r.rede]) porDia[r.rede][i]++;
      }
    } else if (p.estado === 'publicado') {
      for (const rede of p.plataformas) {
        porRede[rede] = (porRede[rede] || 0) + 1;
        const i = indice[diaLocal(p.publicadoEm || p.quando)];
        if (i !== undefined && porDia[rede]) porDia[rede][i]++;
      }
    }
  }
  const estados = posts.reduce((m, p) => ((m[p.estado] = (m[p.estado] || 0) + 1), m), {});
  const agora = Date.now();
  const proximos = posts.filter((p) => p.estado === 'agendado' && new Date(p.quando).getTime() >= agora)
    .slice(0, 6).map((p) => ({ quando: p.quando, titulo: p.titulo || p.legenda.split('\n')[0] || p.video, redes: p.plataformas, origem: 'Editor PRO' }));
  const atividade = posts.slice(-10).reverse().map((p) => ({ quando: p.publicadoEm || p.criadoEm, texto: `${p.titulo || p.legenda.split('\n')[0] || p.video} · ${p.resultado || p.estado}`, origem: 'Editor PRO' }));

  // ---------- Contas ----------
  const contas = resumoContas();
  const listaContas = Object.entries(contas).flatMap(([rede, c]) => c.contas.map((x) => ({ rede, nome: x.nome, expiraEm: x.expiraEm })));

  // ---------- Open Studio ----------
  const os = await buscarOpenStudio();
  let cliquesPorDia = null;
  if (os.online) {
    const mapa = Object.fromEntries((os.met?.dias || []).map((d) => [d.dia, d]));
    // O Open Studio conta por dia em ISO (AAAA-MM-DD); alinhamos com os nossos 14 dias
    porDia.openstudio = dias.map((d) => Number(mapa[d]?.posts) || 0);
    cliquesPorDia = dias.map((d) => Number(mapa[d]?.cliques) || 0);
    // Posts do Open Studio por rede (nome da rede em minúsculas; o que não for IG/YT/TT entra em "outras")
    for (const pg of os.met?.paginas || []) {
      const rede = String(pg.rede || '').toLowerCase();
      const chave = porRede[rede] !== undefined ? rede : 'outras';
      porRede[chave] = (porRede[chave] || 0) + (Number(pg.posts) || 0);
    }
    // Se o Open Studio contou mais publicados do que as páginas somam, a diferença também entra em "outras"
    const somaPaginas = (os.met?.paginas || []).reduce((t, pg) => t + (Number(pg.posts) || 0), 0);
    const totalOS = Math.max(Number(os.met?.totais?.posts) || 0, Number(os.dash?.publicados) || 0);
    if (totalOS > somaPaginas) porRede.outras = (porRede.outras || 0) + totalOS - somaPaginas;
    for (const a of os.dash?.proximos || []) proximos.push({ quando: a.dataHora, titulo: a.video || 'Post agendado', redes: [a.rede].filter(Boolean), origem: `Open Studio · ${a.pagina || ''}`.trim() });
    for (const l of os.dash?.logs || []) atividade.push({ quando: l.quando || l.criadoEm, texto: l.mensagem || l.texto || '', origem: 'Open Studio' });
  }
  proximos.sort((a, b) => String(a.quando).localeCompare(String(b.quando)));
  atividade.sort((a, b) => String(b.quando).localeCompare(String(a.quando)));

  const publicadosEditor = REDES.reduce((t, r) => t + porDia[r].reduce((a, b) => a + b, 0), 0);
  return {
    dias,
    kpis: {
      projetos: listarProjetos().length,
      prontos: exportados.length,
      agendados: (estados.agendado || 0) + (os.online ? Number(os.dash?.agendados) || 0 : 0),
      publicados: Object.values(porRede).reduce((a, b) => a + b, 0),
      erros: (estados.erro || 0) + (os.online ? Number(os.dash?.erros) || 0 : 0),
      contas: listaContas.length,
      paginas: os.online ? Number(os.dash?.paginas) || 0 : null,
      brutos: os.online ? Number(os.dash?.midias) || 0 : null,
      cliques: os.online ? Number(os.dash?.cliques) || 0 : null,
      publicados14: publicadosEditor + porDia.openstudio.reduce((a, b) => a + b, 0),
    },
    series: { postsPorDia: porDia, exportPorDia, cliquesPorDia },
    porRede,
    proximos: proximos.slice(0, 6),
    atividade: atividade.filter((a) => a.texto).slice(0, 10),
    contas: listaContas,
    openStudio: { online: os.online, url: os.url },
  };
}
