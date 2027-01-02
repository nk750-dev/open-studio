import * as THREE from 'three';
import { COR, caixa, capsula, cilindro, em, esfera, fosco, grupo, limitar, textura } from './kit.js';

function listras() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 96 });
  const x = c.getContext('2d');
  x.fillStyle = COR.creme; x.fillRect(0, 0, 512, 96);
  x.fillStyle = COR.tinta;
  for (let i = -1; i < 7; i++) { x.beginPath(); x.moveTo(i * 92, 96); x.lineTo(i * 92 + 46, 96); x.lineTo(i * 92 + 92, 0); x.lineTo(i * 92 + 46, 0); x.fill(); }
  return textura(c);
}

export function criarClaquete() {
  const pele = fosco(COR.laranja);
  const preto = fosco('#1a1c22', { roughness: 0.3 });
  const faixaMat = new THREE.MeshStandardMaterial({ map: listras(), roughness: 0.5 });
  const lado = fosco(COR.creme);
  const ripa = () => { const m = caixa(2.05, 0.36, 0.72, lado, 0.05); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 0.3), faixaMat); f.position.z = 0.365; m.add(f); return m; };

  const corpo = em(caixa(2, 1.5, 0.95, pele, 0.26), 0, 1.28);
  const baixo = em(ripa(), 0, 2.18);
  const cima = em(ripa(), 1.0, 0.18);
  const dobradica = em(grupo(cima), -1.0, 2.36);
  const pino = em(cilindro(0.13, 0.13, 0.82, fosco(COR.amarelo, { metalness: 0.4, roughness: 0.3 })), -0.9, 2.36);
  pino.rotation.x = Math.PI / 2;

  const olho = (x) => { const g = em(grupo(), x, 1.45, 0.49); const o = esfera(0.17, preto); o.scale.set(1, 1.35, 0.4); const b = em(esfera(0.055, new THREE.MeshBasicMaterial({ color: '#fff' })), 0.06, 0.09, 0.07); g.add(o, b); return g; };
  const olhos = [olho(-0.42), olho(0.42)];
  const boca = em(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 24, Math.PI), preto), 0, 1.06, 0.49);
  boca.rotation.z = Math.PI;
  const meiaLua = (cor) => new THREE.Mesh(new THREE.CircleGeometry(1, 32, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: cor }));
  const aberta = em(meiaLua('#3a0f0c'), 0, 1.14, 0.486);
  const lingua = em(meiaLua('#ff8f86'), 0, 0.98, 0.492);
  const sobrancelha = (x) => { const m = capsula(0.045, 0.24, preto); m.rotation.z = Math.PI / 2; return em(grupo(m), x, 1.8, 0.5); };
  const sobrancelhas = [sobrancelha(-0.42), sobrancelha(0.42)];
  const bochecha = (x) => { const m = em(new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshBasicMaterial({ color: '#ff9a72' })), x, 1.12, 0.481); return m; };

  const membro = (x, y, r, h) => { const m = capsula(r, h, pele); m.position.y = -h / 2; const g = em(grupo(m), x, y); return g; };
  const bracos = [membro(-1.02, 1.5, 0.17, 0.62), membro(1.02, 1.5, 0.17, 0.62)];
  const pernas = [membro(-0.46, 0.62, 0.2, 0.34), membro(0.46, 0.62, 0.2, 0.34)];
  const maos = bracos.map((b) => { const m = em(esfera(0.23, fosco(COR.creme)), 0, -0.82); b.add(m); return m; });
  pernas.forEach((p) => p.add(em(caixa(0.5, 0.28, 0.7, fosco('#1a1c22'), 0.12), 0, -0.48, 0.1)));

  const tronco = grupo(corpo, baixo, dobradica, pino, ...olhos, ...sobrancelhas, boca, aberta, lingua, bochecha(-0.72), bochecha(0.72), ...bracos);
  const g = grupo(tronco, ...pernas);
  g.maos = maos;
  g.pose = ({ x = 0, y = 0, z = 0, giro = 0, rola = 0, amassa = 0, fala = 0, be = 0.35, bd = 0.35, fe = 0, fd = 0, passo = 0, tam = 1, pisca = 0, labio = 0, olharX = 0, olharY = 0, espanto = 0, quadril = 0 }) => {
    g.position.set(x, y, z);
    g.rotation.set(0, giro, rola);
    const k = limitar(amassa, -0.35, 0.5);
    g.scale.set(tam * (1 + k * 0.55), tam * (1 - k), tam * (1 + k * 0.55));
    dobradica.rotation.z = 0.06 + fala * 0.62;
    bracos[0].rotation.set(fe, 0, -be);
    bracos[1].rotation.set(fd, 0, bd);
    pernas[0].rotation.x = passo;
    pernas[1].rotation.x = -passo;
    tronco.rotation.z = quadril;
    tronco.position.x = -quadril * 0.5;
    olhos.forEach((o, i) => { o.scale.y = (1 - pisca * 0.9) * (1 + espanto * 0.14); o.position.x = (i ? 0.42 : -0.42) + olharX * 0.13; o.position.y = 1.45 + olharY * 0.1; });
    sobrancelhas.forEach((b, i) => { b.position.y = 1.79 + espanto * 0.13 + olharY * 0.05; b.position.x = (i ? 0.42 : -0.42) + olharX * 0.1; b.rotation.z = (i ? -1 : 1) * (-0.06 - espanto * 0.1); });
    const fa = limitar(labio);
    boca.visible = fa < 0.14;
    aberta.visible = !boca.visible;
    lingua.visible = fa > 0.4;
    aberta.scale.set(0.27 - fa * 0.02, 0.1 + fa * 0.27, 1);
    aberta.position.x = olharX * 0.07;
    boca.position.x = olharX * 0.07;
    lingua.scale.set(0.14, 0.05 + fa * 0.06, 1);
    lingua.position.set(olharX * 0.07, 1.12 - fa * 0.16, 0.492);
  };
  return g;
}
