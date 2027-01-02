import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import dadosFonte from './fonte3d.json';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

export function engrenagem(raio, dentes, mat) {
  const pecas = [new THREE.TorusGeometry(raio, raio * 0.17, 8, 40)];
  for (let i = 0; i < dentes; i++) { const a = (i / dentes) * Math.PI * 2; pecas.push(new THREE.BoxGeometry(raio * 0.26, raio * 0.24, raio * 0.3).rotateZ(a).translate(Math.cos(a) * raio * 1.2, Math.sin(a) * raio * 1.2, 0)); }
  for (let i = 0; i < 3; i++) pecas.push(new THREE.BoxGeometry(raio * 1.9, raio * 0.16, raio * 0.16).rotateZ((i * Math.PI) / 3));
  return new THREE.Mesh(mergeGeometries(pecas), mat);
}

export function criarAmbiente(cena, pisos) {
  const metal = new THREE.MeshStandardMaterial({ color: '#141823', roughness: 0.7 });
  const rodas = [];
  pisos.forEach((y, i) => {
    [[-5.2, 4.5, 2.6, 14], [5.6, -2.5, 3.3, 18], [3.9, 9.5, 1.7, 10], [-5.8, -7.5, 2.1, 12]].forEach(([x, dy, r, n], j) => { const g = em(engrenagem(r, n, metal), x * (i % 2 ? -1 : 1), y + dy, -9); g.giro = (j % 2 ? -1 : 1) * 0.055 * (2.6 / r); rodas.push(g); cena.add(g); });
  });
  const N = 64;
  const fila = new THREE.InstancedMesh(new RoundedBoxGeometry(1.3, 2.2, 0.12, 2, 0.06), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), N * 2);
  const tons = ['#232a3c', '#3d2019', '#1d3137', '#33283f', '#252b38'];
  for (let i = 0; i < N * 2; i++) fila.setColorAt(i, new THREE.Color(tons[Math.floor(sorte(i) * tons.length)]));
  fila.frustumCulled = false;
  const P = 420;
  const po = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffd9bf', transparent: true, opacity: 0.55 }), P);
  po.frustumCulled = false;
  cena.add(fila, po);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const volta = (v, n) => ((v % n) + n) % n;
  return (r, cy) => {
    rodas.forEach((g) => { g.visible = Math.abs(g.position.y - cy) < 22; g.rotation.z = r * g.giro; });
    for (let i = 0; i < N * 2; i++) {
      const lado = i < N ? -1 : 1;
      const y = cy - 24 + volta((i % N) * 3 + lado * r * 0.13 - cy, N * 3);
      q.setFromEuler(e.set(0, lado * -0.5 + Math.sin(r / 22 + i) * 0.25, Math.sin(r / 17 + i * 1.7) * 0.09));
      m.compose(new THREE.Vector3(lado * 6.3, y, -12.5), q, new THREE.Vector3(1, 1, 1));
      fila.setMatrixAt(i, m);
    }
    q.identity();
    for (let i = 0; i < P; i++) {
      const z = mix(-10, 7, sorte(i + 50));
      const y = cy - 14 + volta(sorte(i + 99) * 28 + r * (0.015 + sorte(i + 3) * 0.04) - cy, 28);
      const tam = 0.018 + sorte(i + 7) * 0.036;
      m.compose(new THREE.Vector3((sorte(i) - 0.5) * 17 + Math.sin(r / 28 + i) * 0.5, y, z), q, new THREE.Vector3(tam, tam, tam));
      po.setMatrixAt(i, m);
    }
    fila.instanceMatrix.needsUpdate = true;
    po.instanceMatrix.needsUpdate = true;
  };
}

export function criarConfete(cena, festas, n = 70) {
  const cores = [COR.laranja, COR.creme, COR.amarelo, COR.verde, COR.azul];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const grupos = festas.map((f, j) => {
    const g = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), n);
    for (let i = 0; i < n; i++) g.setColorAt(i, new THREE.Color(cores[i % cores.length]));
    g.frustumCulled = false;
    cena.add(g);
    return Object.assign(g, { ...{ f, j } });
  });
  return (t) => grupos.forEach((g) => {
    const d = t - g.f.t;
    g.visible = d > 0 && d < 50;
    if (!g.visible) return;
    for (let i = 0; i < n; i++) {
      const s = i + g.j * 100;
      const a = sorte(s) * Math.PI * 2;
      const f = 0.16 + sorte(s + 11) * 0.3;
      const ar = (1 - 0.93 ** d) / 0.07;
      const some = limitar((50 - d) / 14);
      q.setFromEuler(e.set(d * (0.2 + sorte(s + 2) * 0.3), d * 0.25, a + d * 0.14));
      m.compose(new THREE.Vector3(g.f.x + Math.cos(a) * f * ar, g.f.y + (Math.sin(a) * 0.75 + 0.6) * f * ar - 0.011 * d * d, g.f.z + sorte(s + 5) * 0.16 * ar), q, new THREE.Vector3(some, some, some));
      g.setMatrixAt(i, m);
    }
    g.instanceMatrix.needsUpdate = true;
  });
}

export function trilho(chaves) {
  const nomes = Object.keys(chaves[0]).filter((n) => n !== 't');
  const inclina = (i, n) => { const [a, b] = [chaves[Math.max(0, i - 1)], chaves[Math.min(chaves.length - 1, i + 1)]]; return (b[n] - a[n]) / (b.t - a.t || 1); };
  return (t) => {
    let i = chaves.findIndex((c) => c.t > t) - 1;
    if (i < 0) i = t < chaves[0].t ? 0 : chaves.length - 2;
    const [a, b] = [chaves[i], chaves[i + 1]];
    const h = b.t - a.t;
    const k = limitar((t - a.t) / h);
    const r = {};
    for (const n of nomes) r[n] = (2 * k ** 3 - 3 * k ** 2 + 1) * a[n] + (k ** 3 - 2 * k ** 2 + k) * h * inclina(i, n) + (3 * k ** 2 - 2 * k ** 3) * b[n] + (k ** 3 - k ** 2) * h * inclina(i + 1, n);
    return r;
  };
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
    if (!cena.fog) cena.fog = new THREE.Fog(COR.escuro, 34, 50);
    for (const [l, a, b, c] of [[sol, 7, 15, 13], [contra, -10, 5, -10], [frio, -12, 2, 9]]) { l.position.set(x + a, y + b, c); l.target.position.set(x, y, 0); }
  };
  return { tela, cena, mirar, render: () => r.render(cena, camera) };
}
