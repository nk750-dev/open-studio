// ============================================================
// estado.js — A "memória" do editor
// Guarda o projeto aberto, as mídias, o que está selecionado, o tempo da agulha
// e o histórico para Desfazer/Refazer. Quem quiser saber de mudanças "escuta":
//   estado.ouvir((motivo) => ...)
// motivos: 'projeto' (edição), 'selecao', 'tempo', 'midias', 'zoom'
// ============================================================
import { api } from './api.js';
import { aplicarLayout, duracaoTotal, normalizarProjeto, projetoNovo } from '/shared/modelo.js';

const LIMITE_HISTORICO = 120;

export const estado = {
  projeto: null,
  midias: {},        // id -> mídia
  selecionado: null, // id do clipe selecionado
  tempo: 0,          // posição da agulha (segundos)
  zoom: 60,          // pixels por segundo na linha do tempo
  ima: true,         // "ímã": clipes grudam nas bordas dos outros
  tocando: false,

  _ouvintes: new Set(),
  _desfazer: [],
  _refazer: [],
  _gesto: null,
  _timerSalvar: null,

  ouvir(fn) { this._ouvintes.add(fn); return () => this._ouvintes.delete(fn); },
  avisar(motivo) {
    for (const fn of this._ouvintes) {
      try { fn(motivo); } catch (e) { console.error(e); }
    }
  },

  duracao() { return this.projeto ? duracaoTotal(this.projeto) : 0; },

  /**
   * Faz uma edição COM direito a desfazer.
   * @param fn função que muda this.projeto
   */
  mudar(fn) {
    const antes = JSON.stringify(this.projeto);
    const resultado = fn(this.projeto);
    aplicarLayout(this.projeto);
    if (JSON.stringify(this.projeto) !== antes) {
      this._desfazer.push(antes);
      if (this._desfazer.length > LIMITE_HISTORICO) this._desfazer.shift();
      this._refazer = [];
      this._mudou();
    }
    return resultado;
  },

  // Gestos longos (arrastar clipe, mexer num controle deslizante): um só passo no histórico
  iniciarGesto() { if (!this._gesto) this._gesto = JSON.stringify(this.projeto); },
  durante(fn) { fn(this.projeto); aplicarLayout(this.projeto); this.avisar('projeto'); },
  finalizarGesto() {
    if (!this._gesto) return;
    const antes = this._gesto;
    this._gesto = null;
    if (JSON.stringify(this.projeto) !== antes) {
      this._desfazer.push(antes);
      if (this._desfazer.length > LIMITE_HISTORICO) this._desfazer.shift();
      this._refazer = [];
      this._mudou();
    }
  },

  podeDesfazer() { return this._desfazer.length > 0; },
  podeRefazer() { return this._refazer.length > 0; },
  desfazer() {
    if (!this._desfazer.length) return false;
    this._refazer.push(JSON.stringify(this.projeto));
    this.projeto = JSON.parse(this._desfazer.pop());
    this._validarSelecao();
    this._mudou();
    return true;
  },
  refazer() {
    if (!this._refazer.length) return false;
    this._desfazer.push(JSON.stringify(this.projeto));
    this.projeto = JSON.parse(this._refazer.pop());
    this._validarSelecao();
    this._mudou();
    return true;
  },

  selecionar(id) {
    if (this.selecionado === id) return;
    this.selecionado = id;
    this.avisar('selecao');
  },
  _validarSelecao() {
    if (this.selecionado && !this.projeto.trilhas.some((t) => t.clipes.some((c) => c.id === this.selecionado))) this.selecionado = null;
  },

  irPara(t) {
    const novo = Math.max(0, Math.min(t, Math.max(0, this.duracao())));
    if (Math.abs(novo - this.tempo) < 1e-6) return;
    this.tempo = novo;
    this.avisar('tempo');
  },

  // ---------- Salvamento automático ----------
  _mudou() {
    this.avisar('projeto');
    clearTimeout(this._timerSalvar);
    this.avisar('salvando');
    this._timerSalvar = setTimeout(() => this.salvarAgora(), 1200);
  },
  async salvarAgora() {
    clearTimeout(this._timerSalvar);
    try {
      await api(`/api/projetos/${this.projeto.id}`, { metodo: 'PUT', corpo: this.projeto });
      localStorage.setItem('editorpro:ultimo', this.projeto.id);
      this.avisar('salvo');
    } catch (e) {
      this.avisar('erro-salvar');
      console.error(e);
    }
  },

  // ---------- Abrir / criar ----------
  carregarProjeto(p) {
    this.projeto = normalizarProjeto(p, this.midias);
    this._desfazer = [];
    this._refazer = [];
    this.selecionado = null;
    this.tempo = 0;
    localStorage.setItem('editorpro:ultimo', this.projeto.id);
    this.avisar('projeto');
    this.avisar('selecao');
    this.avisar('tempo');
  },
  async novoProjeto(formato = '9:16') {
    const p = projetoNovo('Meu vídeo', formato);
    this.carregarProjeto(p);
    await this.salvarAgora();
  },

  async recarregarMidias() {
    const lista = await api('/api/midias');
    this.midias = Object.fromEntries(lista.map((m) => [m.id, m]));
    this.avisar('midias');
  },
};

// Clipe selecionado + a trilha dele (ou null)
export function selecao() {
  if (!estado.selecionado || !estado.projeto) return null;
  for (const trilha of estado.projeto.trilhas) {
    const indice = trilha.clipes.findIndex((c) => c.id === estado.selecionado);
    if (indice >= 0) return { trilha, clip: trilha.clipes[indice], indice };
  }
  return null;
}
