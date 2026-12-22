// ============================================================
// motor.js — Motor de animação do "Mundo Blokito"
// Desenho 3D em blocos (brinquedo de plástico), noite azul na vila.
// Os personagens são modelos FIXOS: o mesmo Blokito, a mesma Luna e o
// mesmo Vigia em todos os episódios (o padrão nunca se perde).
// Tudo é determinístico: o mesmo tempo t sempre gera o mesmo quadro.
// ============================================================
import * as THREE from 'three';

export const W = 1280, H = 720, FPS = 30;
export { THREE };

// ---------- utilidades de tempo e movimento ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const seg = (t, a, b) => suave((t - a) / (b - a));           // 0→1 entre a e b, com suavidade
export const lin = (t, a, b) => clamp((t - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
export const mola = (x) => { x = clamp(x); return 1 - Math.cos(x * Math.PI * 4.5) * Math.exp(-x * 6); }; // passa do ponto e volta
export const pulo = (t, a, dur, alt) => { const k = (t - a) / dur; return k <= 0 || k >= 1 ? 0 : 4 * alt * k * (1 - k); };
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderizador, céu e luz da lua ----------
export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.appendChild(renderer.domElement);

export let cena = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 400);

// Material de plástico de brinquedo (um pouco brilhante)
const cacheMat = new Map();
export function plastico(cor, extra = {}) {
  const chave = cor + JSON.stringify(extra);
  if (!extra.unico && cacheMat.has(chave)) return cacheMat.get(chave);
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.42, metalness: 0.02, ...extra });
  delete m.unico;
  if (!extra.unico) cacheMat.set(chave, m);
  return m;
}
export function bloco(w, h, d, mat, sombra = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === 'object' && mat.isMaterial ? mat : plastico(mat));
  m.castShadow = sombra; m.receiveShadow = true;
  return m;
}

// Textura de canvas (rostos, céu, chão, mapa…)
export function texturaCanvas(w, h, desenhar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Brilho falso (sprite aditivo): dá cara de "bloom" sem custo
const texBrilho = texturaCanvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
export function brilho(cor, tamanho, opacidade = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(tamanho, tamanho, 1);
  return s;
}

// Céu noturno com estrelas e lua (o mesmo em toda a série)
const texCeu = texturaCanvas(16, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#060a24'); gr.addColorStop(0.45, '#13205a'); gr.addColorStop(0.62, '#2a3a86'); gr.addColorStop(1, '#2a3a86');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
function criarCeu(grupo, { lua = true, estrelas = true } = {}) {
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.MeshBasicMaterial({ map: texCeu, side: THREE.BackSide, fog: false, depthWrite: false }));
  grupo.add(ceu);
  if (estrelas) {
    const r = rng(42), pos = [];
    for (let i = 0; i < 900; i++) {
      const a = r() * Math.PI * 2, e = 0.12 + r() * 1.3, d = 170;
      pos.push(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d);
    }
    const gpos = new THREE.BufferGeometry(); gpos.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    grupo.add(new THREE.Points(gpos, new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
  }
  if (lua) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
    l.position.set(-60, 75, -130); l.lookAt(0, 0, 0); grupo.add(l);
    const b = brilho(0x9fb4ff, 60, 0.55); b.position.copy(l.position); b.material.fog = false; grupo.add(b);
  }
}

// Chão de "placa base" com grade suave (cara de jogo de blocos, sem copiar textura de ninguém)
export function texChao(cor1, cor2, rep = 40) {
  const t = texturaCanvas(64, 64, (g) => {
    g.fillStyle = cor1; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = cor2; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.arc(32, 32, 11, 0, 7); g.fill(); // pino sutil
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  return t;
}

// ============================================================
// PERSONAGENS
// ============================================================
// Rostos desenhados em canvas: cada expressão é uma textura
function desenharRosto(g, s, tipo, expr) {
  const pele = { blokito: '#f2c418', luna: '#e9c49c', vigia: '#1a2350', aldeao: '#f2c418' }[tipo];
  g.fillStyle = pele; g.fillRect(0, 0, s, s);
  const k = s / 128;
  const olho = (x, y, r, pupila = 0.5, dy = 0) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x * k, y * k, r * k, r * 1.12 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#1b1b2a'; g.beginPath(); g.arc(x * k, (y + dy) * k, r * pupila * k, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc((x - r * 0.25) * k, (y - r * 0.3 + dy) * k, r * 0.18 * k, 0, 7); g.fill();
  };
  const arco = (x, y, r, cima = true) => { g.strokeStyle = '#1b1b2a'; g.lineWidth = 6 * k; g.lineCap = 'round'; g.beginPath(); g.arc(x * k, y * k, r * k, cima ? Math.PI * 1.1 : 0.15, cima ? Math.PI * 1.9 : Math.PI - 0.15); g.stroke(); };
  const boca = (forma) => {
    g.strokeStyle = '#3a1a14'; g.fillStyle = '#5a1f1a'; g.lineWidth = 5 * k; g.lineCap = 'round';
    if (forma === 'sorriso') { g.beginPath(); g.arc(64 * k, 82 * k, 14 * k, 0.2, Math.PI - 0.2); g.stroke(); }
    if (forma === 'risada') { g.beginPath(); g.arc(64 * k, 80 * k, 18 * k, 0, Math.PI); g.fill(); }
    if (forma === 'o') { g.beginPath(); g.ellipse(64 * k, 96 * k, 8 * k, 11 * k, 0, 0, 7); g.fill(); }
    if (forma === 'medo') { g.beginPath(); g.moveTo(46 * k, 100 * k); for (let i = 0; i <= 6; i++) g.lineTo((46 + i * 6) * k, (100 + (i % 2 ? -5 : 0)) * k); g.stroke(); }
    if (forma === 'triste') { g.beginPath(); g.arc(64 * k, 108 * k, 12 * k, Math.PI + 0.4, -0.4); g.stroke(); }
    if (forma === 'firme') { g.beginPath(); g.moveTo(52 * k, 96 * k); g.lineTo(76 * k, 94 * k); g.stroke(); }
  };
  const sobrancelha = (ang) => { g.strokeStyle = '#3a2a10'; g.lineWidth = 6 * k; [[40, 1], [88, -1]].forEach(([x, l]) => { g.beginPath(); g.moveTo((x - 12) * k, (30 + ang * l) * k); g.lineTo((x + 12) * k, (30 - ang * l) * k); g.stroke(); }); };

  if (tipo === 'vigia') {
    // Vigia: só dois olhos redondos brilhando, sem boca
    const brilhoOlho = (x, y, rx, ry) => {
      const gr = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, rx * 2.2 * k);
      gr.addColorStop(0, 'rgba(220,240,255,.9)'); gr.addColorStop(1, 'rgba(120,170,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, 7); g.fill();
    };
    if (expr === 'feliz') { g.strokeStyle = '#fff'; g.lineWidth = 9 * k; g.lineCap = 'round'; [40, 88].forEach((x) => { g.beginPath(); g.arc(x * k, 64 * k, 13 * k, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }); }
    else if (expr === 'triste') { brilhoOlho(40, 66, 13, 9); brilhoOlho(88, 66, 13, 9); g.fillStyle = pele; g.fillRect(20 * k, 50 * k, 90 * k, 12 * k); }
    else if (expr === 'surpreso') { brilhoOlho(40, 60, 17, 19); brilhoOlho(88, 60, 17, 19); }
    else { brilhoOlho(40, 60, 14, 15); brilhoOlho(88, 60, 14, 15); }
    return;
  }
  // Blokito, Luna e aldeões
  if (expr === 'feliz') { arco(40, 60, 16); arco(88, 60, 16); boca('risada'); }
  else if (expr === 'surpreso') { olho(40, 54, 21, 0.33); olho(88, 54, 21, 0.33); boca('o'); sobrancelha(-4); }
  else if (expr === 'medo') { olho(40, 56, 20, 0.3, 3); olho(88, 56, 20, 0.3, 3); boca('medo'); sobrancelha(5); g.fillStyle = '#9fe0ff'; g.beginPath(); g.ellipse(110 * k, 30 * k, 6 * k, 10 * k, 0, 0, 7); g.fill(); }
  else if (expr === 'firme') { olho(40, 56, 17, 0.5); olho(88, 56, 17, 0.5); boca('firme'); sobrancelha(-6); }
  else if (expr === 'triste') { olho(40, 58, 17, 0.45, 4); olho(88, 58, 17, 0.45, 4); boca('triste'); sobrancelha(6); }
  else { olho(40, 56, 18, 0.5); olho(88, 56, 18, 0.5); boca('sorriso'); }
  if (tipo === 'luna') { g.fillStyle = 'rgba(255,120,120,.35)'; g.beginPath(); g.arc(24 * k, 84 * k, 9 * k, 0, 7); g.arc(104 * k, 84 * k, 9 * k, 0, 7); g.fill(); }
}
const EXPRESSOES = ['normal', 'feliz', 'surpreso', 'medo', 'firme', 'triste'];
const cacheRostos = {};
function rostos(tipo) {
  if (!cacheRostos[tipo]) {
    cacheRostos[tipo] = Object.fromEntries(EXPRESSOES.map((e) => [e, texturaCanvas(128, 128, (g, s) => desenharRosto(g, s, tipo, e))]));
  }
  return cacheRostos[tipo];
}

/**
 * Cria um personagem em blocos (proporção de boneco de jogo: pernas 2, tronco 2, cabeça 1,1).
 * Pivôs: quadril (pernas), ombro (braços), pescoço (cabeça) → dá para animar tudo.
 * @param {'blokito'|'luna'|'vigia'|'aldeao'} tipo
 */
export function personagem(tipo, op = {}) {
  const raiz = new THREE.Group(); // fica nos pés
  const corpo = new THREE.Group(); raiz.add(corpo);
  const alto = tipo === 'vigia' ? 1.45 : 1; // o Vigia é alto e magro
  const fino = tipo === 'vigia' ? 0.78 : 1;
  const cores = {
    blokito: { cabeca: 0xf2c418, braco: 0xf2c418, tronco: 0x1f6fe5, perna: 0x2fb344 },
    luna: { cabeca: 0xe9c49c, braco: 0xff8a2a, mao: 0xe9c49c, tronco: 0xff8a2a, perna: 0x24242c },
    vigia: { cabeca: 0x1a2350, braco: 0x1a2350, tronco: 0x1a2350, perna: 0x141b40 },
    aldeao: op.cores || { cabeca: 0xf2c418, braco: 0xf2c418, tronco: 0xd94a4a, perna: 0x3a3a90 },
  }[tipo];
  const quadril = 2 * alto;
  const pernas = [-0.5, 0.5].map((x) => {
    const piv = new THREE.Group(); piv.position.set(x * fino, quadril, 0);
    const m = bloco(0.98 * fino, 2 * alto, 1, cores.perna); m.position.y = -alto; piv.add(m);
    corpo.add(piv); return piv;
  });
  const tronco = bloco(2 * fino, 2 * alto, 1, cores.tronco); tronco.position.y = quadril + alto; corpo.add(tronco);
  const ombroY = quadril + 2 * alto - 0.1;
  const bracos = [-1, 1].map((l) => {
    const piv = new THREE.Group(); piv.position.set(l * 1.5 * fino, ombroY, 0);
    const m = bloco(0.98 * fino, 2 * alto, 1, cores.braco); m.position.y = -alto + 0.1; piv.add(m);
    if (cores.mao) { const mao = bloco(0.99 * fino, 0.45, 1.01, cores.mao); mao.position.y = -2 * alto + 0.32; piv.add(mao); }
    corpo.add(piv); return piv;
  });
  const pescoco = new THREE.Group(); pescoco.position.y = ombroY + 0.1; corpo.add(pescoco);
  const tex = rostos(tipo === 'aldeao' ? 'aldeao' : tipo);
  const lado = plastico(cores.cabeca);
  const matsCabeca = [lado, lado, lado, lado, new THREE.MeshStandardMaterial({ map: tex.normal, roughness: 0.42, ...(tipo === 'vigia' ? { emissive: 0xffffff, emissiveMap: tex.normal, emissiveIntensity: 0.9 } : {}) }), lado];
  const TC = tipo === 'vigia' ? 1.45 : 1.65; // tamanho da cabeça
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(TC, TC, TC), matsCabeca);
  cabeca.castShadow = true; cabeca.position.y = TC / 2 - 0.02; pescoco.add(cabeca);

  const p = { tipo, raiz, corpo, pernas, bracos, pescoco, cabeca, tronco, alto, mao: [], extras: {}, expr: 'normal' };
  // posição da "mão" (para segurar coisas)
  bracos.forEach((b, i) => { const m = new THREE.Group(); m.position.y = -2 * alto + 0.15; b.add(m); p.mao[i] = m; });

  // ---- acessórios fixos de cada personagem (ficha oficial) ----
  if (tipo === 'blokito') {
    // boné vermelho virado para trás
    const bone = new THREE.Group();
    const copa = bloco(1.74, 0.5, 1.74, 0xd8262b); copa.position.y = 0.24; bone.add(copa);
    const aba = bloco(1.3, 0.12, 0.8, 0xd8262b); aba.position.set(0, 0.03, -1.2); bone.add(aba);
    const botao = bloco(0.28, 0.14, 0.28, 0xb01e22); botao.position.y = 0.55; bone.add(botao);
    bone.position.y = 1.5; pescoco.add(bone);
    // lanterna amarela na mão direita
    const lanterna = new THREE.Group();
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 12), plastico(0xffd21f)); cabo.rotation.x = Math.PI / 2; lanterna.add(cabo);
    const ponta = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.34, 14), plastico(0x3a3a3a)); ponta.rotation.x = Math.PI / 2; ponta.position.z = 0.6; lanterna.add(ponta);
    const lente = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), new THREE.MeshBasicMaterial({ color: 0xfff6c0 })); lente.position.z = 0.78; lanterna.add(lente);
    // feixe de luz (cone aditivo) + luz de verdade
    const feixe = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    feixe.rotation.x = -Math.PI / 2; feixe.position.z = 0.78 + 3.5; lanterna.add(feixe);
    const spot = new THREE.SpotLight(0xfff0b0, 60, 26, 0.42, 0.55, 1.4); spot.position.z = 0.8; const alvo = new THREE.Object3D(); alvo.position.z = 8; lanterna.add(alvo); spot.target = alvo; lanterna.add(spot);
    const brilhoL = brilho(0xfff0b0, 1.6, 0.9); brilhoL.position.z = 0.85; lanterna.add(brilhoL);
    lanterna.position.set(0, 0, 0.5); lanterna.rotation.x = Math.PI / 2; // aponta para frente quando o braço está erguido
    p.mao[1].add(lanterna);
    p.extras = { bone, lanterna, feixe, spot, brilhoL };
  }
  if (tipo === 'luna') {
    // cabelo roxo com duas marias-chiquinhas de bloco
    const cabelo = new THREE.Group();
    const topo = bloco(1.78, 0.4, 1.78, 0x8a3ad8); topo.position.y = 1.62; cabelo.add(topo);
    const tras = bloco(1.78, 1.3, 0.36, 0x8a3ad8); tras.position.set(0, 1.0, -0.72); cabelo.add(tras);
    const franja = bloco(1.78, 0.3, 0.24, 0x8a3ad8); franja.position.set(0, 1.42, 0.78); cabelo.add(franja);
    const chiquinhas = [-1, 1].map((l) => { const c = bloco(0.62, 1.15, 0.62, 0x9b46ea); c.position.set(l * 1.18, 0.95, -0.2); c.rotation.z = l * 0.25; cabelo.add(c); const e = bloco(0.66, 0.18, 0.66, 0x2ad1c9); e.position.set(l * 1.12, 1.5, -0.2); cabelo.add(e); return c; });
    pescoco.add(cabelo);
    // capuz do moletom + mochila turquesa
    const capuz = bloco(1.9, 0.4, 0.7, 0xf07a1e); capuz.position.set(0, ombroY - 0.1, -0.35); corpo.add(capuz);
    const mochila = new THREE.Group();
    const bolsa = bloco(1.5, 1.6, 0.6, 0x15b3a8); mochila.add(bolsa);
    const bolso = bloco(1.0, 0.6, 0.16, 0x0e8f86); bolso.position.set(0, -0.35, -0.36); mochila.add(bolso);
    mochila.position.set(0, quadril + 1.1, -0.82); corpo.add(mochila);
    p.extras = { cabelo, chiquinhas, mochila };
  }
  if (tipo === 'vigia') {
    // cachecol verde comprido (pedaços que balançam ao vento)
    const cachecol = new THREE.Group();
    const volta = bloco(1.75, 0.42, 1.25, 0x1fa64a); volta.position.y = ombroY + 0.05; cachecol.add(volta);
    const ponta = new THREE.Group(); ponta.position.set(0.5, ombroY - 0.1, -0.62); cachecol.add(ponta);
    const pedacos = [];
    let pai = ponta;
    for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.position.y = i ? -0.5 : 0; const b = bloco(0.6, 0.52, 0.14, i % 2 ? 0x1fa64a : 0x22b852); b.position.y = -0.25; g.add(b); pai.add(g); pedacos.push(g); pai = g; }
    corpo.add(cachecol);
    // lanterna antiga dourada na mão esquerda
    const lanterna = new THREE.Group();
    const alca = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 16, Math.PI), plastico(0xc99a2e, { metalness: 0.5, roughness: 0.3 })); alca.position.y = 0.5; lanterna.add(alca);
    const base = bloco(0.7, 0.14, 0.7, 0xc99a2e); base.position.y = -0.42; lanterna.add(base);
    const teto = bloco(0.7, 0.14, 0.7, 0xc99a2e); teto.position.y = 0.36; lanterna.add(teto);
    const vidro = bloco(0.52, 0.66, 0.52, new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }), false); lanterna.add(vidro);
    const luz = new THREE.PointLight(0xffb347, 28, 14, 1.6); lanterna.add(luz);
    const brilhoL = brilho(0xffc46a, 3.2, 0.95); lanterna.add(brilhoL);
    lanterna.position.y = -0.55;
    p.mao[0].add(lanterna);
    const aura = brilho(0x4a6cff, 9, 0.18); aura.position.y = 4.2; corpo.add(aura);
    p.extras = { cachecol, pedacos, lanterna, luz, brilhoL, vidro, aura };
  }
  if (tipo === 'aldeao' && op.chapeu) { const c = bloco(1.25, 0.35, 1.25, op.chapeu); c.position.y = 1.2; pescoco.add(c); }

  // ---- controles de animação ----
  p.rosto = (e) => {
    if (p.expr === e) return;
    p.expr = e;
    const m = cabeca.material[4]; m.map = tex[e] || tex.normal; if (tipo === 'vigia') m.emissiveMap = m.map; m.needsUpdate = true;
  };
  // pose neutra a cada quadro; as ações somam por cima
  p.neutro = () => {
    corpo.position.set(0, 0, 0); corpo.rotation.set(0, 0, 0); corpo.scale.set(1, 1, 1);
    pernas.forEach((l) => l.rotation.set(0, 0, 0)); bracos.forEach((b) => b.rotation.set(0, 0, 0));
    pescoco.rotation.set(0, 0, 0);
    if (tipo === 'blokito') bracos[1].rotation.x = -1.35; // segura a lanterna apontada para frente
  };
  // andar/correr: fase em radianos, intensidade 0..1 (correr = 1)
  p.andar = (fase, amp = 0.7, correr = false) => {
    const a = (correr ? 1.05 : 0.7) * amp;
    pernas[0].rotation.x = Math.sin(fase) * a; pernas[1].rotation.x = -Math.sin(fase) * a;
    bracos[0].rotation.x = -Math.sin(fase) * a * 0.9;
    if (tipo !== 'blokito' || correr) bracos[1].rotation.x = Math.sin(fase) * a * 0.9 + (tipo === 'blokito' ? -0.8 : 0);
    corpo.position.y += Math.abs(Math.cos(fase)) * 0.18 * amp;
    corpo.rotation.x += correr ? 0.12 : 0;
  };
  p.respirar = (t) => { corpo.scale.y *= 1 + Math.sin(t * 2.4) * 0.012; pescoco.rotation.z += Math.sin(t * 1.3) * 0.03; };
  p.tremer = (t, f = 1) => { corpo.position.x += Math.sin(t * 61) * 0.05 * f; corpo.rotation.z += Math.sin(t * 47) * 0.04 * f; };
  p.esmagar = (k) => { corpo.scale.y *= 1 - 0.2 * k; corpo.scale.x *= 1 + 0.12 * k; corpo.scale.z *= 1 + 0.12 * k; };
  p.esticar = (k) => { corpo.scale.y *= 1 + 0.16 * k; corpo.scale.x *= 1 - 0.08 * k; corpo.scale.z *= 1 - 0.08 * k; };
  p.bracosCima = (k = 1, onda = 0) => { bracos[0].rotation.z = -2.6 * k + onda; bracos[1].rotation.z = 2.6 * k - onda; bracos[0].rotation.x = 0; bracos[1].rotation.x = 0; };
  p.acenar = (t, lado = 1) => { const b = bracos[lado]; b.rotation.z = (lado ? 1 : -1) * (2.5 + Math.sin(t * 12) * 0.35); b.rotation.x = 0; };
  p.olhar = (y = 0, x = 0) => { pescoco.rotation.y += y; pescoco.rotation.x += x; };
  p.agachar = (k) => { corpo.position.y -= 1.1 * k * alto; pernas.forEach((l) => (l.rotation.x = -1.25 * k)); corpo.rotation.x += 0.15 * k; };
  p.sentar = (k) => { corpo.position.y -= 1.0 * k * alto; pernas.forEach((l) => (l.rotation.x = -1.55 * k)); };
  p.apontar = (k = 1, lado = 1) => { bracos[lado].rotation.x = -1.6 * k; bracos[lado].rotation.z = 0; };
  p.abracar = (k = 1) => { bracos.forEach((b, i) => { b.rotation.x = -1.4 * k; b.rotation.z = (i ? -0.6 : 0.6) * k; }); };
  p.dancar = (t, k = 1) => {
    corpo.rotation.z += Math.sin(t * 7) * 0.18 * k; corpo.position.y += Math.abs(Math.sin(t * 7)) * 0.35 * k;
    bracos[0].rotation.z = (-1.5 - Math.sin(t * 7) * 0.9) * k; bracos[1].rotation.z = (1.5 - Math.sin(t * 7) * 0.9) * k; bracos[0].rotation.x = bracos[1].rotation.x = 0;
    pernas[0].rotation.x = Math.max(0, Math.sin(t * 7)) * -0.6 * k; pernas[1].rotation.x = Math.max(0, -Math.sin(t * 7)) * -0.6 * k;
  };
  p.pernasVoando = (t, k = 1) => { pernas[0].rotation.x = Math.sin(t * 22) * 0.8 * k - 0.4 * k; pernas[1].rotation.x = -Math.sin(t * 22) * 0.8 * k - 0.4 * k; };
  p.escalar = (t, k = 1) => { bracos[0].rotation.x = (-2.6 + Math.sin(t * 6) * 0.5) * k; bracos[1].rotation.x = (-2.6 - Math.sin(t * 6) * 0.5) * k; pernas[0].rotation.x = Math.sin(t * 6) * 0.5 * k; pernas[1].rotation.x = -Math.sin(t * 6) * 0.5 * k; };
  p.lanterna = (ligada, forca = 1) => {
    if (!p.extras.spot) return;
    p.extras.spot.intensity = ligada ? 60 * forca : 0; p.extras.feixe.visible = ligada && forca > 0.05; p.extras.feixe.material.opacity = 0.07 * forca; p.extras.brilhoL.visible = ligada;
  };
  // cachecol do Vigia ao vento
  p.vento = (t, f = 1) => { (p.extras.pedacos || []).forEach((g, i) => { g.rotation.x = -0.35 * f - Math.sin(t * 3 + i * 0.7) * 0.18 * f; g.rotation.z = Math.sin(t * 2.2 + i) * 0.1 * f; }); };
  p.neutro();
  return p;
}

// ============================================================
// CENÁRIO: peças reutilizáveis da Vila Blokito
// ============================================================
export const C = {};
C.chao = (grupo, { cor1 = '#3f9a3c', cor2 = '#37883a', tam = 200 } = {}) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(tam, 1, tam), new THREE.MeshStandardMaterial({ map: texChao(cor1, cor2, tam / 2), roughness: 0.85 }));
  m.position.y = -0.5; m.receiveShadow = true; grupo.add(m); return m;
};
C.rua = (grupo, x, z, comp, larg = 7, rot = 0) => {
  const r = new THREE.Mesh(new THREE.BoxGeometry(larg, 0.12, comp), new THREE.MeshStandardMaterial({ map: texChao('#5b5f6e', '#525665', comp / 2), roughness: 0.9 }));
  r.position.set(x, 0.02, z); r.rotation.y = rot; r.receiveShadow = true; grupo.add(r); return r;
};
// Casa de blocos com janelas acesas (ou apagadas)
C.casa = (grupo, x, z, { cor = 0xe8d6b0, telhado = 0xc0392b, rot = 0, janelas = true, larg = 8, alt = 6, porta = 0x8a5a2b } = {}) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const paredes = bloco(larg, alt, 7, cor); paredes.position.y = alt / 2; g.add(paredes);
  for (let i = 0; i < 5; i++) { const t = bloco(larg + 1 - i * 1.7, 1, 8, telhado); t.position.y = alt + 0.5 + i; if (larg + 1 - i * 1.7 > 0.5) g.add(t); }
  const p = bloco(1.6, 3, 0.3, porta); p.position.set(0, 1.5, 3.55); g.add(p);
  const mac = bloco(0.2, 0.2, 0.2, 0xffd65a); mac.position.set(0.5, 1.5, 3.75); g.add(mac);
  const luzes = [];
  if (janelas) [-larg / 2 + 1.6, larg / 2 - 1.6].forEach((jx) => {
    const j = bloco(1.4, 1.4, 0.2, new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 1.6 }), false); j.position.set(jx, alt * 0.6, 3.52); g.add(j); luzes.push(j);
    const mold = bloco(1.7, 0.2, 0.35, 0xffffff); mold.position.set(jx, alt * 0.6 - 0.8, 3.55); g.add(mold);
  });
  grupo.add(g);
  g.userData = { luzes, porta: p };
  g.apagar = (k) => luzes.forEach((j) => (j.material.emissiveIntensity = 1.6 * (1 - k)));
  return g;
};
// Poste de luz: lâmpada + brilho + (opcional) luz de verdade
C.poste = (grupo, x, z, { luzReal = false, ligado = true } = {}) => {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const haste = bloco(0.4, 7, 0.4, 0x2e3446); haste.position.y = 3.5; g.add(haste);
  const braco = bloco(1.6, 0.3, 0.3, 0x2e3446); braco.position.set(0.6, 7, 0); g.add(braco);
  const lampada = bloco(0.9, 0.9, 0.9, new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc75a, emissiveIntensity: 2.5 }), false); lampada.position.set(1.2, 6.5, 0); g.add(lampada);
  const b = brilho(0xffc75a, 5, 0.8); b.position.copy(lampada.position); g.add(b);
  let luz = null;
  if (luzReal) { luz = new THREE.PointLight(0xffb85a, 22, 16, 1.6); luz.position.copy(lampada.position); g.add(luz); }
  grupo.add(g);
  g.nivel = (k) => { lampada.material.emissiveIntensity = 2.5 * k + 0.05; b.material.opacity = 0.8 * k; if (luz) luz.intensity = 22 * k; };
  g.nivel(ligado ? 1 : 0);
  return g;
};
C.cerca = (grupo, x, z, comp = 8, rot = 0, cor = 0xf5f5f0) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  for (let i = 0; i <= comp; i += 1.6) { const p = bloco(0.35, 1.6, 0.35, cor); p.position.set(i - comp / 2, 0.8, 0); g.add(p); }
  [0.6, 1.2].forEach((y) => { const t = bloco(comp, 0.22, 0.2, cor); t.position.y = y; g.add(t); });
  grupo.add(g); return g;
};
C.arvore = (grupo, x, z, { alt = 4, cor = 0x2e8b3a, esc = 1, rosto = false } = {}) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(esc);
  const tronco = bloco(1, alt, 1, 0x7a4a24); tronco.position.y = alt / 2; g.add(tronco);
  const copa = new THREE.Group(); copa.position.y = alt + 1.4; g.add(copa);
  [[0, 0, 0, 4], [0, 1.8, 0, 2.6], [1.2, -0.4, 1, 2.2], [-1.3, -0.2, -0.8, 2.4]].forEach(([cx, cy, cz, s]) => { const c = bloco(s, s, s, cor); c.position.set(cx, cy, cz); copa.add(c); });
  if (rosto) {
    const t = texturaCanvas(64, 64, (c) => { c.fillStyle = '#7a4a24'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(20, 26, 7, 0, 7); c.arc(44, 26, 7, 0, 7); c.fill(); c.fillStyle = '#2a1a0a'; c.beginPath(); c.arc(20, 27, 3, 0, 7); c.arc(44, 27, 3, 0, 7); c.fill(); c.fillRect(24, 44, 16, 4); });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.01, 1.01), new THREE.MeshStandardMaterial({ map: t, emissive: 0x332200, emissiveIntensity: 0.4 })); f.position.set(0, alt * 0.72, 0.51); g.add(f);
  }
  grupo.add(g); g.userData.copa = copa; return g;
};
C.cogumelo = (grupo, x, z, cor = 0x5cf0ff) => {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const pe = bloco(0.35, 0.6, 0.35, 0xf2efe0); pe.position.y = 0.3; g.add(pe);
  const chapeu = bloco(1, 0.4, 1, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.05 }), false); chapeu.position.y = 0.75; g.add(chapeu);
  const b = brilho(cor, 2.2, 0); b.position.y = 0.8; g.add(b);
  grupo.add(g);
  g.acender = (k) => { chapeu.material.emissiveIntensity = 0.05 + 1.8 * k; b.material.opacity = 0.9 * k; };
  return g;
};
// Chave dourada (girando e brilhando)
C.chave = (grupo, x, y, z) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const ouro = plastico(0xffc83a, { metalness: 0.6, roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.6 });
  const anel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 8, 18), ouro); anel.position.y = 0.6; g.add(anel);
  const haste = bloco(0.2, 1.1, 0.2, ouro); haste.position.y = -0.1; g.add(haste);
  [[0.22, -0.45], [0.22, -0.2]].forEach(([dx, dy]) => { const d = bloco(0.3, 0.16, 0.2, ouro); d.position.set(dx, dy, 0); g.add(d); });
  const b = brilho(0xffd76a, 3, 0.85); g.add(b);
  grupo.add(g); return g;
};
// Barril, banco, placas, porta solta etc.
C.barril = (grupo, x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); const c = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 10), plastico(0x9a6232)); c.position.y = 1.2; c.castShadow = true; g.add(c); [0.5, 1.9].forEach((y) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.18, 10), plastico(0x4a4a50)); a.position.y = y; g.add(a); }); grupo.add(g); return g; };
C.porta = (grupo, x, z, { cor = 0x8a5a2b } = {}) => {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const batente = new THREE.Group(); g.add(batente);
  [[-1.3, 2.2, 0.4, 4.4], [1.3, 2.2, 0.4, 4.4], [0, 4.5, 3, 0.4]].forEach(([bx, by, bw, bh]) => { const b = bloco(bw, bh, 0.5, 0x6b4321); b.position.set(bx, by, 0); batente.add(b); });
  const dob = new THREE.Group(); dob.position.set(-1.1, 0, 0); g.add(dob);
  const folha = bloco(2.2, 4.2, 0.25, cor); folha.position.set(1.1, 2.1, 0); dob.add(folha);
  const mac = bloco(0.22, 0.22, 0.4, 0xffd65a); mac.position.set(1.85, 2.1, 0.15); dob.add(mac);
  const fech = bloco(0.3, 0.4, 0.1, 0x222222); fech.position.set(1.85, 1.7, 0.18); dob.add(fech);
  grupo.add(g); g.abrir = (k) => (dob.rotation.y = -1.9 * k); return g;
};

// ============================================================
// EFEITOS
// ============================================================
export const FX = {};
// partículas simples (vagalumes, confete, faíscas, folhas, papéis)
FX.particulas = (grupo, n, { cor = 0xfff2a0, tam = 0.25, aditivo = true, caixa = [10, 6, 10], centro = [0, 3, 0], seed = 7, forma = 'brilho', cores = null } = {}) => {
  const r = rng(seed), itens = [];
  for (let i = 0; i < n; i++) {
    const c = cores ? cores[i % cores.length] : cor;
    const m = forma === 'brilho' ? brilho(c, tam * 4, 0.9) : bloco(tam, tam * (forma === 'papel' ? 0.06 : 1), tam * (forma === 'papel' ? 1.3 : 1), new THREE.MeshStandardMaterial({ color: c, emissive: aditivo ? c : 0x000000, emissiveIntensity: aditivo ? 0.6 : 0 }), false);
    const base = V(centro[0] + (r() - 0.5) * caixa[0], centro[1] + (r() - 0.5) * caixa[1], centro[2] + (r() - 0.5) * caixa[2]);
    m.position.copy(base); grupo.add(m);
    itens.push({ m, base, fase: r() * 10, vel: 0.5 + r(), giro: V(r() * 4, r() * 4, r() * 4) });
  }
  return itens;
};
// anéis de som coloridos (poço dos ecos)
FX.anel = (grupo, cor) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 32), new THREE.MeshBasicMaterial({ color: cor, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); grupo.add(m); return m; };
// feixe de luz grande (farol)
FX.feixe = (grupo, cor = 0xfff2b0, comp = 80, larg = 8, opac = 0.22) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(larg, comp, 32, 1, true), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opac, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.geometry.translate(0, -comp / 2, 0); grupo.add(m); return m;
};
// pegadas quadradas brilhantes
FX.pegadas = (grupo, de, ate, n = 8, cor = 0x7af0ff) => {
  const itens = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), x = mix(de[0], ate[0], k) + (i % 2 ? 0.45 : -0.45), z = mix(de[1], ate[1], k);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z); grupo.add(m); itens.push(m);
  }
  return itens;
};
// "olhos no escuro" (dois pontos brancos que piscam)
FX.olhos = (grupo, x, y, z, esc = 1, cor = 0xffffff) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [-0.35, 0.35].forEach((dx) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.2 * esc, 12, 8), new THREE.MeshBasicMaterial({ color: cor })); o.position.x = dx * esc; o.scale.z = 0.4; g.add(o); const b = brilho(cor, 1.2 * esc, 0.6); b.position.x = dx * esc; g.add(b); });
  grupo.add(g);
  g.piscar = (t, aberto = 1) => { const p = (t % 3.1) < 0.12 ? 0.1 : 1; g.scale.set(1, Math.max(0.05, aberto * p), 1); };
  return g;
};

// ============================================================
// MUNDO: monta/desmonta a cena de cada plano
// ============================================================
export let mundo = null;
// libera a memória da cena anterior (geometrias; texturas e materiais em cache ficam)
function liberar(c) {
  c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isLight && o.shadow?.map) o.shadow.map.dispose(); });
}
export function novaCena({ ceu = true, fog = [0x1c2a5c, 30, 120], lua = 1.3, ambiente = 1.15, preenchimento = 1.1 } = {}) {
  if (cena) liberar(cena);
  camera.children.slice().forEach((c) => camera.remove(c));
  cena = new THREE.Scene();
  if (fog) cena.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  cena.background = new THREE.Color(fog ? fog[0] : 0x0b1430);
  const grupo = new THREE.Group(); cena.add(grupo);
  if (ceu) criarCeu(grupo);
  const hemi = new THREE.HemisphereLight(0xa9bcff, 0x2a3060, ambiente); cena.add(hemi);
  // luz de preenchimento que acompanha a câmera (sem sombra): rosto e cores sempre visíveis
  const fill = new THREE.DirectionalLight(0xfff1e0, preenchimento); camera.add(fill); fill.position.set(2, 3, 2); fill.target.position.set(0, 0, -10); camera.add(fill.target); cena.add(camera);
  const luaLuz = new THREE.DirectionalLight(0xb8c8ff, lua);
  luaLuz.position.set(-30, 50, 25); luaLuz.castShadow = true; luaLuz.shadow.mapSize.set(2048, 2048);
  Object.assign(luaLuz.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 }); luaLuz.shadow.bias = -0.0005;
  cena.add(luaLuz);
  mundo = { cena, grupo, hemi, luaLuz, fill, atualizar: [] };
  return mundo;
}

// Câmera: posição + alvo (+ tremida)
export function cam(pos, alvo, { fov = 38, tremor = 0, t = 0 } = {}) {
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(pos[0] + Math.sin(t * 53) * tremor, pos[1] + Math.cos(t * 41) * tremor, pos[2]);
  camera.lookAt(alvo[0], alvo[1], alvo[2]);
}
export const camMix = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

// ============================================================
// SAÍDA DO QUADRO: composição 2D (transição em blocos + vinheta)
// ============================================================
const saida = document.createElement('canvas'); saida.width = W; saida.height = H;
const sctx = saida.getContext('2d');
const anterior = document.createElement('canvas'); anterior.width = W; anterior.height = H;
const actx = anterior.getContext('2d');
let transicao = 0; // segundos restantes da transição em blocos
export function guardarUltimoQuadro() { actx.drawImage(saida, 0, 0); transicao = 0.45; }
export function quadro(dt = 1 / FPS, { flash = 0, escuro = 0 } = {}) {
  renderer.render(cena, camera);
  sctx.drawImage(renderer.domElement, 0, 0);
  if (escuro > 0) { sctx.fillStyle = `rgba(3,5,20,${escuro})`; sctx.fillRect(0, 0, W, H); }
  if (flash > 0) { sctx.fillStyle = `rgba(255,255,255,${flash})`; sctx.fillRect(0, 0, W, H); }
  // transição: o quadro anterior "se desfaz" em blocos (cara de jogo de blocos)
  if (transicao > 0) {
    const k = 1 - transicao / 0.45, tam = 80, r = rng(3);
    for (let y = 0; y < H; y += tam) for (let x = 0; x < W; x += tam) {
      const limiar = (x / W) * 0.6 + r() * 0.4;
      if (k < limiar) sctx.drawImage(anterior, x, y, tam, tam, x, y, tam, tam);
    }
    transicao -= dt;
  }
  // vinheta suave
  const v = sctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,10,.45)');
  sctx.fillStyle = v; sctx.fillRect(0, 0, W, H);
  return saida.toDataURL('image/jpeg', 0.9);
}
