// ============================================================
// motor2.js — Motor "cinema" do canal (v2)
// Vertical 9:16, personagens chibi com rosto estilo anime, boca que fala,
// profundidade de campo (fundo desfocado), brilho (bloom) e luz de cinema.
// Tudo grátis: three.js rodando no Chromium.
// ============================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export { THREE };

export const W = 720, H = 1280, FPS = 30;

// ---------- utilidades de tempo e movimento ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lin = (t, a, b) => clamp((t - a) / (b - a));
export const seg = (t, a, b) => { const x = lin(t, a, b); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
export const mixV = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
export const pulo = (t, t0, dur, alt) => { const x = (t - t0) / dur; return x > 0 && x < 1 ? 4 * alt * x * (1 - x) : 0; };
export const mola = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.cos(x * Math.PI * 2.5) * Math.exp(-x * 5)); // passa do ponto e volta
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- renderizador com efeitos de cinema ----------
const canvas = document.createElement('canvas');
canvas.width = W; canvas.height = H; document.body.appendChild(canvas);
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export let cena, camera, composer, bokeh, bloom;
export function novaCena({ fundo = 0x2a1650, nevoa = [0xd08ad8, 40, 160] } = {}) {
  cena = new THREE.Scene();
  cena.background = new THREE.Color(fundo);
  if (nevoa) cena.fog = new THREE.Fog(nevoa[0], nevoa[1], nevoa[2]);
  camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 600);
  composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(cena, camera));
  bokeh = new BokehPass(cena, camera, { focus: 10, aperture: 0.004, maxblur: 0.012 });
  composer.addPass(bokeh);
  bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.6, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return cena;
}

// câmera: posição, alvo, lente e foco (o foco segue o alvo: fundo desfocado)
export function cam(pos, alvo, { fov = 38, foco = null, abertura = 0.004, tremor = 0, t = 0 } = {}) {
  camera.fov = fov; camera.updateProjectionMatrix();
  const tr = tremor ? [Math.sin(t * 37) * tremor, Math.sin(t * 29 + 1) * tremor, 0] : [0, 0, 0];
  camera.position.set(pos[0] + tr[0], pos[1] + tr[1], pos[2]);
  camera.lookAt(alvo[0], alvo[1], alvo[2]);
  const d = foco ?? Math.hypot(pos[0] - alvo[0], pos[1] - alvo[1], pos[2] - alvo[2]);
  bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = abertura;
}

export function quadro() { composer.render(); return canvas.toDataURL('image/jpeg', 0.92); }

// ---------- materiais e peças ----------
const cacheMat = new Map();
export function mat(cor, { r = 0.55, m = 0, e = null, ei = 1, opac = 1 } = {}) {
  const k = [cor, r, m, e, ei, opac].join('|');
  if (!cacheMat.has(k)) {
    const p = { color: cor, roughness: r, metalness: m };
    if (e !== null) { p.emissive = e; p.emissiveIntensity = ei; }
    if (opac < 1) { p.transparent = true; p.opacity = opac; }
    cacheMat.set(k, new THREE.MeshStandardMaterial(p));
  }
  return cacheMat.get(k);
}
const cacheGeo = new Map();
// bloco arredondado (o visual "brinquedo" macio da referência)
export function rbloco(w, h, d, cor, { raio = 0.12, op = {} } = {}) {
  const k = [w, h, d, raio].join('|');
  if (!cacheGeo.has(k)) cacheGeo.set(k, new RoundedBoxGeometry(w, h, d, 3, Math.min(raio, w / 2.05, h / 2.05, d / 2.05)));
  const m = new THREE.Mesh(cacheGeo.get(k), typeof cor === 'object' ? cor : mat(cor, op));
  m.castShadow = true; m.receiveShadow = true; return m;
}
export function canvasTex(w, h, desenhar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function brilho(cor, tam, opac = 1) {
  const tex = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor, transparent: true, opacity: opac, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(tam); return s;
}

// ============================================================
// ROSTO estilo anime (desenhado num canvas transparente)
// ============================================================
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function desenharRosto(c, S, f, est) {
  c.clearRect(0, 0, S, S);
  const cx = S / 2, ey = S * 0.45, ex = S * 0.205, rx = S * 0.15, ry = S * 0.19;
  const tinta = '#2a1610';
  // bochechas
  if (est.blush) { c.fillStyle = 'rgba(255,110,130,.35)'; [cx - ex - 20, cx + ex + 20].forEach((x) => { c.beginPath(); c.ellipse(x, ey + ry + 28, 42, 20, 0, 0, 7); c.fill(); }); }
  // olhos
  const ab = clamp(f.abertura ?? 1, 0, 1);
  const expr = f.expr || 'normal';
  const apertado = expr === 'bravo' || expr === 'malvado' ? 0.72 : expr === 'feliz' ? 0.85 : 1;
  [-1, 1].forEach((lado) => {
    const x = cx + lado * ex, a = ab * apertado;
    if (a < 0.12 || expr === 'risada') { // olho fechado (arco feliz)
      c.strokeStyle = tinta; c.lineWidth = 12; c.lineCap = 'round';
      c.beginPath(); c.arc(x, ey + 18, rx * 0.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); return;
    }
    c.save(); c.beginPath(); c.ellipse(x, ey, rx, ry * a, 0, 0, 7); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x - rx, ey - ry, rx * 2, ry * 2);
    const ox = (f.olharX || 0) * rx * 0.35, oy = (f.olharY || 0) * ry * 0.3;
    const irx = rx * (expr === 'surpreso' || expr === 'medo' ? 0.62 : 0.74), iry = ry * (expr === 'surpreso' || expr === 'medo' ? 0.62 : 0.78);
    const g = c.createLinearGradient(0, ey - iry, 0, ey + iry);
    g.addColorStop(0, est.iris[0]); g.addColorStop(1, est.iris[1]);
    c.fillStyle = g; c.beginPath(); c.ellipse(x + ox, ey + oy + 6, irx, iry, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(10,5,5,.85)'; c.beginPath(); c.ellipse(x + ox, ey + oy + 8, irx * 0.48, iry * 0.52, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + ox - irx * 0.32, ey + oy - iry * 0.32, irx * 0.32, iry * 0.26, -0.4, 0, 7); c.fill();
    c.beginPath(); c.arc(x + ox + irx * 0.35, ey + oy + iry * 0.38, irx * 0.13, 0, 7); c.fill();
    c.restore();
    // contorno e cílio de cima (grosso, estilo anime)
    c.strokeStyle = tinta; c.lineWidth = 7; c.beginPath(); c.ellipse(x, ey, rx, ry * a, 0, 0, 7); c.stroke();
    c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.ellipse(x, ey, rx + 2, ry * a + 2, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    if (est.cilios) { c.lineWidth = 8; c.beginPath(); c.moveTo(x + lado * rx * 0.85, ey - ry * a * 0.6); c.lineTo(x + lado * (rx + 22), ey - ry * a - 10); c.stroke(); }
  });
  // sobrancelhas
  const sb = { normal: [0, 0], feliz: [-6, 0], bravo: [22, 0.42], malvado: [26, 0.5], medo: [-8, -0.75], triste: [-6, -0.6], surpreso: [-30, 0], risada: [-10, 0] }[expr] || [0, 0];
  c.strokeStyle = est.sobrancelha || tinta; c.lineWidth = 16; c.lineCap = 'round';
  [-1, 1].forEach((lado) => {
    const x = cx + lado * ex, y = ey - ry - 26 + sb[0];
    const xin = x - lado * 46, xout = x + lado * 46; // ponta interna (perto do nariz) e externa
    c.beginPath(); c.moveTo(xout, y - sb[1] * 22); c.quadraticCurveTo(x, y - 14 - sb[1] * 4, xin, y + sb[1] * 22); c.stroke();
  });
  // boca
  const my = S * 0.76, fala = clamp(f.fala || 0, 0, 1);
  let boca = f.boca || { normal: 'sorriso', feliz: 'aberta', bravo: 'reta', malvado: 'dentes', medo: 'careta', triste: 'triste', surpreso: 'o', risada: 'aberta' }[expr];
  if (fala > 0.08 && boca !== 'dentes' && boca !== 'careta') boca = 'fala';
  if (boca === 'careta') { // dentes cerrados de susto (cantos para baixo)
    const w = 62, h = 24 + fala * 16;
    c.save(); rr(c, cx - w, my - h, w * 2, h * 2, 16); c.fillStyle = '#fff'; c.fill(); c.clip();
    c.strokeStyle = '#cdb8b0'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - w, my); c.lineTo(cx + w, my);
    for (let k = -2; k <= 2; k++) { c.moveTo(cx + k * w * 0.36, my - h); c.lineTo(cx + k * w * 0.36, my + h); } c.stroke(); c.restore();
    c.strokeStyle = tinta; c.lineWidth = 8; rr(c, cx - w, my - h, w * 2, h * 2, 16); c.stroke();
    return;
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (boca === 'sorriso') { c.strokeStyle = tinta; c.lineWidth = 11; c.beginPath(); c.arc(cx, my - 30, 34, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
  else if (boca === 'reta') { c.strokeStyle = tinta; c.lineWidth = 11; c.beginPath(); c.moveTo(cx - 26, my); c.lineTo(cx + 26, my - 3); c.stroke(); }
  else if (boca === 'triste') { c.strokeStyle = tinta; c.lineWidth = 11; c.beginPath(); c.arc(cx, my + 26, 28, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  else {
    // bocas abertas: interior escuro, dentes e língua
    let w = 46, h = 30, tipo = boca;
    if (boca === 'aberta') { w = 58; h = 44; }
    if (boca === 'o') { w = 26; h = 36; }
    if (boca === 'fala') { w = 30 + fala * 26; h = 8 + fala * 38; }
    if (boca === 'dentes') { w = 66 + fala * 6; h = 30 + fala * 14; }
    c.save();
    if (tipo === 'o' || tipo === 'fala') { c.beginPath(); c.ellipse(cx, my, w, h, 0, 0, 7); }
    else { c.beginPath(); c.moveTo(cx - w, my - h * 0.4); c.quadraticCurveTo(cx, my - h * 0.75, cx + w, my - h * 0.4); c.quadraticCurveTo(cx + w * 0.9, my + h, cx, my + h); c.quadraticCurveTo(cx - w * 0.9, my + h, cx - w, my - h * 0.4); }
    c.fillStyle = '#5a1418'; c.fill(); c.clip();
    c.fillStyle = '#fff';
    if (tipo === 'dentes') { c.fillRect(cx - w, my - h, w * 2, h * 1.1); c.strokeStyle = '#e8d8d0'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - w, my + h * 0.1); c.lineTo(cx + w, my + h * 0.1); c.stroke(); }
    else { c.fillRect(cx - w, my - h - 4, w * 2, h * 0.42 + 4); c.fillStyle = '#ff6f7d'; c.beginPath(); c.ellipse(cx, my + h * 0.9, w * 0.7, h * 0.5, 0, 0, 7); c.fill(); }
    c.restore();
    c.strokeStyle = tinta; c.lineWidth = 8;
    if (tipo === 'o' || tipo === 'fala') { c.beginPath(); c.ellipse(cx, my, w, h, 0, 0, 7); c.stroke(); }
    else { c.beginPath(); c.moveTo(cx - w, my - h * 0.4); c.quadraticCurveTo(cx, my - h * 0.75, cx + w, my - h * 0.4); c.quadraticCurveTo(cx + w * 0.9, my + h, cx, my + h); c.quadraticCurveTo(cx - w * 0.9, my + h, cx - w, my - h * 0.4); c.stroke(); }
  }
  // gota de suor no medo
  if (expr === 'medo') { c.fillStyle = 'rgba(140,210,255,.9)'; c.beginPath(); c.moveTo(cx + ex + rx + 18, ey - ry); c.quadraticCurveTo(cx + ex + rx + 40, ey - ry + 40, cx + ex + rx + 18, ey - ry + 50); c.quadraticCurveTo(cx + ex + rx - 4, ey - ry + 40, cx + ex + rx + 18, ey - ry); c.fill(); }
}

// ============================================================
// PERSONAGENS (elenco fixo). Cores e acessórios nunca mudam.
// ============================================================
export const ELENCO = {
  kiko: { pele: 0xffd2a8, iris: ['#7ff0ff', '#0f6f9a'], cabelo: 0x2fd6b4, moletom: 0xffc423, estampa: 'raio', corEstampa: '#e6372f', manga: 0xe6372f, calca: 0x24305e, tenis: 0xe6372f, sola: 0xffffff, blush: true },
  mel: { pele: 0xffd9b8, iris: ['#ffb0f0', '#7a2a8a'], cabelo: 0x6a3426, pontas: 0xd96fb0, moletom: 0xb68cff, estampa: 'estrela', corEstampa: '#fff27a', manga: 0xffffff, calca: 0x2b2440, tenis: 0xffffff, sola: 0xb68cff, blush: true, cilios: true },
  sombra: { capuz: 0x1a1530, olho: 0x45f0ff, detalhe: 0x45f0ff },
};

export function personagem(nome) {
  const e = ELENCO[nome];
  const raiz = new THREE.Group(); raiz.name = nome;
  const quadril = new THREE.Group(); quadril.position.y = 1.55; raiz.add(quadril);
  const p = { nome, raiz, quadril, pernas: [], bracos: [], maos: [], falaVal: 0, expr: 'normal', olharX: 0, olharY: 0, piscar: 0 };

  if (nome === 'sombra') {
    // manto encapuzado com olhos que brilham (bloom)
    const manto = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.55, 3.1, 8, 1), mat(e.capuz, { r: 0.8 }));
    manto.position.y = 0.0; manto.castShadow = true; quadril.add(manto);
    for (let i = 0; i < 2; i++) { const faixa = new THREE.Mesh(new THREE.CylinderGeometry(0.97 + i * 0.55, 0.99 + i * 0.55, 0.07, 8, 1, true), mat(e.detalhe, { e: e.detalhe, ei: 2.2 })); faixa.position.y = 0.9 - i * 2.2; quadril.add(faixa); }
    const tronco = new THREE.Group(); tronco.position.y = 1.4; quadril.add(tronco);
    const cabeca = new THREE.Group(); cabeca.position.y = 1.25; tronco.add(cabeca);
    const capuz = rbloco(2.3, 2.2, 2.2, mat(e.capuz, { r: 0.85 }), { raio: 0.55 }); cabeca.add(capuz);
    const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.0, 6), mat(e.capuz, { r: 0.85 })); ponta.position.set(0, 0.9, -0.75); ponta.rotation.x = -1.1; cabeca.add(ponta);
    const buraco = rbloco(1.7, 1.5, 0.3, mat(0x030208, { r: 1 }), { raio: 0.4 }); buraco.position.set(0, -0.1, 1.0); cabeca.add(buraco);
    const olhoTex = canvasTex(256, 128, (c) => { c.fillStyle = '#fff'; [70, 186].forEach((x) => { c.beginPath(); c.ellipse(x, 64, 36, 22, 0, 0, 7); c.fill(); }); });
    const olhos = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: olhoTex, color: e.olho, transparent: true, depthWrite: false, toneMapped: false }));
    olhos.position.set(0, -0.05, 1.17); cabeca.add(olhos);
    const sorriso = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), new THREE.MeshBasicMaterial({ map: canvasTex(256, 100, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.arc(128, -60, 140, Math.PI * 0.32, Math.PI * 0.68); c.stroke(); }), color: e.olho, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    sorriso.position.set(0, -0.48, 1.17); cabeca.add(sorriso);
    const brilhoOlhos = brilho(e.olho, 1.5, 0.35); brilhoOlhos.position.set(0, -0.05, 1.3); cabeca.add(brilhoOlhos);
    [-1, 1].forEach((lado) => {
      const ombro = new THREE.Group(); ombro.position.set(lado * 1.05, 0.6, 0); tronco.add(ombro);
      const manga = rbloco(0.62, 1.6, 0.62, mat(e.capuz, { r: 0.85 }), { raio: 0.2 }); manga.position.y = -0.75; ombro.add(manga);
      const mao = rbloco(0.5, 0.45, 0.5, mat(0x0c0a18), { raio: 0.18 }); mao.position.y = -1.65; ombro.add(mao);
      p.bracos.push(ombro); p.maos.push(mao);
    });
    Object.assign(p, { tronco, cabeca, olhos, sorriso, brilhoOlhos });
    p.rosto = () => {}; p.falar = () => {};
    p.sorrir = (k) => { sorriso.material.opacity = k; };
    p.brilhar = (k) => { olhos.material.opacity = k; brilhoOlhos.material.opacity = 0.35 * Math.min(1, k); };
    finalizar(p); return p;
  }

  // ---- pernas e tênis ----
  [-1, 1].forEach((lado) => {
    const perna = new THREE.Group(); perna.position.set(lado * 0.36, 0, 0); quadril.add(perna);
    const coxa = rbloco(0.62, 1.15, 0.66, e.calca, { raio: 0.2 }); coxa.position.y = -0.55; perna.add(coxa);
    const tenis = new THREE.Group(); tenis.position.set(0, -1.22, 0.12); perna.add(tenis);
    const cano = rbloco(0.72, 0.42, 1.02, e.tenis, { raio: 0.2 }); cano.position.y = 0.06; tenis.add(cano);
    const sola = rbloco(0.78, 0.18, 1.1, e.sola, { raio: 0.08 }); sola.position.y = -0.18; tenis.add(sola);
    const bico = rbloco(0.6, 0.2, 0.3, 0xffffff, { raio: 0.09 }); bico.position.set(0, 0.0, 0.42); tenis.add(bico);
    p.pernas.push(perna);
  });
  // ---- tronco: moletom com capuz nas costas, bolso, cordões e estampa ----
  const tronco = new THREE.Group(); tronco.position.y = 0.05; quadril.add(tronco);
  const corpo = rbloco(1.55, 1.45, 0.95, e.moletom, { raio: 0.3 }); corpo.position.y = 0.7; tronco.add(corpo);
  const barra = rbloco(1.6, 0.22, 1.0, e.moletom, { raio: 0.1 }); barra.position.y = 0.06; tronco.add(barra);
  const capuzCostas = rbloco(1.2, 0.55, 0.55, e.moletom, { raio: 0.25 }); capuzCostas.position.set(0, 1.4, -0.42); tronco.add(capuzCostas);
  const bolso = rbloco(0.9, 0.38, 0.06, new THREE.MeshStandardMaterial({ color: new THREE.Color(e.moletom).multiplyScalar(0.85), roughness: 0.6 }), { raio: 0.02 }); bolso.position.set(0, 0.35, 0.48); tronco.add(bolso);
  [-0.18, 0.18].forEach((x) => { const cordao = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), mat(0xffffff)); cordao.position.set(x, 1.12, 0.49); tronco.add(cordao); });
  const estampa = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => desenharEstampa(c, e.estampa, e.corEstampa)), transparent: true, roughness: 0.6 }));
  estampa.position.set(0, 0.85, 0.48); tronco.add(estampa);
  // ---- braços (com listras nas mangas) ----
  [-1, 1].forEach((lado) => {
    const ombro = new THREE.Group(); ombro.position.set(lado * 0.98, 1.22, 0); tronco.add(ombro);
    const manga = rbloco(0.5, 1.15, 0.55, e.moletom, { raio: 0.2 }); manga.position.y = -0.5; ombro.add(manga);
    [0, 1].forEach((k) => { const l = rbloco(0.53, 0.08, 0.58, e.manga, { raio: 0.03 }); l.position.y = -0.62 - k * 0.16; ombro.add(l); });
    const punho = rbloco(0.48, 0.14, 0.52, e.manga, { raio: 0.05 }); punho.position.y = -1.08; ombro.add(punho);
    const mao = rbloco(0.42, 0.42, 0.42, e.pele, { raio: 0.16 }); mao.position.y = -1.3; ombro.add(mao);
    p.bracos.push(ombro); p.maos.push(mao);
  });
  // ---- cabeça grande (chibi) com rosto anime ----
  const cabeca = new THREE.Group(); cabeca.position.y = 1.5; tronco.add(cabeca);
  const cranio = rbloco(2.0, 1.85, 1.75, e.pele, { raio: 0.34, op: { r: 0.45 } }); cranio.position.y = 0.95; cabeca.add(cranio);
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const faceTex = new THREE.CanvasTexture(cv); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.62), new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, roughness: 0.5, depthWrite: false }));
  face.position.set(0, 0.86, 0.885); cabeca.add(face);
  const est = { iris: e.iris, blush: e.blush, cilios: e.cilios };
  let ultimo = '';
  p.atualizarRosto = () => {
    const f = { expr: p.expr, abertura: 1 - p.piscar, olharX: p.olharX, olharY: p.olharY, fala: p.falaVal, boca: p.boca };
    const k = JSON.stringify(f, (kk, v) => (typeof v === 'number' ? Math.round(v * 20) / 20 : v));
    if (k === ultimo) return; ultimo = k;
    desenharRosto(cv.getContext('2d'), S, f, est); faceTex.needsUpdate = true;
  };
  cabelo(nome, e, cabeca);
  Object.assign(p, { tronco, cabeca, face });
  finalizar(p); return p;
}

function desenharEstampa(c, tipo, cor) {
  c.clearRect(0, 0, 128, 128); c.fillStyle = cor; c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 6;
  c.beginPath();
  if (tipo === 'raio') { [[70, 8], [30, 70], [60, 70], [48, 120], [98, 52], [66, 52], [82, 8]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); }
  else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 24 : 56; c.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } }
  c.closePath(); c.fill(); c.stroke();
}

// cabelos: Kiko = espetado; Mel = longo ondulado com fone de gatinho
function cabelo(nome, e, cabeca) {
  const m = mat(e.cabelo, { r: 0.45 });
  const r = rng(nome === 'kiko' ? 11 : 23);
  if (nome === 'kiko') {
    const capa = rbloco(2.12, 0.75, 1.9, m, { raio: 0.35 }); capa.position.set(0, 1.72, -0.06); cabeca.add(capa);
    const nuca = rbloco(2.08, 1.3, 0.5, m, { raio: 0.25 }); nuca.position.set(0, 1.1, -0.72); cabeca.add(nuca);
    // espetos grandes jogados para cima e para trás (estilo anime)
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, raio = 0.35 + r() * 0.55;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36 + r() * 0.14, 1.1 + r() * 0.6, 10), m); cone.castShadow = true;
      cone.position.set(Math.sin(a) * raio, 2.05 + r() * 0.25, Math.cos(a) * raio * 0.8 - 0.2);
      cone.rotation.set(-0.55 - Math.cos(a) * 0.35 - r() * 0.3, 0, -Math.sin(a) * 0.75);
      cabeca.add(cone);
    }
    // franja: mechas curvas caindo na testa
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 10), m); f.position.set(-0.75 + i * 0.37, 1.62, 0.8); f.rotation.set(2.55, 0, (i - 2) * 0.3); f.castShadow = true; cabeca.add(f); }
  } else {
    const capa = rbloco(2.16, 0.7, 1.92, m, { raio: 0.33 }); capa.position.set(0, 1.74, -0.05); cabeca.add(capa);
    // franja: lâmina macia com pontas, e mechas laterais emoldurando o rosto
    const franja = rbloco(1.95, 0.42, 0.34, m, { raio: 0.16 }); franja.position.set(0, 1.62, 0.78); franja.rotation.x = 0.25; cabeca.add(franja);
    for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 10), m); f.position.set(-0.78 + i * 0.31, 1.38, 0.88); f.rotation.set(Math.PI + 0.25, 0, (i - 2.5) * 0.18); cabeca.add(f); }
    [-1, 1].forEach((lado) => { for (let k = 0; k < 3; k++) { const g = rbloco(0.36, 0.6, 0.36, k === 2 ? mat(e.pontas, { r: 0.45 }) : m, { raio: 0.16 }); g.position.set(lado * (0.98 + k * 0.04), 1.05 - k * 0.52, 0.55 - k * 0.05); g.rotation.z = lado * 0.08 * k; cabeca.add(g); } });
    // mechas longas onduladas (costas e laterais)
    const pontas = mat(e.pontas, { r: 0.45 });
    for (let i = 0; i < 7; i++) {
      const x = -1.0 + i * 0.33, z = -0.75 + (i === 0 || i === 6 ? 0.55 : 0);
      for (let k = 0; k < 4; k++) {
        const g = rbloco(0.42, 0.62, 0.42, k === 3 ? pontas : m, { raio: 0.18 });
        g.position.set(x * (1 + k * 0.05) + Math.sin(k * 1.7 + i) * 0.08, 1.3 - k * 0.55, z - k * 0.04); g.rotation.z = Math.sin(k + i) * 0.15; cabeca.add(g);
      }
    }
    // fone com orelhinhas de gato (brilha um pouco)
    const fone = mat(0xd9b8ff, { r: 0.35, e: 0xb68cff, ei: 0.25 });
    const arco = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 8, 24, Math.PI), fone); arco.position.set(0, 1.0, 0.05); cabeca.add(arco);
    [-1, 1].forEach((lado) => {
      const conc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), fone); conc.rotation.z = Math.PI / 2; conc.position.set(lado * 1.12, 0.95, 0.05); conc.castShadow = true; cabeca.add(conc);
      const coracao = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), mat(0xff7ad0, { e: 0xff7ad0, ei: 1.4 })); coracao.rotation.y = lado * Math.PI / 2; coracao.position.set(lado * 1.28, 0.95, 0.05); cabeca.add(coracao);
      const orelha = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 4), fone); orelha.position.set(lado * 0.7, 2.25, 0.05); orelha.rotation.z = -lado * 0.35; cabeca.add(orelha);
    });
  }
}

// poses e animações prontas (todas somam a partir da pose neutra)
function finalizar(p) {
  p.neutro = () => {
    p.raiz.position.y = 0; p.quadril.position.y = 1.55; p.quadril.rotation.set(0, 0, 0); p.tronco.rotation.set(0, 0, 0);
    p.cabeca.rotation.set(0, 0, 0); p.pernas.forEach((g) => g.rotation.set(0, 0, 0));
    p.bracos.forEach((g, i) => g.rotation.set(0, 0, (i ? 1 : -1) * 0.12));
    p.falaVal = 0; p.boca = null;
  };
  p.respirar = (t) => { p.tronco.rotation.x = Math.sin(t * 2.2) * 0.02; p.cabeca.rotation.z = Math.sin(t * 1.3) * 0.03; p.bracos.forEach((g, i) => (g.rotation.z += (i ? 1 : -1) * Math.sin(t * 2.2) * 0.03)); };
  p.andar = (fase, amp = 1, correr = false) => {
    const a = (correr ? 0.95 : 0.6) * amp;
    p.pernas[0].rotation.x = Math.sin(fase) * a; p.pernas[1].rotation.x = -Math.sin(fase) * a;
    p.bracos[0].rotation.x = -Math.sin(fase) * a * 0.9; p.bracos[1].rotation.x = Math.sin(fase) * a * 0.9;
    p.quadril.position.y = 1.55 + Math.abs(Math.cos(fase)) * (correr ? 0.22 : 0.1) * amp;
    p.tronco.rotation.x = correr ? 0.22 : 0.05; p.tronco.rotation.y = Math.sin(fase) * 0.08 * amp;
    p.cabeca.rotation.y = -Math.sin(fase) * 0.05;
  };
  p.bracosCima = (k = 1, w = 0) => { p.bracos[0].rotation.z = -k * 2.6 - w; p.bracos[1].rotation.z = k * 2.6 + w; };
  p.apontar = (lado = 1, k = 1, alto = 0) => { const b = p.bracos[lado]; b.rotation.x = -k * (1.45 + alto); b.rotation.z = (lado ? 1 : -1) * 0.1; };
  p.cruzar = (k = 1) => { p.bracos.forEach((b, i) => { b.rotation.x = -1.25 * k; b.rotation.z = (i ? -1 : 1) * 0.9 * k; }); };
  p.sentarChao = (k = 1) => { p.quadril.position.y = mix(1.55, 0.55, k); p.pernas.forEach((g, i) => { g.rotation.x = -1.45 * k; g.rotation.z = (i ? 1 : -1) * 0.25 * k; }); p.bracos.forEach((b, i) => { b.rotation.x = 0.5 * k; b.rotation.z = (i ? 1 : -1) * 0.5 * k; }); p.tronco.rotation.x = -0.15 * k; };
  p.tremer = (t, k = 1) => { p.raiz.position.x += Math.sin(t * 70) * 0.03 * k; };
  p.encolher = (k = 1) => { p.cabeca.position.y = (p.nome === 'sombra' ? 1.25 : 1.5) - 0.18 * k; p.bracos.forEach((b, i) => { b.rotation.x = -0.9 * k; b.rotation.z = (i ? -1 : 1) * 0.5 * k; }); };
  p.gesto = (t, k = 1) => { p.bracos[1].rotation.x = -0.6 * k - Math.max(0, Math.sin(t * 5)) * 0.5 * k; p.bracos[1].rotation.z = 0.35 * k; };
  p.olhar = (y = 0, x = 0) => { p.cabeca.rotation.y += y; p.cabeca.rotation.x += x; p.olharX = clamp(y * 1.4, -1, 1); p.olharY = clamp(-x * 1.4, -1, 1); };
  p.piscarEm = (t) => { const c = (t * 0.37 + (p.nome === 'mel' ? 0.5 : 0)) % 1.4; p.piscar = c < 0.09 ? Math.sin((c / 0.09) * Math.PI) : 0; };
  p.neutro();
}

// ============================================================
// CENÁRIO: ilhas flutuantes em blocos, céu roxo, cachoeiras, brilhos
// ============================================================
export function ceu(cores = ['#2b1263', '#8a3fd1', '#ff9ad6']) {
  const tex = canvasTex(16, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, cores[0]); g.addColorStop(0.55, cores[1]); g.addColorStop(1, cores[2]); c.fillStyle = g; c.fillRect(0, 0, 16, 256); });
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, toneMapped: false, color: 0xbbbbbb }));
  cena.add(esfera);
  const r = rng(5), pos = [];
  for (let i = 0; i < 500; i++) { const a = r() * Math.PI * 2, y = 0.25 + r() * 0.75; pos.push(Math.cos(a) * 380 * Math.sqrt(1 - y * y), y * 380, Math.sin(a) * 380 * Math.sqrt(1 - y * y)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cena.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, fog: false, transparent: true, opacity: 0.8 })));
  return esfera;
}
export function luzes({ chave = 0xfff0dd, k = 2.4, aro = 0x7ad8ff, a = 1.6, hemi = [0xc9a8ff, 0x3a7a3a, 1.1] } = {}) {
  cena.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]));
  const sol = new THREE.DirectionalLight(chave, k); sol.position.set(18, 30, 22); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sol.shadow.bias = -0.0005; sol.shadow.radius = 4;
  cena.add(sol);
  const contra = new THREE.DirectionalLight(aro, a); contra.position.set(-15, 12, -25); cena.add(contra); // luz de recorte (contorno colorido)
  return { sol, contra };
}

// ilha de blocos (topo de grama, terra embaixo afinando como pedra flutuante)
export function ilha(x, y, z, raio, { semente = 1, caminho = false, flores = true } = {}) {
  const r = rng(semente), cubos = [];
  for (let i = -raio; i <= raio; i++) for (let k = -raio; k <= raio; k++) {
    const d = Math.hypot(i, k) + r() * 1.2;
    if (d > raio) continue;
    const prof = Math.max(1, Math.round((raio - d) * 0.9 + r() * 2));
    const ehCaminho = caminho && Math.abs(k) <= 1 && Math.abs(i) < raio - 1;
    cubos.push([i, 0, k, ehCaminho ? 2 : 0]);
    for (let n = 1; n <= prof; n++) cubos.push([i, -n, k, n > 2 ? 3 : 1]);
  }
  const cores = [[0x56c94a, 0x4bb843, 0x62d655], [0x8a5a34, 0x7a4e2d], [0xe8c88a, 0xdcb978, 0xf0d49a], [0x6e6a7a, 0x5e5a6a]];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const malha = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), cubos.length);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  cubos.forEach(([i, j, k, tipo], n) => {
    const alt = tipo === 0 ? r() * 0.12 : 0;
    m4.makeTranslation(x + i, y + j - 0.5 + alt, z + k); malha.setMatrixAt(n, m4);
    const lista = cores[tipo]; malha.setColorAt(n, c.setHex(lista[Math.floor(r() * lista.length)]));
  });
  malha.castShadow = true; malha.receiveShadow = true; cena.add(malha);
  if (flores) for (let n = 0; n < raio * 2; n++) {
    const a = r() * Math.PI * 2, d = r() * (raio - 1.5);
    const fx = x + Math.round(Math.cos(a) * d), fz = z + Math.round(Math.sin(a) * d);
    if (caminho && Math.abs(fz - z) <= 1.5) continue;
    const fl = rbloco(0.3, 0.3, 0.3, [0xff6fb0, 0xffe066, 0xffffff, 0x8fd0ff][n % 4], { raio: 0.1 }); fl.position.set(fx, y + 0.25, fz); cena.add(fl);
  }
  return malha;
}
export function arvore(x, y, z, esc = 1, semente = 3) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(esc); cena.add(g);
  const tronco = rbloco(0.9, 3, 0.9, 0x7a4e2d, { raio: 0.1 }); tronco.position.y = 1.5; g.add(tronco);
  const r = rng(semente);
  for (let i = 0; i < 6; i++) { const f = rbloco(2 + r(), 1.6 + r() * 0.6, 2 + r(), [0x3fae3a, 0x4cc246, 0x35a032][i % 3], { raio: 0.35 }); f.position.set((r() - 0.5) * 1.8, 3.6 + r() * 1.6, (r() - 0.5) * 1.8); g.add(f); }
  return g;
}
// cachoeira: faixa com textura que corre para baixo + névoa
export function cachoeira(x, y, z, larg, alt, rot = 0) {
  const tex = canvasTex(64, 256, (c) => { c.fillStyle = '#7fd8ff'; c.fillRect(0, 0, 64, 256); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.5})`; c.fillRect(Math.random() * 64, Math.random() * 256, 3 + Math.random() * 6, 20 + Math.random() * 50); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(larg / 3, alt / 8);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x6fc8ff, emissiveIntensity: 0.6, emissiveMap: tex, transparent: true, opacity: 0.92 }));
  agua.position.set(x, y - alt / 2, z); agua.rotation.y = rot; cena.add(agua);
  const nevoa = []; for (let i = 0; i < 6; i++) { const s = brilho(0xffffff, 3 + i, 0.25); s.position.set(x + (i - 3) * larg * 0.2, y - alt, z + 0.5); cena.add(s); nevoa.push(s); }
  return { animar: (t) => { tex.offset.y = t * 0.8; nevoa.forEach((s, i) => (s.material.opacity = 0.2 + Math.sin(t * 2 + i) * 0.08)); } };
}
export function brilhinhos(n, centro, caixa, cor = 0xfff0ff, tam = 0.35) {
  const r = rng(n * 7), lista = [];
  for (let i = 0; i < n; i++) { const s = brilho(cor, tam * (0.6 + r()), 0.8); const base = [centro[0] + (r() - 0.5) * caixa[0], centro[1] + (r() - 0.5) * caixa[1], centro[2] + (r() - 0.5) * caixa[2]]; s.position.set(...base); cena.add(s); lista.push({ s, base, f: r() * 10, v: 0.5 + r() }); }
  return { animar: (t) => lista.forEach(({ s, base, f, v }) => { s.position.y = base[1] + Math.sin(t * v + f) * 0.6; s.material.opacity = 0.4 + Math.sin(t * 3 * v + f) * 0.4; }) };
}
// pilar de obsidiana com veios brilhando
export function pilar(x, z, alt = 8, cor = 0x9b5cff) {
  const g = new THREE.Group(); g.position.set(x, 0, z); cena.add(g);
  for (let i = 0; i < alt; i++) { const b = rbloco(1.8, 1, 1.8, i % 2 ? 0x1d1830 : 0x241e3a, { raio: 0.06, op: { r: 0.3, m: 0.2 } }); b.position.y = 0.5 + i; g.add(b); }
  for (let i = 0; i < 3; i++) { const v = rbloco(0.1, alt * 0.6, 0.1, mat(cor, { e: cor, ei: 2 }), { raio: 0.02 }); v.position.set(-0.5 + i * 0.5, alt * 0.4, 0.91); g.add(v); }
  return g;
}
// chão de runas que acende (textura de pixels)
export function runas(x, z, tam, cor = 0xd6a8ff) {
  const tex = canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#fff'; const r = rng(9); for (let i = 0; i < 6; i++) { const cx = 30 + r() * 196, cy = 30 + r() * 196; for (let k = 0; k < 7; k++) c.fillRect(cx + Math.floor(r() * 5 - 2) * 12, cy + Math.floor(r() * 5 - 2) * 12, 12, 12); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.MeshBasicMaterial({ map: tex, color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); cena.add(m);
  return { malha: m, acender: (k) => (m.material.opacity = k) };
}
