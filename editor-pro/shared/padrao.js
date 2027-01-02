import { FORMATOS, DURACAO_MINIMA, aplicarLayout, novoId, trilhaPrincipal } from './modelo.js';
import { aplicarTrechos } from './operacoes.js';

const copiar = (o) => JSON.parse(JSON.stringify(o));
const fimNaFonte = (c) => c.entrada + c.duracao * (c.velocidade || 1);
const ehLegenda = (trilha, clip) => trilha.tipo === 'texto' && (/^legendas/i.test(trilha.nome || '') || clip.destaqueIndice >= 0);
const proporcao = (m) => (m.largura && m.altura ? m.largura / m.altura : 0);

function usoDoModelo(projeto, midiaId) {
  const clipes = (trilhaPrincipal(projeto)?.clipes || []).filter((c) => c.midiaId === midiaId);
  if (!clipes.length) return null;
  const ordem = [...clipes].sort((a, b) => a.entrada - b.entrada);
  return {
    clipes,
    ini: Math.min(...clipes.map((c) => c.entrada)),
    fim: Math.max(...clipes.map(fimNaFonte)),
    cortesInternos: ordem.some((c, i) => i > 0 && c.entrada - fimNaFonte(ordem[i - 1]) > 0.15),
  };
}

export function analisarPadrao(projeto, modelo) {
  const uso = usoDoModelo(projeto, modelo.id);
  const legendas = projeto.trilhas.reduce((n, t) => n + t.clipes.filter((c) => ehLegenda(t, c)).length, 0);
  return {
    usaModelo: Boolean(uso),
    cortesInternos: Boolean(uso?.cortesInternos),
    legendas,
    duracaoSugerida: uso && uso.fim - uso.ini < modelo.duracao * 0.6 && !uso.cortesInternos ? 'igual' : 'acompanhar',
  };
}

export function faixaDoVideo(projeto, modelo, nova, duracao = 'acompanhar') {
  const uso = usoDoModelo(projeto, modelo.id);
  if (!uso) throw new Error('O vídeo modelo não está mais na trilha principal. Coloque ele de volta para aplicar o padrão.');
  if (duracao === 'igual') {
    const tamanho = Math.min(uso.fim - uso.ini, nova.duracao);
    const a = Math.min(uso.ini, nova.duracao - tamanho);
    return [a, a + tamanho];
  }
  const k = nova.duracao / modelo.duracao;
  const rabo = Math.max(0, modelo.duracao - uso.fim);
  return [Math.min(uso.ini, uso.ini * k), nova.duracao - Math.min(rabo, rabo * k)];
}

function posicionar(c, F1, F2) {
  const s = c.inicio;
  const e = s + c.duracao;
  const perto = Math.min(5, F1 / 3);
  const noComeco = s <= perto;
  const noFim = F1 - e <= perto;
  const longo = c.duracao >= F1 / 2;
  if (noFim && longo) {
    const inicio = noComeco ? Math.min(s, F2 / 3) : (s / F1) * F2;
    return { inicio, duracao: F2 - (F1 - e) - inicio, esticado: true };
  }
  if (noFim && F1 - e < s) return { inicio: Math.max(0, F2 - (F1 - s)), duracao: c.duracao };
  return { inicio: noComeco ? s : (s / F1) * F2, duracao: c.duracao };
}

function repetirAudio(c, midia) {
  const cabe = midia?.duracao ? (midia.duracao - c.entrada) / (c.velocidade || 1) : Infinity;
  if (c.duracao <= cabe + 0.05 || cabe < 1) return [c];
  const partes = [];
  for (let t = 0; t < c.duracao - DURACAO_MINIMA; t += cabe) {
    partes.push({ ...copiar(c), id: t === 0 ? c.id : novoId('a'), inicio: c.inicio + t, duracao: Math.min(cabe, c.duracao - t), fadeIn: t === 0 ? c.fadeIn : 0, fadeOut: 0 });
  }
  partes.at(-1).fadeOut = c.fadeOut;
  return partes;
}

export function aplicarPadrao(projetoModelo, modelo, nova, { duracao = 'acompanhar', trechos = null, midias = {} } = {}) {
  const p = aplicarLayout(copiar(projetoModelo));
  const uso = usoDoModelo(p, modelo.id);
  const [a, b] = faixaDoVideo(p, modelo, nova, duracao);
  const principal = trilhaPrincipal(p);
  const F1 = principal.clipes.reduce((m, c) => Math.max(m, c.inicio + c.duracao), 0);
  const k = (b - a) / Math.max(DURACAO_MINIMA, uso.fim - uso.ini);
  const noVideo = (x) => a + (x - uso.ini) * k;

  const somSeparado = p.trilhas.filter((t) => t.tipo === 'audio' && !t.muda).flatMap((t) => t.clipes).find((c) => c.midiaId === modelo.id);
  const { W, H } = FORMATOS[p.formato] || FORMATOS['9:16'];
  const outraForma = Math.abs(proporcao(nova) - proporcao(modelo)) > 0.05;
  const ajustar = (c) => {
    c.midiaId = nova.id;
    if (!outraForma || c.ajuste === 'encaixar') return;
    c.ajuste = Math.abs(proporcao(nova) - W / H) < 0.05 ? 'preencher' : 'desfocado';
  };

  if (uso.cortesInternos) {
    const primeiro = uso.clipes[0];
    const ultimo = uso.clipes.at(-1);
    primeiro.entrada = a;
    primeiro.duracao = (b - a) / (primeiro.velocidade || 1);
    primeiro.animSaida = copiar(ultimo.animSaida);
    primeiro.fadeOut = ultimo.fadeOut;
    principal.clipes = principal.clipes.filter((c) => c === primeiro || c.midiaId !== modelo.id);
  } else {
    for (const c of uso.clipes) {
      const ini = noVideo(c.entrada);
      const fim = noVideo(fimNaFonte(c));
      c.entrada = ini;
      c.duracao = Math.max(DURACAO_MINIMA, (fim - ini) / (c.velocidade || 1));
    }
  }
  const novos = principal.clipes.filter((c) => c.midiaId === modelo.id);
  for (const c of novos) {
    ajustar(c);
    if (somSeparado) Object.assign(c, { mudo: false, volume: somSeparado.volume, melhorarVoz: somSeparado.melhorarVoz });
  }
  aplicarLayout(p);
  if (trechos?.length) for (const c of novos) aplicarTrechos(p, c.id, trechos);
  aplicarLayout(p);
  const F2 = principal.clipes.reduce((m, c) => Math.max(m, c.inicio + c.duracao), 0);

  for (const t of p.trilhas) {
    if (t.tipo === 'principal') continue;
    t.clipes = t.clipes.flatMap((c) => {
      if (ehLegenda(t, c)) return [];
      if (t.tipo === 'audio' && c.midiaId === modelo.id) return [];
      const lugar = posicionar(c, F1, F2);
      const folga = Math.max(0, c.inicio + c.duracao - F1);
      c.inicio = lugar.inicio;
      c.duracao = Math.min(lugar.duracao, F2 + folga - lugar.inicio);
      if (c.duracao < 0.3) return [];
      if (c.midiaId === modelo.id) { c.entrada = Math.max(0, noVideo(c.entrada)); ajustar(c); }
      return t.tipo === 'audio' ? repetirAudio(c, midias[c.midiaId]) : [c];
    });
  }
  p.id = novoId('p');
  return p;
}
