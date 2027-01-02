import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import dadosFonte from './fonte3d.json';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const COR = { laranja: '#ff4a1c', claro: '#ff8a3d', creme: '#f4efe6', tinta: '#14161c', chapa: '#2a2e38', escuro: '#0b0d12', verde: '#16b795', azul: '#338ced', amarelo: '#ffc53d' };
export const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const faixa = (t, a, b) => limitar((t - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
export const suave = (k) => k * k * (3 - 2 * k);
export const sai = (k) => 1 - (1 - k) ** 4;
export const entra = (k) => k ** 3;
export const cola = (k) => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2);
export const elastico = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2 ** (-9 * k) * Math.sin((k * 8 - 0.75) * ((2 * Math.PI) / 3)));
export const quica = (t, t0, forca = 1, dur = 16) => (t < t0 ? 0 : Math.exp(-(t - t0) / (dur / 4)) * Math.cos(((t - t0) / dur) * Math.PI * 3) * forca);
export const sorte = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const fosco = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.52, metalness: 0.02, ...extra });
export const brilha = (cor, forca = 1.2) => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: forca, roughness: 0.4 });

const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
export const caixa = (w, h, d, mat, r = 0.12) => sombra(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat));
export const cilindro = (r1, r2, h, mat, lados = 40, aberto = false) => sombra(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, lados, 1, aberto), mat));
export const capsula = (r, h, mat) => sombra(new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 8, 18), mat));
export const esfera = (r, mat) => sombra(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), mat));
export const grupo = (...f) => { const g = new THREE.Group(); if (f.length) g.add(...f); return g; };
export const em = (o, x, y, z = 0) => { o.position.set(x, y, z); return o; };

export function carregarImagem(url) {
  return new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
}
export function textura(fonte) {
  const t = fonte instanceof HTMLCanvasElement ? new THREE.CanvasTexture(fonte) : new THREE.Texture(fonte);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
export function placa(texto, w, h, { fundo = COR.creme, cor = COR.tinta, tam = 0.52, raio = 0.2, sub } = {}) {
  const k = 160;
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  const x = c.getContext('2d');
  x.fillStyle = fundo;
  x.beginPath();
  x.roundRect(0, 0, c.width, c.height, raio * k);
  x.fill();
  x.fillStyle = cor;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  let px = h * k * tam;
  x.font = `800 ${px}px "Bricolage Grotesque"`;
  px = Math.min(px, (px * (c.width * 0.88)) / x.measureText(texto).width);
  x.font = `800 ${px}px "Bricolage Grotesque"`;
  x.fillText(texto, c.width / 2, c.height * (sub ? 0.38 : 0.53));
  if (sub) { x.font = `500 ${px * 0.5}px "JetBrains Mono"`; x.globalAlpha = 0.65; x.fillText(sub, c.width / 2, c.height * 0.74); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c), transparent: true, toneMapped: false }));
  return m;
}

export function cartao(frente, verso, w = 2.4, h = w * 16 / 9) {
  const g = new THREE.Group();
  const corpo = caixa(w, h, 0.18, fosco(COR.creme), 0.09);
  const face = (img, z, ry) => {
    const forma = new THREE.Shape();
    const [a, b, r] = [w / 2 - 0.09, h / 2 - 0.09, 0.14];
    forma.moveTo(-a + r, -b); forma.lineTo(a - r, -b); forma.quadraticCurveTo(a, -b, a, -b + r); forma.lineTo(a, b - r);
    forma.quadraticCurveTo(a, b, a - r, b); forma.lineTo(-a + r, b); forma.quadraticCurveTo(-a, b, -a, b - r); forma.lineTo(-a, -b + r); forma.quadraticCurveTo(-a, -b, -a + r, -b);
    const geo = new THREE.ShapeGeometry(forma, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) geo.attributes.uv.setXY(i, p.getX(i) / (2 * a) + 0.5, p.getY(i) / (2 * b) + 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: img, toneMapped: false }));
    m.position.z = z;
    m.rotation.y = ry;
    return m;
  };
  const f = face(frente, 0.1, 0);
  const v = face(verso || frente, -0.1, Math.PI);
  g.add(corpo, f, v);
  return Object.assign(g, { frente: f, verso: v, corpo });
}

export function esteira(comprimento, rotulo) {
  const g = new THREE.Group();
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 });
  const x = c.getContext('2d');
  x.fillStyle = '#343945'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#20242d'; x.fillRect(0, 0, 14, 64);
  const t = textura(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(comprimento / 1.2, 1);
  const topo = new THREE.Mesh(new THREE.PlaneGeometry(comprimento, 3.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }));
  topo.rotation.x = -Math.PI / 2;
  topo.position.y = 0.012;
  topo.receiveShadow = true;
  g.add(em(caixa(comprimento, 0.9, 3.7, fosco('#252933'), 0.42), 0, -0.45), topo);
  g.add(em(caixa(comprimento + 0.2, 0.16, 0.16, brilha(COR.laranja, 0.9), 0.07), 0, -0.1, 1.86));
  if (rotulo) g.add(em(placa(rotulo, 3.4, 0.62, { fundo: COR.escuro, cor: COR.creme, tam: 0.72, raio: 0.1 }), 0, -0.55, 1.87));
  g.rolar = (d) => { t.offset.x = -d / 1.2; };
  return g;
}

export const FONTE3D = new Font(dadosFonte);
export function letra3d(ch, tam, mat, prof = 0.7) {
  const geo = new TextGeometry(ch, { font: FONTE3D, size: tam, depth: prof, curveSegments: 10, bevelEnabled: true, bevelSize: tam * 0.022, bevelThickness: tam * 0.03, bevelSegments: 4 });
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  geo.translate(-(b.min.x + b.max.x) / 2, 0, -prof / 2);
  const m = sombra(new THREE.Mesh(geo, mat));
  m.largura = b.max.x - b.min.x;
  m.altura = b.max.y;
  return m;
}

export function criarEstudio(W, H) {
  const tela = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.08;
  r.localClippingEnabled = true;
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(COR.escuro);
  cena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(32, W / H, 1, 120);
  const sol = new THREE.DirectionalLight('#fff1e2', 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 60 });
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.03;
  const contra = new THREE.DirectionalLight('#ff7a45', 1.5);
  const frio = new THREE.DirectionalLight('#6d8cff', 0.9);
  cena.add(sol, sol.target, contra, contra.target, frio, frio.target);
  const mirar = ({ x = 0, y = 0, d = 30, alto = 3.4, lado = 0, giro = 0 }) => {
    camera.position.set(x + lado, y + alto, d);
    camera.up.set(Math.sin(giro), Math.cos(giro), 0);
    camera.lookAt(x, y, 0);
    for (const [l, a, b, c] of [[sol, 7, 15, 13], [contra, -10, 5, -10], [frio, -12, 2, 9]]) { l.position.set(x + a, y + b, c); l.target.position.set(x, y, 0); }
  };
  return { tela, cena, mirar, render: () => r.render(cena, camera) };
}
