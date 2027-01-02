// ============================================================
// app.js — Liga todas as peças do editor
// ------------------------------------------------------------
// estado.js       → memória (projeto, seleção, desfazer)
// previa.js       → tela de prévia
// linha-do-tempo.js → trilhas e clipes
// inspetor.js     → propriedades do selecionado
// paineis.js      → mídias, textos, legendas, postar
// Aqui ficam: barra de ferramentas, atalhos de teclado, caixa de seleção na prévia,
// e as janelas de Exportar, Publicar, Configurações e Projetos.
// ============================================================
import { estado, selecao } from './estado.js';
import { api, acompanharTarefa } from './api.js';
import { el, icone, toast, janela, confirmar } from './ui.js';
import { Previa } from './previa.js';
import { LinhaDoTempo } from './linha-do-tempo.js';
import { Inspetor } from './inspetor.js';
import { Paineis } from './paineis.js';
import { ligarPadrao } from './padrao.js';
import { carregarFontes, desenharTexto } from './texto.js';
import { FORMATOS, QUALIDADES, formatarTempo, camadasVisuais, tamanhoSaida, DURACAO_MINIMA } from '/shared/modelo.js';
import {
  dividir, dividirTudo, remover, duplicar, separarAudio, aplicarTrechos, encontrar, adicionarMidia, adicionarTrilha,
} from '/shared/operacoes.js';

const $ = (id) => document.getElementById(id);

// ---------- PEÇAS ----------
const previa = new Previa($('tela'), $('tela-moldura'), $('palco-tela'));
const linha = new LinhaDoTempo($('tl'), { aoAbrirTransicao: () => inspetor.abrirAba('visual', 'animacao') });
linha.dimensoes = () => FORMATOS[estado.projeto.formato];

const acoes = {
  // CORTAR SILÊNCIOS: o servidor acha as pausas; aqui o clipe vira vários pedaços
  async removerSilencios(id) {
    const achado = encontrar(estado.projeto, id);
    const midia = achado && estado.midias[achado.clip.midiaId];
    if (!midia?.temAudio) return toast('Esse clipe não tem som, então não há silêncio para cortar.', true);
    const c = achado.clip;
    toast('Procurando as pausas da fala…');
    try {
      const r = await api(`/api/midias/${midia.id}/silencios`, { metodo: 'POST', corpo: { inicio: c.entrada, fim: c.entrada + c.duracao * c.velocidade, sensibilidade: 'natural' } });
      const cortado = r.silencios.length;
      if (!cortado || r.trechos.length === 0) return toast('Não achei pausas longas para cortar nesse clipe.');
      const antes = c.duracao;
      let depois = 0;
      estado.mudar((p) => {
        const ids = aplicarTrechos(p, id, r.trechos);
        depois = ids.reduce((s, i) => s + encontrar(p, i).clip.duracao, 0);
      });
      toast(`Pronto! ${cortado} pausas cortadas: o clipe ficou ${(antes - depois).toFixed(1)} s mais curto.`);
    } catch (e) { toast(e.message, true); }
  },
  separarAudio(id) {
    const achado = encontrar(estado.projeto, id);
    const midia = achado && estado.midias[achado.clip.midiaId];
    if (!midia?.temAudio) return toast('Esse vídeo não tem som para separar.', true);
    estado.mudar((p) => separarAudio(p, id, midia));
    toast('Som separado: agora ele é um clipe na trilha de áudio.');
  },
  // CONGELAR QUADRO: tira uma foto do quadro da agulha e coloca logo depois, por 2 segundos
  async congelar(id) {
    const achado = encontrar(estado.projeto, id);
    if (!achado) return;
    const c = achado.clip;
    const t = estado.tempo;
    if (t < c.inicio || t >= c.inicio + c.duracao) return toast('Coloque a agulha em cima do clipe que você quer congelar.', true);
    try {
      const foto = await api(`/api/midias/${c.midiaId}/quadro`, { metodo: 'POST', corpo: { segundo: c.entrada + (t - c.inicio) * c.velocidade } });
      await estado.recarregarMidias();
      estado.mudar((p) => {
        if (achado.trilha.tipo === 'principal') {
          if (t - c.inicio >= DURACAO_MINIMA) dividir(p, id, t);
          const novo = adicionarMidia(p, foto, { destino: 'principal', t, ...FORMATOS[p.formato] });
          const enc = encontrar(p, novo.id);
          Object.assign(enc.clip, { duracao: 2, ajuste: c.ajuste, x: c.x, y: c.y, escala: c.escala, rotacao: c.rotacao, cor: JSON.parse(JSON.stringify(c.cor)) });
          estado.selecionado = novo.id;
        } else {
          const novo = adicionarMidia(p, foto, { destino: 'sobreposicao', t, ...FORMATOS[p.formato] });
          Object.assign(encontrar(p, novo.id).clip, { duracao: 2, x: c.x, y: c.y, escala: c.escala, ajuste: c.ajuste });
        }
      });
      estado.avisar('selecao');
      toast('Quadro congelado por 2 segundos.');
    } catch (e) { toast(e.message, true); }
  },
  abrirLegendas(id) {
    paineis.abrir('legendas');
    paineis.legendas(id);
  },
  transicaoEmTodos(transicao) {
    estado.mudar((p) => {
      p.trilhas.find((t) => t.tipo === 'principal').clipes.forEach((c, i) => { if (i > 0) c.transicao = { ...transicao }; });
    });
    toast('Transição aplicada em todos os cortes.');
  },
};
const inspetor = new Inspetor($('inspetor'), acoes);
const publicar = { novo: (arquivo) => janelaPublicar(arquivo), assistente: (post) => assistentePostagem(post), abrir: (v) => abrirNoPalco(v), editar: (v) => editarPronto(v) };
const paineis = new Paineis({ aoPublicar: publicar });

// ---------- BARRA DE FERRAMENTAS DA LINHA DO TEMPO ----------
const ferramentas = $('ferramentas');
const botao = (nome, titulo, acao, id) => el('button', { class: 'btn-icone', title: titulo, 'aria-label': titulo, html: icone(nome), onclick: acao, id });
const fDesfazer = botao('desfazer', 'Desfazer (Ctrl+Z)', () => estado.desfazer());
const fRefazer = botao('refazer', 'Refazer (Ctrl+Shift+Z)', () => estado.refazer());
const fDividir = botao('tesoura', 'Dividir na agulha (S)', () => ferramentaDividir());
const fApagar = botao('lixo', 'Apagar o selecionado (Delete)', () => ferramentaApagar());
const fDuplicar = botao('duplicar', 'Duplicar (Ctrl+D)', () => ferramentaDuplicar());
const fCongelar = botao('congelar', 'Congelar o quadro da agulha', () => estado.selecionado && acoes.congelar(estado.selecionado));
const fSeparar = botao('separar', 'Separar o áudio do vídeo', () => estado.selecionado && acoes.separarAudio(estado.selecionado));
const fSilencio = botao('silencio', 'Cortar silêncios (jump cut automático)', () => estado.selecionado && acoes.removerSilencios(estado.selecionado));
const fIma = botao('ima', 'Ímã: clipes grudam nas bordas', () => { estado.ima = !estado.ima; fIma.classList.toggle('ligado', estado.ima); });
fIma.classList.toggle('ligado', estado.ima);
const fTrilha = botao('trilhaMais', 'Nova trilha', () => novaTrilha());
const zoomInput = el('input', { type: 'range', min: 4, max: 600, step: 1, value: estado.zoom, 'aria-label': 'Zoom da linha do tempo' });
zoomInput.addEventListener('input', () => linha.definirZoom(Number(zoomInput.value)));
ferramentas.append(fDesfazer, fRefazer, el('span', { class: 'sep' }), fDividir, fApagar, fDuplicar, el('span', { class: 'sep' }),
  fCongelar, fSeparar, fSilencio, el('span', { class: 'sep' }), fIma, fTrilha,
  el('div', { class: 'zoom' },
    botao('lupaMenos', 'Afastar (−)', () => linha.definirZoom(estado.zoom / 1.3)), zoomInput,
    botao('lupaMais', 'Aproximar (+)', () => linha.definirZoom(estado.zoom * 1.3)),
    botao('ajustar', 'Ver o vídeo inteiro', () => linha.ajustarZoom())));

function atualizarFerramentas() {
  const s = selecao();
  const midia = s && estado.midias[s.clip.midiaId];
  fDesfazer.disabled = !estado.podeDesfazer();
  fRefazer.disabled = !estado.podeRefazer();
  fApagar.disabled = !s;
  fDuplicar.disabled = !s;
  fDividir.disabled = !estado.projeto?.trilhas.some((t) => t.clipes.length);
  fCongelar.disabled = !(s && midia?.tipo === 'video');
  fSeparar.disabled = !(s && midia?.tipo === 'video' && midia.temAudio && s.trilha.tipo !== 'audio');
  fSilencio.disabled = !(s && midia?.temAudio);
  zoomInput.value = estado.zoom;
}

function ferramentaDividir() {
  const s = selecao();
  const t = estado.tempo;
  if (s) {
    if (t <= s.clip.inicio || t >= s.clip.inicio + s.clip.duracao) return toast('Coloque a agulha em cima do clipe selecionado para dividir.', true);
    const novo = estado.mudar((p) => dividir(p, s.clip.id, t));
    if (!novo) toast('Pedaço curto demais para dividir aqui.', true);
    return;
  }
  const novos = estado.mudar((p) => dividirTudo(p, t));
  if (!novos.length) toast('Nenhum clipe debaixo da agulha para dividir.', true);
}
function ferramentaApagar() {
  const s = selecao();
  if (!s) return;
  estado.mudar((p) => remover(p, s.clip.id));
  estado.selecionar(null);
}
function ferramentaDuplicar() {
  const s = selecao();
  if (!s) return;
  const id = estado.mudar((p) => duplicar(p, s.clip.id));
  if (id) estado.selecionar(id);
}
function novaTrilha() {
  const { caixa, fechar } = janela([
    el('h2', {}, 'Nova trilha'),
    el('p', { class: 'dica' }, 'Trilhas de cima ficam na frente das de baixo.'),
    el('div', { class: 'opcoes-grandes' },
      [['sobreposicao', 'Sobreposição', 'Vídeo por cima, logo, chroma key'], ['texto', 'Texto', 'Títulos e legendas'], ['audio', 'Áudio', 'Música, narração, efeitos']].map(([tipo, nome, d]) =>
        el('button', { class: 'opcao-grande', onclick: () => { estado.mudar((p) => adicionarTrilha(p, tipo)); fechar(); } }, el('b', {}, nome), el('span', {}, d)))),
  ]);
  void caixa;
}

// ---------- TOPO E CONTROLES DE PLAY ----------
$('btn-config').innerHTML = icone('engrenagem');
$('btn-inicio').innerHTML = icone('inicio');
$('btn-quadro-ant').innerHTML = icone('quadroAnt');
$('btn-quadro-prox').innerHTML = icone('quadroProx');
$('btn-play').innerHTML = icone('play');
$('btn-play').onclick = () => previa.alternar();
$('btn-inicio').onclick = () => { previa.pausar(); estado.irPara(0); };
const passo = () => 1 / (estado.projeto?.fps || 30);
$('btn-quadro-ant').onclick = () => { previa.pausar(); estado.irPara(estado.tempo - passo()); };
$('btn-quadro-prox').onclick = () => { previa.pausar(); estado.irPara(estado.tempo + passo()); };
$('btn-exportar').onclick = () => janelaExportar();
$('btn-config').onclick = () => janelaConfig();
$('btn-projetos').onclick = () => janelaProjetos();
const selFormato = $('sel-formato');
selFormato.append(...Object.entries(FORMATOS).map(([id, f]) => el('option', { value: id }, `${id} · ${f.nome}`)));
selFormato.onchange = () => { estado.mudar((p) => { p.formato = selFormato.value; }); estado.avisar('formato'); };
const nomeInput = $('nome-projeto');
nomeInput.addEventListener('change', () => estado.mudar((p) => { p.nome = nomeInput.value.trim() || 'Meu vídeo'; }));
nomeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nomeInput.blur(); });

// ---------- REAÇÕES ÀS MUDANÇAS ----------
let quadroPedido = false;
function redesenharTudo() {
  if (quadroPedido) return;
  quadroPedido = true;
  requestAnimationFrame(() => {
    quadroPedido = false;
    linha.renderizar();
    atualizarFerramentas();
    atualizarTempo();
    previa.redesenhar();
  });
}
function atualizarTempo() {
  $('tempo-atual').textContent = formatarTempo(estado.tempo, 2);
  $('tempo-total').textContent = formatarTempo(estado.duracao(), 2);
}
estado.ouvir((motivo) => {
  switch (motivo) {
    case 'projeto':
      redesenharTudo();
      if (document.activeElement !== nomeInput) nomeInput.value = estado.projeto.nome;
      selFormato.value = estado.projeto.formato;
      $('tela-vazia').hidden = estado.projeto.trilhas.some((t) => t.clipes.length);
      break;
    case 'selecao': linha.renderizar(); atualizarFerramentas(); atualizarCaixa(); break;
    case 'tempo':
      linha.posicionarAgulha();
      if (estado.tocando) linha.seguirAgulha();
      atualizarTempo();
      previa.redesenhar();
      break;
    case 'play': $('btn-play').innerHTML = icone(estado.tocando ? 'pausa' : 'play'); $('btn-play').setAttribute('aria-label', estado.tocando ? 'Pausar' : 'Tocar'); break;
    case 'formato': previa.ajustarTamanho(); break;
    case 'zoom': zoomInput.value = estado.zoom; break;
    case 'quadro': atualizarCaixa(); break;
    case 'midias': redesenharTudo(); break;
    case 'salvando': $('status-salvo').textContent = 'Salvando…'; break;
    case 'salvo': $('status-salvo').textContent = 'Tudo salvo'; break;
    case 'erro-salvar': $('status-salvo').textContent = 'Não consegui salvar. O servidor está aberto?'; break;
    default:
  }
});

// ---------- CAIXA DE SELEÇÃO NA PRÉVIA (mover, escalar, girar) ----------
const caixa = $('caixa-selecao');
let gestoTela = null;
function atualizarCaixa() {
  if (gestoTela) return;
  const s = selecao();
  const r = s && s.trilha.tipo !== 'audio' ? previa.caixaDoClipe(s.clip.id, estado.tempo) : null;
  if (!r) { caixa.hidden = true; return; }
  caixa.hidden = false;
  Object.assign(caixa.style, { left: `${r.cx - r.w / 2}px`, top: `${r.cy - r.h / 2}px`, width: `${r.w}px`, height: `${r.h}px`, transform: `rotate(${r.rot}deg)` });
}
caixa.addEventListener('pointerdown', (e) => {
  const s = selecao();
  if (!s || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  previa.pausar();
  const r = previa.caixaDoClipe(s.clip.id, estado.tempo);
  const m = $('tela-moldura').getBoundingClientRect();
  gestoTela = {
    alca: e.target.dataset.alca || 'mover', id: s.clip.id, x0: e.clientX, y0: e.clientY, cx: m.left + r.cx, cy: m.top + r.cy,
    orig: { x: s.clip.x, y: s.clip.y, escala: s.clip.escala, rotacao: s.clip.rotacao }, w: m.width, h: m.height,
  };
  estado.iniciarGesto();
});
window.addEventListener('pointermove', (e) => {
  const g = gestoTela;
  if (!g) return;
  estado.durante((p) => {
    const a = encontrar(p, g.id);
    if (!a) return;
    const c = a.clip;
    if (g.alca === 'mover') {
      let x = g.orig.x + (e.clientX - g.x0) / g.w;
      let y = g.orig.y + (e.clientY - g.y0) / g.h;
      // Guias: gruda no centro da tela (linha rosa)
      const perto = 0.012;
      const noCentroX = Math.abs(x - 0.5) < perto;
      const noCentroY = Math.abs(y - 0.5) < perto;
      if (noCentroX) x = 0.5;
      if (noCentroY) y = 0.5;
      $('guia-v').hidden = !noCentroX;
      $('guia-h').hidden = !noCentroY;
      c.x = Math.round(x * 1000) / 1000;
      c.y = Math.round(y * 1000) / 1000;
    } else if (g.alca === 'escala') {
      const d0 = Math.hypot(g.x0 - g.cx, g.y0 - g.cy) || 1;
      const d1 = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
      c.escala = Math.min(10, Math.max(0.05, Math.round(g.orig.escala * (d1 / d0) * 1000) / 1000));
    } else if (g.alca === 'giro') {
      let ang = (Math.atan2(e.clientY - g.cy, e.clientX - g.cx) * 180) / Math.PI + 90;
      if (ang > 180) ang -= 360;
      // Gruda nos ângulos retos (0°, 90°…) quando chega perto
      for (const reto of [-180, -90, 0, 90, 180]) if (Math.abs(ang - reto) < 4) ang = reto;
      c.rotacao = Math.round(ang);
    }
  });
  const r = previa.caixaDoClipe(g.id, estado.tempo);
  if (r) Object.assign(caixa.style, { left: `${r.cx - r.w / 2}px`, top: `${r.cy - r.h / 2}px`, width: `${r.w}px`, height: `${r.h}px`, transform: `rotate(${r.rot}deg)` });
});
window.addEventListener('pointerup', () => {
  if (!gestoTela) return;
  gestoTela = null;
  $('guia-v').hidden = true;
  $('guia-h').hidden = true;
  estado.finalizarGesto();
  atualizarCaixa();
});
// Clicar na prévia seleciona o que estiver por cima naquele ponto
$('tela').addEventListener('pointerdown', (e) => {
  const m = $('tela-moldura').getBoundingClientRect();
  const px = e.clientX - m.left;
  const py = e.clientY - m.top;
  const camadas = camadasVisuais(estado.projeto, estado.midias).filter((c) => c.tipo === 'midia' || c.tipo === 'texto').reverse();
  for (const cam of camadas) {
    const r = previa.caixaDoClipe(cam.id, estado.tempo);
    if (!r) continue;
    // Gira o ponto para o "sistema" da caixa e confere se está dentro
    const a = (-r.rot * Math.PI) / 180;
    const dx = px - r.cx;
    const dy = py - r.cy;
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= r.w / 2 && Math.abs(ly) <= r.h / 2) { estado.selecionar(cam.id); return; }
  }
  estado.selecionar(null);
});

// ---------- ATALHOS DE TECLADO ----------
document.addEventListener('keydown', (e) => {
  const alvo = e.target;
  if (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) && alvo.type !== 'range' && alvo.type !== 'checkbox') return;
  if (document.querySelector('.fundo-modal')) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); previa.alternar(); return; }
  if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? estado.refazer() : estado.desfazer(); return; }
  if (ctrl && k === 'y') { e.preventDefault(); estado.refazer(); return; }
  if (ctrl && k === 'd') { e.preventDefault(); ferramentaDuplicar(); return; }
  if (ctrl && k === 'e') { e.preventDefault(); janelaExportar(); return; }
  if (ctrl && k === 's') { e.preventDefault(); estado.salvarAgora(); toast('Projeto salvo.'); return; }
  if (ctrl) return;
  if (k === 's' || k === 'b') { e.preventDefault(); ferramentaDividir(); return; }
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); ferramentaApagar(); return; }
  if (k === 'arrowleft') { e.preventDefault(); previa.pausar(); estado.irPara(estado.tempo - (e.shiftKey ? 1 : passo())); return; }
  if (k === 'arrowright') { e.preventDefault(); previa.pausar(); estado.irPara(estado.tempo + (e.shiftKey ? 1 : passo())); return; }
  if (k === 'home') { e.preventDefault(); estado.irPara(0); return; }
  if (k === 'end') { e.preventDefault(); estado.irPara(estado.duracao()); return; }
  if (k === '+' || k === '=') { linha.definirZoom(estado.zoom * 1.3); return; }
  if (k === '-') { linha.definirZoom(estado.zoom / 1.3); return; }
  if (k === 'escape') estado.selecionar(null);
});

// ---------- SOLTAR ARQUIVOS EM QUALQUER LUGAR DA JANELA ----------
let contadorArraste = 0;
window.addEventListener('dragenter', (e) => { if (e.dataTransfer.types.includes('Files')) { contadorArraste++; $('soltar').hidden = false; } });
window.addEventListener('dragleave', (e) => { if (e.dataTransfer.types.includes('Files') && --contadorArraste <= 0) { contadorArraste = 0; $('soltar').hidden = true; } });
window.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', async (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  contadorArraste = 0;
  $('soltar').hidden = true;
  await importarEMontar([...e.dataTransfer.files]);
});

// Importa arquivos; se a linha do tempo estiver vazia, já monta: vídeos e fotos em sequência, músicas na trilha de áudio
async function importarEMontar(arquivos) {
  const vazio = !estado.projeto.trilhas.some((t) => t.clipes.length);
  const novas = await paineis.importar(arquivos);
  if (vazio && novas.length) {
    estado.mudar((p) => {
      for (const m of novas) adicionarMidia(p, m, { destino: m.tipo === 'audio' ? 'audio' : 'principal', t: 99999, ...FORMATOS[p.formato] });
      for (const t of p.trilhas) if (t.tipo === 'audio') t.clipes.forEach((c) => { c.inicio = 0; });
    });
    linha.ajustarZoom();
  }
}

// ---------- TELA VAZIA ("Comece pelo seu vídeo"): clicar abre a escolha de arquivos ----------
const vaziaArquivo = $('vazia-arquivo');
$('tela-vazia').addEventListener('click', (e) => {
  if (e.target.closest('#vazia-projetos')) return janelaProjetos();
  if (e.target.closest('#vazia-prontos')) return paineis.abrir('prontos');
  if (e.target === vaziaArquivo) return;
  vaziaArquivo.click();
});
$('tela-vazia').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vaziaArquivo.click(); } });
vaziaArquivo.addEventListener('change', async () => { const lista = [...vaziaArquivo.files]; vaziaArquivo.value = ''; if (lista.length) await importarEMontar(lista); });

// ---------- VISUALIZADOR: vídeo pronto aberto grande no palco ----------
function abrirNoPalco(v) {
  const vis = $('visualizador');
  const video = $('visualizador-video');
  $('visualizador-nome').textContent = v.arquivo;
  video.src = v.url;
  const fonte = encodeURIComponent(`export:${v.arquivo}`);
  $('visualizador-atalhos').replaceChildren(
    el('button', { class: 'btn btn-principal', onclick: () => { fecharVisualizador(); janelaPublicar(v.arquivo); } }, 'Publicar nas contas'),
    el('button', { class: 'btn', onclick: () => editarPronto(v) }, '✎ Editar na linha do tempo'),
    el('a', { class: 'btn', href: `/painel#/limpeza?fonte=${fonte}&aba=metadados` }, '🛡 Limpar metadados'),
    el('a', { class: 'btn', href: `/painel#/limpeza?fonte=${fonte}&aba=versoes` }, '✦ Versões 3D'),
    el('a', { class: 'btn', href: v.url, download: v.arquivo }, 'Baixar'));
  vis.hidden = false;
  video.play().catch(() => {});
}
function fecharVisualizador() {
  const video = $('visualizador-video');
  video.pause();
  video.removeAttribute('src');
  video.load();
  $('visualizador').hidden = true;
}
$('visualizador-fechar').onclick = fecharVisualizador;
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('visualizador').hidden) fecharVisualizador(); });

// Atalho "Editar": traz o vídeo pronto para a biblioteca e coloca no fim da trilha principal
async function editarPronto(v) {
  try {
    toast('Trazendo o vídeo para a linha do tempo…');
    const m = await api(`/api/exportacoes/${encodeURIComponent(v.arquivo)}/importar`, { metodo: 'POST' });
    await estado.recarregarMidias();
    estado.mudar((p) => { adicionarMidia(p, m, { destino: 'principal', t: 99999, ...FORMATOS[p.formato] }); });
    fecharVisualizador();
    paineis.abrir('midias');
    linha.ajustarZoom();
    toast('Pronto! O vídeo está na linha do tempo.');
  } catch (e) { toast(e.message, true); }
}
window.addEventListener('beforeunload', () => {
  if (!estado.projeto) return;
  fetch(`/api/projetos/${estado.projeto.id}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(estado.projeto) }).catch(() => {});
});

// =============== JANELAS ===============

// ---------- EXPORTAR ----------
function janelaExportar() {
  previa.pausar();
  const D = estado.duracao();
  if (D < 0.05) return toast('Coloque algo na linha do tempo antes de exportar.', true);
  let qualidade = '1080p';
  let preset = 'equilibrado';
  const opQual = el('div', { class: 'opcoes-grandes' });
  const opPreset = el('div', { class: 'opcoes-grandes' });
  const desenharOpcoes = () => {
    opQual.replaceChildren(...Object.keys(QUALIDADES).map((q) => {
      const { W, H } = tamanhoSaida(estado.projeto.formato, q);
      return el('button', { class: `opcao-grande${q === qualidade ? ' ativa' : ''}`, onclick: () => { qualidade = q; desenharOpcoes(); } },
        el('b', {}, q === '1080p' ? 'Full HD 1080p' : 'HD 720p'), el('span', {}, `${W}×${H}${q === '720p' ? ' · arquivo menor, exporta mais rápido' : ' · o melhor para as redes'}`));
    }));
    opPreset.replaceChildren(...[['rapido', 'Rápido', 'Para testar'], ['equilibrado', 'Equilibrado', 'Recomendado'], ['maximo', 'Máxima qualidade', 'Mais lento']].map(([id, n, d]) =>
      el('button', { class: `opcao-grande${id === preset ? ' ativa' : ''}`, onclick: () => { preset = id; desenharOpcoes(); } }, el('b', {}, n), el('span', {}, d))));
  };
  desenharOpcoes();
  const area = el('div', {});
  const btn = el('button', { class: 'btn-principal' }, 'Exportar vídeo');
  const cancelar = el('button', { class: 'btn' }, 'Fechar');
  const { fechar } = janela([
    el('h2', {}, 'Exportar vídeo'),
    el('p', { class: 'dica' }, `${estado.projeto.nome} · ${formatarTempo(D, 1)} · ${estado.projeto.formato}`),
    el('p', { class: 'titulo-secao' }, 'Resolução'), opQual,
    el('p', { class: 'titulo-secao' }, 'Velocidade da exportação'), opPreset,
    area, el('div', { class: 'modal-acoes' }, cancelar, btn),
  ], { aoFechar: () => { if (tarefaId && !terminou) api(`/api/tarefas/${tarefaId}/cancelar`, { metodo: 'POST' }).catch(() => {}); } });
  let tarefaId = null;
  let terminou = false;
  cancelar.onclick = () => fechar();
  btn.onclick = async () => {
    btn.disabled = true;
    opQual.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    opPreset.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const barra = el('i');
    const msg = el('p', { class: 'dica' }, 'Desenhando os textos…');
    area.replaceChildren(el('div', { class: 'progresso' }, barra), msg);
    cancelar.textContent = 'Cancelar';
    try {
      // Cada texto vira um PNG do tamanho exato do vídeo final (fica idêntico à prévia)
      const { W } = tamanhoSaida(estado.projeto.formato, qualidade);
      const escala = W / FORMATOS[estado.projeto.formato].W;
      const textos = {};
      for (const cam of camadasVisuais(estado.projeto, estado.midias)) {
        if (cam.tipo === 'texto') textos[cam.clip.id] = desenharTexto(cam.clip, estado.projeto.formato, escala).toDataURL('image/png');
      }
      await estado.salvarAgora();
      const t = await api('/api/exportar', { metodo: 'POST', corpo: { projeto: estado.projeto, textos, qualidade, preset } });
      tarefaId = t.id;
      const r = await acompanharTarefa(t.id, (tt) => { barra.style.width = `${tt.progresso}%`; msg.textContent = `${tt.mensagem} ${tt.progresso}%`; });
      terminou = true;
      area.replaceChildren(
        el('p', { style: { fontWeight: 700, marginTop: '14px' } }, 'Seu vídeo está pronto!'),
        el('video', { src: r.url, controls: true, autoplay: true }),
        el('div', { class: 'modal-acoes' },
          el('a', { class: 'btn', href: r.url, download: r.arquivo, style: { textDecoration: 'none' } }, 'Baixar MP4'),
          el('button', { class: 'btn-principal', onclick: () => { fechar(); janelaPublicar(r.arquivo); } }, 'Publicar nas redes')));
      btn.hidden = true;
      cancelar.textContent = 'Fechar';
      toast('Vídeo exportado!');
      paineis.postar();
    } catch (e) {
      terminou = true;
      area.replaceChildren(el('p', { class: 'dica', style: { color: 'var(--erro)' } }, e.message));
      btn.disabled = false;
      cancelar.textContent = 'Fechar';
      opQual.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      opPreset.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  };
}

// ---------- PUBLICAR (agendar post) ----------
async function janelaPublicar(arquivo) {
  let cfg;
  let info;
  let contas;
  try {
    [cfg, info, contas] = await Promise.all([api('/api/publicacao/config'), api('/api/publicacoes'), api('/api/contas')]);
  } catch (e) { return toast(e.message, true); }
  // Todas as contas conectadas (pode haver várias por rede); no modo Direto, todas marcadas começam escolhidas
  const todasContas = Object.entries(contas).flatMap(([rede, c]) => c.contas.map((x) => ({ ...x, rede, nomeRede: c.nome })));
  const conectadas = todasContas;
  const escolhidas = new Set(todasContas.map((c) => c.id));
  const plataformas = info.plataformas;
  const marcadas = new Set(['tiktok', 'instagram', 'youtube']);
  let modo = conectadas.length ? 'direto' : cfg.automaticoPronto ? 'automatico' : 'manual';
  let quando = 'agora';
  const legenda = el('textarea', { rows: 4, maxlength: 5000, placeholder: 'Ex.: Você sabia que dá para editar um Reels em 2 minutos? 👀' });
  const hashtags = el('input', { type: 'text', placeholder: '#edicao #reels #dicas' });
  const titulo = el('input', { type: 'text', maxlength: 100, placeholder: 'Título para o YouTube (opcional)' });
  const dataHora = el('input', { type: 'datetime-local' });
  const agora = new Date(Date.now() + 3600000);
  agora.setMinutes(0, 0, 0);
  dataHora.value = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const contador = el('span', { class: 'dica' });
  const atualizarContador = () => {
    const total = `${legenda.value}\n\n${hashtags.value}`.trim().length;
    const limite = Math.min(...[...marcadas].map((p) => plataformas[p]?.limiteLegenda || 2200));
    contador.textContent = `${total} de ${Number.isFinite(limite) ? limite : 2200} caracteres`;
    contador.style.color = total > limite ? 'var(--erro)' : '';
  };
  legenda.addEventListener('input', atualizarContador);
  hashtags.addEventListener('input', atualizarContador);
  const areaPlataformas = el('div', { class: 'chips' });
  const areaContas = el('div', { class: 'chips' });
  const rotuloOnde = el('p', { class: 'titulo-secao' }, 'Onde postar');
  const areaModo = el('div', { class: 'opcoes-grandes' });
  const areaQuando = el('div', { class: 'opcoes-grandes' });
  const desenhar = () => {
    areaPlataformas.replaceChildren(...Object.entries(plataformas).map(([id, p]) => el('button', {
      class: `chip${marcadas.has(id) ? ' ativo' : ''}`, onclick: () => { marcadas.has(id) ? marcadas.delete(id) : marcadas.add(id); desenhar(); atualizarContador(); },
    }, p.nome)));
    areaModo.replaceChildren(
      el('button', { class: `opcao-grande${modo === 'direto' ? ' ativa' : ''}`, onclick: () => { if (!conectadas.length) { toast('Conecte suas contas em Configurações → Contas das redes.', true); return; } modo = 'direto'; desenhar(); } },
        el('b', {}, 'Direto (suas contas)'), el('span', {}, conectadas.length ? `${conectadas.length} ${conectadas.length === 1 ? 'conta conectada' : 'contas conectadas'}: posta em todas as escolhidas ao mesmo tempo.` : 'Conecte YouTube, Instagram ou TikTok em Configurações.')),
      el('button', { class: `opcao-grande${modo === 'manual' ? ' ativa' : ''}`, onclick: () => { modo = 'manual'; desenhar(); } },
        el('b', {}, 'Manual assistido'), el('span', {}, 'Na hora, o editor te avisa e deixa tudo pronto: vídeo, legenda copiada e a página da rede aberta.')),
      el('button', { class: `opcao-grande${modo === 'automatico' ? ' ativa' : ''}`, onclick: () => { if (!cfg.automaticoPronto) { toast('Conecte seu n8n ou Make em Configurações para postar sozinho.', true); return; } modo = 'automatico'; desenhar(); } },
        el('b', {}, 'Automático'), el('span', {}, cfg.automaticoPronto ? 'O editor envia para o seu n8n/Make, que publica pelas APIs oficiais.' : 'Precisa conectar o n8n/Make em Configurações.')));
    areaQuando.replaceChildren(
      el('button', { class: `opcao-grande${quando === 'agora' ? ' ativa' : ''}`, onclick: () => { quando = 'agora'; desenhar(); } }, el('b', {}, 'Agora'), el('span', {}, 'Publica assim que você confirmar')),
      el('button', { class: `opcao-grande${quando === 'agendar' ? ' ativa' : ''}`, onclick: () => { quando = 'agendar'; desenhar(); } }, el('b', {}, 'Agendar'), el('span', {}, 'Escolha dia e hora')));
    dataHora.hidden = quando !== 'agendar';
    // No modo Direto você escolhe CONTAS (várias por rede); nos outros, só as redes
    areaPlataformas.hidden = modo === 'direto';
    rotuloOnde.textContent = modo === 'direto' ? `Em quais contas (${escolhidas.size} de ${todasContas.length})` : 'Onde postar';
    areaContas.hidden = modo !== 'direto';
    areaContas.replaceChildren(...todasContas.map((c) => el('button', {
      class: `chip${escolhidas.has(c.id) ? ' ativo' : ''}`, title: c.nomeRede,
      onclick: () => { escolhidas.has(c.id) ? escolhidas.delete(c.id) : escolhidas.add(c.id); desenhar(); atualizarContador(); },
    }, `${c.nomeRede} · ${c.nome}`)));
  };
  desenhar();
  atualizarContador();
  const enviar = el('button', { class: 'btn-principal' }, 'Confirmar publicação');
  // IA: escreve título, legenda e hashtags a partir dos textos do vídeo + uma descrição sua
  const sobre = el('input', { type: 'text', maxlength: 300, placeholder: 'Ex.: pôr do sol na praia, dica rápida de edição…' });
  const ia = el('button', { class: 'btn', type: 'button' }, '✨ Escrever com IA');
  ia.onclick = async () => {
    ia.disabled = true;
    ia.textContent = 'Escrevendo…';
    try {
      const r = await api('/api/ia/post', { metodo: 'POST', corpo: { projetoId: estado.projeto?.id, descricao: sobre.value, plataformas: [...marcadas] } });
      legenda.value = r.legenda;
      hashtags.value = r.hashtags.join(' ');
      titulo.value = r.titulo;
      atualizarContador();
      toast('Pronto! Revise o texto antes de publicar.');
    } catch (e) { toast(e.message, true); }
    ia.disabled = false;
    ia.textContent = '✨ Escrever com IA';
  };
  const { fechar } = janela([
    el('h2', {}, 'Publicar nas redes'),
    el('p', { class: 'dica' }, arquivo),
    rotuloOnde, areaPlataformas, areaContas,
    el('div', { class: 'campo' }, el('label', {}, 'Do que é o vídeo? (para a IA)'), el('div', { class: 'linha-campos' }, sobre, ia)),
    el('div', { class: 'campo' }, el('label', {}, 'Legenda', contador), legenda),
    el('div', { class: 'campo' }, el('label', {}, 'Hashtags'), hashtags),
    el('div', { class: 'campo' }, el('label', {}, 'Título (YouTube)'), titulo),
    el('p', { class: 'titulo-secao' }, 'Como postar'), areaModo,
    el('p', { class: 'titulo-secao' }, 'Quando'), areaQuando, el('div', { class: 'campo' }, dataHora),
    el('div', { class: 'modal-acoes' }, el('button', { class: 'btn', onclick: () => fechar() }, 'Cancelar'), enviar),
  ]);
  enviar.onclick = async () => {
    enviar.disabled = true;
    try {
      const post = await api('/api/publicacoes', { metodo: 'POST', corpo: {
        video: arquivo, legenda: legenda.value, hashtags: hashtags.value, titulo: titulo.value, modo,
        plataformas: modo === 'direto' ? [...new Set(todasContas.filter((c) => escolhidas.has(c.id)).map((c) => c.rede))] : [...marcadas],
        contas: modo === 'direto' ? [...escolhidas] : undefined,
        quando: quando === 'agendar' ? new Date(dataHora.value).toISOString() : '',
      } });
      fechar();
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      toast(quando === 'agora'
        ? modo === 'direto' ? 'Publicando nas suas contas… acompanhe na aba Postar.' : modo === 'automatico' ? 'Enviando para o seu automatizador…' : 'Pronto! Abrindo o assistente de postagem.'
        : `Agendado para ${new Date(post.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`);
      paineis.abrir('prontos');
      setTimeout(() => paineis.carregarPosts(), 1500);
      if (quando === 'agora' && modo === 'manual') setTimeout(async () => {
        await paineis.carregarPosts();
        const p = paineis.posts.find((x) => x.id === post.id);
        if (p) assistentePostagem(p);
      }, 1200);
    } catch (e) {
      toast(e.message, true);
      enviar.disabled = false;
    }
  };
}

// ---------- ASSISTENTE DE POSTAGEM MANUAL ----------
async function assistentePostagem(post) {
  const info = await api('/api/publicacoes').catch(() => ({ plataformas: {} }));
  const url = `/arquivos/exportacoes/${encodeURIComponent(post.video)}`;
  const texto = `${post.legenda}\n\n${post.hashtags.join(' ')}`.trim();
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); toast('Legenda copiada! Agora é só colar na rede.'); } catch { toast('Não consegui copiar sozinho. Selecione a legenda e use Ctrl+C.', true); }
  };
  const area = el('textarea', { rows: 4, readonly: true });
  area.value = texto;
  const { fechar } = janela([
    el('h2', {}, 'Hora de postar!'),
    el('p', { class: 'dica' }, 'Siga na ordem: 1) baixe o vídeo, 2) copie a legenda, 3) abra a rede e envie. No fim, marque como postado.'),
    el('video', { src: url, controls: true }),
    el('div', { class: 'botoes-acao' },
      el('a', { class: 'btn', href: url, download: post.video, style: { textDecoration: 'none' } }, '1 · Baixar o vídeo'),
      el('button', { class: 'btn', onclick: copiar }, '2 · Copiar a legenda'),
      ...post.plataformas.map((p) => el('a', { class: 'btn', href: info.plataformas[p]?.envio || '#', target: '_blank', rel: 'noopener', style: { textDecoration: 'none' } }, `3 · Abrir ${info.plataformas[p]?.nome || p}`))),
    el('div', { class: 'campo' }, el('label', {}, 'Legenda'), area),
    el('div', { class: 'modal-acoes' },
      el('button', { class: 'btn', onclick: () => fechar() }, 'Depois'),
      el('button', { class: 'btn-principal', onclick: async () => { await api(`/api/publicacoes/${post.id}/postado`, { metodo: 'POST' }); fechar(); toast('Marcado como postado. Bom trabalho!'); paineis.carregarPosts(); } }, 'Já postei')),
  ]);
}

// ---------- CONFIGURAÇÕES ----------
async function janelaConfig() {
  let cfg;
  let pub;
  let contas;
  let iaCfg;
  try { [cfg, pub, contas, iaCfg] = await Promise.all([api('/api/config'), api('/api/publicacao/config'), api('/api/contas'), api('/api/ia/config')]); } catch (e) { return toast(e.message, true); }
  const chaveIA = el('input', { type: 'password', placeholder: iaCfg.temChave ? `Chave salva (termina em ${iaCfg.final})` : 'sk-ant-…', autocomplete: 'off' });
  // Uma caixa por rede: app de desenvolvedor (Client ID/Secret) + conectar/desconectar
  const caixaRede = (rede, c) => {
    const id = el('input', { type: 'text', value: c.clientId, placeholder: rede === 'tiktok' ? 'Client key' : 'Client ID', autocomplete: 'off' });
    const segredo = el('input', { type: 'password', placeholder: c.temSegredo ? 'Segredo salvo (deixe vazio para manter)' : 'Client secret', autocomplete: 'off' });
    const opcoes = rede === 'youtube'
      ? el('select', {}, [['private', 'Privado (recomendado para testar)'], ['unlisted', 'Não listado'], ['public', 'Público']].map(([v, n]) => el('option', { value: v, selected: c.opcoes.privacidade === v }, n)))
      : rede === 'instagram'
        ? el('select', {}, [['instagram', 'Login do Instagram (recomendado, sem Página do Facebook)'], ['facebook', 'Login do Facebook (conta ligada a uma Página)']].map(([v, n]) => el('option', { value: v, selected: c.opcoes.metodo === v }, n)))
      : rede === 'tiktok'
        ? el('select', {}, [['rascunho', 'Rascunho no app (você revisa e publica)'], ['direto', 'Publicar direto (só eu, até o app ser aprovado)']].map(([v, n]) => el('option', { value: v, selected: c.opcoes.modo === v }, n)))
        : null;
    const salvarApp = async () => {
      await api(`/api/contas/${rede}/app`, { metodo: 'PUT', corpo: { clientId: id.value, ...(segredo.value ? { clientSecret: segredo.value } : {}), opcoes: opcoes ? ({ youtube: { privacidade: opcoes.value }, instagram: { metodo: opcoes.value }, tiktok: { modo: opcoes.value } })[rede] : undefined } });
    };
    const conectar = el('button', { class: 'btn', type: 'button' }, c.conectado ? '+ Adicionar outra conta' : 'Conectar conta');
    conectar.onclick = async () => {
      try { await salvarApp(); } catch (e) { return toast(e.message, true); }
      const janelaLogin = window.open(`/api/contas/${rede}/conectar`, 'login-rede', 'width=520,height=720');
      const aoVoltar = (ev) => {
        if (ev.origin !== location.origin || ev.data?.tipo !== 'conta-redes') return;
        window.removeEventListener('message', aoVoltar);
        if (ev.data.ok) { toast(`${c.nome} conectado!`); fechar(); janelaConfig(); }
      };
      window.addEventListener('message', aoVoltar);
      if (!janelaLogin) toast('O navegador bloqueou a janela de login. Permita pop-ups para este site.', true);
    };
    // Cada conta conectada tem o seu botão de desconectar
    const listaContas = c.contas.length ? el('div', { class: 'lista-contas' }, c.contas.map((x) => el('div', { class: 'conta-linha' },
      el('span', {}, `✓ ${x.nome}`),
      el('button', { class: 'btn btn-perigo', type: 'button', onclick: async () => { await api(`/api/contas/conta/${encodeURIComponent(x.id)}`, { metodo: 'DELETE' }); toast(`${x.nome} desconectado.`); fechar(); janelaConfig(); } }, 'Desconectar')))) : null;
    const dicaOutra = c.conectado ? el('p', { class: 'dica' }, 'Para adicionar outra conta: saia da conta atual no site da rede (ou use uma janela anônima) antes de clicar em "Adicionar outra conta".') : null;
    caixa.salvarRedes.push(salvarApp);
    // Instagram: caminho mais fácil = colar o token do botão "Gerar token" do painel da Meta
    let porToken = null;
    if (rede === 'instagram') {
      const campoToken = el('input', { type: 'password', placeholder: 'Cole aqui o token (começa com IG… ou EAA…)', autocomplete: 'off' });
      const campoIg = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'Número da conta (opcional, ex.: 17841…)', autocomplete: 'off' });
      const botaoToken = el('button', { class: 'btn btn-principal', type: 'button', onclick: async () => {
        botaoToken.disabled = true;
        try {
          const r = await api('/api/contas/instagram/token', { metodo: 'POST', corpo: { token: campoToken.value, igId: campoIg.value } });
          toast(`${r.nome} conectado!`); fechar(); janelaConfig();
        } catch (e) { toast(e.message, true); botaoToken.disabled = false; }
      } }, 'Conectar com token');
      porToken = el('div', { class: 'campo caixa-token' },
        el('label', {}, 'Jeito mais fácil: token do painel da Meta'),
        el('p', { class: 'dica' }, 'No painel do app: Instagram → Configuração da API → "2. Gerar tokens de acesso" → Gerar token ao lado da sua conta. Copie e cole aqui.'),
        el('div', { class: 'linha-campos' }, campoToken, botaoToken),
        el('div', { style: { marginTop: '8px' } }, campoIg));
    }
    return el('details', { class: 'rede-caixa', open: !c.conectado && !c.configurado ? false : undefined },
      el('summary', {}, el('b', {}, c.nome), el('span', { class: c.conectado ? 'ok' : '' }, c.conectado ? ` · ${c.contas.length} ${c.contas.length === 1 ? 'conta' : 'contas'}` : c.configurado ? ' · app salvo, falta conectar' : ' · não configurado')),
      listaContas,
      porToken,
      porToken ? el('p', { class: 'dica', style: { marginTop: '14px' } }, 'Ou pelo login com janela (precisa do endereço público/túnel):') : null,
      el('p', { class: 'dica' }, 'Endereço de retorno (cole no app da rede): ', el('code', {}, c.retorno)),
      el('div', { class: 'campo' }, el('label', {}, 'App de desenvolvedor ', el('a', { href: c.painel, target: '_blank', rel: 'noopener' }, 'abrir painel ↗')), id, segredo),
      opcoes ? el('div', { class: 'campo' }, el('label', {}, { youtube: 'Privacidade dos vídeos', instagram: 'Tipo de login', tiktok: 'Como chega no TikTok' }[rede]), opcoes) : null,
      el('div', { class: 'linha-campos', style: { marginTop: '10px' } }, conectar), dicaOutra);
  };
  const caixa = { salvarRedes: [] };
  const provedor = el('select', {}, [['groq', 'Groq (grátis, recomendado)'], ['openai', 'OpenAI']].map(([v, n]) => el('option', { value: v, selected: cfg.transcricao?.provedor === v }, n)));
  const chave = el('input', { type: 'password', placeholder: cfg.transcricao ? `Chave salva (termina em ${cfg.transcricao.final})` : 'Cole a chave aqui', autocomplete: 'off' });
  const webhook = el('input', { type: 'text', value: pub.webhook, placeholder: 'https://seu-n8n.com/webhook/editor-pro' });
  const token = el('input', { type: 'password', placeholder: pub.temToken ? 'Token salvo (deixe vazio para manter)' : 'Uma senha que só você e o n8n sabem', autocomplete: 'off' });
  const urlPublica = el('input', { type: 'text', value: pub.urlPublica, placeholder: 'Opcional: https://seu-dominio.com' });
  const enviarArquivo = el('input', { type: 'checkbox', class: 'chave', checked: pub.enviarArquivo });
  const testar = el('button', { class: 'btn' }, 'Testar conexão');
  testar.onclick = async () => {
    testar.disabled = true;
    try {
      await api('/api/publicacao/config', { metodo: 'PUT', corpo: { webhook: webhook.value, urlPublica: urlPublica.value, enviarArquivo: enviarArquivo.checked, ...(token.value ? { token: token.value } : {}) } });
      const r = await api('/api/publicacao/testar', { metodo: 'POST' });
      toast(`Conexão funcionando! ${r.mensagem}`);
    } catch (e) { toast(e.message, true); }
    testar.disabled = false;
  };
  const salvar = el('button', { class: 'btn-principal' }, 'Salvar');
  const { fechar } = janela([
    el('h2', {}, 'Configurações'),
    el('p', { class: 'titulo-secao' }, 'Legendas automáticas'),
    el('p', { class: 'dica' }, 'Crie uma chave grátis em console.groq.com → API Keys e cole abaixo. Ela fica salva só no seu computador.'),
    el('div', { class: 'campo' }, el('label', {}, 'Serviço'), provedor),
    el('div', { class: 'campo' }, el('label', {}, 'Chave'), chave),
    el('p', { class: 'titulo-secao' }, 'Contas das redes (postar direto)'),
    el('p', { class: 'dica' }, 'Crie um app grátis em cada rede e conecte sua conta. Passo a passo em docs/APIS-REAIS.md.'),
    ...Object.entries(contas).map(([rede, c]) => caixaRede(rede, c)),
    el('p', { class: 'titulo-secao' }, 'IA de conteúdo (Claude)'),
    el('p', { class: 'dica' }, 'Escreve legenda, título e hashtags dos posts. Pegue a chave em console.anthropic.com → API Keys.'),
    el('div', { class: 'campo' }, el('label', {}, 'Chave da Anthropic'), chaveIA),
    el('p', { class: 'titulo-secao' }, 'Publicação automática (n8n ou Make)'),
    el('p', { class: 'dica' }, 'Importe o fluxo pronto (pasta automacoes do editor) no n8n, copie a "Production URL" do Webhook e cole aqui.'),
    el('div', { class: 'campo' }, el('label', {}, 'Endereço do webhook'), webhook),
    el('div', { class: 'campo' }, el('label', {}, 'Token de segurança'), token),
    el('div', { class: 'campo' }, el('label', {}, 'URL pública do editor'), urlPublica),
    el('label', { class: 'alternar' }, el('span', {}, 'Enviar o arquivo do vídeo junto', el('small', {}, 'Deixe ligado se o editor roda no seu computador.')), enviarArquivo),
    el('div', { class: 'botoes-acao' }, testar),
    el('div', { class: 'modal-acoes' }, el('button', { class: 'btn', onclick: () => fechar() }, 'Cancelar'), salvar),
  ]);
  salvar.onclick = async () => {
    salvar.disabled = true;
    try {
      if (chave.value.trim()) await api('/api/config', { metodo: 'PUT', corpo: { provedor: provedor.value, chave: chave.value.trim() } });
      if (chaveIA.value.trim()) await api('/api/ia/config', { metodo: 'PUT', corpo: { chave: chaveIA.value.trim() } });
      for (const salvar of caixa.salvarRedes) await salvar();
      await api('/api/publicacao/config', { metodo: 'PUT', corpo: { webhook: webhook.value, urlPublica: urlPublica.value, enviarArquivo: enviarArquivo.checked, ...(token.value ? { token: token.value } : {}) } });
      fechar();
      toast('Configurações salvas.');
    } catch (e) { toast(e.message, true); salvar.disabled = false; }
  };
}

// ---------- PROJETOS ----------
async function janelaProjetos() {
  let lista = [];
  try { lista = await api('/api/projetos'); } catch (e) { return toast(e.message, true); }
  const { fechar } = janela([
    el('h2', {}, 'Projetos'),
    el('p', { class: 'dica' }, 'Tudo é salvo sozinho enquanto você edita.'),
    el('div', { class: 'opcoes-grandes' }, Object.entries(FORMATOS).map(([id, f]) => el('button', {
      class: 'opcao-grande', onclick: async () => { await estado.salvarAgora(); await estado.novoProjeto(id); previa.ajustarTamanho(); fechar(); toast('Projeto novo criado.'); },
    }, el('b', {}, `Novo ${id}`), el('span', {}, f.dica)))),
    el('div', { class: 'lista-projetos' }, lista.map((p) => el('button', {
      onclick: async () => {
        await estado.salvarAgora();
        try { estado.carregarProjeto(await api(`/api/projetos/${p.id}`)); previa.ajustarTamanho(); linha.ajustarZoom(); fechar(); } catch (e) { toast(e.message, true); }
      },
    }, el('span', {}, el('b', {}, p.nome), ` · ${p.formato}`), el('small', {}, p.id === estado.projeto.id ? 'aberto agora' : new Date(p.atualizadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))))),
    el('div', { class: 'modal-acoes' },
      el('button', {
        class: 'btn btn-perigo', onclick: async () => {
          if (!(await confirmar('Apagar este projeto?', `"${estado.projeto.nome}" vai sumir da lista. Os vídeos da biblioteca continuam.`, 'Apagar'))) return;
          await api(`/api/projetos/${estado.projeto.id}`, { metodo: 'DELETE' });
          await estado.novoProjeto(estado.projeto.formato);
          fechar();
        },
      }, 'Apagar o projeto aberto'),
      el('button', { class: 'btn', onclick: () => fechar() }, 'Fechar')),
  ]);
}

// ---------- INÍCIO ----------
async function iniciar() {
  await carregarFontes();
  try {
    const saude = await api('/api/saude');
    if (!saude.ffmpeg) toast('FFmpeg não encontrado: dá para editar, mas não para exportar. Veja o README, passo 1.', true, 10000);
    await estado.recarregarMidias();
  } catch (e) {
    toast(e.message, true, 10000);
    return;
  }
  const pedido = location.hash.match(/^#modelo=([\w-]+)$/)?.[1];
  const ultimo = pedido || localStorage.getItem('editorpro:ultimo');
  let aberto = false;
  if (ultimo) {
    try { estado.carregarProjeto(await api(`/api/projetos/${ultimo}`)); aberto = true; } catch { /* não existe mais */ }
  }
  if (!aberto) await estado.novoProjeto('9:16');
  previa.ajustarTamanho();
  if (estado.duracao() > 0) linha.ajustarZoom();
  ligarPadrao($('barra-padrao'), { aoMudarAltura: () => previa.ajustarTamanho() });
  inspetor.renderizar();
  paineis.carregarPosts();
  window.editorPro = { estado, previa, linha }; // útil para testes automáticos e para depurar no console (F12)
  // Atalhos vindos do Painel: /editor#config, #projetos, #postar
  const atalho = location.hash.slice(1);
  if (atalho) history.replaceState(null, '', '/editor');
  if (atalho === 'config') janelaConfig();
  if (atalho === 'projetos') janelaProjetos();
  if (atalho === 'postar') paineis.abrir('prontos');
}
iniciar();
