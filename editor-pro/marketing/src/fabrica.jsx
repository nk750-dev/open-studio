import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import * as THREE from 'three';
import { Mundo, LegendaFalada, Prova, paginar } from './mundo/Mundo.jsx';
import voz from './fabrica-voz.json';
import { criarClaquete } from './mundo/claquete.js';
import {
  COR, brilha, caixa, capsula, carregarImagem, cartao, cilindro, criarAmbiente, criarConfete, cola, elastico, em, entra, esfera, esteira, faixa, fosco, grupo, letra3d, limitar, mix, placa, quica, sai, sorte, suave, textura, trilho,
} from './mundo/kit.js';

export const DURACAO_FABRICA = voz.total;
const PAGINAS = paginar(voz.palavras.filter((p) => p.cena !== 'gancho'));
const lista = (l, r) => { const i = Math.floor(limitar(r, 0, l.length - 1)); return mix(l[i], l[i + 1] ?? l[i], limitar(r, 0, l.length - 1) - i); };
const historia = (r) => lista(voz.tempo, r);
const IMG = (n) => carregarImagem(staticFile(`reel/${n}.jpg`)).then(textura);
const PISOS = [0, -26, -50, -76, -100, -126, -150];
const OLHAR = [1.5, 1.6, 0.6, 1.5, 0.9, 2, 1.5].map((d, i) => PISOS[i] + d);
const QUEDAS = [90, 180, 360, 450, 570, 660];
const VOLTA = [758, 779];

const camera = (t) => {
  let y = OLHAR[0];
  QUEDAS.forEach((q, i) => { y = mix(y, OLHAR[i + 1], cola(faixa(t, q - 9, q + 9))); });
  return mix(y, OLHAR[0], cola(faixa(t, ...VOLTA)));
};

const LENTE = trilho([
  { t: 0, x: 0, y: 0, d: 32, lado: -2, alto: 3.4, giro: 0 }, { t: 24, x: 0.1, y: 0.1, d: 31, lado: 1.5, alto: 2.6, giro: 0.02 }, { t: 48, x: 0, y: 0.3, d: 32, lado: 3, alto: 3.6, giro: -0.02 }, { t: 70, x: 0, y: 0.2, d: 30, lado: 0, alto: 2, giro: 0.01 },
  { t: 90, x: 0, y: 0, d: 33, lado: -3, alto: 4, giro: 0.05 }, { t: 110, x: -0.3, y: 0.3, d: 31, lado: -6, alto: 6, giro: 0.02 }, { t: 138, x: 0, y: 0, d: 29, lado: 0.5, alto: 4, giro: -0.02 }, { t: 163, x: 0.5, y: -0.4, d: 29.5, lado: 5.5, alto: 3, giro: -0.03 },
  { t: 180, x: 0, y: 0, d: 33, lado: 0, alto: 3.4, giro: -0.05 }, { t: 202, x: -0.3, y: 0.1, d: 29, lado: -5.5, alto: 3.5, giro: 0.02 }, { t: 222, x: 0, y: 0.3, d: 26.5, lado: 0, alto: 2, giro: 0 }, { t: 246, x: 0.4, y: 0.2, d: 28.5, lado: 5, alto: 3.4, giro: -0.02 },
  { t: 268, x: 0, y: 0, d: 33, lado: 0, alto: 4, giro: 0.03 }, { t: 290, x: -0.2, y: 0.1, d: 31, lado: -6, alto: 3, giro: 0.02 }, { t: 314, x: 0, y: 0, d: 29.5, lado: 0.5, alto: 2, giro: -0.01 }, { t: 340, x: 0.2, y: 0.1, d: 30, lado: 6, alto: 4, giro: -0.03 },
  { t: 360, x: 0, y: 0, d: 33, lado: 0, alto: 3.4, giro: 0.05 }, { t: 386, x: 0, y: 0.1, d: 29.5, lado: -5.5, alto: 4.4, giro: 0.02 }, { t: 410, x: 0, y: -0.2, d: 27.5, lado: 1, alto: 2, giro: -0.01 }, { t: 434, x: 0, y: 0, d: 28.5, lado: 5, alto: 3, giro: -0.03 },
  { t: 450, x: 0, y: 0, d: 33, lado: 0, alto: 3.4, giro: -0.05 }, { t: 480, x: 0, y: 0, d: 31, lado: -5, alto: 4.5, giro: 0.02 }, { t: 512, x: 0, y: 0.1, d: 29.5, lado: 0, alto: 2.4, giro: 0 }, { t: 546, x: 0, y: 0, d: 30, lado: 5, alto: 3.4, giro: -0.03 },
  { t: 570, x: 0, y: 0, d: 33, lado: 0, alto: 3.4, giro: 0.05 }, { t: 592, x: 0, y: 0.1, d: 30.5, lado: -6, alto: 4, giro: 0.02 }, { t: 618, x: 0, y: 0.1, d: 29.5, lado: 0, alto: 2.6, giro: -0.01 }, { t: 644, x: 0, y: 0, d: 30.5, lado: 6, alto: 4, giro: -0.03 },
  { t: 660, x: 0, y: 0, d: 33, lado: 0, alto: 3.4, giro: -0.04 }, { t: 682, x: 0, y: 0, d: 30.5, lado: -4.5, alto: 5, giro: 0.02 }, { t: 706, x: 0, y: 0, d: 29, lado: 0, alto: 3, giro: 0 }, { t: 732, x: 0, y: 0, d: 29.5, lado: 4.5, alto: 4, giro: -0.02 },
  { t: 760, x: 0, y: 0, d: 32, lado: 1.5, alto: 3.4, giro: 0.04 }, { t: 780, x: 0, y: 0, d: 32, lado: -2, alto: 3.4, giro: 0 },
]);

const P = PISOS;
const PASSOS = [
  { t: 0, x: -2.6, y: 4.6 }, { t: 8, x: -2.6, y: 'topo', h: 0 }, { t: 28, x: 2.4, y: 'topo', h: 1.7 }, { t: 48, x: -0.4, y: 'topo', h: 1.9 }, { t: 68, x: 0, y: 'topo', h: 2.8, gira: 1 },
  { t: 97, x: -3.05, y: P[1] + 2.35, h: 0, gira: 1 }, { t: 108, x: -3.05, y: P[1] + 2.35, h: 0.7 }, { t: 122, x: -3.05, y: P[1] + 2.35 }, { t: 138, x: 3.05, y: P[1] + 2.35, z: 1.4, h: 1.5, gira: -1 }, { t: 148, x: 3.05, y: P[1] + 2.35, z: 1.4 }, { t: 162, x: 0, y: P[1] + 2.2, h: 1.8 }, { t: 171, x: 0, y: P[1] - 2.2, h: 0, tam: 0.45 },
  { t: 189, x: -3.3, y: P[2] - 5, z: 2.6, gira: -1 }, { t: 202, x: -3.3, y: P[2] - 5, z: 2.6, h: 0.8 }, { t: 240, x: 3.3, y: P[2] - 5, z: 2.6, anda: true }, { t: 251, x: 3.1, y: P[2] - 5, z: 2.6, h: 1.2, gira: 1 }, { t: 264, x: 3.3, y: P[2] - 5, z: 2.6, h: 0.7 },
  { t: 285, x: -2.3, y: P[2] + 0.6, z: 1.6, h: 3, tam: 0.72, gira: 1 }, { t: 300, x: 0, y: P[2] - 3.4, z: 1.6, h: 2, tam: 0.72 }, { t: 315, x: 2.3, y: P[2] - 7.2, z: 1.6, h: 2, tam: 0.72 }, { t: 334, x: 0, y: P[2] - 7.4, z: 2.4, h: 3.4, tam: 0.9, gira: 1 }, { t: 350, x: 0, y: P[2] - 7.4, z: 2.4, h: 1.5, tam: 0.9 },
  { t: 369, x: -0.4, y: P[3] + 2.45, gira: 1, tam: 0.85 }, { t: 380, x: -1.8, y: P[3] + 2.45, h: 0.6, tam: 0.85 }, { t: 394, x: 0, y: P[3] + 2.45, h: 0.7, tam: 0.85 }, { t: 408, x: 1.8, y: P[3] + 2.45, h: 0.7, tam: 0.85 }, { t: 420, x: 0.9, y: P[3] + 2.45, h: 0.6, tam: 0.85 }, { t: 436, x: 0, y: P[3] + 2.45, h: 1.2, gira: -1, tam: 0.85 }, { t: 442, x: 0, y: P[3] + 2.45, tam: 0.85 },
  { t: 459, x: 0, y: P[4] - 6.1, z: 1, gira: -1 }, { t: 472, x: -0.9, y: P[4] - 6.1, z: 1, h: 0.6 }, { t: 484, x: -1.3, y: P[4] - 6.1, z: 1 }, { t: 499, x: -0.5, y: P[4] - 6.1, z: 1, h: 0.9 }, { t: 514, x: 0.5, y: P[4] - 6.1, z: 1, h: 0.9 }, { t: 529, x: 1.3, y: P[4] - 6.1, z: 1, h: 0.9 }, { t: 546, x: 0, y: P[4] - 6.1, z: 1, h: 1.9, gira: 1 }, { t: 560, x: 0, y: P[4] - 6.1, z: 1, h: 0.9 },
  { t: 579, x: -2.6, y: P[5] + 2.62, gira: 1, tam: 0.85 }, { t: 594, x: -0.9, y: P[5] + 2.62, h: 0.9, tam: 0.85 }, { t: 609, x: 0.9, y: P[5] + 2.62, h: 0.9, tam: 0.85 }, { t: 624, x: 2.6, y: P[5] + 2.62, h: 1, tam: 0.85 }, { t: 642, x: 0.6, y: P[5] + 2.62, h: 1.5, gira: 1, tam: 0.85 }, { t: 652, x: 0.6, y: P[5] + 2.62, tam: 0.85 },
  { t: 680, x: 0, y: P[6] + 0.1, gira: -1, h: 3 }, { t: 706, x: 0, y: P[6] + 0.1, h: 2, gira: 1 }, { t: 730, x: 0, y: P[6] + 0.1, h: 2 }, { t: 744, x: 0.5, y: P[6] + 0.1, h: 0.7 }, { t: 756, x: 0, y: P[6] + 0.1, h: 0.6 }, { t: 780, x: -2.6, y: 4.6, gira: 2, h: 0 },
];
const POUSOS = PASSOS.filter((p, i) => i && (p.h !== undefined || p.gira)).map((p) => ({ t: p.t, f: p.h === 0 || (p.h ?? 0) > 1.6 || (p.gira && p.h === undefined) ? 1 : 0.55 }));
const SALTOS = PASSOS.slice(0, -1).filter((p, i) => (PASSOS[i + 1].h ?? 0) > 0).map((p) => p.t);

function posicao(t, topo) {
  let i = PASSOS.findIndex((p) => p.t > t);
  if (i < 0) i = PASSOS.length - 1;
  if (i === 0) i = 1;
  const [a, b] = [PASSOS[i - 1], PASSOS[i]];
  const k = faixa(t, a.t, b.t);
  const y = (p) => (p.y === 'topo' ? topo : p.y);
  const queda = Math.abs(y(b) - y(a)) > 15;
  const voando = (b.h ?? 0) > 0 || b.gira;
  const kx = b.anda ? suave(k) : k;
  return {
    x: mix(a.x, b.x, kx), z: mix(a.z ?? 0, b.z ?? 0, k), tam: mix(a.tam ?? 1, b.tam ?? 1, k),
    y: mix(y(a), y(b), queda ? cola(k) : b.h === 0 ? entra(k) : k) + (b.h ?? 0) * 4 * k * (1 - k),
    rola: (b.gira ?? 0) * Math.PI * 2 * suave(k), ar: voando && k > 0.06 && k < 0.94 ? 1 : 0, anda: b.anda && k < 1 ? 1 : 0,
  };
}

async function montar({ cena, mirar }) {
  const numeros = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const [antes, depois, tela] = await Promise.all([
    Promise.all(numeros.map((n) => IMG(`antes-${n}`))), Promise.all(numeros.map((n) => IMG(`depois-${n}`))),
    Promise.all([...Array(54)].map((_, i) => IMG(`tela-${String(i + 1).padStart(2, '0')}`))),
  ]);
  const heroi = criarClaquete();
  cena.add(heroi);
  const ambiente = criarAmbiente(cena, PISOS);
  const festa = criarConfete(cena, [{ t: 334, x: 0, y: P[2] - 4, z: 3 }, { t: 545, x: 0, y: P[4] - 1, z: 2 }, { t: 706, x: 0, y: P[6] + 1, z: 2 }, { t: 730, x: 0, y: P[6] + 1, z: 2 }]);
  const pisos = PISOS.map((y) => { const g = em(grupo(), 0, y); cena.add(g); return g; });

  const letras = [];
  let yl = 3.7;
  [['OLHA O QUE', 8.7], ['EU FIZ', 6.4], ['COM O', 5.4], ['CLAUDE', 8.9]].forEach(([texto, larg], linha) => {
    const mats = [...texto].map(() => fosco(linha === 3 ? COR.laranja : COR.creme));
    const ms = [...texto].map((ch, i) => (ch === ' ' ? null : letra3d(ch, 1, mats[i], 0.42)));
    const folga = 0.075;
    const total = ms.reduce((n, m) => n + (m ? m.largura + folga : 0.3), -folga);
    const k = larg / total;
    const alt = Math.max(...ms.filter(Boolean).map((m) => m.altura)) * k;
    let x = -larg / 2;
    yl -= alt;
    ms.forEach((m, i) => {
      if (!m) { x += 0.3 * k; return; }
      const g = em(grupo(m), x + (m.largura * k) / 2, yl);
      m.scale.setScalar(k);
      pisos[0].add(g);
      letras.push({ g, mat: mats[i], x: g.position.x, y: yl, linha, n: letras.length, alt, base: new THREE.Color(linha === 3 ? COR.laranja : COR.creme) });
      x += (m.largura + folga) * k;
    });
    yl -= 0.42;
  });
  const topo = letras[0].y + letras[0].alt;
  const ONDAS = [[8, -2.6], [28, 2.4], [48, -0.4], [68, 0]];
  const aceso = new THREE.Color(COR.amarelo);

  const p1 = pisos[1];
  const funilMat = fosco(COR.laranja, { side: THREE.DoubleSide });
  const cone = cilindro(4.3, 1.75, 3.3, funilMat, 4, true);
  cone.rotation.y = Math.PI / 4;
  const aba = (w, d, x, z) => em(caixa(w, 0.34, d, fosco(COR.creme), 0.12), x, 1.72, z);
  const r = 4.3 * Math.SQRT1_2;
  const rotulo = em(placa('SUA PASTA', 3.1, 0.95, { fundo: COR.creme, raio: 0.24 }), 0, 0.2, 2.42);
  rotulo.rotation.x = 0.5;
  const funil = em(grupo(cone, aba(r * 2 + 0.34, 0.34, 0, r), aba(r * 2 + 0.34, 0.34, 0, -r), aba(0.34, r * 2, -r, 0), aba(0.34, r * 2, r, 0), em(caixa(2.75, 1.3, 1.5, fosco(COR.chapa), 0.14), 0, -2.1), rotulo), 0, 0.6);
  const esteira1 = em(esteira(20, 'ENTRADA'), 0, -5.6);
  const chuva = numeros.map((n, i) => { const c = cartao(antes[i], depois[i], 1.45); p1.add(c); return c; });
  p1.add(funil, esteira1);

  const p2 = pisos[2];
  const esteira2 = em(esteira(20, 'PINTURA'), 0, -5);
  const grande = grupo();
  const corte = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const modelo = cartao(antes[0], depois[0], 4.3);
  const pintado = cartao(depois[0], depois[0], 4.3);
  pintado.frente.material.clippingPlanes = [corte];
  pintado.corpo.visible = false;
  pintado.verso.visible = false;
  pintado.frente.position.z = 0.115;
  grande.add(modelo, pintado);
  const rolo = grupo(cilindro(0.42, 0.42, 7.5, brilha(COR.laranja, 0.55)), em(cilindro(0.16, 0.16, 8.3, fosco(COR.creme)), 0, 0), em(capsula(0.13, 2.2, fosco(COR.creme)), 0, -3.2, 0.9));
  rolo.children[2].rotation.x = 1.1;
  const parede = numeros.map((n, i) => { const c = cartao(antes[i], depois[i], 2.12); p2.add(c); return c; });
  p2.add(esteira2, grande, rolo);

  const p3 = pisos[3];
  const esteira3 = em(esteira(24, 'LIMPEZA'), 0, -4.6);
  const pilar = (x) => em(caixa(0.7, 7.2, 1, fosco(COR.chapa), 0.2), x, -1.4, -1.6);
  const viga = em(caixa(7.4, 1.15, 2.4, fosco(COR.laranja), 0.3), 0, 1.85);
  const escova = () => {
    const g = grupo(cilindro(0.3, 0.3, 5.6, fosco('#1a1c22')));
    const pelo = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.075, 0.95, 4, 8), fosco('#ffffff'), 420);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 420; i++) {
      const a = i * 2.399;
      const y = (i / 420 - 0.5) * 5.4;
      m.makeRotationFromEuler(new THREE.Euler(0, -a, Math.PI / 2)).setPosition(Math.cos(a) * 0.7, y, Math.sin(a) * 0.7);
      pelo.setMatrixAt(i, m);
      pelo.setColorAt(i, new THREE.Color(Math.floor(i / 30) % 2 ? COR.creme : COR.laranja));
    }
    pelo.castShadow = true;
    g.add(pelo);
    return g;
  };
  const escovas = [em(escova(), -2.25, -1.6, 1.7), em(escova(), 2.25, -1.6, 1.7)];
  p3.add(esteira3, pilar(-3.3), pilar(3.3), viga, em(placa('TIRA-RASTRO', 4.4, 0.8, { fundo: COR.laranja, cor: COR.creme, tam: 0.86 }), 0, 1.85, 1.22), ...escovas);
  const sujo = cartao(depois[3], depois[3], 2.55);
  p3.add(sujo);
  const etiquetas = [['GPS', '-23.55, -46.63', -0.9, 1.5], ['iPhone 15', 'aparelho', 0.95, 0.35], ['20/12 18:42', 'gravado em', -0.75, -0.95]].map(([a, b, x, y]) => {
    const e = grupo(caixa(2.3, 1, 0.12, fosco(COR.amarelo), 0.06), em(placa(a, 2.2, 0.92, { fundo: COR.amarelo, sub: b, tam: 0.44 }), 0, 0, 0.065));
    p3.add(e);
    return Object.assign(e, { ax: x, ay: y });
  });
  const limpo = em(grupo(caixa(2.5, 0.95, 0.16, fosco(COR.verde), 0.08), em(placa('LIMPO', 2.4, 0.85, { fundo: COR.verde, cor: '#ffffff', tam: 0.74 }), 0, 0, 0.09)), 0, 0, 0.5);
  p3.add(limpo);

  const p4 = pisos[4];
  const palco4 = em(caixa(7.4, 0.9, 3.6, fosco(COR.chapa), 0.4), 0, -6.55, 0.6);
  const celulares = ['@studio.reels', '@cortes.diarios', '@studio.tt', 'Studio Shorts'].map((nome, i) => {
    const x = [-3.35, -1.13, 1.13, 3.35][i];
    const g = grupo(caixa(2.02, 3.85, 0.3, fosco('#1b1e26', { roughness: 0.25 }), 0.14));
    const apagada = em(new THREE.Mesh(new THREE.PlaneGeometry(1.82, 3.62), new THREE.MeshBasicMaterial({ color: '#2b303b' })), 0, 0, 0.156);
    const acesa = cartao(depois[i * 2], depois[i * 2], 1.86);
    acesa.corpo.visible = false;
    acesa.verso.visible = false;
    acesa.position.z = 0.08;
    acesa.scale.y = 1.1;
    const chip = em(placa(nome, 2.1, 0.5, { fundo: COR.creme, tam: 0.56, raio: 0.25 }), 0, -2.35, 0.1);
    const sobe = em(grupo(caixa(1.25, 0.72, 0.18, fosco(COR.verde), 0.09), em(placa('no ar', 1.15, 0.64, { fundo: COR.verde, cor: '#fff', tam: 0.66 }), 0, 0, 0.1)), 0, 2.4, 0.4);
    g.add(apagada, acesa, chip, sobe);
    p4.add(g);
    const voa = cartao(depois[i * 2], depois[i * 2], 1.25);
    p4.add(voa);
    return { g, acesa, chip, sobe, voa, x, y: 0.55 + [0, 0.45, 0.45, 0][i], z: [0.5, 0, 0, 0.5][i], giro: [0.32, 0.1, -0.1, -0.32][i], t: 484 + i * 15 };
  });
  p4.add(palco4);

  const p5 = pisos[5];
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.375), new THREE.MeshBasicMaterial({ map: tela[0], toneMapped: false }));
  const bolas = ['#ff6058', '#ffbd2e', '#29c941'].map((c, i) => em(esfera(0.13, new THREE.MeshBasicMaterial({ color: c })), -4.05 + i * 0.4, 2.98, 0.24));
  const monitor = grupo(em(caixa(9.1, 6.5, 0.44, fosco('#20242d'), 0.2), 0, 0.3), em(visor, 0, 0, 0.23), ...bolas, em(placa('localhost:3001', 3.6, 0.44, { fundo: '#343a46', cor: COR.creme, tam: 0.58, raio: 0.2 }), 0.4, 2.98, 0.235));
  const mesa = em(caixa(8.4, 0.8, 3.8, fosco(COR.laranja), 0.38), 0, -5.2);
  p5.add(monitor, mesa, em(caixa(0.9, 2.2, 0.7, fosco(COR.chapa), 0.2), 0, -3.8, -0.3));

  const p6 = pisos[6];
  const base = em(caixa(9, 2.3, 4.4, fosco(COR.chapa), 0.9), 0, -4.3);
  const tampa = em(caixa(7.9, 2.6, 3.6, fosco(COR.laranja, { roughness: 0.32 }), 1.1), 0, -1.55);
  const app = grupo();
  let xa = -2.55;
  for (const ch of 'APP') { const m = letra3d(ch, 2, fosco('#ffffff'), 0.3); em(m, xa + m.largura / 2, -0.72); xa += m.largura + 0.22; app.add(m); }
  const caixaApp = new THREE.Box3().setFromObject(app);
  app.position.set(-(caixaApp.min.x + caixaApp.max.x) / 2, -1.55, 1.86);
  const botao = grupo(tampa, app);
  const aneis = [680, 706, 730].map((t) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 90), new THREE.MeshBasicMaterial({ color: COR.claro, transparent: true, side: THREE.DoubleSide })); m.rotation.x = Math.PI / 2; p6.add(em(m, 0, -2.9)); return Object.assign(m, { t }); });
  p6.add(base, botao);

  const xrAntes = (t) => mix(-3.1, 3.1, suave(faixa(t, 202, 240)));
  return (r) => {
    const t = historia(r);
    const cy = camera(t);
    const treme = POUSOS.reduce((n, p) => n + (t > p.t ? -Math.exp(-(t - p.t) / 3.2) * Math.sin((t - p.t) * 1.15) * 0.2 * p.f ** 2 : 0), 0);
    const l = LENTE(t);
    const p = posicao(t, topo);
    const solta = Math.sin((Math.PI * r) / voz.total);
    mirar({ x: l.x + p.x * 0.09 + (Math.sin(r / 11) * 0.07 + Math.sin(r / 6.3) * 0.03) * solta, y: cy + l.y + treme + (Math.sin(r / 8.5) * 0.06 + Math.sin(r / 4.9) * 0.025) * solta, d: l.d, lado: l.lado, alto: l.alto, giro: l.giro + Math.sin(r / 14) * 0.006 * solta });
    ambiente(r, cy);
    festa(t);
    pisos.forEach((g, i) => { g.visible = Math.abs(PISOS[i] - cy) < 24 || i === 0 && cy > -30; });

    const fim = t > 400;
    const th = fim ? 0 : t;
    for (const l of letras) {
      let y = l.y;
      let brilho = 0;
      let rola = 0;
      for (const [t0, x0] of ONDAS) {
        const dist = Math.hypot(l.x - x0, l.y + 0.6 - letras[0].y);
        const d = th - t0 - dist * 0.95;
        if (d > 0) { const q = Math.exp(-d / 5) * Math.sin(d / 2.1); y -= q * 0.85; rola += q * 0.13 * Math.sign(l.x - x0 || 1); brilho = Math.max(brilho, Math.exp(-d / 6)); }
      }
      const cai = Math.max(0, th - 70 - sorte(l.n) * 7 - l.linha);
      l.g.position.set(l.x + cai * (sorte(l.n + 9) - 0.5) * 0.16, y - 0.05 * cai * cai, cai * sorte(l.n + 4) * 0.16);
      l.g.rotation.set(cai * (sorte(l.n + 2) - 0.5) * 0.16, cai * (sorte(l.n + 5) - 0.5) * 0.12, rola + cai * (sorte(l.n + 7) - 0.5) * 0.17);
      l.mat.color.copy(l.base).lerp(aceso, brilho * 0.9);
      l.g.position.y += Math.sin(r / 7 + l.x * 0.7 + l.linha) * 0.07 * (cai ? 0 : 1);
      l.g.rotation.y += Math.sin(r / 10 + l.x * 0.5) * 0.12 * (cai ? 0 : 1);
      l.g.visible = y - 0.05 * cai * cai > -40;
    }

    const tremeFunil = numeros.reduce((n, _, i) => n + quica(t, 110 + i * 5, 0.05, 6), 0);
    funil.scale.set(1 + tremeFunil, 1 - tremeFunil, 1 + tremeFunil);
    funil.rotation.z = Math.sin(r / 6) * 0.022 + quica(t, 138, 0.05, 12) + quica(t, 97, 0.05, 12);
    esteira1.rolar(r * 0.2);
    chuva.forEach((c, i) => {
      const t0 = 94 + i * 5;
      const dentro = t0 + 16;
      const fora = dentro + 9;
      const k = faixa(t, t0, dentro);
      if (t < fora) {
        c.position.set(mix((sorte(i) - 0.5) * 6, 0, k), mix(13, 1.2, entra(k) * 0.5 + k * 0.5), 0);
        c.rotation.set((1 - k) * 3 * sorte(i + 3), (1 - k) * 4, (1 - k) * (sorte(i + 6) - 0.5) * 5);
        c.visible = t >= t0 && t < dentro;
      } else {
        const d = t - fora;
        const cai = Math.min(1, d / 7);
        c.visible = true;
        c.position.set(Math.max(0, d - 5) * 0.2, mix(-1.9, -4.28, cai * cai) + quica(t, fora + 7, 0.16, 8) * 0.5, 0.25);
        c.rotation.set(0, Math.max(0, d - 5) * 0.004, 0);
      }
    });

    esteira2.rolar(-xrAntes(t) * 0.5 - r * 0.03);
    const xr = mix(-3.1, 3.1, suave(faixa(t, 202, 240)));
    corte.constant = xr;
    const chega = elastico(faixa(t, 184, 206));
    const vira = cola(faixa(t, 262, 280));
    const alvo = (i) => [(i % 3 - 1) * 2.35, 2.05 - Math.floor(i / 3) * 4.0];
    const [gx, gy] = alvo(0);
    grande.position.set(mix(0, gx, vira), mix(mix(-9, -1, chega), gy, vira), mix(0, 0, vira));
    grande.scale.setScalar(mix(1, 2.12 / 4.3, vira) * (1 + quica(t, 240, 0.05, 12)));
    grande.visible = t < 281;
    grande.rotation.y = (Math.sin(r / 9) * 0.16 + quica(t, 206, 0.2, 14)) * (1 - vira);
    grande.rotation.z = Math.sin(r / 7.5) * 0.02 * (1 - vira) + quica(t, 242, 0.06, 12);
    pintado.visible = t > 202;
    rolo.visible = t > 186 && t < 268;
    rolo.position.set(xr, mix(-16, -0.9, sai(faixa(t, 188, 202))) - 18 * entra(faixa(t, 246, 264)), 0.62);
    rolo.children[0].rotation.y = xr * 2.6;
    esteira2.position.y = -5 - 16 * entra(faixa(t, 258, 276));
    parede.forEach((c, i) => {
      const [x, y] = alvo(i);
      const nasce = i === 0 ? (t >= 281 ? 1 : 0) : elastico(faixa(t, 264 + i * 1.5, 282 + i * 1.5));
      const gira = i === 0 ? 1 : sai(faixa(t, 284 + i * 5, 295 + i * 5));
      c.visible = nasce > 0.01;
      c.scale.setScalar(Math.max(0.01, nasce) * (1 + quica(t, 292 + i * 5, 0.08, 9)));
      c.position.set(x, y, Math.sin(gira * Math.PI) * 1.5);
      c.rotation.set(0, Math.PI * (i === 0 ? 1 : gira), 0);
      c.position.x += Math.sin(r / 9 + i * 1.3) * 0.06;
      c.position.y += Math.sin(r / 7 + i * 0.9) * 0.09;
      c.rotation.y += Math.sin(r / 8 + i) * 0.13;
      c.rotation.z = Math.sin(r / 11 + i * 2) * 0.03;
      if (t > 334) c.position.y += Math.sin((t - 334) / 3 - i * 0.7) * 0.13 * Math.exp(-(t - 334) / 14);
    });

    const xs = mix(-7.5, 0, sai(faixa(t, 362, 406))) + 7.5 * entra(faixa(t, 442, 462));
    esteira3.rolar(xs * 1 + r * 0.06);
    sujo.position.set(xs, -2.3 + Math.abs(Math.sin(t * 0.9)) * 0.05, 0);
    sujo.rotation.y = Math.sin(r / 6) * 0.2;
    sujo.rotation.z = Math.sin(r / 5) * 0.03;
    escovas.forEach((e, i) => { e.rotation.y = r * 0.5 * (i ? -1 : 1); e.position.x = (i ? 1 : -1) * (mix(2.25, 4.1, suave(faixa(t, 428, 442))) + Math.sin(r / 4) * 0.08); });
    etiquetas.forEach((e, i) => {
      const solta = [391, 407, 419][i];
      const d = Math.max(0, t - solta);
      const dir = [-1, 1, -0.4][i];
      const x0 = mix(-7.5, 0, sai(faixa(Math.min(t, solta), 362, 406)));
      e.position.set(x0 + e.ax + dir * d * 0.24, -2.3 + e.ay + d * 0.42 - 0.02 * d * d, 0.35 + d * 0.28);
      e.rotation.set(d * 0.09, dir * d * 0.07, (i - 1) * 0.1 + dir * d * 0.1);
      e.visible = d < 46;
    });
    const lp = elastico(faixa(t, 430, 444));
    limpo.visible = lp > 0;
    limpo.scale.setScalar(Math.max(0.01, lp));
    limpo.position.set(xs, -4.0, 0.75);
    limpo.rotation.z = -0.08 + Math.sin(r / 6) * 0.05;
    viga.position.x = Math.sin(t * 1.7) * 0.035 * faixa(t, 384, 392) * (1 - faixa(t, 424, 436));

    celulares.forEach((c, i) => {
      const entraCel = elastico(faixa(t, 452 + i * 3, 474 + i * 3));
      const bate = quica(t, c.t + 14, 0.1, 10);
      c.g.position.set(c.x, c.y - (1 - entraCel) * 9 + Math.sin(r / 8 + i * 1.2) * 0.17, c.z - bate * 3);
      c.g.rotation.set(-bate + Math.sin(r / 9 + i) * 0.05, c.giro + Math.sin(r / 10 + i * 1.5) * 0.14, Math.sin(r / 12 + i) * 0.035);
      const k = faixa(t, c.t, c.t + 14);
      const aceso4 = t >= c.t + 14;
      c.voa.visible = k > 0 && !aceso4;
      c.voa.position.set(mix(p.x, c.x, k), mix(-3.4, c.y, k) + 4 * k * (1 - k) * 2.4, mix(1.6, c.z + 0.4, k) + 4 * k * (1 - k) * 2);
      c.voa.rotation.set(k * Math.PI * 2, k * 1.2, (1 - k) * 0.5);
      c.acesa.visible = aceso4;
      const s = elastico(faixa(t, c.t + 15, c.t + 30));
      c.sobe.visible = s > 0;
      c.sobe.scale.setScalar(Math.max(0.01, s * (1 + Math.sin(r / 4 + i) * 0.04)));
      c.sobe.rotation.z = Math.sin(r / 6 + i) * 0.08;
    });

    visor.material.map = tela[Math.floor(limitar((t - 572) / 1.75, 0, 53))];
    const subiu = elastico(faixa(t, 566, 592));
    monitor.position.y = (1 - subiu) * -9 - 0.6 + Math.sin(r / 9) * 0.07;
    monitor.rotation.set(-0.05 + quica(t, 579, 0.06) + quica(t, 624, 0.05), mix(-0.55, 0.3, faixa(t, 566, 662)) + Math.sin(r / 8) * 0.03, quica(t, 594, 0.02) + quica(t, 609, -0.02) + quica(t, 624, -0.04) + Math.sin(r / 10) * 0.012);

    const aperto = [680, 706, 730].reduce((n, p) => n + (t >= p ? Math.exp(-(t - p) / 4.5) : 0), 0);
    botao.position.y = -Math.min(0.95, aperto * 0.95) - (1 - sai(faixa(t, 655, 676))) * 8;
    botao.rotation.set(Math.sin(r / 9) * 0.025, Math.sin(r / 11) * 0.09, Math.sin(r / 7) * 0.02 + quica(t, 706, 0.05, 12) - quica(t, 730, 0.05, 12));
    aneis.forEach((a) => { const k = faixa(t, a.t, a.t + 24); a.visible = k > 0 && k < 1; a.scale.setScalar(4 + sai(k) * 6); a.material.opacity = 1 - k; });

    const naTampa = t > 676 && t < 757 ? botao.position.y : 0;
    const antesP = posicao(historia(r - 1), topo);
    const depoisP = posicao(historia(r + 1), topo);
    const limpaV = (v, m) => limitar(v / 2, -m, m);
    const vx = limpaV(depoisP.x - antesP.x, 0.4);
    const vy = limpaV(depoisP.y - antesP.y, 0.5) * p.ar;
    const agacha = SALTOS.reduce((n, q) => Math.max(n, t < q + 1 && t > q - 6 ? Math.sin(faixa(t, q - 6, q + 1) * Math.PI) : 0), 0);
    const amassa = POUSOS.reduce((n, q) => n + quica(t, q.t, 0.3 * q.f, 13), 0) + agacha * 0.16 - Math.abs(vy) * 0.34 + Math.sin(r / 4.77) * 0.028;
    const som = lista(voz.boca, r);
    const balanco = Math.sin(r / 9.5);
    const mao = Math.sin(r / 3.6);
    const pausa = 1 - p.ar;
    let pose = { be: 0.5 + balanco * 0.16 + som * 0.35, bd: 0.5 - balanco * 0.16 + som * 0.5, fe: Math.sin(r / 7) * 0.25 - som * 0.35, fd: Math.sin(r / 7 + 2) * 0.25 - som * 0.6 };
    if (t > 97 && t < 122) pose = { be: 0.9 + balanco * 0.2, bd: 2.1 + mao * 0.45, fe: -0.2, fd: 0 };
    if (t > 138 && t < 150) pose = { be: 2.1 + mao * 0.45, bd: 0.9, fe: 0, fd: -0.2 };
    if (t > 196 && t < 242) pose = { be: 0.3, bd: 0.5, fe: -1.5 + mao * 0.25, fd: -1.5 - mao * 0.25 };
    if (t > 242 && t < 266) pose = { be: 2.3 + mao * 0.3, bd: 2.3 - mao * 0.3, fe: 0, fd: 0 };
    if (t > 334 && t < 354) pose = { be: 2.5 + mao * 0.25, bd: 2.5 - mao * 0.25, fe: 0, fd: 0 };
    if (t > 372 && t < 444) pose = { be: 1.9 + mao * 0.6, bd: 1.9 - mao * 0.6, fe: 0, fd: 0 };
    if (t > 462 && t < 546) { const j = celulares.reduce((n, c) => Math.max(n, 1 - Math.abs(t - c.t - 1) / 8), 0); pose = { be: 0.5 + Math.max(0, j) * 2.1, bd: 0.5 + Math.max(0, j) * 2.1, fe: -0.4 * (1 - j), fd: -0.4 * (1 - j) }; }
    if (t > 546 && t < 564) pose = { be: 2.5 + mao * 0.25, bd: 2.5 - mao * 0.25, fe: 0, fd: 0 };
    if (t > 730 && t < 757) pose = { be: 0.6, bd: 2.2 + mao * 0.55, fe: 0, fd: 0 };
    const voo = p.ar * 0.85;
    const abre = limitar(1.35 - vy * 3.4, 0.25, 2.7);
    pose = { be: mix(pose.be, abre, voo), bd: mix(pose.bd, abre + vx * 0.8, voo), fe: mix(pose.fe, vx * 1.2, voo), fd: mix(pose.fd, -vx * 1.2, voo) };
    const proxCel = celulares.find((c) => t < c.t + 12);
    let olhar = [Math.sin(r / 16) * 0.7 + Math.sin(r / 37) * 0.4, Math.sin(r / 23) * 0.4];
    if (t > 100 && t < 158) olhar = [limitar(-p.x / 2, -1, 1), t < 130 ? 0.9 : 0.1];
    if (t > 196 && t < 242) olhar = [0.9, 0.5];
    if (t > 376 && t < 440) olhar = [limitar((xs - p.x) / 2, -1, 1), -0.9];
    if (t > 462 && t < 546 && proxCel) olhar = [limitar((proxCel.x - p.x) / 2.6, -1, 1), 0.9];
    if (t > 580 && t < 655) olhar = [limitar(-p.x / 3, -1, 1), -0.5];
    if (t > 682 && t < 757) olhar = [0, 0];
    const gira = p.rola;
    const meio = 1.35 * p.tam;
    heroi.pose({
      ...pose, x: p.x + Math.sin(gira) * meio + balanco * 0.06 * pausa, y: p.y + naTampa + (1 - Math.cos(gira)) * meio, z: p.z, rola: gira - vx * 0.55 + Math.sin(r / 12) * 0.025, tam: p.tam * 1.06, amassa,
      quadril: balanco * 0.085 * pausa + Math.sin(r / 4.77) * 0.02, labio: som, fala: Math.max(som * 0.5, p.ar * 0.4 + Math.abs(vy) * 0.6), giro: p.anda ? 0.75 : olhar[0] * 0.34 + Math.sin(r / 15) * 0.07,
      olharX: olhar[0], olharY: olhar[1], espanto: limitar(som * 0.6 + p.ar * 0.6), passo: p.anda ? Math.sin(t * 0.95) * 0.85 : p.ar * (0.45 + vy) + mao * 0.07 * pausa, pisca: [14, 57, 61, 118, 171, 226, 290, 347, 352, 408, 470, 515].some((b) => r >= b && r < b + 3) ? 1 : 0,
    });
  };
}

const rapido = (f) => {
  const [a, b] = [historia(f - 0.5), historia(f + 0.5)];
  const [pa, pb, la, lb] = [posicao(a, 5), posicao(b, 5), LENTE(a), LENTE(b)];
  const cam = Math.abs(camera(b) - camera(a)) + Math.abs(lb.lado - la.lado) * 0.35;
  const clac = Math.hypot(pb.x - pa.x, pb.y - pa.y) + Math.abs(pb.rola - pa.rola) * 1.3;
  return limitar(Math.ceil(Math.max(cam / 0.12, clac / 0.15)), 1, 14);
};

export const Fabrica = () => (
  <AbsoluteFill style={{ background: COR.escuro }}>
    <Mundo montar={montar} rapido={rapido} />
    <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 55%, rgba(11,13,18,0) 55%, rgba(11,13,18,.75) 100%)' }} />
    <LegendaFalada paginas={PAGINAS} />
    <Audio src={staticFile('trilha-fabrica.wav')} />
  </AbsoluteFill>
);

export const FabricaProva = () => <Prova passo={10}><Fabrica /></Prova>;
