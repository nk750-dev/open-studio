// ============================================================
// ui.js — Peças visuais reutilizáveis (ícones, avisos, formatação)
// Toda página importa daqui, assim o visual fica igual em tudo.
// ============================================================

// ---------- ÍCONES (desenhos SVG de linha) ----------
const PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  paginas: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  metricas: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  minerar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6M8 11h6"/>',
  baixar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  cortes: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M8.12 8.12 12 12"/>',
  editor: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  agendador: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
  massa: '<rect x="2" y="7" width="14" height="14" rx="2"/><path d="M6 3h12a3 3 0 0 1 3 3v12"/><path d="m7 12 2.5 2.5L13 11"/>',
  roteiros: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  afiliados: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  tutoriais: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  ideias: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  brilho: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/><path d="M19 3v4M17 5h4"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  lixo: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  copiar: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  alerta: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  seta: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  voltar: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  externo: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  enviar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  filme: '<rect x="2" y="2" width="20" height="20" rx="2.5"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
  relogio: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  'estudio-ia': '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
  musica: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  legenda: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
  audio: '<path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/>',
  efeitos: '<path d="m15 4-1 2-2 1 2 1 1 2 1-2 2-1-2-1z"/><path d="M3 21 14 10"/><path d="m5 3 .7 1.5L7 5l-1.3.5L5 7l-.7-1.5L3 5l1.3-.5z"/><path d="m19 14 .7 1.5 1.3.5-1.3.5L19 18l-.7-1.5L17 16l1.3-.5z"/>',
  marca: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  formato: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M3 8v8M21 8v8"/>',
  exportar: '<path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  texto: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  raio: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  imagem: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  pausa: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
};

export function icone(nome) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[nome] || ''}</svg>`;
}

// ---------- SEGURANÇA ----------
// Sempre use esc() ao mostrar texto que veio do usuário, da IA ou da internet.
export const esc = (t) =>
  String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- FORMATAÇÃO ----------
// 83.4 -> "01:23"  |  3723 -> "1:02:03"
export function tc(segundos = 0) {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
// Com décimo de segundo, para ajustar cortes sem comer palavras: 83.46 -> "01:23.5"
export function tcFino(segundos = 0) {
  const d = Math.max(0, Math.round(segundos * 10) / 10);
  const m = Math.floor(d / 60), r = (d - m * 60).toFixed(1);
  return `${String(m).padStart(2, '0')}:${r.padStart(4, '0')}`;
}
// "01:23" ou "01:23.5" ou "1:02:03" ou "83" -> segundos
export function deTc(texto) {
  const p = String(texto).trim().split(':').map(Number);
  if (p.some(isNaN)) return NaN;
  return p.reduce((t, n) => t * 60 + n, 0);
}
export const dataBR = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
export const horaBR = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dataHoraBR = (iso) => `${dataBR(iso)} · ${horaBR(iso)}`;
// 1234567 -> "1,2 mi"
export const numeroBR = (n) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
// Data local no formato do campo datetime-local ("2026-12-18T14:30")
export function paraCampoData(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 16);
}

// ---------- AVISOS ----------
// Avisos rápidos empilhados (somem sozinhos). Erros ficam mais tempo na tela.
export function toast(msg, erro = false) {
  let pilha = document.getElementById('toasts');
  if (!pilha) {
    pilha = document.createElement('div');
    pilha.id = 'toasts';
    pilha.setAttribute('role', 'status');
    pilha.setAttribute('aria-live', 'polite');
    document.body.appendChild(pilha);
  }
  const dur = erro ? 6500 : 3600;
  const item = document.createElement('div');
  item.className = 'aviso-rapido' + (erro ? ' erro' : '');
  item.style.setProperty('--dur', dur + 'ms');
  item.innerHTML = `<span class="ic">${icone(erro ? 'fechar' : 'check')}</span><span></span>`;
  item.lastChild.textContent = msg;                    // textContent: nunca interpreta HTML
  pilha.appendChild(item);
  while (pilha.children.length > 4) pilha.firstChild.remove();
  const sair = () => { item.classList.add('sai'); setTimeout(() => item.remove(), 260); };
  item.onclick = sair;
  setTimeout(sair, dur);
}

export async function copiar(texto, msg = 'Copiado') {
  try {
    await navigator.clipboard.writeText(texto);
    toast(msg);
  } catch {
    toast('Não consegui copiar. Selecione o texto e use Ctrl+C.', true);
  }
}

// ---------- BLOCOS PRONTOS ----------
// Cabeçalho padrão de toda página
export function cabecalho({ icone: ic, rotulo, titulo, texto, acoes = '' }) {
  return `
    <header class="cabecalho">
      <div>
        <div class="sobretitulo">${icone(ic)} ${esc(rotulo)}</div>
        <h1>${titulo}</h1>
        ${texto ? `<p>${texto}</p>` : ''}
      </div>
      ${acoes ? `<div class="linha">${acoes}</div>` : ''}
    </header>`;
}

// Tela vazia que convida a agir
export function vazio({ icone: ic = 'filme', titulo, texto, acao = '' }) {
  return `
    <div class="vazio">
      <div class="vazio-icone">${icone(ic)}</div>
      <h3>${esc(titulo)}</h3>
      <p>${texto}</p>
      ${acao ? `<div class="mt">${acao}</div>` : ''}
    </div>`;
}

// Lê os campos de um formulário como objeto
export const dadosForm = (form) => Object.fromEntries(new FormData(form));

// Lê parâmetros da rota: "#/cortes?id=123" -> { id: '123' }
export function parametros() {
  const q = location.hash.split('?')[1] || '';
  return Object.fromEntries(new URLSearchParams(q));
}

// ---------- MOVIMENTO ----------
// Faz os números "contarem" do zero até o valor (ex.: dashboard)
export function contar(raiz = document) {
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  raiz.querySelectorAll('[data-contar]').forEach((el) => {
    const alvo = Number(el.dataset.contar) || 0;
    const formatar = el.dataset.formato === 'compacto' ? numeroBR : (n) => Math.round(n).toLocaleString('pt-BR');
    if (reduzido || alvo === 0) return (el.textContent = formatar(alvo));
    const inicio = performance.now();
    const dur = 900;
    const passo = (agora) => {
      const p = Math.min(1, (agora - inicio) / dur);
      el.textContent = formatar(alvo * (1 - Math.pow(1 - p, 3))); // desacelera no fim
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

// Esqueleto mostrado enquanto a página carrega
export const esqueleto = () => `
  <div class="esqueleto esq-titulo"></div>
  <div class="esqueleto esq-bloco"></div>
  <div class="grade g-2"><div class="esqueleto esq-bloco"></div><div class="esqueleto esq-bloco"></div></div>`;

// ---------- JANELA (MODAL) ----------
/**
 * Abre uma janela por cima da página.
 * @returns {HTMLDialogElement} a janela (use .close() para fechar)
 */
export function janela({ titulo, corpo, rodape = '', classe = '' }) {
  const d = document.createElement('dialog');
  d.className = `janela ${classe}`;
  d.innerHTML = `
    ${titulo ? `<div class="janela-topo"><h2>${titulo}</h2><button class="btn fantasma mini" data-fechar aria-label="Fechar">${icone('fechar')}</button></div>` : ''}
    <div class="janela-corpo">${corpo}</div>
    ${rodape ? `<div class="janela-rodape">${rodape}</div>` : ''}`;
  document.body.appendChild(d);
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-fechar]')) d.close(); // clicar fora fecha
  });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}

// ---------- CONTROLES PRONTOS ----------
// Pílulas de escolha única: opcoes = [[valor, rótulo, ícone?], ...]
export function escolhas(nome, opcoes, atual) {
  return `<div class="segmentos" role="radiogroup">${opcoes.map(([v, rotulo, ic]) => `
    <label><input type="radio" name="${nome}" value="${esc(v)}" ${String(v) === String(atual) ? 'checked' : ''} /><span>${ic ? icone(ic) : ''}${rotulo}</span></label>`).join('')}</div>`;
}
// Interruptor liga/desliga
export function chave(nome, titulo, detalhe = '', ligado = false, extra = '') {
  return `<label class="chave"><span class="txt"><b>${titulo}</b>${detalhe ? `<small>${detalhe}</small>` : ''}</span>
    <input type="checkbox" name="${nome}" value="sim" ${ligado ? 'checked' : ''} ${extra} /><span class="trilho"></span></label>`;
}
// Controle deslizante com valor ao lado
export function deslizante(nome, rotulo, { min, max, passo = 1, valor, sufixo = '' }) {
  const p = ((valor - min) / (max - min)) * 100;
  return `<label class="deslizante">${rotulo}<output>${valor}${sufixo}</output>
    <input type="range" name="${nome}" min="${min}" max="${max}" step="${passo}" value="${valor}" style="--p:${p}%" data-sufixo="${sufixo}" /></label>`;
}
// Liga os deslizantes: atualiza o número e a cor do trilho ao arrastar
export function ligarDeslizantes(raiz) {
  raiz.querySelectorAll('.deslizante input').forEach((r) => {
    const atualizar = () => {
      r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
      r.closest('.deslizante').querySelector('output').textContent = r.value + (r.dataset.sufixo || '');
    };
    r.addEventListener('input', atualizar);
    atualizar();
  });
}

// ---------- CAMPO DE ARQUIVO EM PORTUGUÊS ----------
// O botão nativo do navegador aparece em inglês ("Choose Files / No file chosen")
// quando o navegador está em inglês. Aqui cada <input type="file"> ganha um visual
// próprio, sempre em português, sem mudar o funcionamento (o input continua lá).
export function arquivosEmPortugues(raiz = document) {
  raiz.querySelectorAll('input[type="file"]:not([data-pt])').forEach((input) => {
    input.dataset.pt = '1';
    const caixa = document.createElement('span');
    caixa.className = 'arquivo-pt';
    const varios = input.multiple;
    caixa.innerHTML = `<b>${icone('enviar')}${varios ? 'Escolher arquivos' : 'Escolher arquivo'}</b><small>Nenhum arquivo escolhido</small>`;
    input.replaceWith(caixa);
    caixa.prepend(input);
    const nome = caixa.querySelector('small');
    input.addEventListener('change', () => {
      const n = input.files.length;
      nome.textContent = !n ? 'Nenhum arquivo escolhido' : n === 1 ? input.files[0].name : `${n} arquivos escolhidos`;
      caixa.classList.toggle('com-arquivo', n > 0);
    });
  });
}
