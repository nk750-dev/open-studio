// ============================================================
// main.js — Menu + navegação entre páginas + paleta de comandos
// Cada página fica em js/pages/<nome>.js. A rota vem do endereço:
//   http://localhost:3000/#/cortes?id=123  -> pages/cortes.js
// ============================================================
import { icone, esc, esqueleto, arquivosEmPortugues } from './ui.js';
import { mostrarErro } from './api.js';

// Estrutura do menu (grupos e páginas)
const MENU = [
  { grupo: 'Visão geral', itens: [['dashboard', 'Dashboard'], ['paginas', 'Páginas'], ['metricas', 'Métricas']] },
  { grupo: 'Produção', itens: [['minerar', 'Minerar'], ['baixar', 'Baixar'], ['cortes', 'Cortes'], ['roteiros', 'Roteiros'], ['massa', 'Em massa'], ['editor', 'Editor'], ['estudio-ia', 'Estúdio IA'], ['ideias', 'Ideias com IA']] },
  { grupo: 'Publicação', itens: [['agendador', 'Agendador'], ['calendario', 'Calendário'], ['historico', 'Histórico']] },
  { grupo: 'Monetização', itens: [['afiliados', 'Afiliados']] },
  { grupo: 'Aprender', itens: [['tutoriais', 'Tutoriais']] },
];
const ROTAS = new Set([...MENU.flatMap((g) => g.itens.map(([r]) => r)), 'configuracoes']);

// Ações rápidas da paleta (além das páginas)
const ACOES = [
  ['#/cortes', 'Novo corte a partir de um link', 'cortes'],
  ['#/roteiros', 'Criar roteiro com um molde testado', 'roteiros'],
  ['#/roteiros?aba=extrair', 'Extrair o molde de um vídeo de referência', 'roteiros'],
  ['#/roteiros?aba=banco', 'Banco de moldes (estruturas e ganchos)', 'roteiros'],
  ['#/minerar?aba=perfis', 'Achar posts que furaram a bolha', 'minerar'],
  ['#/massa', 'Editar ou cortar vários vídeos de uma vez', 'massa'],
  ['#/massa?aba=montagem', 'Montagem com transições (juntar vídeos)', 'filme'],
  ['#/baixar', 'Enviar vídeo do computador', 'enviar'],
  ['#/editor', 'Editar vídeo com legendas animadas', 'editor'],
  ['#/estudio-ia?f=ganchos', 'Gerar ganchos virais', 'brilho'],
  ['#/estudio-ia?f=legenda', 'Criar legenda e hashtags', 'legenda'],
  ['#/estudio-ia?f=analisar', 'Analisar roteiro (nota de viralização)', 'metricas'],
  ['#/estudio-ia?f=plano', 'Plano de 7 dias de posts', 'calendario'],
  ['#/agendador', 'Agendar um post', 'agendador'],
  ['#/configuracoes', 'Configurar chaves de IA e transcrição', 'configuracoes'],
];

// ---------- MENU ----------
const sidebar = document.getElementById('sidebar');
document.getElementById('menu').innerHTML = MENU.map(
  (g) => `
  <div class="grupo-menu">
    <span>${g.grupo}</span>
    ${g.itens.map(([rota, nome]) => `<a class="menu-item" href="#/${rota}" data-rota="${rota}">${icone(rota)}${nome}</a>`).join('')}
  </div>`
).join('');
document.querySelector('.rodape-menu').innerHTML = `${icone('configuracoes')}Configurações`;
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
document.getElementById('abrir-paleta').innerHTML = `${icone('busca')}Buscar ou ir para…<kbd>${mac ? '⌘' : 'Ctrl'} K</kbd>`;

// Menu no celular
document.getElementById('abrir-menu').onclick = () => sidebar.classList.toggle('aberta');

// Indicador que desliza até o item ativo
const indicador = sidebar.querySelector('.menu-indicador');
function moverIndicador() {
  const ativo = sidebar.querySelector('.menu-item.ativo');
  if (!ativo) return sidebar.classList.remove('com-indicador');
  indicador.style.transform = `translateY(${ativo.offsetTop}px)`;
  indicador.style.height = `${ativo.offsetHeight}px`;
  // na 1ª vez aparece direto no lugar (sem deslizar do topo)
  if (!sidebar.classList.contains('com-indicador')) requestAnimationFrame(() => sidebar.classList.add('com-indicador'));
}
window.addEventListener('resize', moverIndicador);
// As fontes da internet chegam depois e mudam a altura dos itens: mede de novo
document.fonts?.ready.then(moverIndicador);
new ResizeObserver(moverIndicador).observe(document.getElementById('menu'));

// ---------- NAVEGAÇÃO ----------
const app = document.getElementById('app');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function navegar() {
  const rota = location.hash.replace(/^#\//, '').split('?')[0] || 'dashboard';
  const pagina = ROTAS.has(rota) ? rota : 'dashboard';

  document.querySelectorAll('.menu-item').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === pagina));
  moverIndicador();
  sidebar.classList.remove('aberta');
  document.title = `${document.querySelector(`.menu-item[data-rota="${pagina}"]`)?.textContent.trim() || 'Open Studio'} · Open Studio`;

  // Cada navegação ganha um número: se o usuário trocar de página no meio
  // do carregamento, a página antiga não sobrescreve a nova.
  const minha = (navegar.n = (navegar.n || 0) + 1);
  const mesmaPagina = app.dataset.pagina === pagina;   // ex.: trocar ?id= nos Cortes: sem animação de saída
  if (!mesmaPagina && app.childElementCount) {
    app.classList.add('saindo');
    await espera(140);
    if (navegar.n !== minha) return;                    // já clicou em outra página
  }
  // Página nova: mostra o esqueleto até ela desenhar o conteúdo de verdade
  if (!mesmaPagina) app.innerHTML = esqueleto();
  app.classList.remove('saindo');
  try {
    const modulo = await import(`./pages/${pagina}.js`);
    if (navegar.n !== minha) return;
    app.dataset.pagina = pagina;
    await modulo.default(app);                          // a página desenha dentro de #app
    if (navegar.n !== minha) return;
    app.focus({ preventScroll: true });
    if (!mesmaPagina) window.scrollTo({ top: 0 });
  } catch (e) {
    console.error(e);
    if (navegar.n === minha) mostrarErro(app, e);
  }
}

window.addEventListener('hashchange', navegar);
if (!location.hash) location.hash = '#/dashboard';
else navegar();

// ---------- PALETA DE COMANDOS (Ctrl+K) ----------
function abrirPaleta() {
  if (document.querySelector('dialog.paleta')) return;
  const itens = [
    ...MENU.flatMap((g) => g.itens.map(([r, nome]) => [`#/${r}`, nome, r, g.grupo])),
    ['#/configuracoes', 'Configurações', 'configuracoes', 'Sistema'],
    ...ACOES.map(([h, n, ic]) => [h, n, ic, 'Ação']),
  ];
  const d = document.createElement('dialog');
  d.className = 'janela paleta';
  d.innerHTML = `<input type="text" placeholder="Para onde você quer ir? (ex.: cortes, ganchos, agendar)" aria-label="Buscar" /><ul role="listbox"></ul>`;
  document.body.appendChild(d);
  const input = d.querySelector('input');
  const lista = d.querySelector('ul');
  let sel = 0;
  let filtrados = itens;
  const normal = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const desenhar = () => {
    const q = normal(input.value.trim());
    filtrados = q ? itens.filter(([, n, , g]) => normal(`${n} ${g}`).includes(q)) : itens;
    sel = Math.min(sel, Math.max(0, filtrados.length - 1));
    lista.innerHTML = filtrados.length
      ? filtrados.map(([, n, ic, g], i) => `<li role="option" data-i="${i}" class="${i === sel ? 'ativo' : ''}" aria-selected="${i === sel}">${icone(ic)}${esc(n)}<small>${esc(g)}</small></li>`).join('')
      : '<div class="vazio-paleta">Nada encontrado.</div>';
    lista.querySelector('.ativo')?.scrollIntoView({ block: 'nearest' });
  };
  const ir = (i) => {
    const alvo = filtrados[i];
    if (!alvo) return;
    d.close();
    document.activeElement?.blur();                    // não devolve o foco para um formulário da página
    location.hash = alvo[0];
  };
  input.addEventListener('input', () => { sel = 0; desenhar(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, filtrados.length); desenhar(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = (sel - 1 + filtrados.length) % Math.max(1, filtrados.length); desenhar(); e.preventDefault(); }
    // preventDefault: sem isso o Enter "vaza" para o formulário que estava em foco e o envia
    if (e.key === 'Enter') { e.preventDefault(); ir(sel); }
  });
  lista.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) ir(Number(li.dataset.i)); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  desenhar();
  d.showModal();
  input.focus();
}
document.getElementById('abrir-paleta').onclick = abrirPaleta;
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirPaleta(); }
});

// Todo campo de arquivo que aparecer na tela (páginas e janelas) ganha o visual em português
let agendado = false;
new MutationObserver(() => {
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(() => { agendado = false; arquivosEmPortugues(); });
}).observe(document.body, { childList: true, subtree: true });
arquivosEmPortugues();
