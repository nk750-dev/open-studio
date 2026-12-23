// ============================================================
// inspetor.js — Painel da direita: as propriedades do que está selecionado
// ------------------------------------------------------------
// • Nada selecionado → configurações do projeto (formato, fundo, barra…)
// • Vídeo/imagem     → Quadro, Cor, Animação, Som e velocidade, Recorte (chroma)
// • Texto            → Texto, Estilo, Animação
// • Áudio            → Som
// Controles deslizantes mudam a prévia AO VIVO e viram UM passo no Desfazer.
// ============================================================
import { estado, selecao } from './estado.js';
import { el, icone, esc } from './ui.js';
import {
  FILTROS, ANIM_ENTRADA, ANIM_SAIDA, TRANSICOES, MOVIMENTOS, AJUSTES, FORMATOS, FONTES_TEXTO,
  corPadrao, formatarTempo, duracaoTotal,
} from '/shared/modelo.js';
import { encontrar, mudarVelocidade } from '/shared/operacoes.js';
import { ESTILOS_LEGENDA } from './texto.js';

// Acrescenta só os itens que existem (null/false viraria o texto "null" na tela)
const acrescentar = (pai, ...itens) => pai.append(...itens.flat().filter((x) => x !== null && x !== undefined && x !== false));

const CORES = { principal: 'var(--c-video)', sobreposicao: 'var(--c-sobre)', texto: 'var(--c-texto)', audio: 'var(--c-audio)' };

export class Inspetor {
  constructor(raiz, acoes) {
    this.raiz = raiz;
    this.acoes = acoes; // { removerSilencios, separarAudio, congelar, transcrever, ... }
    this.abas = { visual: 'quadro', texto: 'texto', audio: 'som' };
    this.ocupado = false;
    this.agendado = false;
    estado.ouvir((motivo) => {
      if (motivo === 'selecao') this.renderizar();
      if (motivo === 'projeto' && !this.ocupado) this.agendar();
    });
  }
  agendar() {
    if (this.agendado) return;
    this.agendado = true;
    requestAnimationFrame(() => { this.agendado = false; this.renderizar(); });
  }
  abrirAba(tipo, aba) { this.abas[tipo] = aba; this.renderizar(); }

  // ---------- EDIÇÃO SEGURA DO CLIPE SELECIONADO ----------
  // "ao vivo" (sem histórico ainda) — o histórico fecha no fim do gesto
  aoVivo(fn) {
    const id = estado.selecionado;
    this.ocupado = true;
    estado.iniciarGesto();
    estado.durante((p) => { const a = id ? encontrar(p, id) : null; fn(a ? a.clip : p, p, a); });
    this.ocupado = false;
  }
  confirmar() { this.ocupado = true; estado.finalizarGesto(); this.ocupado = false; }
  // Mudança de uma vez só (botões, caixas de seleção)
  mudar(fn) {
    const id = estado.selecionado;
    estado.mudar((p) => { const a = id ? encontrar(p, id) : null; fn(a ? a.clip : p, p, a); });
  }

  // ---------- CONTROLES ----------
  deslizante(rotulo, valor, { min, max, passo = 1, formato = (v) => v }, aplicar) {
    const saida = el('output', {}, formato(valor));
    const input = el('input', { type: 'range', min, max, step: passo, value: valor, 'aria-label': rotulo });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      saida.textContent = formato(v);
      this.aoVivo((c, p, a) => aplicar(c, v, p, a));
    });
    input.addEventListener('change', () => this.confirmar());
    // Duplo clique volta ao valor "neutro" do controle
    input.addEventListener('dblclick', () => {
      const neutro = min < 0 ? 0 : Number(input.defaultValue);
      input.value = neutro;
      input.dispatchEvent(new Event('input'));
      this.confirmar();
    });
    return el('div', { class: 'campo' }, el('div', { class: 'campo-rotulo' }, el('span', {}, rotulo), saida), input);
  }
  selecao(rotulo, valor, opcoes, aplicar) {
    const s = el('select', { 'aria-label': rotulo }, Object.entries(opcoes).map(([v, nome]) => el('option', { value: v, selected: v === valor }, nome)));
    s.addEventListener('change', () => this.mudar((c, p, a) => aplicar(c, s.value, p, a)));
    return el('div', { class: 'campo' }, el('label', {}, rotulo), s);
  }
  chave(rotulo, ligado, aplicar, explica = '') {
    const input = el('input', { type: 'checkbox', class: 'chave', checked: Boolean(ligado), 'aria-label': rotulo });
    input.addEventListener('change', () => this.mudar((c, p, a) => aplicar(c, input.checked, p, a)));
    return el('label', { class: 'alternar' }, el('span', {}, rotulo, explica ? el('small', {}, explica) : null), input);
  }
  cor(rotulo, valor, aplicar) {
    const input = el('input', { type: 'color', value: valor, 'aria-label': rotulo });
    input.addEventListener('input', () => this.aoVivo((c) => aplicar(c, input.value)));
    input.addEventListener('change', () => this.confirmar());
    return el('label', { class: 'alternar' }, el('span', {}, rotulo), input);
  }
  chips(rotulo, valor, opcoes, aplicar) {
    return el('div', { class: 'campo' }, rotulo ? el('label', {}, rotulo) : null,
      el('div', { class: 'chips' }, Object.entries(opcoes).map(([v, nome]) => el('button', {
        class: `chip${String(v) === String(valor) ? ' ativo' : ''}`, onclick: () => this.mudar((c, p, a) => aplicar(c, v, p, a)),
      }, nome))));
  }
  abasDe(tipo, lista) {
    return el('div', { class: 'insp-abas', role: 'tablist' }, Object.entries(lista).map(([id, nome]) => el('button', {
      role: 'tab', class: this.abas[tipo] === id ? 'ativa' : '', onclick: () => this.abrirAba(tipo, id),
    }, nome)));
  }
  cabecalho(titulo, sub, cor) {
    return el('div', { class: 'insp-cabeca' },
      el('h2', { class: 'insp-titulo' }, cor ? el('span', { class: 'ponto', style: { background: cor } }) : null, titulo),
      sub ? el('p', { class: 'insp-sub' }, sub) : null);
  }

  // ---------- DESENHO ----------
  renderizar() {
    if (!estado.projeto) return;
    // Se o foco está num campo de texto do inspetor, não redesenha (não atrapalha a digitação)
    if (this.raiz.contains(document.activeElement) && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') return;
    const s = selecao();
    let conteudo;
    if (!s) conteudo = this.painelProjeto();
    else if (s.trilha.tipo === 'texto') conteudo = this.painelTexto(s);
    else if (s.trilha.tipo === 'audio') conteudo = this.painelAudio(s);
    else conteudo = this.painelVisual(s);
    const rolagem = this.raiz.scrollTop;
    this.raiz.replaceChildren(...conteudo);
    this.raiz.scrollTop = rolagem;
  }

  // ===== PROJETO =====
  painelProjeto() {
    const p = estado.projeto;
    const clipes = p.trilhas.reduce((n, t) => n + t.clipes.length, 0);
    const corpo = el('div', { class: 'insp-corpo' },
      el('div', { class: 'resumo' },
        el('div', {}, el('b', {}, formatarTempo(duracaoTotal(p))), el('span', {}, 'duração')),
        el('div', {}, el('b', {}, String(clipes)), el('span', {}, clipes === 1 ? 'clipe' : 'clipes'))),
      el('p', { class: 'titulo-secao' }, 'Formato'),
      el('div', { class: 'opcoes-grandes' }, Object.entries(FORMATOS).map(([id, f]) => el('button', {
        class: `opcao-grande${p.formato === id ? ' ativa' : ''}`, onclick: () => { this.mudar((pp) => { pp.formato = id; }); estado.avisar('formato'); },
      }, el('b', {}, `${f.nome} ${id}`), el('span', {}, f.dica)))),
      this.cor('Cor de fundo', p.fundo, (pp, v) => { pp.fundo = v; }),
      this.chave('Barra de progresso', p.barraProgresso, (pp, v) => { pp.barraProgresso = v; }, 'Uma linha que cresce até o fim. Ajuda o público a assistir até o final.'),
      p.barraProgresso ? this.cor('Cor da barra', p.corBarra, (pp, v) => { pp.corBarra = v; }) : null,
      this.chave('Volume padrão das redes', p.normalizarAudio, (pp, v) => { pp.normalizarAudio = v; }, 'Deixa o som no volume que TikTok, Reels e Shorts recomendam (−14 LUFS).'),
      this.selecao('Quadros por segundo', String(p.fps), { 24: '24 (cinema)', 25: '25', 30: '30 (recomendado)', 60: '60 (games, movimento rápido)' }, (pp, v) => { pp.fps = Number(v); }),
      el('p', { class: 'titulo-secao' }, 'Atalhos'),
      el('div', { class: 'atalhos', html: [
        ['Espaço', 'tocar / pausar'], ['S', 'dividir na agulha'], ['Delete', 'apagar o selecionado'], ['Ctrl + D', 'duplicar'],
        ['Ctrl + Z', 'desfazer'], ['Ctrl + Shift + Z', 'refazer'], ['← →', 'um quadro (Shift: 1 segundo)'], ['Home / End', 'começo / fim'],
        ['+ / −', 'zoom da linha do tempo'], ['Ctrl + E', 'exportar'],
      ].map(([k, d]) => `<kbd>${k}</kbd><span>${d}</span>`).join('') }));
    return [this.cabecalho('Projeto', 'Clique num clipe da linha do tempo para editar ele.'), corpo];
  }

  // ===== VÍDEO / IMAGEM =====
  painelVisual({ clip, trilha, indice }) {
    const midia = estado.midias[clip.midiaId];
    const ehVideo = midia?.tipo === 'video';
    const abas = { quadro: 'Quadro', cor: 'Cor', animacao: trilha.tipo === 'principal' && indice > 0 ? 'Animação e transição' : 'Animação' };
    if (ehVideo) abas.som = 'Som e velocidade';
    abas.recorte = 'Recorte';
    if (!abas[this.abas.visual]) this.abas.visual = 'quadro';
    const corpo = el('div', { class: 'insp-corpo' });
    const aba = this.abas.visual;
    const pct = (v) => `${Math.round(v * 100)}%`;

    if (aba === 'quadro') {
      acrescentar(corpo, 
        this.selecao('Como ocupa a tela', clip.ajuste, AJUSTES, (c, v) => { c.ajuste = v; }),
        this.deslizante('Tamanho', clip.escala, { min: 0.1, max: 3, passo: 0.01, formato: pct }, (c, v) => { c.escala = v; }),
        this.deslizante('Posição horizontal', clip.x, { min: -0.5, max: 1.5, passo: 0.005, formato: (v) => `${Math.round((v - 0.5) * 100)}` }, (c, v) => { c.x = v; }),
        this.deslizante('Posição vertical', clip.y, { min: -0.5, max: 1.5, passo: 0.005, formato: (v) => `${Math.round((v - 0.5) * 100)}` }, (c, v) => { c.y = v; }),
        this.deslizante('Girar', clip.rotacao, { min: -180, max: 180, passo: 1, formato: (v) => `${v}°` }, (c, v) => { c.rotacao = v; }),
        this.deslizante('Opacidade', clip.opacidade, { min: 0, max: 1, passo: 0.01, formato: pct }, (c, v) => { c.opacidade = v; }),
        this.chave('Espelhar na horizontal', clip.espelharH, (c, v) => { c.espelharH = v; }),
        this.chave('Espelhar na vertical', clip.espelharV, (c, v) => { c.espelharV = v; }),
        el('div', { class: 'botoes-acao' },
          el('button', { class: 'btn', onclick: () => this.mudar((c) => { c.x = 0.5; c.y = 0.5; c.escala = 1; c.rotacao = 0; }) }, 'Voltar ao centro e tamanho original'),
          ehVideo ? el('button', { class: 'btn', html: `${icone('congelar')} Congelar o quadro da agulha`, onclick: () => this.acoes.congelar(clip.id) }) : null),
        el('p', { class: 'dica' }, 'Dica: arraste direto na prévia para mover. Use a bolinha do canto para mudar o tamanho e a de cima para girar.'),
      );
    }
    if (aba === 'cor') {
      acrescentar(corpo, 
        el('p', { class: 'titulo-secao' }, 'Filtros'),
        el('div', { class: 'grade-filtros' }, Object.entries(FILTROS).map(([id, f]) => el('button', {
          class: `filtro${clip.cor.filtro === id ? ' ativo' : ''}`, onclick: () => this.mudar((c) => { c.cor.filtro = id; }),
        }, el('i', { style: { filter: f.css || 'none' } }), f.nome))),
        el('p', { class: 'titulo-secao' }, 'Ajustes finos'),
        this.deslizante('Brilho', clip.cor.brilho, { min: -100, max: 100 }, (c, v) => { c.cor.brilho = v; }),
        this.deslizante('Contraste', clip.cor.contraste, { min: -100, max: 100 }, (c, v) => { c.cor.contraste = v; }),
        this.deslizante('Saturação', clip.cor.saturacao, { min: -100, max: 100 }, (c, v) => { c.cor.saturacao = v; }),
        this.deslizante('Temperatura', clip.cor.temperatura, { min: -100, max: 100, formato: (v) => (v > 0 ? `+${v} quente` : v < 0 ? `${v} frio` : '0') }, (c, v) => { c.cor.temperatura = v; }),
        this.deslizante('Vinheta', clip.cor.vinheta, { min: 0, max: 100 }, (c, v) => { c.cor.vinheta = v; }),
        this.deslizante('Desfoque', clip.cor.desfoque, { min: 0, max: 100 }, (c, v) => { c.cor.desfoque = v; }),
        el('div', { class: 'botoes-acao' }, el('button', { class: 'btn', onclick: () => this.mudar((c) => { c.cor = corPadrao(); }) }, 'Tirar todos os ajustes de cor')),
        el('p', { class: 'dica' }, 'Duplo clique num controle volta ele para o zero. A prévia das cores é aproximada; o vídeo exportado usa filtros profissionais do FFmpeg.'),
      );
    }
    if (aba === 'animacao') {
      if (trilha.tipo === 'principal' && indice > 0) {
        acrescentar(corpo, 
          el('p', { class: 'titulo-secao' }, 'Transição do clipe anterior para este'),
          this.chips('', clip.transicao.tipo, TRANSICOES, (c, v) => { c.transicao.tipo = v; }),
          clip.transicao.tipo !== 'nenhuma' ? this.deslizante('Duração da transição', clip.transicao.duracao, { min: 0.1, max: 2, passo: 0.05, formato: (v) => `${v.toFixed(2)} s` }, (c, v) => { c.transicao.duracao = v; }) : null,
          el('div', { class: 'botoes-acao' }, el('button', { class: 'btn', onclick: () => this.acoes.transicaoEmTodos(clip.transicao) }, 'Usar esta transição em todos os cortes')),
        );
      }
      acrescentar(corpo, 
        el('p', { class: 'titulo-secao' }, 'Entrada'),
        this.selecao('Como aparece', clip.animEntrada.tipo, ANIM_ENTRADA, (c, v) => { c.animEntrada.tipo = v; }),
        clip.animEntrada.tipo !== 'nenhuma' ? this.deslizante('Duração', clip.animEntrada.duracao, { min: 0.1, max: 2, passo: 0.05, formato: (v) => `${v.toFixed(2)} s` }, (c, v) => { c.animEntrada.duracao = v; }) : null,
        el('p', { class: 'titulo-secao' }, 'Saída'),
        this.selecao('Como some', clip.animSaida.tipo, ANIM_SAIDA, (c, v) => { c.animSaida.tipo = v; }),
        clip.animSaida.tipo !== 'nenhuma' ? this.deslizante('Duração', clip.animSaida.duracao, { min: 0.1, max: 2, passo: 0.05, formato: (v) => `${v.toFixed(2)} s` }, (c, v) => { c.animSaida.duracao = v; }) : null,
        el('p', { class: 'titulo-secao' }, 'Movimento de câmera'),
        this.chips('', clip.movimento, MOVIMENTOS, (c, v) => { c.movimento = v; }),
        el('p', { class: 'dica' }, 'Movimento lento dá vida a fotos e vídeos parados (o famoso efeito Ken Burns).'),
      );
    }
    if (aba === 'som') {
      acrescentar(corpo, 
        el('p', { class: 'titulo-secao' }, 'Velocidade'),
        el('div', { class: 'chips' }, [0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((v) => el('button', {
          class: `chip${clip.velocidade === v ? ' ativo' : ''}`,
          onclick: () => estado.mudar((p) => mudarVelocidade(p, clip.id, v)),
        }, `${v}×`))),
        this.deslizante('Velocidade livre', clip.velocidade, { min: 0.25, max: 4, passo: 0.05, formato: (v) => `${v.toFixed(2)}×` }, (c, v, p) => { mudarVelocidade(p, c.id, v); }),
        el('p', { class: 'titulo-secao' }, 'Som'),
        midia?.temAudio ? null : el('p', { class: 'dica' }, 'Este vídeo não tem som.'),
        this.deslizante('Volume', clip.volume, { min: 0, max: 2, passo: 0.01, formato: (v) => `${Math.round(v * 100)}%` }, (c, v) => { c.volume = v; }),
        this.chave('Sem som', clip.mudo, (c, v) => { c.mudo = v; }),
        this.deslizante('Aumentar no começo (fade in)', clip.fadeIn, { min: 0, max: 5, passo: 0.1, formato: (v) => `${v.toFixed(1)} s` }, (c, v) => { c.fadeIn = v; }),
        this.deslizante('Abaixar no fim (fade out)', clip.fadeOut, { min: 0, max: 5, passo: 0.1, formato: (v) => `${v.toFixed(1)} s` }, (c, v) => { c.fadeOut = v; }),
        this.chave('Voz de estúdio', clip.melhorarVoz, (c, v) => { c.melhorarVoz = v; }, 'Tira chiado e vento e equilibra o volume da fala.'),
        el('div', { class: 'botoes-acao' },
          el('button', { class: 'btn', html: `${icone('silencio')} Cortar silêncios (jump cut)`, onclick: () => this.acoes.removerSilencios(clip.id) }),
          el('button', { class: 'btn', html: `${icone('separar')} Separar o áudio`, onclick: () => this.acoes.separarAudio(clip.id) }),
          el('button', { class: 'btn', html: `${icone('texto')} Gerar legendas da fala`, onclick: () => this.acoes.abrirLegendas(clip.id) })),
      );
    }
    if (aba === 'recorte') {
      acrescentar(corpo, 
        this.chave('Tirar o fundo verde (chroma key)', clip.chroma.ativo, (c, v) => { c.chroma.ativo = v; }, 'Para vídeos gravados com tela verde ou azul.'),
        clip.chroma.ativo ? this.cor('Cor a remover', clip.chroma.cor, (c, v) => { c.chroma.cor = v; }) : null,
        clip.chroma.ativo ? this.deslizante('Quanto remover', clip.chroma.similaridade, { min: 0.01, max: 0.8, passo: 0.01, formato: (v) => v.toFixed(2) }, (c, v) => { c.chroma.similaridade = v; }) : null,
        clip.chroma.ativo ? this.deslizante('Suavidade da borda', clip.chroma.suavidade, { min: 0, max: 0.5, passo: 0.01, formato: (v) => v.toFixed(2) }, (c, v) => { c.chroma.suavidade = v; }) : null,
        clip.chroma.ativo ? el('div', { class: 'chips' }, [['#00ff00', 'Verde'], ['#0047bb', 'Azul'], ['#ffffff', 'Branco'], ['#000000', 'Preto']].map(([cor, nome]) =>
          el('button', { class: 'chip', onclick: () => this.mudar((c) => { c.chroma.cor = cor; }) }, nome))) : null,
        el('p', { class: 'dica' }, 'Coloque o vídeo com fundo verde numa trilha de sobreposição, por cima do vídeo principal.'),
      );
    }
    const sub = `${midia?.nome || 'Mídia ausente'} · ${formatarTempo(clip.duracao, 2)}${trilha.tipo === 'principal' ? ` · clipe ${indice + 1}` : ''}`;
    return [this.cabecalho(ehVideo ? 'Vídeo' : 'Imagem', sub, CORES[trilha.tipo]), this.abasDe('visual', abas), corpo];
  }

  // ===== TEXTO =====
  painelTexto({ clip, trilha }) {
    const abas = { texto: 'Texto', estilo: 'Estilo', animacao: 'Animação' };
    if (!abas[this.abas.texto]) this.abas.texto = 'texto';
    const corpo = el('div', { class: 'insp-corpo' });
    const aba = this.abas.texto;
    if (aba === 'texto') {
      const area = el('textarea', { 'aria-label': 'Texto', maxlength: 500, rows: 4 });
      area.value = clip.texto;
      area.addEventListener('input', () => this.aoVivo((c) => { c.texto = area.value; }));
      area.addEventListener('change', () => this.confirmar());
      area.addEventListener('blur', () => this.confirmar());
      acrescentar(corpo, 
        el('div', { class: 'campo' }, el('label', {}, 'O que vai escrito'), area),
        this.selecao('Fonte', clip.fonte, Object.fromEntries(FONTES_TEXTO.map((f) => [f, f])), (c, v) => { c.fonte = v; }),
        this.deslizante('Tamanho da letra', clip.tamanho, { min: 16, max: 240, passo: 1, formato: (v) => `${v}` }, (c, v) => { c.tamanho = v; }),
        this.chips('Alinhamento', clip.alinhamento, { left: 'Esquerda', center: 'Centro', right: 'Direita' }, (c, v) => { c.alinhamento = v; }),
        this.chave('Tudo em MAIÚSCULAS', clip.maiusculas, (c, v) => { c.maiusculas = v; }),
        this.deslizante('Largura máxima da linha', clip.larguraMax, { min: 0.2, max: 1, passo: 0.01, formato: (v) => `${Math.round(v * 100)}%` }, (c, v) => { c.larguraMax = v; }),
        this.deslizante('Posição horizontal', clip.x, { min: 0, max: 1, passo: 0.005, formato: (v) => `${Math.round((v - 0.5) * 100)}` }, (c, v) => { c.x = v; }),
        this.deslizante('Posição vertical', clip.y, { min: 0, max: 1, passo: 0.005, formato: (v) => `${Math.round((v - 0.5) * 100)}` }, (c, v) => { c.y = v; }),
        this.deslizante('Girar', clip.rotacao, { min: -180, max: 180, passo: 1, formato: (v) => `${v}°` }, (c, v) => { c.rotacao = v; }),
        this.deslizante('Opacidade', clip.opacidade, { min: 0, max: 1, passo: 0.01, formato: (v) => `${Math.round(v * 100)}%` }, (c, v) => { c.opacidade = v; }),
      );
    }
    if (aba === 'estilo') {
      acrescentar(corpo, 
        el('p', { class: 'titulo-secao' }, 'Estilos prontos'),
        el('div', { class: 'chips' }, Object.values(ESTILOS_LEGENDA).map((e) => el('button', {
          class: 'chip', onclick: () => this.mudar((c) => { const { y, ...resto } = e.estilo; Object.assign(c, resto); }),
        }, e.nome))),
        el('p', { class: 'titulo-secao' }, 'Cores'),
        this.cor('Cor da letra', clip.cor, (c, v) => { c.cor = v; }),
        this.cor('Cor da palavra em destaque', clip.destaqueCor, (c, v) => { c.destaqueCor = v; }),
        this.deslizante('Palavra em destaque', clip.destaqueIndice, { min: -1, max: Math.max(0, clip.texto.split(/\s+/).filter(Boolean).length - 1), passo: 1, formato: (v) => (v < 0 ? 'nenhuma' : `${v + 1}ª`) }, (c, v) => { c.destaqueIndice = v; }),
        el('p', { class: 'titulo-secao' }, 'Contorno e sombra'),
        this.deslizante('Grossura do contorno', clip.contornoLargura, { min: 0, max: 20, passo: 0.5 }, (c, v) => { c.contornoLargura = v; }),
        clip.contornoLargura > 0 ? this.cor('Cor do contorno', clip.contornoCor, (c, v) => { c.contornoCor = v; }) : null,
        this.chave('Sombra', clip.sombra, (c, v) => { c.sombra = v; }),
        el('p', { class: 'titulo-secao' }, 'Caixa de fundo'),
        this.chave('Mostrar caixa atrás do texto', clip.fundoAtivo, (c, v) => { c.fundoAtivo = v; }),
        clip.fundoAtivo ? this.cor('Cor da caixa', clip.fundoCor, (c, v) => { c.fundoCor = v; }) : null,
        clip.fundoAtivo ? this.deslizante('Transparência da caixa', clip.fundoOpacidade, { min: 0, max: 1, passo: 0.01, formato: (v) => `${Math.round(v * 100)}%` }, (c, v) => { c.fundoOpacidade = v; }) : null,
      );
    }
    if (aba === 'animacao') {
      acrescentar(corpo, 
        el('p', { class: 'titulo-secao' }, 'Entrada'),
        this.chips('', clip.animEntrada.tipo, ANIM_ENTRADA, (c, v) => { c.animEntrada.tipo = v; }),
        clip.animEntrada.tipo !== 'nenhuma' ? this.deslizante('Duração', clip.animEntrada.duracao, { min: 0.1, max: 2, passo: 0.05, formato: (v) => `${v.toFixed(2)} s` }, (c, v) => { c.animEntrada.duracao = v; }) : null,
        el('p', { class: 'titulo-secao' }, 'Saída'),
        this.chips('', clip.animSaida.tipo, ANIM_SAIDA, (c, v) => { c.animSaida.tipo = v; }),
        clip.animSaida.tipo !== 'nenhuma' ? this.deslizante('Duração', clip.animSaida.duracao, { min: 0.1, max: 2, passo: 0.05, formato: (v) => `${v.toFixed(2)} s` }, (c, v) => { c.animSaida.duracao = v; }) : null,
      );
    }
    return [this.cabecalho('Texto', `${esc(clip.texto).slice(0, 60)} · ${formatarTempo(clip.duracao, 2)}`, CORES[trilha.tipo]), this.abasDe('texto', abas), corpo];
  }

  // ===== ÁUDIO =====
  painelAudio({ clip, trilha }) {
    const midia = estado.midias[clip.midiaId];
    const corpo = el('div', { class: 'insp-corpo' },
      this.deslizante('Volume', clip.volume, { min: 0, max: 2, passo: 0.01, formato: (v) => `${Math.round(v * 100)}%` }, (c, v) => { c.volume = v; }),
      this.deslizante('Aumentar no começo (fade in)', clip.fadeIn, { min: 0, max: 8, passo: 0.1, formato: (v) => `${v.toFixed(1)} s` }, (c, v) => { c.fadeIn = v; }),
      this.deslizante('Abaixar no fim (fade out)', clip.fadeOut, { min: 0, max: 8, passo: 0.1, formato: (v) => `${v.toFixed(1)} s` }, (c, v) => { c.fadeOut = v; }),
      this.chave('Abaixar quando alguém fala', clip.abaixarSobVoz, (c, v) => { c.abaixarSobVoz = v; }, 'Ideal para música de fundo: ela some um pouco durante a fala e volta depois.'),
      this.chave('Voz de estúdio', clip.melhorarVoz, (c, v) => { c.melhorarVoz = v; }, 'Para narrações: tira chiado e equilibra o volume.'),
      el('p', { class: 'titulo-secao' }, 'Velocidade'),
      el('div', { class: 'chips' }, [0.75, 1, 1.25, 1.5, 2].map((v) => el('button', {
        class: `chip${clip.velocidade === v ? ' ativo' : ''}`, onclick: () => estado.mudar((p) => mudarVelocidade(p, clip.id, v)),
      }, `${v}×`))),
      el('div', { class: 'botoes-acao' },
        el('button', { class: 'btn', html: `${icone('silencio')} Cortar silêncios`, onclick: () => this.acoes.removerSilencios(clip.id) }),
        el('button', { class: 'btn', html: `${icone('texto')} Gerar legendas desta fala`, onclick: () => this.acoes.abrirLegendas(clip.id) })),
    );
    return [this.cabecalho('Áudio', `${midia?.nome || 'Mídia ausente'} · ${formatarTempo(clip.duracao, 2)}`, CORES[trilha.tipo]), corpo];
  }
}
