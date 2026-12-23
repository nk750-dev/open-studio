// ============================================================
// tests/modelo.test.js — Testes das regras compartilhadas (shared/modelo.js)
// Rode com:  npm test
// ============================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  projetoNovo, normalizarProjeto, aplicarLayout, duracaoTotal, camadasVisuais, valorMov, exprMov, alfaEm,
  movimentoConteudo, exprMovimentoConteudo, tamanhoSaida, tamanhoBase, fontesDeAudio, ganhoEm, escalaMaxima, formatarTempo,
  clipeVisual, clipeTexto,
} from '../shared/modelo.js';

const midias = {
  v1: { id: 'v1', tipo: 'video', duracao: 10, largura: 1920, altura: 1080, temAudio: true },
  v2: { id: 'v2', tipo: 'video', duracao: 4, largura: 1080, altura: 1920, temAudio: false },
  i1: { id: 'i1', tipo: 'imagem', duracao: 0, largura: 800, altura: 600 },
  a1: { id: 'a1', tipo: 'audio', duracao: 30, temAudio: true },
};

// Converte uma expressão do FFmpeg em função JavaScript (para comparar com a prévia)
function exprParaJS(expr) {
  const js = expr.replace(/\bclip\(/g, 'cl(').replace(/\bpow\(/g, 'Math.pow(').replace(/\bcos\(/g, 'Math.cos(').replace(/\bPI\b/g, 'Math.PI');
  // eslint-disable-next-line no-new-func
  return new Function('t', 'const cl = (x, a, b) => Math.min(b, Math.max(a, x)); return ' + js + ';');
}

function projetoExemplo() {
  const p = projetoNovo('teste');
  const pr = p.trilhas[0];
  pr.clipes.push(clipeVisual(midias.v1, { duracao: 4 }));
  pr.clipes.push(clipeVisual(midias.v2, { duracao: 3, transicao: { tipo: 'dissolver', duracao: 0.5 } }));
  pr.clipes.push(clipeVisual(midias.i1, { duracao: 2, transicao: { tipo: 'empurrar-esq', duracao: 0.4 } }));
  return p;
}

test('tamanho de saída é sempre par e respeita a qualidade', () => {
  assert.deepEqual(tamanhoSaida('9:16', '1080p'), { W: 1080, H: 1920 });
  assert.deepEqual(tamanhoSaida('9:16', '720p'), { W: 720, H: 1280 });
  assert.deepEqual(tamanhoSaida('4:5', '720p'), { W: 720, H: 900 });
  assert.deepEqual(tamanhoSaida('formato-que-nao-existe'), { W: 1080, H: 1920 });
});

test('trilha principal é magnética e transições sobrepõem os clipes', () => {
  const p = aplicarLayout(projetoExemplo());
  const [a, b, c] = p.trilhas[0].clipes;
  assert.equal(a.inicio, 0);
  assert.equal(b.inicio, 3.5);          // 4 - 0,5 da transição
  assert.ok(Math.abs(c.inicio - 6.1) < 1e-9); // 3,5 + 3 - 0,4
  assert.ok(Math.abs(duracaoTotal(p) - 8.1) < 1e-9);
});

test('transição nunca passa da metade do clipe mais curto', () => {
  const p = projetoNovo();
  p.trilhas[0].clipes.push(clipeVisual(midias.v1, { duracao: 1 }), clipeVisual(midias.v1, { duracao: 1, transicao: { tipo: 'dissolver', duracao: 3 } }));
  aplicarLayout(p);
  assert.equal(p.trilhas[0].clipes[1].inicio, 0.5);
});

test('normalizar limpa valores perigosos e descarta mídias inexistentes', () => {
  const sujo = {
    id: '../../etc/passwd', formato: '9:16', fps: 999, fundo: 'red; rm -rf /',
    trilhas: [
      { tipo: 'principal', clipes: [{ midiaId: 'v1', duracao: 9999, entrada: -5, velocidade: 100, x: 'abc', cor: { filtro: 'hack', brilho: 900 } }, { midiaId: 'nao-existe' }] },
      { tipo: 'texto', clipes: [{ texto: 'x'.repeat(2000), tamanho: -3, cor: 'url(javascript:alert(1))', fonte: 'Comic Sans' }] },
      { tipo: 'invasor', clipes: [] },
    ],
  };
  const p = normalizarProjeto(sujo, midias);
  assert.notEqual(p.id, sujo.id);
  assert.equal(p.fps, 30);
  assert.equal(p.fundo, '#000000');
  assert.equal(p.trilhas.length, 2);
  const c = p.trilhas[0].clipes;
  assert.equal(c.length, 1); // o clipe da mídia inexistente sumiu
  assert.equal(c[0].velocidade, 4);
  assert.equal(c[0].entrada, 0);
  assert.ok(c[0].duracao * c[0].velocidade <= 10 + 1e-9); // não pede mais do que o arquivo tem
  assert.equal(c[0].x, 0.5);
  assert.equal(c[0].cor.filtro, 'nenhum');
  assert.equal(c[0].cor.brilho, 100);
  const t = p.trilhas[1].clipes[0];
  assert.equal(t.texto.length, 500);
  assert.equal(t.tamanho, 12);
  assert.equal(t.cor, '#ffffff');
  assert.equal(t.fonte, 'Montserrat');
});

test('a expressão do FFmpeg dá o MESMO resultado que a prévia (animações)', () => {
  const p = projetoExemplo();
  p.trilhas[0].clipes[0].animEntrada = { tipo: 'pop', duracao: 0.5 };
  p.trilhas[2].clipes.push(clipeTexto({ inicio: 1, duracao: 3, animEntrada: { tipo: 'subir', duracao: 0.4 }, animSaida: { tipo: 'zoom', duracao: 0.5 } }));
  p.trilhas[1].clipes.push(clipeVisual(midias.i1, { inicio: 2, duracao: 2, animEntrada: { tipo: 'esquerda', duracao: 0.6 }, animSaida: { tipo: 'encolher', duracao: 0.3 } }));
  const camadas = camadasVisuais(p, midias);
  let comparacoes = 0;
  for (const cam of camadas) {
    for (const prop of ['dx', 'dy', 's']) {
      const f = exprParaJS(exprMov(cam.mov, prop));
      for (let t = cam.inicio - 0.2; t <= cam.fim + 0.2; t += 0.037) {
        assert.ok(Math.abs(f(t) - valorMov(cam.mov, prop, t)) < 1e-3, `${cam.id} ${prop} em t=${t}`);
        comparacoes++;
      }
    }
  }
  assert.ok(comparacoes > 200);
});

test('movimento de câmera: expressão do FFmpeg igual à prévia', () => {
  for (const movimento of ['zoomIn', 'zoomOut', 'panDir', 'panEsq']) {
    const clip = clipeVisual(midias.v1, { duracao: 5, movimento });
    const e = exprMovimentoConteudo(clip);
    for (let t = 0; t <= 5; t += 0.25) {
      const m = movimentoConteudo(clip, t);
      assert.ok(Math.abs(exprParaJS(e.z)(t) - m.z) < 1e-6, movimento);
      assert.ok(Math.abs(exprParaJS(e.fx)(t) - m.fx) < 1e-6, movimento);
    }
  }
});

test('dissolver: o clipe de cima aparece aos poucos na sobreposição', () => {
  const p = projetoExemplo();
  const b = camadasVisuais(p, midias).find((c) => c.id === p.trilhas[0].clipes[1].id);
  assert.equal(alfaEm(b.alfa, 3.5), 0);
  assert.ok(Math.abs(alfaEm(b.alfa, 3.75) - 0.5) < 1e-9);
  assert.equal(alfaEm(b.alfa, 4), 1);
});

test('empurrar: o de baixo sai e o de cima entra ao mesmo tempo', () => {
  const p = projetoExemplo();
  const camadas = camadasVisuais(p, midias);
  const [, b, c] = p.trilhas[0].clipes;
  const cb = camadas.find((x) => x.id === b.id);
  const cc = camadas.find((x) => x.id === c.id);
  assert.equal(valorMov(cc.mov, 'dx', c.inicio), 1);
  assert.equal(valorMov(cc.mov, 'dx', c.inicio + 0.4), 0);
  assert.equal(valorMov(cb.mov, 'dx', c.inicio + 0.4), -1);
});

test('flash branco cria uma camada de cor por cima do par de clipes', () => {
  const p = projetoExemplo();
  p.trilhas[0].clipes[1].transicao.tipo = 'branco';
  const camadas = camadasVisuais(p, midias);
  const iCor = camadas.findIndex((c) => c.tipo === 'cor');
  const iB = camadas.findIndex((c) => c.id === p.trilhas[0].clipes[1].id);
  assert.ok(iCor > iB);
  assert.equal(camadas[iCor].cor, '#ffffff');
});

test('fundo desfocado gera duas camadas (fundo e frente)', () => {
  const p = projetoNovo();
  p.trilhas[0].clipes.push(clipeVisual(midias.v1, { ajuste: 'desfocado' }));
  const camadas = camadasVisuais(p, midias);
  assert.deepEqual(camadas.map((c) => c.tipo), ['fundoDesfocado', 'midia']);
});

test('tamanho base: encaixar cabe na tela, preencher cobre', () => {
  const enc = tamanhoBase(clipeVisual(midias.v1, { ajuste: 'encaixar' }), midias.v1, 1080, 1920);
  assert.deepEqual(enc, { bw: 1080, bh: 608 });
  const pre = tamanhoBase(clipeVisual(midias.v1, { ajuste: 'preencher' }), midias.v1, 1080, 1920);
  assert.deepEqual(pre, { bw: 3414, bh: 1920 });
});

test('áudio: transições cruzam o som e trilha muda é ignorada', () => {
  const p = projetoExemplo();
  p.trilhas[3].clipes.push({ ...clipeVisual(midias.a1), id: 'mus', inicio: 0, duracao: 8, abaixarSobVoz: true });
  const fontes = fontesDeAudio(p, midias);
  assert.equal(fontes.length, 2); // v1 (tem som) + música; v2 e foto não têm som
  const v1 = fontes.find((f) => f.midia.id === 'v1');
  assert.equal(v1.fadeOut, 0.5);
  assert.equal(fontes.find((f) => f.id === 'mus').abaixar, true);
  assert.equal(ganhoEm(v1, 3.75), 0.5);
  p.trilhas[3].muda = true;
  assert.equal(fontesDeAudio(p, midias).length, 1);
});

test('escala máxima do pop passa um pouco de 1 (efeito elástico)', () => {
  const c = camadasVisuais((() => { const p = projetoNovo(); p.trilhas[2].clipes.push(clipeTexto()); return p; })(), midias)[0];
  const m = escalaMaxima(c.mov);
  assert.ok(m > 1 && m < 1.15);
});

test('formatar tempo', () => {
  assert.equal(formatarTempo(0), '00:00.0');
  assert.equal(formatarTempo(75.25, 2), '01:15.25');
  assert.equal(formatarTempo(3725), '1:02:05.0');
});
