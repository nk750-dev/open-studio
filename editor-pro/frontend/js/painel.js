import { abrirInstagram } from './instagram.js';
import { abrirLimpeza } from './limpeza.js';
import { abrirTelaPasta } from './pasta.js';
// ============================================================
// painel.js — Tela do Painel: métricas, gráficos e as ferramentas do Open Studio
//   #/painel               → números e gráficos (padrão)
//   #/ferramenta/<rota>    → ferramenta do Open Studio aberta aqui dentro
// Os gráficos são SVG desenhados à mão (sem biblioteca): leves até no Chromebook.
// ============================================================

// ---------- MENU (mesmas ferramentas do Open Studio) ----------
const ICONES = {
  painel: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  metricas: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  paginas: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  minerar: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>',
  baixar: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  cortes: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 18M8 15.5L20 6"/>',
  roteiros: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  massa: '<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v11"/>',
  editor: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 9h20M7 5v4M12 5v4M17 5v4"/>',
  'estudio-ia': '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M8 14h.01M16 14h.01M9 18h6"/>',
  ideias: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  agendador: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  afiliados: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  tutoriais: '<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  inicio: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>',
  pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 11l5 3-5 3z"/>',
  limpeza: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
};
const MENU = [
  ['VISÃO GERAL', [['#/painel', 'Painel', 'painel'], ['#/ferramenta/metricas', 'Métricas por página', 'metricas'], ['#/ferramenta/paginas', 'Páginas', 'paginas']]],
  ['PRODUÇÃO', [['#/pasta', 'Pasta em lote', 'pasta'], ['#/limpeza', 'Limpeza & Versões 3D', 'limpeza'], ['#/instagram', 'Baixar do Instagram', 'instagram'], ['#/ferramenta/minerar', 'Minerar', 'minerar'], ['#/ferramenta/baixar', 'Baixar', 'baixar'], ['#/ferramenta/cortes', 'Cortes', 'cortes'], ['#/ferramenta/roteiros', 'Roteiros', 'roteiros'], ['#/ferramenta/massa', 'Em massa', 'massa'], ['#/ferramenta/editor', 'Editor automático', 'editor'], ['#/ferramenta/estudio-ia', 'Estúdio IA', 'estudio-ia'], ['#/ferramenta/ideias', 'Ideias com IA', 'ideias']]],
  ['PUBLICAÇÃO', [['#/ferramenta/agendador', 'Agendador', 'agendador'], ['#/ferramenta/calendario', 'Calendário', 'calendario'], ['#/ferramenta/historico', 'Histórico', 'historico']]],
  ['MONETIZAÇÃO', [['#/ferramenta/afiliados', 'Afiliados', 'afiliados']]],
  ['APRENDER', [['#/ferramenta/tutoriais', 'Tutoriais', 'tutoriais']]],
  ['SISTEMA', [['#/ferramenta/configuracoes', 'Configurações', 'configuracoes'], ['/', 'Página inicial', 'inicio']]],
];
const NOMES = Object.fromEntries(MENU.flatMap(([, itens]) => itens.map(([h, n]) => [h, n])));
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);

$('menu').innerHTML = MENU.map(([grupo, itens]) => `<div class="grupo">${grupo}</div>${itens.map(([h, n, i]) => `<a class="item" href="${h}">${svg(ICONES[i])}${n}</a>`).join('')}`).join('');
$('abrir-menu').onclick = () => $('lateral').classList.toggle('aberto');

// ---------- CORES (validadas para daltonismo no fundo #1b1e25) ----------
const SERIES = [
  { chave: 'instagram', nome: 'Instagram', cor: '#338ced' },
  { chave: 'youtube', nome: 'YouTube', cor: '#e76624' },
  { chave: 'tiktok', nome: 'TikTok', cor: '#00a888' },
  { chave: 'openstudio', nome: 'Open Studio', cor: '#d28e05' },
];
const fmtDia = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const dica = $('dica');
function mostrarDica(ev, html) {
  dica.innerHTML = html;
  dica.hidden = false;
  const x = Math.min(ev.clientX + 14, innerWidth - dica.offsetWidth - 8);
  const y = Math.max(8, ev.clientY - dica.offsetHeight - 12);
  dica.style.left = `${x}px`;
  dica.style.top = `${y}px`;
}
const esconderDica = () => { dica.hidden = true; };

// Escala "bonita" do eixo Y (0, 2, 4…; 0, 5, 10…)
function escalaY(max) {
  if (max <= 4) return { topo: 4, passo: 1 };
  const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((p) => max / p <= 4) || Math.ceil(max / 4);
  return { topo: Math.ceil(max / passo) * passo, passo };
}
function eixos(W, H, m, topo, passo, dias) {
  let s = '';
  for (let v = 0; v <= topo; v += passo) {
    const y = m.t + (H - m.t - m.b) * (1 - v / topo);
    s += `<line class="grade-y" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/><text class="eixo" x="${m.l - 8}" y="${y + 3.5}" text-anchor="end">${v}</text>`;
  }
  const larg = (W - m.l - m.r) / dias.length;
  dias.forEach((d, i) => { if (i % 2 === 1 || dias.length <= 7) s += `<text class="eixo" x="${m.l + larg * (i + 0.5)}" y="${H - 6}" text-anchor="middle">${fmtDia(d)}</text>`; });
  return s;
}
function tabela(cabecalho, linhas) {
  return `<details class="tabela"><summary>Ver tabela</summary><table><thead><tr>${cabecalho.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}

// ---------- Barras empilhadas por dia ----------
function barrasEmpilhadas(alvo, dias, series) {
  const W = 760, H = 240, m = { t: 10, r: 8, b: 24, l: 34 };
  const totais = dias.map((_, i) => series.reduce((t, s) => t + s.valores[i], 0));
  const { topo, passo } = escalaY(Math.max(...totais, 1));
  const larg = (W - m.l - m.r) / dias.length;
  const lb = Math.min(22, larg * 0.5);
  const y = (v) => (H - m.t - m.b) * (v / topo);
  let corpo = eixos(W, H, m, topo, passo, dias);
  dias.forEach((d, i) => {
    let base = H - m.b;
    const x = m.l + larg * i + (larg - lb) / 2;
    const ativos = series.filter((s) => s.valores[i] > 0);
    corpo += `<g class="coluna" data-i="${i}"><rect class="realce" x="${m.l + larg * i}" y="${m.t}" width="${larg}" height="${H - m.t - m.b}"/>`;
    ativos.forEach((s, k) => {
      const h = y(s.valores[i]);
      const topoSeg = k === ativos.length - 1;
      const hh = Math.max(1, h - (topoSeg ? 0 : 2)); // 2px de respiro entre os pedaços
      const yy = base - h;
      // Só o pedaço de cima tem cantos arredondados
      corpo += topoSeg
        ? `<rect x="${x}" y="${yy}" width="${lb}" height="${hh}" rx="${Math.min(lb / 2, hh / 2)}" fill="${s.cor}"/><rect x="${x}" y="${yy + hh / 2}" width="${lb}" height="${hh / 2}" fill="${s.cor}"/>`
        : `<rect x="${x}" y="${yy + 2}" width="${lb}" height="${hh}" rx="3" fill="${s.cor}"/>`;
      base -= h;
    });
    corpo += `<rect class="alvo" x="${m.l + larg * i}" y="${m.t}" width="${larg}" height="${H - m.t - m.b}"/></g>`;
  });
  const total = totais.reduce((a, b) => a + b, 0);
  alvo.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Posts publicados por dia nos últimos 14 dias, total ${total}">${corpo}</svg>${total ? '' : '<div class="vazio">Nenhum post publicado nos últimos 14 dias.<br>Exporte um vídeo e publique pela aba Postar do editor.</div>'}`
    + tabela(['Dia', ...series.map((s) => s.nome), 'Total'], dias.map((d, i) => [fmtDia(d), ...series.map((s) => s.valores[i]), totais[i]]));
  alvo.querySelectorAll('.coluna').forEach((g) => {
    const i = Number(g.dataset.i);
    g.addEventListener('pointermove', (ev) => mostrarDica(ev, `<b>${fmtDia(dias[i])}</b>${series.map((s) => `<div><span><i style="background:${s.cor}"></i>${s.nome}</span><span>${s.valores[i]}</span></div>`).join('')}<div><span>Total</span><span>${totais[i]}</span></div>`));
    g.addEventListener('pointerleave', esconderDica);
  });
}

// ---------- Linha com área (uma série) ----------
function linha(alvo, dias, valores, cor, rotulo, vazio) {
  const W = 380, H = 200, m = { t: 12, r: 10, b: 24, l: 30 };
  const { topo, passo } = escalaY(Math.max(...valores, 1));
  const larg = (W - m.l - m.r) / dias.length;
  const px = (i) => m.l + larg * (i + 0.5);
  const py = (v) => m.t + (H - m.t - m.b) * (1 - v / topo);
  const pts = valores.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`);
  const total = valores.reduce((a, b) => a + b, 0);
  let corpo = eixos(W, H, m, topo, passo, dias);
  // Curva suave passando pelos pontos (sem "bicos"), limitada para não passar abaixo de zero
  const P = valores.map((v, i) => [px(i), py(v)]);
  const base = H - m.b;
  let curva = `M${P[0][0]},${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const [x0, y0] = P[i - 1] || P[i], [x1, y1] = P[i], [x2, y2] = P[i + 1], [x3, y3] = P[i + 2] || P[i + 1];
    const c1 = [x1 + (x2 - x0) / 6, Math.min(base, y1 + (y2 - y0) / 6)], c2 = [x2 - (x3 - x1) / 6, Math.min(base, y2 - (y3 - y1) / 6)];
    curva += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  const idGrad = `g${Math.random().toString(36).slice(2, 7)}`;
  corpo += `<defs><linearGradient id="${idGrad}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".35"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>`;
  corpo += `<path d="${curva} L${px(valores.length - 1)},${base} L${px(0)},${base} Z" fill="url(#${idGrad})"/>`;
  corpo += `<path d="${curva}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linecap="round"/>`;
  const iMax = valores.indexOf(Math.max(...valores));
  if (total) corpo += `<circle cx="${px(iMax)}" cy="${py(valores[iMax])}" r="4.5" fill="${cor}" stroke="#1b1e25" stroke-width="2"/><text class="rotulo-barra" x="${px(iMax)}" y="${py(valores[iMax]) - 10}" text-anchor="middle">${valores[iMax]}</text>`;
  corpo += `<line id="mira" stroke="#7d8494" stroke-dasharray="3 3" y1="${m.t}" y2="${H - m.b}" opacity="0"/><circle id="ponto" r="4.5" fill="${cor}" stroke="#1b1e25" stroke-width="2" opacity="0"/>`;
  corpo += `<rect class="alvo" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/>`;
  alvo.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rotulo)}: total ${total} em 14 dias">${corpo}</svg>${total ? '' : `<div class="vazio">${vazio}</div>`}`
    + tabela(['Dia', rotulo], dias.map((d, i) => [fmtDia(d), valores[i]]));
  const s = alvo.querySelector('svg');
  const mira = s.querySelector('#mira');
  const ponto = s.querySelector('#ponto');
  const area = s.querySelector('.alvo');
  area.addEventListener('pointermove', (ev) => {
    const r = s.getBoundingClientRect();
    const xv = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(dias.length - 1, Math.floor((xv - m.l) / larg)));
    mira.setAttribute('x1', px(i)); mira.setAttribute('x2', px(i)); mira.setAttribute('opacity', 1);
    ponto.setAttribute('cx', px(i)); ponto.setAttribute('cy', py(valores[i])); ponto.setAttribute('opacity', 1);
    mostrarDica(ev, `<b>${fmtDia(dias[i])}</b><div><span><i style="background:${cor}"></i>${esc(rotulo)}</span><span>${valores[i]}</span></div>`);
  });
  area.addEventListener('pointerleave', () => { mira.setAttribute('opacity', 0); ponto.setAttribute('opacity', 0); esconderDica(); });
}

// ---------- Rosca (posts por rede) ----------
function rosca(alvo, itens) {
  const total = itens.reduce((t, i) => t + i.valor, 0);
  const R = 70, esp = 16, C = 2 * Math.PI * R, folga = total ? 4 : 0; // 4px de respiro entre as fatias
  let ang = 0, fatias = '';
  for (const it of itens) {
    if (!it.valor) continue;
    const comp = (it.valor / total) * C;
    fatias += `<circle class="fatia" cx="85" cy="85" r="${R}" fill="none" stroke="${it.cor}" stroke-width="${esp}" stroke-linecap="round"
      stroke-dasharray="${Math.max(0.1, comp - folga - esp * (itens.filter((x) => x.valor).length > 1 ? 1 : 0))} ${C}" stroke-dashoffset="${-ang - esp / 2}" transform="rotate(-90 85 85)"
      data-nome="${esc(it.nome)}" data-valor="${it.valor}" data-cor="${it.cor}"/>`;
    ang += comp;
  }
  alvo.innerHTML = `<div class="rosca"><svg viewBox="0 0 170 170" role="img" aria-label="Posts por rede, total ${total}">
      <circle cx="85" cy="85" r="${R}" fill="none" stroke="#262a34" stroke-width="${esp}"/>${fatias}
      <text class="centro-num" x="85" y="88" text-anchor="middle">${total}</text><text class="centro-txt" x="85" y="106" text-anchor="middle">POSTS</text></svg>
    <ul>${itens.map((it) => `<li><span><i style="background:${it.cor}"></i>${esc(it.nome)}</span><b>${it.valor}${total ? ` · ${Math.round((it.valor / total) * 100)}%` : ''}</b></li>`).join('')}</ul></div>`;
  alvo.querySelectorAll('.fatia').forEach((f) => {
    f.addEventListener('pointermove', (ev) => mostrarDica(ev, `<div><span><i style="background:${f.dataset.cor}"></i>${f.dataset.nome}</span><span>${f.dataset.valor}</span></div>`));
    f.addEventListener('pointerleave', esconderDica);
  });
}

// ---------- Movimento: números contando e luz seguindo o mouse ----------
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
function contar() {
  document.querySelectorAll('.kpi b').forEach((b) => {
    const fim = Number(b.textContent);
    if (!Number.isFinite(fim) || fim === 0 || semMovimento) return;
    const t0 = performance.now(), dur = 900;
    const passo = (t) => { const p = Math.min(1, (t - t0) / dur); b.textContent = Math.round(fim * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  });
}
document.addEventListener('pointermove', (ev) => {
  const c = ev.target.closest?.('.cartao');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${ev.clientX - r.left}px`);
  c.style.setProperty('--my', `${ev.clientY - r.top}px`);
});
// Depois que o SVG entra na página: linhas se desenham, barras crescem
function animarGraficos() {
  if (semMovimento) return;
  document.querySelectorAll('.grafico path[stroke-width="2.5"]').forEach((p) => { p.style.setProperty('--comp', p.getTotalLength()); p.classList.add('desenhar'); });
  document.querySelectorAll('#g-posts .coluna rect:not(.realce):not(.alvo)').forEach((r, i) => { r.classList.add('crescer'); r.style.animationDelay = `${0.25 + Math.floor(i / 3) * 0.03}s`; });
}

// ---------- Painel ----------
const quando = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); };
async function carregarPainel() {
  const h = new Date().getHours();
  $('saudacao').textContent = h < 5 ? 'Boa noite.' : h < 12 ? 'Bom dia.' : h < 18 ? 'Boa tarde.' : 'Boa noite.';
  let d;
  try { d = await (await fetch('/api/painel')).json(); } catch { $('frase').textContent = 'Não consegui carregar os números. O servidor está ligado?'; return; }
  const k = d.kpis;
  $('frase').textContent = k.publicados14
    ? `${k.publicados14} ${k.publicados14 === 1 ? 'post saiu' : 'posts saíram'} nos últimos 14 dias. ${k.agendados ? `${k.agendados} na fila.` : 'Bora agendar os próximos?'}`
    : k.prontos ? `Você tem ${k.prontos} ${k.prontos === 1 ? 'vídeo pronto' : 'vídeos prontos'}. Que tal publicar?` : 'Nada publicado ainda. Que tal começar o primeiro vídeo?';
  // Cada caixa é um atalho para onde aquele número "mora"
  const tile = (valor, rotulo, extra = '', href = '#', dica = '') => `<a class="kpi" href="${href}" title="${dica}"><b>${valor ?? '—'}</b><span>${rotulo}</span>${extra ? `<small>${extra}</small>` : ''}<em class="ir" aria-hidden="true">${dica} →</em></a>`;
  $('kpis').innerHTML = [
    tile(k.projetos, 'Projetos', '', '/editor#projetos', 'Abrir projetos'),
    tile(k.prontos, 'Vídeos prontos', '', '/editor#postar', 'Ver e publicar'),
    tile(k.agendados, 'Na fila', '', '#/ferramenta/agendador', 'Ver agenda'),
    tile(k.publicados, 'Publicados', k.erros ? `${k.erros} com erro` : '', '#/ferramenta/historico', 'Ver histórico'),
    tile(k.contas, 'Contas conectadas', '', '/editor#config', k.contas ? 'Gerenciar' : 'Conectar'),
    tile(k.cliques, 'Cliques afiliados', k.cliques === null ? 'Open Studio desligado' : '', '#/ferramenta/afiliados', 'Ver links'),
  ].join('');
  contar();

  const series = SERIES.map((s) => ({ ...s, valores: d.series.postsPorDia[s.chave] || d.dias.map(() => 0) }));
  $('legenda-posts').innerHTML = series.map((s) => `<span><i style="background:${s.cor}"></i>${s.nome}</span>`).join('');
  barrasEmpilhadas($('g-posts'), d.dias, series);
  rosca($('g-redes'), SERIES.slice(0, 3).map((s) => ({ nome: s.nome, cor: s.cor, valor: d.porRede[s.chave] || 0 })).concat(
    [{ nome: 'Outras', cor: '#9887ef', valor: (d.porRede.facebook || 0) + (d.porRede.kwai || 0) + (d.porRede.outras || 0) }]));
  linha($('g-export'), d.dias, d.series.exportPorDia, '#338ced', 'Vídeos exportados', 'Nenhum vídeo exportado ainda.<br><a href="/editor" style="color:#ff4a1c">Abrir o editor</a>');
  if (d.series.cliquesPorDia) linha($('g-cliques'), d.dias, d.series.cliquesPorDia, '#00a888', 'Cliques', 'Nenhum clique nos últimos 14 dias.');
  else $('g-cliques').innerHTML = '<p class="sub">Ligue o Open Studio para ver os cliques dos seus links de afiliado: <code>npm run tudo</code></p>';

  const REDE = { instagram: 'IG', youtube: 'YT', tiktok: 'TT', facebook: 'FB', kwai: 'KW' };
  $('l-contas').innerHTML = d.contas.length
    ? d.contas.map((c) => `<li><span><span class="selo-rede">${REDE[c.rede] || c.rede}</span>${esc(c.nome)}</span><span class="quando">${c.expiraEm && c.expiraEm < Date.now() + 7 * 864e5 ? 'renovar logo' : 'ativa'}</span></li>`).join('')
    : '<li class="vazio">Nenhuma conta conectada.&nbsp;<a href="/editor#config">Conectar no editor</a></li>';
  $('l-proximos').innerHTML = d.proximos.length
    ? d.proximos.map((p) => `<li><span>${(p.redes || []).map((r) => `<span class="selo-rede">${REDE[r] || r}</span>`).join('')}${esc(p.titulo)}<br><span class="origem">${esc(p.origem)}</span></span><span class="quando">${quando(p.quando)}</span></li>`).join('')
    : '<li class="vazio">Nenhum post agendado.&nbsp;<a href="/editor">Agendar pelo editor</a></li>';
  $('l-atividade').innerHTML = d.atividade.length
    ? d.atividade.map((a) => `<li><span>${esc(a.texto)}<br><span class="origem">${esc(a.origem)}</span></span><span class="quando">${quando(a.quando)}</span></li>`).join('')
    : '<li class="vazio">Sem atividade ainda.</li>';
  const aviso = $('aviso-os');
  aviso.hidden = d.openStudio.online;
  aviso.innerHTML = `O Open Studio (minerar, cortes, agendador, afiliados) está desligado, então os números dele não aparecem. Ligue tudo junto com <code>cd ~/open-studio && npm run tudo</code>.`;
  animarGraficos();
  window.__painel = d; // útil para testes
}

// ---------- Rotas ----------
let urlOpenStudio = 'http://localhost:3000';
async function abrir() {
  const hash = location.hash || '#/painel';
  document.querySelectorAll('.item').forEach((a) => a.classList.toggle('ativo', a.getAttribute('href') === hash));
  $('lateral').classList.remove('aberto');
  const ferramenta = hash.match(/^#\/ferramenta\/([\w-]+)/)?.[1];
  const limpeza = hash.startsWith('#/limpeza');
  const insta = hash.startsWith('#/instagram');
  $('tela-limpeza').hidden = !limpeza;
  $('tela-instagram').hidden = !insta;
  const pasta = hash.startsWith('#/pasta');
  $('tela-pasta').hidden = !pasta;
  if (pasta) { $('tela-painel').hidden = true; $('tela-ferramenta').hidden = true; document.title = 'Pasta em lote · Editor PRO'; return abrirTelaPasta($('tela-pasta')); }
  if (insta) { $('tela-painel').hidden = true; $('tela-ferramenta').hidden = true; document.title = 'Baixar do Instagram · Editor PRO'; return abrirInstagram($('tela-instagram')); }
  if (limpeza) { $('tela-painel').hidden = true; $('tela-ferramenta').hidden = true; document.title = 'Limpeza & Versões 3D · Editor PRO'; return abrirLimpeza($('tela-limpeza')); }
  $('tela-painel').hidden = Boolean(ferramenta);
  $('tela-ferramenta').hidden = !ferramenta;
  if (!ferramenta) return carregarPainel();
  $('nome-ferramenta').textContent = NOMES[hash] || ferramenta;
  document.title = `${NOMES[hash] || ferramenta} · Editor PRO`;
  const destino = `${urlOpenStudio}/?embutido=1#/${ferramenta}`;
  $('nova-aba').href = `${urlOpenStudio}/#/${ferramenta}`;
  // Confere se o Open Studio está ligado antes de abrir (senão mostra como ligar)
  let ligado = false;
  try { ligado = (await (await fetch('/api/painel')).json()).openStudio.online; } catch { /* segue desligado */ }
  $('quadro').hidden = !ligado;
  $('desligado').hidden = ligado;
  if (ligado && $('quadro').getAttribute('src') !== destino) $('quadro').src = destino;
}
fetch('/api/painel').then((r) => r.json()).then((d) => { urlOpenStudio = d.openStudio.url; }).catch(() => {}).finally(() => { addEventListener('hashchange', abrir); abrir(); });
