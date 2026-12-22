// ============================================================
// comum.js — Ajudantes usados por todos os episódios
// ============================================================
import * as M from './motor.js';
const { THREE, bloco, plastico, brilho, texturaCanvas, seg, lin, mix, clamp } = M;

// Coloca o elenco na cena (sempre os mesmos modelos)
export function elenco(w, ...nomes) {
  const o = {};
  for (const n of nomes) { o[n] = M.personagem(n); w.grupo.add(o[n].raiz); }
  return o;
}
// Pose base de todo quadro (respira, cachecol balança)
export function base(ps, t) {
  for (const p of Object.values(ps)) { p.neutro(); p.respirar(t + (p.tipo === 'luna' ? 1.3 : 0)); if (p.tipo === 'vigia') p.vento(t); }
}
export const pos = (p, x, z, rot, y = 0) => { p.raiz.position.set(x, y, z); if (rot !== undefined) p.raiz.rotation.y = rot; };
// Anda (ou corre) de um ponto a outro entre t0 e t1, virado para onde vai
export function anda(p, t, t0, t1, de, ate, { correr = false, virar = true, passo = null } = {}) {
  const k = clamp((t - t0) / (t1 - t0));
  const x = mix(de[0], ate[0], k), z = mix(de[1], ate[1], k);
  p.raiz.position.x = x; p.raiz.position.z = z;
  if (virar) p.raiz.rotation.y = Math.atan2(ate[0] - de[0], ate[1] - de[1]);
  if (t > t0 && t < t1) p.andar(t * (passo || (correr ? 15 : 9)), 1, correr);
  return k;
}
// Vira suavemente para um ângulo
export const virarPara = (p, t, t0, t1, a0, a1) => { p.raiz.rotation.y = mix(a0, a1, M.seg(t, t0, t1)); };
// Ângulo para olhar de (x,z) para (x2,z2)
export const angulo = (x, z, x2, z2) => Math.atan2(x2 - x, z2 - z);

// Silhueta (sombra viva na parede): o mesmo boneco, todo preto e achatado
export function sombra(tipo) {
  const p = M.personagem(tipo);
  const preto = new THREE.MeshBasicMaterial({ color: 0x05060f, transparent: true, opacity: 0.82 });
  p.raiz.traverse((o) => {
    if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(() => preto) : preto; o.castShadow = false; }
    if (o.isLight) o.visible = false;
    if (o.isSprite) o.visible = false;
  });
  p.rosto = () => {};
  p.lanterna = () => {};
  if (p.extras.lanterna) p.extras.lanterna.visible = false;
  p.raiz.scale.z = 0.03;
  return p;
}

// Corvo de blocos (Ep. 8)
export function corvo() {
  const g = new THREE.Group();
  const corpo = bloco(1.2, 1, 2, 0x1a1a24); g.add(corpo);
  const cab = bloco(0.9, 0.9, 0.9, 0x22222e); cab.position.set(0, 0.5, 1.2); g.add(cab);
  const bico = bloco(0.3, 0.25, 0.6, 0xffb21f); bico.position.set(0, 0.45, 1.85); g.add(bico);
  [-1, 1].forEach((l) => { const o = bloco(0.12, 0.2, 0.12, 0xffffff, false); o.position.set(l * 0.46, 0.65, 1.45); g.add(o); });
  const asas = [-1, 1].map((l) => { const piv = new THREE.Group(); piv.position.set(l * 0.6, 0.3, 0); const a = bloco(1.8, 0.15, 1.3, 0x14141c); a.position.x = l * 0.9; piv.add(a); g.add(piv); return { piv, l }; });
  g.bater = (t) => asas.forEach(({ piv, l }) => (piv.rotation.z = l * Math.sin(t * 18) * 0.8));
  return g;
}
// Gatinho de blocos (Ep. 11)
export function gatinho(cor = 0xff9a3a) {
  const g = new THREE.Group();
  const corpo = bloco(1.2, 0.9, 1.8, cor); corpo.position.y = 0.75; g.add(corpo);
  const cab = bloco(1.1, 1, 1, cor); cab.position.set(0, 1.4, 1.1); g.add(cab);
  [-1, 1].forEach((l) => { const o = bloco(0.3, 0.4, 0.2, cor); o.position.set(l * 0.35, 2.05, 1.1); g.add(o); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.98), new THREE.MeshStandardMaterial({ map: texturaCanvas(64, 64, (c) => { c.fillStyle = '#' + cor.toString(16).padStart(6, '0'); c.fillRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.beginPath(); c.arc(20, 26, 9, 0, 7); c.arc(44, 26, 9, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(21, 27, 5, 0, 7); c.arc(45, 27, 5, 0, 7); c.fill(); c.fillStyle = '#ff7aa0'; c.fillRect(29, 38, 6, 4); }) }));
  face.position.set(0, 1.4, 1.61); g.add(face);
  const rabo = bloco(0.25, 0.25, 1.2, cor); rabo.position.set(0, 1.3, -1.2); rabo.rotation.x = -0.7; g.add(rabo);
  [[-0.4, 0.6], [0.4, 0.6], [-0.4, -0.6], [0.4, -0.6]].forEach(([x, z]) => { const p = bloco(0.3, 0.4, 0.3, cor); p.position.set(x, 0.2, z); g.add(p); });
  g.rabo = rabo;
  return g;
}

// Papel/foto/placa com desenho (texturas desenhadas na hora)
export function papel(w, h, desenhar, { brilho: emiss = 0.25 } = {}) {
  const tex = texturaCanvas(256, Math.round(256 * h / w), desenhar);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [plastico(0xf2e6c4), plastico(0xf2e6c4), plastico(0xf2e6c4), plastico(0xf2e6c4), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emiss }), plastico(0xe8dab4)]);
  m.castShadow = true; return m;
}
// Desenhos simples (traço de criança)
export const desenho = {
  chave: (c, w, h, k = 1) => { c.strokeStyle = '#3a2a10'; c.lineWidth = 6; c.beginPath(); c.arc(w * 0.3, h * 0.5, h * 0.18, 0, Math.PI * 2 * k); c.stroke(); if (k > 0.5) { c.beginPath(); c.moveTo(w * 0.3 + h * 0.18, h * 0.5); c.lineTo(w * 0.3 + h * 0.18 + (w * 0.45) * (k - 0.5) * 2, h * 0.5); c.stroke(); } if (k > 0.85) { c.beginPath(); c.moveTo(w * 0.62, h * 0.5); c.lineTo(w * 0.62, h * 0.66); c.moveTo(w * 0.7, h * 0.5); c.lineTo(w * 0.7, h * 0.62); c.stroke(); } },
  amigos: (c, w, h) => { c.fillStyle = '#f2e6c4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a3420'; c.lineWidth = 5; const boneco = (x, y, s, cor) => { c.fillStyle = cor; c.fillRect(x - s * 0.4, y - s * 2.4, s * 0.8, s * 0.8); c.fillRect(x - s * 0.5, y - s * 1.5, s, s); c.fillRect(x - s * 0.5, y - s * 0.5, s * 0.4, s * 0.6); c.fillRect(x + s * 0.1, y - s * 0.5, s * 0.4, s * 0.6); }; boneco(w * 0.35, h * 0.9, 38, '#1a2350'); c.fillStyle = '#1fa64a'; c.fillRect(w * 0.35 - 22, h * 0.9 - 62, 44, 10); boneco(w * 0.66, h * 0.9, 26, '#e0a030'); c.strokeStyle = '#d8262b'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.5, h * 0.22); c.bezierCurveTo(w * 0.44, h * 0.1, w * 0.36, h * 0.24, w * 0.5, h * 0.34); c.bezierCurveTo(w * 0.64, h * 0.24, w * 0.56, h * 0.1, w * 0.5, h * 0.22); c.stroke(); },
  farol: (c, w, h) => { c.fillStyle = '#f2e6c4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a3420'; c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.42, h * 0.85); c.lineTo(w * 0.47, h * 0.3); c.lineTo(w * 0.53, h * 0.3); c.lineTo(w * 0.58, h * 0.85); c.closePath(); c.stroke(); c.fillStyle = '#d8262b'; c.fillRect(w * 0.44, h * 0.55, w * 0.12, h * 0.08); c.fillStyle = '#ffd76a'; c.fillRect(w * 0.46, h * 0.2, w * 0.08, h * 0.1); c.strokeStyle = '#3a7ad9'; c.beginPath(); c.moveTo(0, h * 0.88); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * 0.88 + Math.sin(x / 12) * 4); c.stroke(); },
  mapa: (c, w, h, faltando = false, xFarol = true) => {
    c.fillStyle = '#efdcae'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#7fbf6a'; c.fillRect(w * 0.08, h * 0.15, w * 0.45, h * 0.5);
    c.fillStyle = '#c0392b'; for (let i = 0; i < 5; i++) c.fillRect(w * 0.12 + i * 22, h * 0.3 + (i % 2) * 14, 14, 12);
    c.strokeStyle = '#7a5a2a'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(w * 0.3, h * 0.55); c.bezierCurveTo(w * 0.5, h * 0.8, w * 0.7, h * 0.4, w * 0.82, h * 0.3); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#3a7ad9'; c.fillRect(w * 0.62, h * 0.55, w * 0.34, h * 0.4);
    if (xFarol) { c.fillStyle = '#fff'; c.fillRect(w * 0.8, h * 0.16, 12, 30); c.fillStyle = '#d8262b'; c.fillRect(w * 0.8, h * 0.26, 12, 8); c.strokeStyle = '#d8262b'; c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.76, h * 0.1); c.lineTo(w * 0.9, h * 0.25); c.moveTo(w * 0.9, h * 0.1); c.lineTo(w * 0.76, h * 0.25); c.stroke(); }
    if (faltando) { c.clearRect(w * 0.66, 0, w * 0.34, h * 0.42); }
  },
  foto: (c, w, h) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a6a9a'; c.fillRect(12, 12, w - 24, h * 0.72); const p = (x, s, cab, tronco) => { c.fillStyle = cab; c.fillRect(x - s * 0.45, h * 0.3, s * 0.9, s * 0.9); c.fillStyle = tronco; c.fillRect(x - s * 0.55, h * 0.3 + s * 0.95, s * 1.1, s * 1.1); }; p(w * 0.5, 44, '#1a2350', '#1a2350'); c.fillStyle = '#1fa64a'; c.fillRect(w * 0.5 - 24, h * 0.3 + 40, 48, 8); c.fillStyle = '#fff'; c.fillRect(w * 0.5 - 12, h * 0.3 + 12, 7, 7); c.fillRect(w * 0.5 + 5, h * 0.3 + 12, 7, 7); p(w * 0.22, 30, '#f2c418', '#d94a4a'); p(w * 0.78, 30, '#e9c49c', '#3a8ad9'); c.fillStyle = '#5a4a3a'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText('Vila Blokito', w / 2, h * 0.92); },
  passagem: (c, w, h) => { c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c0392b'; c.lineWidth = 4; c.setLineDash([8, 6]); c.strokeRect(8, 8, w - 16, h - 16); c.setLineDash([]); c.fillStyle = '#c0392b'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('ÔNIBUS', w / 2, h * 0.3); desenho.chave(c, w, h * 1.2, 1); },
};

// Céu de tempestade (nuvens girando)
export function nuvens(w, n = 18, raio = 30, y = 38, cor = 0x2a2f4a) {
  const g = new THREE.Group(); w.grupo.add(g);
  const r = M.rng(13);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const c = bloco(10 + r() * 8, 4 + r() * 3, 8 + r() * 6, cor, false); c.position.set(Math.cos(a) * raio, y + r() * 6, Math.sin(a) * raio); g.add(c); }
  return g;
}
// Portal roxo (Ep. 2 e Ep. 14)
export function portal(w, raio = 3, cor = 0x9b46ea) {
  const g = new THREE.Group(); w.grupo.add(g);
  const aneis = [];
  for (let i = 0; i < 5; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(raio * (1 - i * 0.16), 0.22, 8, 40), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff6ad5 : cor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(a); aneis.push(a); }
  const miolo = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.95, 40), new THREE.MeshBasicMaterial({ color: 0x2a0a4a, transparent: true, opacity: 0.85 })); g.add(miolo);
  const b = brilho(cor, raio * 5, 0.7); g.add(b);
  g.girar = (t) => aneis.forEach((a, i) => { a.rotation.z = t * (1 + i * 0.5) * (i % 2 ? -1 : 1); a.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.04); });
  return g;
}
