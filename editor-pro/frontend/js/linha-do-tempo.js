// ============================================================
// linha-do-tempo.js — A linha do tempo (trilhas e clipes)
// ------------------------------------------------------------
// O que dá para fazer aqui:
//   • clicar num clipe → seleciona (as propriedades aparecem à direita)
//   • arrastar um clipe → move (na trilha principal, reordena)
//   • arrastar a borda de um clipe → apara (corta o começo ou o fim)
//   • clicar/arrastar na régua → move a agulha
//   • Ctrl + rodinha do mouse → zoom
//   • soltar uma mídia da biblioteca numa trilha → adiciona ali
// Toda mudança passa por estado.mudar/durante: assim o Desfazer funciona.
// ============================================================
import { estado } from './estado.js';
import { icone, el, toast } from './ui.js';
import { duracaoTransicao, TRANSICOES, formatarTempo } from '/shared/modelo.js';
import {
  moverPara, reordenarPrincipal, aparar, pontosDeEncaixe, encaixar, adicionarMidia, encontrar,
} from '/shared/operacoes.js';

const CORES = { principal: 'var(--c-video)', sobreposicao: 'var(--c-sobre)', texto: 'var(--c-texto)', audio: 'var(--c-audio)' };
const ondas = new Map(); // midiaId -> picos (carregados uma vez)

export class LinhaDoTempo {
  constructor(raiz, { aoAbrirTransicao } = {}) {
    this.raiz = raiz;
    this.aoAbrirTransicao = aoAbrirTransicao;
    this.arraste = null;
    this.cabeca = 150; // largura da coluna com o nome das trilhas (igual ao CSS)
    this.raiz.addEventListener('wheel', (e) => this.rodinha(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.mover(e));
    window.addEventListener('pointerup', (e) => this.soltar(e));
    window.addEventListener('pointercancel', (e) => this.soltar(e));
    new ResizeObserver(() => this.renderizar()).observe(raiz);
  }

  get pps() { return estado.zoom; } // pixels por segundo
  xParaTempo(clientX) {
    const pista = this.raiz.querySelector('.tl-pista');
    const r = pista ? pista.getBoundingClientRect() : this.raiz.getBoundingClientRect();
    return Math.max(0, (clientX - r.left) / this.pps);
  }

  // Ordem na tela: visuais de cima (mais à frente) para baixo, depois as de áudio
  trilhasNaTela() {
    const p = estado.projeto;
    const visuais = p.trilhas.filter((t) => t.tipo !== 'audio').reverse();
    return [...visuais, ...p.trilhas.filter((t) => t.tipo === 'audio')];
  }

  // ---------- DESENHO COMPLETO ----------
  renderizar() {
    const p = estado.projeto;
    if (!p) return;
    const rolagem = { x: this.raiz.scrollLeft, y: this.raiz.scrollTop };
    const larguraVisivel = this.raiz.clientWidth - this.cabeca;
    const D = estado.duracao();
    const largura = Math.max(larguraVisivel, (D + 8) * this.pps);

    const conteudo = el('div', { class: 'tl-conteudo', style: { width: `${largura + this.cabeca}px` } });
    // Régua
    const regua = el('div', { class: 'tl-regua', title: 'Clique ou arraste para mover a agulha' });
    const canvasRegua = el('canvas', { width: Math.min(32000, Math.ceil(largura)), height: 26 });
    canvasRegua.style.width = `${Math.min(32000, Math.ceil(largura))}px`;
    regua.append(canvasRegua);
    regua.addEventListener('pointerdown', (e) => this.iniciarAgulha(e));
    conteudo.append(regua);
    this.desenharRegua(canvasRegua);

    for (const trilha of this.trilhasNaTela()) conteudo.append(this.linhaDaTrilha(trilha));

    if (!p.trilhas.some((t) => t.clipes.length)) {
      conteudo.append(el('div', { class: 'tl-vazia' }, 'Sua linha do tempo está vazia. Arraste uma mídia da esquerda para cá.'));
    }
    const agulha = el('div', { class: 'tl-agulha' });
    conteudo.append(agulha);
    this.agulha = agulha;
    this.raiz.replaceChildren(conteudo);
    this.raiz.scrollLeft = rolagem.x;
    this.raiz.scrollTop = rolagem.y;
    this.posicionarAgulha();
  }

  linhaDaTrilha(trilha) {
    const linha = el('div', { class: `tl-linha ${trilha.tipo}`, 'data-trilha': trilha.id });
    // Cabeça: nome + botões de esconder / silenciar
    const cab = el('div', { class: 'tl-cabeca' },
      el('span', { class: 'cor', style: { background: CORES[trilha.tipo] } }),
      el('span', { class: 'nome', title: trilha.nome }, trilha.nome));
    if (trilha.tipo !== 'audio') {
      cab.append(el('button', {
        class: trilha.oculta ? 'desligado' : '', title: trilha.oculta ? 'Mostrar trilha' : 'Esconder trilha', 'aria-label': trilha.oculta ? 'Mostrar trilha' : 'Esconder trilha',
        html: icone(trilha.oculta ? 'olhoFechado' : 'olho'),
        onclick: () => estado.mudar((p) => { p.trilhas.find((t) => t.id === trilha.id).oculta = !trilha.oculta; }),
      }));
    }
    if (trilha.tipo !== 'texto') {
      cab.append(el('button', {
        class: trilha.muda ? 'desligado' : '', title: trilha.muda ? 'Ligar o som da trilha' : 'Silenciar trilha', 'aria-label': trilha.muda ? 'Ligar o som' : 'Silenciar',
        html: icone(trilha.muda ? 'mudo' : 'som'),
        onclick: () => estado.mudar((p) => { p.trilhas.find((t) => t.id === trilha.id).muda = !trilha.muda; }),
      }));
    }
    if (trilha.tipo !== 'principal') {
      cab.append(el('button', {
        class: 'apagar-trilha', title: 'Apagar trilha', 'aria-label': 'Apagar trilha', html: icone('lixo'),
        onclick: () => {
          if (trilha.clipes.length && !window.confirm(`Apagar a trilha "${trilha.nome}" e os ${trilha.clipes.length} clipes dela?`)) return;
          estado.mudar((p) => { p.trilhas = p.trilhas.filter((t) => t.id !== trilha.id); });
        },
      }));
    }

    const pista = el('div', { class: 'tl-pista', 'data-tipo': trilha.tipo });
    pista.addEventListener('pointerdown', (e) => {
      if (e.target !== pista) return;
      estado.selecionar(null);
      this.iniciarAgulha(e);
    });
    // Soltar mídia vinda da biblioteca
    pista.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes('application/x-midia')) return;
      e.preventDefault();
      pista.classList.add('alvo');
    });
    pista.addEventListener('dragleave', () => pista.classList.remove('alvo'));
    pista.addEventListener('drop', (e) => {
      pista.classList.remove('alvo');
      const id = e.dataTransfer.getData('application/x-midia');
      const midia = estado.midias[id];
      if (!midia) return;
      e.preventDefault();
      this.soltarMidia(midia, trilha, this.xParaTempo(e.clientX));
    });

    trilha.clipes.forEach((clip, i) => pista.append(this.elementoClipe(clip, trilha, i)));
    // Marcadores de transição entre clipes da principal
    if (trilha.tipo === 'principal') {
      trilha.clipes.forEach((clip, i) => {
        if (i === 0) return;
        const d = duracaoTransicao(trilha.clipes[i - 1], clip);
        const tem = clip.transicao.tipo !== 'nenhuma';
        pista.append(el('button', {
          class: `transicao-marca${tem ? ' tem' : ''}`, style: { left: `${(clip.inicio + d / 2) * this.pps}px` },
          title: tem ? `Transição: ${TRANSICOES[clip.transicao.tipo]}` : 'Adicionar transição', 'aria-label': 'Transição',
          onclick: (e) => { e.stopPropagation(); estado.selecionar(clip.id); this.aoAbrirTransicao?.(); },
        }));
      });
    }
    linha.append(cab, pista);
    return linha;
  }

  elementoClipe(clip, trilha, indice) {
    const midia = estado.midias[clip.midiaId];
    const w = Math.max(4, clip.duracao * this.pps);
    const div = el('div', {
      class: `clipe${estado.selecionado === clip.id ? ' selecionado' : ''}`, 'data-id': clip.id, tabindex: 0,
      style: { left: `${clip.inicio * this.pps}px`, width: `${w}px`, '--cor': CORES[trilha.tipo] },
      title: trilha.tipo === 'texto' ? clip.texto : midia?.nome || 'Mídia não encontrada',
    });
    div.style.setProperty('--cor', CORES[trilha.tipo]);
    // Tira de quadros (vídeo/imagem): mostra o trecho certo do arquivo
    if (midia && midia.tipo !== 'audio' && midia.tira) {
      const tira = el('div', { class: 'tira' });
      tira.style.backgroundImage = `url("/arquivos/midias/${encodeURIComponent(midia.tira)}")`;
      if (midia.tipo === 'video') {
        const larguraTotal = (midia.duracao / clip.velocidade) * this.pps;
        tira.style.backgroundSize = `${larguraTotal}px 100%`;
        tira.style.backgroundPosition = `${-(clip.entrada / clip.velocidade) * this.pps}px 0`;
        tira.style.backgroundRepeat = 'no-repeat';
      } else tira.style.backgroundSize = 'auto 100%';
      div.append(tira);
    }
    // Onda do som (trilhas de áudio)
    if (midia && trilha.tipo === 'audio' && midia.onda) {
      const c = el('canvas', { class: 'onda' });
      div.append(c);
      this.desenharOnda(c, clip, midia, w);
    }
    const rotulo = trilha.tipo === 'texto' ? clip.texto.replace(/\n/g, ' ') : midia?.nome || 'Mídia ausente';
    div.append(el('span', { class: 'rotulo' }, rotulo));
    const selos = [];
    if (clip.velocidade && clip.velocidade !== 1) selos.push(`${clip.velocidade}×`);
    if (clip.mudo) selos.push('mudo');
    if (clip.chroma?.ativo) selos.push('chroma');
    if (selos.length) div.append(el('span', { class: 'selo' }, selos.join(' · ')));
    div.append(el('span', { class: 'alca alca-i', 'data-lado': 'inicio', title: 'Arraste para cortar o começo' }));
    div.append(el('span', { class: 'alca alca-f', 'data-lado': 'fim', title: 'Arraste para cortar o fim' }));

    div.addEventListener('pointerdown', (e) => this.iniciarArraste(e, clip, trilha, indice));
    div.addEventListener('keydown', (e) => { if (e.key === 'Enter') estado.selecionar(clip.id); });
    return div;
  }

  async desenharOnda(canvas, clip, midia, w) {
    let picos = ondas.get(midia.id);
    if (!picos) {
      try {
        picos = await (await fetch(`/arquivos/midias/${encodeURIComponent(midia.onda)}`)).json();
        ondas.set(midia.id, picos);
      } catch { return; }
    }
    const largura = Math.min(4000, Math.ceil(w));
    const altura = 38;
    canvas.width = largura;
    canvas.height = altura;
    canvas.style.width = `${largura}px`;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(160, 255, 236, 0.75)';
    // Normaliza pelo pico mais alto: músicas baixinhas também aparecem bem
    const maior = Math.max(1, ...picos);
    for (let x = 0; x < largura; x += 2) {
      const tempo = clip.entrada + (x / this.pps) * clip.velocidade;
      const i = Math.floor((tempo / midia.duracao) * picos.length);
      const v = (picos[Math.min(picos.length - 1, Math.max(0, i))] || 0) / maior;
      const h = Math.max(1, v * altura * 0.9 * Math.min(1.5, clip.volume));
      ctx.fillRect(x, altura - h, 1.5, h);
    }
  }

  desenharRegua(canvas) {
    const ctx = canvas.getContext('2d');
    const pps = this.pps;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Escolhe um intervalo de marcação que não fique apertado
    const passos = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
    const passo = passos.find((p) => p * pps >= 64) || 600;
    const menor = passo / 5;
    ctx.fillStyle = '#7d8494';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    for (let t = 0; t * pps < canvas.width; t += menor) {
      const x = Math.round(t * pps) + 0.5;
      const principal = Math.abs(t / passo - Math.round(t / passo)) < 1e-6;
      ctx.fillRect(x, principal ? 12 : 19, 1, principal ? 14 : 7);
      if (principal) ctx.fillText(formatarTempo(t, passo < 1 ? 1 : 0), x + 3, 3);
    }
  }

  posicionarAgulha() {
    if (!this.agulha) return;
    this.agulha.style.left = `${this.cabeca + estado.tempo * this.pps}px`;
  }
  // Mantém a agulha à vista enquanto o vídeo toca
  seguirAgulha() {
    const x = estado.tempo * this.pps;
    const vis = this.raiz.clientWidth - this.cabeca;
    if (x < this.raiz.scrollLeft || x > this.raiz.scrollLeft + vis - 40) this.raiz.scrollLeft = Math.max(0, x - vis * 0.2);
  }

  // ---------- AGULHA ----------
  iniciarAgulha(e) {
    if (e.button !== 0) return;
    estado.irPara(this.xParaTempo(e.clientX));
    this.arraste = { modo: 'agulha' };
  }

  // ---------- ARRASTAR CLIPES ----------
  iniciarArraste(e, clip, trilha, indice) {
    if (e.button !== 0) return;
    e.stopPropagation();
    estado.selecionar(clip.id);
    const lado = e.target.dataset?.lado;
    this.arraste = {
      modo: lado ? 'aparar' : 'mover', lado, id: clip.id, trilhaTipo: trilha.tipo, indice,
      x0: e.clientX, y0: e.clientY, original: JSON.parse(JSON.stringify(clip)), comecou: false,
    };
  }

  mover(e) {
    const a = this.arraste;
    if (!a) return;
    if (a.modo === 'agulha') { estado.irPara(this.xParaTempo(e.clientX)); return; }
    if (!a.comecou) {
      if (Math.abs(e.clientX - a.x0) < 4 && Math.abs(e.clientY - a.y0) < 4) return; // clique simples, não arraste
      a.comecou = true;
      estado.iniciarGesto();
    }
    const dt = (e.clientX - a.x0) / this.pps;
    const tolerancia = 9 / this.pps;
    const pontos = estado.ima ? pontosDeEncaixe(estado.projeto, a.id, estado.tempo) : [];
    const midia = estado.midias[a.original.midiaId];

    if (a.modo === 'aparar') {
      estado.durante((p) => {
        const achado = encontrar(p, a.id);
        if (!achado) return;
        Object.assign(achado.clip, JSON.parse(JSON.stringify(a.original)));
        const borda = a.lado === 'fim' ? a.original.inicio + a.original.duracao + dt : a.original.inicio + dt;
        const valor = estado.ima && a.trilhaTipo !== 'principal' ? encaixar(borda, pontos, tolerancia) : estado.ima && a.lado === 'fim' ? encaixar(borda, pontos, tolerancia) : borda;
        aparar(p, a.id, a.lado, valor, midia);
      });
      return;
    }

    if (a.trilhaTipo === 'principal') {
      // Reordenar: mostra onde o clipe vai entrar
      const elClipe = this.raiz.querySelector(`.clipe[data-id="${a.id}"]`);
      if (elClipe) { elClipe.classList.add('arrastando'); elClipe.style.transform = `translateX(${e.clientX - a.x0}px)`; }
      const t = this.xParaTempo(e.clientX);
      const outros = estado.projeto.trilhas.find((x) => x.tipo === 'principal').clipes;
      let novo = outros.length;
      for (let i = 0; i < outros.length; i++) {
        if (t < outros[i].inicio + outros[i].duracao / 2) { novo = i; break; }
      }
      a.novoIndice = novo;
      const pista = this.raiz.querySelector('.tl-linha.principal .tl-pista');
      let marca = pista?.querySelector('.insercao');
      if (pista && !marca) { marca = el('div', { class: 'insercao' }); pista.append(marca); }
      if (marca) {
        const x = novo < outros.length ? outros[novo].inicio : outros.at(-1).inicio + outros.at(-1).duracao;
        marca.style.left = `${x * this.pps}px`;
      }
      return;
    }

    // Trilhas livres: move no tempo e pode trocar de trilha (do mesmo tipo)
    let inicio = Math.max(0, a.original.inicio + dt);
    if (estado.ima) {
      const pelaFrente = encaixar(inicio, pontos, tolerancia);
      const porTras = encaixar(inicio + a.original.duracao, pontos, tolerancia) - a.original.duracao;
      if (pelaFrente !== inicio) inicio = pelaFrente; else if (porTras !== inicio) inicio = Math.max(0, porTras);
    }
    const linha = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tl-linha');
    const destino = linha && estado.projeto.trilhas.find((t) => t.id === linha.dataset.trilha && t.tipo === a.trilhaTipo);
    estado.durante((p) => moverPara(p, a.id, inicio, destino?.id));
  }

  soltar() {
    const a = this.arraste;
    this.arraste = null;
    if (!a || a.modo === 'agulha') return;
    if (a.modo === 'mover' && a.trilhaTipo === 'principal' && a.comecou && a.novoIndice !== undefined) {
      estado.durante((p) => reordenarPrincipal(p, a.id, a.novoIndice));
    }
    if (a.comecou) estado.finalizarGesto();
    this.renderizar();
  }

  // ---------- SOLTAR MÍDIA DA BIBLIOTECA ----------
  soltarMidia(midia, trilha, t) {
    let destino = trilha.tipo === 'principal' ? 'principal' : trilha.tipo === 'audio' ? 'audio' : 'sobreposicao';
    if (midia.tipo === 'audio') destino = 'audio';
    if (destino === 'audio' && midia.tipo === 'imagem') { toast('Imagens não têm som: solte na trilha principal ou de sobreposição.', true); return; }
    const { W, H } = { W: 1080, H: 1920, ...this.dimensoes?.() };
    estado.mudar((p) => {
      const c = adicionarMidia(p, midia, { destino, t, W, H });
      // Se soltou numa trilha livre do tipo certo, tenta deixar o clipe exatamente nela
      if (trilha.tipo !== 'principal' && trilha.tipo === (destino === 'audio' ? 'audio' : 'sobreposicao')) {
        const ocupada = trilha.clipes.some((x) => x.id !== c.id && t < x.inicio + x.duracao && t + c.duracao > x.inicio);
        if (!ocupada) moverPara(p, c.id, t, trilha.id);
      }
      estado.selecionado = c.id;
    });
    estado.avisar('selecao');
  }

  // ---------- ZOOM ----------
  rodinha(e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const antes = this.xParaTempo(e.clientX);
    this.definirZoom(estado.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    // Mantém o ponto sob o mouse no mesmo lugar
    const pista = this.raiz.querySelector('.tl-pista');
    if (pista) this.raiz.scrollLeft += antes * this.pps - (e.clientX - pista.getBoundingClientRect().left);
  }
  definirZoom(z) {
    estado.zoom = Math.min(600, Math.max(4, z));
    estado.avisar('zoom');
    this.renderizar();
  }
  ajustarZoom() {
    const D = Math.max(1, estado.duracao());
    this.definirZoom((this.raiz.clientWidth - this.cabeca - 40) / D);
    this.raiz.scrollLeft = 0;
  }
}
