// ============================================================
// tests/operacoes.test.js — Testes das ferramentas de edição (shared/operacoes.js)
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projetoNovo, aplicarLayout, duracaoTotal } from '../shared/modelo.js';
import {
  adicionarMidia, adicionarTexto, dividir, dividirTudo, remover, duplicar, moverPara, reordenarPrincipal, aparar,
  mudarVelocidade, separarAudio, aplicarTrechos, trechosComFala, legendasEmClipes, lerSRT, falasEmPalavras, encontrar,
  encaixar, pontosDeEncaixe,
} from '../shared/operacoes.js';

const video = { id: 'v1', tipo: 'video', duracao: 10, largura: 1920, altura: 1080, temAudio: true };
const vertical = { id: 'v2', tipo: 'video', duracao: 8, largura: 1080, altura: 1920, temAudio: true };
const foto = { id: 'i1', tipo: 'imagem', duracao: 0, largura: 800, altura: 600 };
const musica = { id: 'a1', tipo: 'audio', duracao: 30, temAudio: true };
const principal = (p) => p.trilhas.find((t) => t.tipo === 'principal').clipes;

test('adicionar: ajuste inteligente e posição na principal', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  const b = adicionarMidia(p, vertical, { t: Infinity });
  assert.equal(a.ajuste, 'desfocado');  // horizontal num vídeo vertical
  assert.equal(b.ajuste, 'preencher');  // vertical num vídeo vertical
  assert.deepEqual(principal(p).map((c) => c.id), [a.id, b.id]);
  const c = adicionarMidia(p, foto, { t: 1 }); // agulha no começo do 1º → entra antes dele
  assert.equal(principal(p)[0].id, c.id);
});

test('adicionar: áudio vai para trilha de áudio, e cria trilha nova se a hora estiver ocupada', () => {
  const p = projetoNovo();
  adicionarMidia(p, musica, { t: 0 });
  adicionarMidia(p, musica, { t: 5 });
  assert.equal(p.trilhas.filter((t) => t.tipo === 'audio').length, 2);
});

test('dividir mantém o vídeo contínuo e respeita a velocidade', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  mudarVelocidade(p, a.id, 2); // 10 s de arquivo viram 5 s
  assert.equal(encontrar(p, a.id).clip.duracao, 5);
  const idB = dividir(p, a.id, 2);
  const b = encontrar(p, idB).clip;
  assert.equal(encontrar(p, a.id).clip.duracao, 2);
  assert.equal(b.inicio, 2);
  assert.equal(b.entrada, 4); // 2 s na linha do tempo = 4 s do arquivo
  assert.equal(b.duracao, 3);
  assert.equal(dividir(p, a.id, 0.01), null); // pedaço curto demais
});

test('dividir tudo corta todas as trilhas debaixo da agulha', () => {
  const p = projetoNovo();
  adicionarMidia(p, video, { t: 0 });
  adicionarMidia(p, musica, { t: 0 });
  adicionarTexto(p, {}, 0);
  assert.equal(dividirTudo(p, 1).length, 3);
});

test('remover na principal fecha o buraco (magnético)', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: Infinity });
  const b = adicionarMidia(p, vertical, { t: Infinity });
  remover(p, a.id);
  assert.equal(encontrar(p, b.id).clip.inicio, 0);
});

test('duplicar na principal entra logo depois; em trilha livre, depois do original', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  const id = duplicar(p, a.id);
  assert.equal(principal(p)[1].id, id);
  const t = adicionarTexto(p, { duracao: 2 }, 1);
  const idT = duplicar(p, t.id);
  assert.equal(encontrar(p, idT).clip.inicio, 3);
});

test('mover e reordenar', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: Infinity });
  const b = adicionarMidia(p, vertical, { t: Infinity });
  reordenarPrincipal(p, b.id, 0);
  assert.deepEqual(principal(p).map((c) => c.id), [b.id, a.id]);
  const t = adicionarTexto(p, {}, 0);
  moverPara(p, t.id, 4.5);
  assert.equal(encontrar(p, t.id).clip.inicio, 4.5);
  moverPara(p, t.id, -3);
  assert.equal(encontrar(p, t.id).clip.inicio, 0);
  assert.equal(moverPara(p, a.id, 3), false); // clipe da principal não "flutua"
});

test('aparar: começo anda junto com a entrada do arquivo e não passa do limite', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  aparar(p, a.id, 'inicio', 2, video);
  let c = encontrar(p, a.id).clip;
  assert.equal(c.entrada, 2);
  assert.equal(c.duracao, 8);
  assert.equal(c.inicio, 0); // principal continua colada no começo
  aparar(p, a.id, 'fim', 50, video); // pedir mais que o arquivo tem
  c = encontrar(p, a.id).clip;
  assert.equal(c.duracao, 8);
  aparar(p, a.id, 'inicio', -10, video); // voltar antes do começo do arquivo
  c = encontrar(p, a.id).clip;
  assert.equal(c.entrada, 0);
  assert.equal(c.duracao, 10);
});

test('separar áudio cria clipe de áudio sincronizado e deixa o vídeo mudo', () => {
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  aparar(p, a.id, 'inicio', 1, video);
  const id = separarAudio(p, a.id, video);
  const audio = encontrar(p, id).clip;
  const v = encontrar(p, a.id).clip;
  assert.equal(v.mudo, true);
  assert.equal(audio.entrada, v.entrada);
  assert.equal(audio.duracao, v.duracao);
  assert.equal(audio.inicio, v.inicio);
});

test('remover silêncios: trechos viram pedaços colados', () => {
  const silencios = [{ ini: 2, fim: 3 }, { ini: 6, fim: 8.5 }];
  const trechos = trechosComFala(silencios, [0, 10], 0.12);
  assert.deepEqual(trechos.map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]), [[0, 2.12], [2.88, 6.12], [8.38, 10]]);
  const p = projetoNovo();
  const a = adicionarMidia(p, video, { t: 0 });
  const ids = aplicarTrechos(p, a.id, trechos);
  assert.equal(ids.length, 3);
  assert.equal(ids[0], a.id); // o primeiro pedaço mantém o id (a seleção não se perde)
  const total = duracaoTotal(aplicarLayout(p));
  assert.ok(Math.abs(total - (2.12 + 3.24 + 1.62)) < 1e-9);
});

test('legendas karaokê: um clipe por palavra, sem sobreposição', () => {
  const palavras = [
    { texto: 'olá', inicio: 0, fim: 0.4 }, { texto: 'tudo', inicio: 0.5, fim: 0.8 }, { texto: 'bem', inicio: 0.9, fim: 1.2 },
    { texto: 'com', inicio: 2, fim: 2.2 }, { texto: 'você?', inicio: 2.3, fim: 2.7 },
  ];
  const clipes = legendasEmClipes(palavras, { porBloco: 3 });
  assert.equal(clipes.length, 5);
  assert.equal(clipes[0].texto, 'olá tudo bem');
  assert.deepEqual(clipes.slice(0, 3).map((c) => c.destaqueIndice), [0, 1, 2]);
  assert.equal(clipes[3].texto, 'com você?');
  for (let i = 0; i < clipes.length - 1; i++) assert.ok(clipes[i].inicio + clipes[i].duracao <= clipes[i + 1].inicio + 1e-9);
  assert.equal(clipes[1].animEntrada.tipo, 'nenhuma'); // só a 1ª palavra do bloco anima
  const simples = legendasEmClipes(palavras, { porBloco: 2, karaoke: false });
  assert.equal(simples.length, 3);
});

test('SRT: lê arquivos reais (com acentos, vírgula ou ponto)', () => {
  const srt = '1\r\n00:00:01,000 --> 00:00:02,500\r\nOlá, <i>mundo</i>!\r\n\r\n2\n00:00:03.2 --> 00:00:04.000\nSegunda linha\ncom quebra\n';
  const falas = lerSRT(srt);
  assert.equal(falas.length, 2);
  assert.deepEqual(falas[0], { inicio: 1, fim: 2.5, texto: 'Olá, mundo!' });
  assert.equal(falas[1].inicio, 3.2);
  assert.equal(falas[1].texto, 'Segunda linha com quebra');
  const p = falasEmPalavras(falas);
  assert.equal(p.length, 6);
  assert.ok(Math.abs(p[1].fim - 2.5) < 1e-9);
});

test('ímã: gruda no ponto mais próximo dentro da tolerância', () => {
  assert.equal(encaixar(4.97, [0, 5, 10], 0.1), 5);
  assert.equal(encaixar(4.5, [0, 5, 10], 0.1), 4.5);
  const p = projetoNovo();
  adicionarMidia(p, video, { t: 0 });
  assert.ok(pontosDeEncaixe(p, null, 3).includes(10));
});
