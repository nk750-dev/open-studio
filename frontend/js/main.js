// ============================================================
// main.js — Menu + navegação entre páginas
// Cada página fica em js/pages/<nome>.js. A rota vem do endereço:
//   http://localhost:3000/#/cortes?id=123  -> pages/cortes.js
// ============================================================
import { icone } from './ui.js';
import { mostrarErro } from './api.js';

// Estrutura do menu (grupos e páginas)
const MENU = [
  { grupo: 'Visão geral', itens: [['dashboard', 'Dashboard'], ['paginas', 'Páginas'], ['metricas', 'Métricas']] },
  { grupo: 'Produção', itens: [['minerar', 'Minerar'], ['baixar', 'Baixar'], ['cortes', 'Cortes'], ['editor', 'Editor'], ['ideias', 'Ideias com IA']] },
  { grupo: 'Publicação', itens: [['agendador', 'Agendador'], ['calendario', 'Calendário'], ['historico', 'Histórico']] },
  { grupo: 'Monetização', itens: [['afiliados', 'Afiliados']] },
  { grupo: 'Aprender', itens: [['tutoriais', 'Tutoriais']] },
];
const ROTAS = new Set([...MENU.flatMap((g) => g.itens.map(([r]) => r)), 'configuracoes']);

// Desenha o menu lateral
document.getElementById('menu').innerHTML = MENU.map(
  (g) => `
  <div class="grupo-menu">
    <span>${g.grupo}</span>
    ${g.itens.map(([rota, nome]) => `<a class="menu-item" href="#/${rota}" data-rota="${rota}">${icone(rota)}${nome}</a>`).join('')}
  </div>`
).join('');
document.querySelector('.rodape-menu').innerHTML = `${icone('configuracoes')}Configurações`;

// Menu no celular
const sidebar = document.getElementById('sidebar');
document.getElementById('abrir-menu').onclick = () => sidebar.classList.toggle('aberta');

// Troca de página
async function navegar() {
  const rota = (location.hash.replace(/^#\//, '').split('?')[0] || 'dashboard');
  const pagina = ROTAS.has(rota) ? rota : 'dashboard';
  const app = document.getElementById('app');

  document.querySelectorAll('.menu-item').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === pagina));
  sidebar.classList.remove('aberta');
  document.title = `${document.querySelector(`.menu-item[data-rota="${pagina}"]`)?.textContent.trim() || 'Open Studio'} · Open Studio`;

  // Cada navegação ganha um número: se o usuário trocar de página no meio
  // do carregamento, a página antiga não sobrescreve a nova.
  const minha = (navegar.n = (navegar.n || 0) + 1);
  app.dataset.navegacao = minha;
  try {
    const modulo = await import(`./pages/${pagina}.js`);
    if (navegar.n !== minha) return;
    app.innerHTML = '';
    await modulo.default(app);
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    mostrarErro(app, e);
  }
}

window.addEventListener('hashchange', navegar);
if (!location.hash) location.hash = '#/dashboard';
else navegar();
