import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { config } from '../config.js';
import { lerDocumento, mudarDocumento } from './banco.js';
import { ffmpeg } from './ffmpeg.js';
import * as limpeza from './limpeza.js';
import * as midias from './midias.js';
import * as projetos from './projetos.js';
import { exportar } from './render.js';
import { FORMATOS, normalizarProjeto, projetoNovo } from '../../shared/modelo.js';
import { adicionarMidia, trechosComFala } from '../../shared/operacoes.js';
import { analisarPadrao, aplicarPadrao, faixaDoVideo } from '../../shared/padrao.js';

const falha = (msg, status = 400) => Object.assign(new Error(msg), { status });
const ehVideo = (nome) => !nome.startsWith('.') && !nome.includes('.parcial.') && midias.EXTENSOES.video.includes(path.extname(nome).toLowerCase());
const ordenar = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true, sensitivity: 'base' });
const SUBPASTA = { limpar: 'limpos', editar: 'editados', padrao: 'no-padrao' };
const SUFIXO = { limpar: 'limpo', editar: 'editado', padrao: 'padrao' };
export const MAX_VIDEOS = 1000;

function raizes() {
  const extras = (process.env.PASTAS_PERMITIDAS || '').split(path.delimiter).filter(Boolean);
  return [os.homedir(), '/mnt/chromeos', '/media', config.pastas.pastas, ...extras]
    .filter((p) => fs.existsSync(p)).map((p) => fs.realpathSync(p));
}
const dentroDe = (raiz, p) => p === raiz || p.startsWith(raiz + path.sep);

function conferir(caminho) {
  let real;
  try { real = fs.realpathSync(path.resolve(String(caminho || ''))); } catch { throw falha('Não achei essa pasta. Ela pode ter sido movida ou apagada.', 404); }
  const raiz = raizes().filter((r) => dentroDe(r, real)).sort((a, b) => b.length - a.length)[0];
  const escondida = raiz && path.relative(raiz, real).split(path.sep).some((x) => x.startsWith('.'));
  if (!raiz || escondida) throw falha('Essa pasta não pode ser aberta por aqui.', 403);
  return real;
}
export function pastaSegura(caminho) {
  const real = conferir(caminho);
  if (!fs.statSync(real).isDirectory()) throw falha('Isso não é uma pasta.');
  return real;
}
export function videoSeguro(pasta, nome) {
  const limpo = path.basename(String(nome || ''));
  if (limpo !== nome || !ehVideo(limpo)) throw falha('Arquivo inválido.');
  const real = conferir(path.join(pastaSegura(pasta), limpo));
  if (!fs.statSync(real).isFile()) throw falha('Arquivo inválido.');
  return real;
}
const nomeDaPasta = (p) => path.basename(p) || p;
const ler = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };
const videosEm = (p) => ler(p).filter((d) => ehVideo(d.name) && d.isFile());

export function navegar(caminho) {
  const atual = pastaSegura(caminho || os.homedir());
  const podeSubir = raizes().some((r) => r !== atual && dentroDe(r, atual));
  const atalhos = [
    ['Arquivos do Linux', os.homedir()],
    ['Pastas do Chromebook', '/mnt/chromeos/MyFiles'],
    ['Pendrive', '/mnt/chromeos/removable'],
  ].filter(([, p]) => fs.existsSync(p)).map(([nome, p]) => ({ nome, caminho: p }));
  return {
    atual, nome: nomeDaPasta(atual), pai: podeSubir ? path.dirname(atual) : null, atalhos,
    videos: videosEm(atual).length,
    pastas: ler(atual).filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
      .map((d) => ({ nome: d.name, caminho: path.join(atual, d.name), videos: videosEm(path.join(atual, d.name)).length })).sort(ordenar),
  };
}

export const recentes = () => lerDocumento('pastas-recentes', []).filter((p) => fs.existsSync(p)).map((p) => ({ caminho: p, nome: nomeDaPasta(p) }));
export const enviada = (pasta) => pasta !== fs.realpathSync(config.pastas.pastas) && dentroDe(fs.realpathSync(config.pastas.pastas), pasta);

export function abrirPasta(caminho) {
  const pasta = pastaSegura(caminho);
  const videos = videosEm(pasta).map((d) => {
    try { const st = fs.statSync(path.join(pasta, d.name)); return { nome: d.name, tamanho: st.size, modificado: st.mtimeMs }; } catch { return null; }
  }).filter(Boolean).sort(ordenar);
  mudarDocumento('pastas-recentes', [], (l) => { l.splice(0, l.length, pasta, ...l.filter((p) => p !== pasta).slice(0, 5)); });
  const links = lerDocumento('padroes', {});
  const modelos = Object.entries(links).filter(([id, m]) => m.pasta === pasta && projetos.abrirProjeto(id))
    .map(([projetoId, m]) => ({ projetoId, arquivo: m.arquivo }));
  return { pasta, nome: nomeDaPasta(pasta), enviada: enviada(pasta), gravavel: podeGravar(pasta), videos, modelos };
}
function podeGravar(pasta) { try { fs.accessSync(pasta, fs.constants.W_OK); return true; } catch { return false; } }

export function guardarEnviado(temporario, nomePasta, nomeArquivo) {
  const limpo = (s, padrao) => path.basename(String(s || '')).replace(/[^\p{L}\p{N} ._()-]+/gu, '-').replace(/^\.+/, '').slice(0, 120) || padrao;
  const nome = limpo(nomeArquivo, 'video.mp4');
  if (!ehVideo(nome)) { fs.rmSync(temporario, { force: true }); throw falha('Só vídeos entram na pasta.'); }
  const pasta = path.join(config.pastas.pastas, limpo(nomePasta, 'minha-pasta'));
  fs.mkdirSync(pasta, { recursive: true });
  const { name, ext } = path.parse(nome);
  let destino = path.join(pasta, nome);
  for (let n = 2; fs.existsSync(destino); n++) {
    if (fs.statSync(destino).size === fs.statSync(temporario).size) { fs.rmSync(temporario, { force: true }); return pasta; }
    destino = path.join(pasta, `${name}-${n}${ext}`);
  }
  fs.renameSync(temporario, destino);
  return pasta;
}
export function apagarEnviada(caminho) {
  const pasta = pastaSegura(caminho);
  if (!enviada(pasta)) throw falha('Só dá para apagar cópias enviadas para o editor. A sua pasta original não é tocada.', 403);
  fs.rmSync(pasta, { recursive: true, force: true });
}

const minis = new Map();
let vezDaMini = Promise.resolve();
export async function miniatura(pasta, nome) {
  const arquivo = videoSeguro(pasta, nome);
  const st = fs.statSync(arquivo);
  const saida = path.join(config.pastas.temp, `mini_${crypto.createHash('sha1').update(`${arquivo}|${st.size}|${st.mtimeMs}`).digest('hex')}.jpg`);
  if (fs.existsSync(saida)) return saida;
  if (!minis.has(saida)) {
    const gerar = vezDaMini.then(async () => {
      const args = (s) => ['-y', '-loglevel', 'error', '-ss', s, '-i', arquivo, '-frames:v', '1', '-vf', 'scale=270:-2', '-q:v', '5', `${saida}.parcial.jpg`];
      await ffmpeg(args('1'));
      if (!fs.existsSync(`${saida}.parcial.jpg`)) await ffmpeg(args('0'));
      fs.renameSync(`${saida}.parcial.jpg`, saida);
    });
    vezDaMini = gerar.catch(() => {});
    minis.set(saida, gerar.finally(() => minis.delete(saida)));
  }
  await minis.get(saida);
  return saida;
}

export async function criarModelo({ pasta: caminho, arquivo }) {
  const pasta = pastaSegura(caminho);
  const origem = videoSeguro(pasta, arquivo);
  const temp = path.join(config.pastas.temp, `modelo-${crypto.randomUUID()}${path.extname(arquivo)}`);
  await fs.promises.copyFile(origem, temp, fs.constants.COPYFILE_FICLONE);
  const midia = await midias.registrar(temp, arquivo);
  const razao = midia.largura / midia.altura;
  const formato = Object.keys(FORMATOS).sort((a, b) => Math.abs(FORMATOS[a].W / FORMATOS[a].H - razao) - Math.abs(FORMATOS[b].W / FORMATOS[b].H - razao))[0];
  const projeto = projetoNovo(`Modelo · ${nomeDaPasta(pasta)}`.slice(0, 80), formato);
  adicionarMidia(projeto, midia, { destino: 'principal', t: 0, ...FORMATOS[formato] });
  const salvo = projetos.salvarProjeto(projeto);
  mudarDocumento('padroes', {}, (d) => { d[salvo.id] = { pasta, arquivo, midiaId: midia.id }; });
  return { projetoId: salvo.id };
}

function dadosDoModelo(projetoId) {
  const link = lerDocumento('padroes', {})[projetoId];
  if (!link) return null;
  const modelo = midias.buscar(link.midiaId);
  const projeto = projetos.abrirProjeto(projetoId);
  return modelo && projeto ? { link, modelo, projeto } : null;
}
export function verModelo(projetoId) {
  const d = dadosDoModelo(projetoId);
  if (!d) return null;
  let videos = [];
  let gravavel = false;
  try { const p = pastaSegura(d.link.pasta); videos = videosEm(p).map((x) => ({ nome: x.name })).sort(ordenar).map((x) => x.nome); gravavel = podeGravar(p) && !enviada(p); } catch { return null; }
  return { pasta: d.link.pasta, nome: nomeDaPasta(d.link.pasta), arquivo: d.link.arquivo, videos, gravavel, ...analisarPadrao(d.projeto, d.modelo) };
}

export function prepararLote(pedido) {
  const { acao } = pedido;
  if (!SUBPASTA[acao]) throw falha('Escolha o que fazer com a pasta.');
  let { pasta: caminho } = pedido;
  let extra = {};
  if (acao === 'padrao') {
    const d = dadosDoModelo(pedido.projetoId);
    if (!d) throw falha('Esse projeto não está ligado a uma pasta. Abra a pasta e escolha o vídeo modelo de novo.');
    if (!analisarPadrao(d.projeto, d.modelo).usaModelo) throw falha('O vídeo modelo não está mais na trilha principal. Coloque ele de volta para aplicar o padrão.');
    caminho = d.link.pasta;
    extra = { projeto: normalizarProjeto(d.projeto), modeloId: d.link.midiaId, modeloArquivo: d.link.arquivo, duracao: pedido.duracao === 'igual' ? 'igual' : 'acompanhar', pausas: Boolean(pedido.pausas) };
  }
  const pasta = pastaSegura(caminho);
  const arquivos = [...new Set((Array.isArray(pedido.arquivos) ? pedido.arquivos : []).map(String))];
  if (!arquivos.length) throw falha('Marque pelo menos um vídeo.');
  if (arquivos.length > MAX_VIDEOS) throw falha(`Até ${MAX_VIDEOS} vídeos por vez.`);
  const caminhos = arquivos.map((a) => videoSeguro(pasta, a));
  const destino = pedido.destino === 'pasta' ? 'pasta' : 'prontos';
  if (destino === 'pasta' && !podeGravar(pasta)) throw falha('Não consigo gravar nessa pasta. Escolha salvar em "Vídeos prontos".');
  if (acao === 'limpar') {
    const precisa = caminhos.reduce((n, c) => n + fs.statSync(c).size, 0);
    const disco = fs.statfsSync(destino === 'pasta' ? pasta : config.pastas.exportacoes);
    const livre = disco.bavail * disco.bsize;
    const gb = (n) => `${(n / 1e9).toFixed(1)} GB`;
    if (precisa * 1.02 > livre) throw falha(`Falta espaço: as cópias limpas precisam de ${gb(precisa)} e há ${gb(livre)} livres.`);
  }
  return {
    id: crypto.randomUUID(), acao, pasta, arquivos, destino, teste: Boolean(pedido.teste),
    opcoes: acao === 'editar' ? limpeza.normalizarOpcoes(pedido.opcoes) : null,
    qualidade: pedido.qualidade === 'maxima' ? 'maxima' : 'rapida', ...extra,
  };
}

export async function executarLote(d, progresso = () => {}, sinal) {
  const pastaSaida = d.destino === 'pasta' ? path.join(d.pasta, SUBPASTA[d.acao]) : config.pastas.exportacoes;
  fs.mkdirSync(pastaSaida, { recursive: true });
  const sufixo = d.teste ? 'teste' : d.destino === 'pasta' ? '' : SUFIXO[d.acao];
  const feitos = lerDocumento('lotes', {})[d.id] || {};
  const resultados = [];
  for (let i = 0; i < d.arquivos.length; i++) {
    if (sinal?.aborted) throw new Error('Cancelado.');
    const nome = d.arquivos[i];
    const passo = (p) => progresso(((i + Math.min(100, p) / 100) / d.arquivos.length) * 100, `Vídeo ${i + 1} de ${d.arquivos.length} · ${nome}`);
    if (feitos[nome]) { resultados.push(feitos[nome]); continue; }
    passo(0);
    const saida = limpeza.nomeLivre(nome, sufixo, pastaSaida);
    const parcial = path.join(pastaSaida, `.${d.id}.parcial.mp4`);
    try {
      const origem = videoSeguro(d.pasta, nome);
      const info = await FAZER[d.acao](d, origem, parcial, passo, sinal, nome);
      fs.renameSync(parcial, path.join(pastaSaida, saida));
      const r = { nome, ok: true, arquivo: saida, ...info };
      r.url = d.destino === 'pasta'
        ? `/api/pasta/video?${new URLSearchParams({ pasta: pastaSaida, nome: saida })}`
        : `/arquivos/exportacoes/${encodeURIComponent(saida)}`;
      resultados.push(r);
      mudarDocumento('lotes', {}, (l) => { (l[d.id] ||= {})[nome] = r; });
    } catch (e) {
      fs.rmSync(parcial, { force: true });
      if (sinal?.aborted) { esquecer(d.id); throw e; }
      if (/No space left|ENOSPC/i.test(e.message)) { esquecer(d.id); throw new Error(`O disco encheu. ${resultados.filter((r) => r.ok).length} vídeos ficaram prontos; libere espaço e faça os que faltam.`); }
      resultados.push({ nome, ok: false, erro: limpeza.erroAmigavel(e) });
    }
  }
  esquecer(d.id);
  const ok = resultados.filter((r) => r.ok);
  return {
    acao: d.acao, destino: d.destino, teste: d.teste, pastaSaida: d.destino === 'pasta' ? pastaSaida : null, resultados,
    prontos: ok.length, falhas: resultados.length - ok.length, removidas: ok.reduce((n, r) => n + (r.antes ?? 0) - (r.depois ?? 0), 0),
  };
}
const esquecer = (id) => mudarDocumento('lotes', {}, (l) => { delete l[id]; });

const FAZER = {
  async limpar(d, origem, saida, passo, sinal) {
    const { antes, depois } = await limpeza.limparArquivo(origem, saida, passo, sinal);
    return { antes: antes.total, depois: depois.total };
  },
  async editar(d, origem, saida, passo, sinal) {
    const info = (await limpeza.inspecionar(origem)).video;
    if (!info) throw falha('Esse arquivo não tem imagem de vídeo.');
    const razao = info.largura / info.altura;
    const gancho = Object.values(d.ganchos || {}).sort((a, b) => Math.abs(a.w / a.h - razao) - Math.abs(b.w / b.h - razao))[0];
    const r = await limpeza.editarArquivo(origem, info, d.opcoes, gancho?.arquivo || null, saida, (p) => passo(p * 100), sinal, d.qualidade);
    return { duracao: r.duracao };
  },
  async padrao(d, origem, saida, passo, sinal, nome) {
    const biblioteca = midias.todas();
    const modelo = biblioteca[d.modeloId];
    if (!modelo) throw falha('O vídeo modelo foi apagado da biblioteca.');
    let projeto = d.projeto;
    let acervo = biblioteca;
    if (nome !== d.modeloArquivo) {
      const nova = { ...(await midias.analisar(origem)), id: 'video_da_vez', nome, caminhoExterno: origem };
      if (nova.tipo !== 'video') throw falha('Esse arquivo não tem imagem de vídeo.');
      acervo = { ...biblioteca, [nova.id]: nova };
      let trechos = null;
      if (d.pausas && nova.temAudio) {
        const [a, b] = faixaDoVideo(projeto, modelo, nova, d.duracao);
        trechos = trechosComFala(await midias.detectarSilencios(nova, a, b), [a, b]);
      }
      projeto = aplicarPadrao(projeto, modelo, nova, { duracao: d.duracao, trechos, midias: acervo });
    }
    const r = await exportar(projeto, acervo, { textos: d.textos || {}, qualidade: '1080p', preset: d.qualidade === 'maxima' ? 'maximo' : 'equilibrado', saida, sinal }, (p) => passo(p * 0.97));
    await limpeza.passadaExiftool(saida);
    return { duracao: r.duracao, modelo: nome === d.modeloArquivo };
  },
};
