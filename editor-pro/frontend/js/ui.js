// ============================================================
// ui.js — Peças pequenas de interface usadas em todo o editor
// (ícones, avisos, janelas de confirmação, criação de elementos)
// ============================================================

// Ícones em SVG (desenhados à mão, traço de 2px). Uso: icone('tesoura')
const CAMINHOS = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  pausa: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  inicio: '<path d="M6 5v14M18 6l-9 6 9 6z"/>',
  quadroAnt: '<path d="M15 6l-6 6 6 6"/>',
  quadroProx: '<path d="M9 6l6 6-6 6"/>',
  tesoura: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 18M8 15.5L20 6"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  duplicar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  refazer: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  ima: '<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>',
  congelar: '<path d="M12 2v20M4 6l16 12M20 6L4 18"/>',
  separar: '<path d="M3 12h4l2-5 3 10 3-8 2 3h4"/>',
  silencio: '<path d="M4 12h2M8 8v8M12 5v14M16 9v6"/><path d="M19 9l3 6M22 9l-3 6"/>',
  lupaMenos: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-4-4"/>',
  lupaMais: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M20 20l-4-4"/>',
  ajustar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.1 3.6M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2"/>',
  som: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
  mudo: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  musica: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  texto: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  trilhaMais: '<rect x="3" y="5" width="18" height="5" rx="1"/><path d="M12 14v6M9 17h6"/>',
};
export function icone(nome) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CAMINHOS[nome] || ''}</svg>`;
}

// Cria um elemento: el('button', { class: 'btn', onclick: fn }, 'Texto')
export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : String(f));
  return e;
}

// Escapa texto para colocar dentro de HTML com segurança
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Aviso rápido no rodapé da tela
export function toast(msg, erro = false, ms = 3200) {
  const t = el('div', { class: `toast${erro ? ' erro' : ''}`, role: erro ? 'alert' : 'status' }, msg);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), erro ? Math.max(ms, 6000) : ms);
}

// Janela por cima de tudo. Fecha com Esc ou clicando fora. Devolve { fechar, caixa }
export function janela(conteudo, { aoFechar } = {}) {
  const caixa = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, conteudo);
  const fundo = el('div', { class: 'fundo-modal' }, caixa);
  const fechar = () => { fundo.remove(); document.removeEventListener('keydown', esc); aoFechar?.(); };
  const esc = (e) => { if (e.key === 'Escape') fechar(); };
  fundo.addEventListener('pointerdown', (e) => { if (e.target === fundo) fechar(); });
  document.addEventListener('keydown', esc);
  document.body.append(fundo);
  setTimeout(() => caixa.querySelector('button, input, select, textarea')?.focus(), 30);
  return { fechar, caixa };
}

// Pergunta "tem certeza?" e devolve true/false
export function confirmar(titulo, texto, botao = 'Confirmar') {
  return new Promise((ok) => {
    let respondeu = false;
    const sim = el('button', { class: 'btn-principal' }, botao);
    const nao = el('button', { class: 'btn' }, 'Cancelar');
    const j = janela([el('h2', {}, titulo), el('p', { class: 'dica' }, texto), el('div', { class: 'modal-acoes' }, nao, sim)], {
      aoFechar: () => { if (!respondeu) ok(false); },
    });
    sim.onclick = () => { respondeu = true; j.fechar(); ok(true); };
    nao.onclick = () => { respondeu = true; j.fechar(); ok(false); };
  });
}

// Duração em texto curto: 75 → "1:15"
export function duracaoCurta(s) {
  s = Math.max(0, Math.round(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
