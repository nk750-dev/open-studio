// ============================================================
// sets.js — Cenários da temporada (sempre os mesmos lugares da vila)
// ============================================================
import * as M from './motor.js';
const { THREE, C, bloco, plastico, brilho, rng } = M;

const CORES_CASA = [[0xe8d6b0, 0xc0392b], [0xb7d7f0, 0x2d6fb5], [0xf3c2c2, 0x8a3a9a], [0xd8f0c0, 0x2f8a46], [0xfff0b0, 0xd9731f], [0xe0d0ff, 0x5b48c9]];

// ---------- VILA BLOKITO (rua com casas, postes, cercas e árvores) ----------
export function vila(w, { postesLigados = true, luzesReais = 3, casasApagadas = false, morros = true } = {}) {
  C.chao(w.grupo);
  C.rua(w.grupo, 0, 0, 160, 8, Math.PI / 2);   // rua principal (eixo x)
  C.rua(w.grupo, 0, 0, 160, 6, 0);              // rua transversal (eixo z)
  const casas = [];
  [-36, -22, -8, 8, 22, 36].forEach((x, i) => {
    const [cor, telhado] = CORES_CASA[i % CORES_CASA.length];
    casas.push(C.casa(w.grupo, x, -13, { cor, telhado }));
    const [cor2, tel2] = CORES_CASA[(i + 3) % CORES_CASA.length];
    casas.push(C.casa(w.grupo, x + 4, 27, { cor: cor2, telhado: tel2, rot: Math.PI }));
  });
  if (casasApagadas) casas.forEach((c) => c.apagar(1));
  const postes = [];
  [-30, -18, -6, 6, 18, 30].forEach((x, i) => postes.push(C.poste(w.grupo, x, -5.5, { luzReal: i >= 3 - Math.floor(luzesReais / 2) && i < 3 + Math.ceil(luzesReais / 2), ligado: postesLigados })));
  [-40, -26, -14, 14, 26, 40].forEach((x) => { C.cerca(w.grupo, x, -8.5, 8); C.cerca(w.grupo, x + 4, 22, 8); });
  [[-46, -20], [46, -18], [-44, 22], [44, 24], [-28, -24], [30, -25]].forEach(([x, z], i) => C.arvore(w.grupo, x, z, { esc: 1 + (i % 3) * 0.2 }));
  if (morros) { const r = rng(9); for (let i = 0; i < 14; i++) { const m = bloco(20 + r() * 20, 8 + r() * 14, 10, 0x1f3a3a); m.position.set(-120 + i * 18, 2, -70 - r() * 15); w.grupo.add(m); } }
  return { casas, postes };
}

// ---------- FLORESTA (árvores de bloco, cogumelos que acendem) ----------
export function floresta(w, { rostos = false, cogumelos = 14, nevoa = false } = {}) {
  C.chao(w.grupo, { cor1: '#2f7a37', cor2: '#2a6d31' });
  const arvores = [];
  const r = rng(21);
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 70, z = -6 - r() * 40;
    if (Math.abs(x) < 5 && z > -14) continue;
    arvores.push(C.arvore(w.grupo, x, z, { alt: 4 + r() * 3, esc: 1 + r() * 0.5, cor: [0x2e8b3a, 0x267a32, 0x3a9a44][i % 3], rosto: rostos }));
  }
  [[-9, 4], [10, 3], [-14, -2], [14, -4]].forEach(([x, z]) => arvores.push(C.arvore(w.grupo, x, z, { alt: 5, esc: 1.3, rosto: rostos })));
  const cogs = [];
  for (let i = 0; i < cogumelos; i++) cogs.push(C.cogumelo(w.grupo, -6 + (i % 2 ? 1.8 : -1.8) + (i % 3) * 0.3, 6 - i * 1.6, [0x5cf0ff, 0xff6ad5, 0x9dff6a][i % 3]));
  if (nevoa) { const n = M.FX.particulas(w.grupo, 26, { cor: 0x9fb2ff, tam: 3, caixa: [60, 3, 40], centro: [0, 1.5, -10], seed: 4 }); n.forEach((p) => (p.m.material.opacity = 0.18)); w.nevoa = n; }
  return { arvores, cogs };
}

// ---------- TORRE DO RELÓGIO (fora) ----------
export function torreFora(w) {
  vila(w, { luzesReais: 2 });
  const torre = new THREE.Group(); torre.position.set(0, 0, -30); w.grupo.add(torre);
  const base = bloco(12, 26, 12, 0xd9c8a0); base.position.y = 13; torre.add(base);
  for (let i = 0; i < 4; i++) { const t = bloco(13 - i * 3, 2, 13 - i * 3, 0x5b48c9); t.position.y = 27 + i * 2; torre.add(t); }
  const mostrador = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.4, 32), new THREE.MeshStandardMaterial({ color: 0xfff8e0, emissive: 0xffe9a0, emissiveIntensity: 0.6 }));
  mostrador.rotation.x = Math.PI / 2; mostrador.position.set(0, 20, 6.1); torre.add(mostrador);
  for (let h = 0; h < 12; h++) { const m = bloco(0.4, 0.9, 0.2, 0x333344, false); const a = (h / 12) * Math.PI * 2; m.position.set(Math.sin(a) * 3.5, 20 + Math.cos(a) * 3.5, 6.35); m.rotation.z = -a; torre.add(m); }
  const ponteiro = (comp, larg, cor) => { const g = new THREE.Group(); g.position.set(0, 20, 6.5); const p = bloco(larg, comp, 0.2, cor, false); p.position.y = comp / 2 - 0.3; g.add(p); torre.add(g); return g; };
  const horas = ponteiro(2.4, 0.5, 0x222233), minutos = ponteiro(3.5, 0.32, 0xc0392b);
  const b = M.brilho(0xffe9a0, 14, 0.35); b.position.set(0, 20, 7); torre.add(b);
  const porta = bloco(3, 5, 0.3, 0x6b4321); porta.position.set(0, 2.5, 6.1); torre.add(porta);
  return { torre, horas, minutos };
}

// ---------- DENTRO DA TORRE (escada e engrenagens gigantes) ----------
export function torreDentro(w) {
  const chao = bloco(60, 1, 60, 0x6e5a48); chao.position.y = -0.5; w.grupo.add(chao);
  const paredes = [[0, -14, 60, 1], [-14, 0, 1, 60], [14, 0, 1, 60]];
  paredes.forEach(([x, z, sx, sz]) => { const p = bloco(sx, 40, sz, 0xbfae8c); p.position.set(x, 20, z); w.grupo.add(p); });
  // escada em blocos subindo na diagonal
  const degraus = [];
  for (let i = 0; i < 18; i++) { const d = bloco(5, 0.8, 2.2, 0x8a6a4a); d.position.set(-8 + i * 1.1, 0.4 + i * 0.9, -6 + i * 0.25); w.grupo.add(d); degraus.push(d); }
  const engrenagem = (x, y, z, raio, cor, dentes = 12) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, 0.8, 24), plastico(cor, { metalness: 0.4, roughness: 0.35 })); disco.rotation.x = Math.PI / 2; disco.castShadow = true; g.add(disco);
    for (let i = 0; i < dentes; i++) { const d = bloco(raio * 0.32, raio * 0.3, 0.8, cor); const a = (i / dentes) * Math.PI * 2; d.position.set(Math.cos(a) * raio, Math.sin(a) * raio, 0); d.rotation.z = a; g.add(d); }
    const eixo = bloco(raio * 0.4, raio * 0.4, 1, 0x333344); g.add(eixo);
    w.grupo.add(g); return g;
  };
  const engrenagens = [engrenagem(4, 12, -12, 5, 0xc9a23a), engrenagem(-3.5, 17, -12.5, 3.6, 0xb0b0c0, 10), engrenagem(10, 19, -12, 3, 0xd07a2a, 9), engrenagem(-9, 9, -12, 2.6, 0xc9a23a, 8)];
  const luz = new THREE.PointLight(0xffc27a, 30, 40, 1.4); luz.position.set(0, 14, 2); w.grupo.add(luz);
  return { degraus, engrenagens, engrenagem };
}

// ---------- ESCOLA (sala e corredor) ----------
export function escola(w, { corredor = false } = {}) {
  const piso = new THREE.Mesh(new THREE.BoxGeometry(80, 1, 80), new THREE.MeshStandardMaterial({ map: M.texChao('#c9b08a', '#b89f7a', 40), roughness: 0.7 }));
  piso.position.y = -0.5; piso.receiveShadow = true; w.grupo.add(piso);
  const parede = (x, z, sx, sz, cor = 0x9ec9d9) => { const p = bloco(sx, 14, sz, cor); p.position.set(x, 7, z); w.grupo.add(p); return p; };
  if (!corredor) {
    parede(0, -10, 40, 1); parede(-14, 0, 1, 40); parede(14, 0, 1, 40, 0x8ab8c8);
    const quadro = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 0.3), new THREE.MeshStandardMaterial({ color: 0x1f4a35, roughness: 0.9 }));
    quadro.position.set(0, 6, -9.4); w.grupo.add(quadro);
    const moldura = bloco(14.8, 0.4, 0.6, 0x8a5a2b); moldura.position.set(0, 2.9, -9.3); w.grupo.add(moldura);
    const carteiras = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group(); g.position.set(-6 + (i % 3) * 6, 0, -1 + Math.floor(i / 3) * 5);
      const tampo = bloco(3, 0.3, 2, 0xd9a35a); tampo.position.y = 2.2; g.add(tampo);
      [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]].forEach(([x, z]) => { const p = bloco(0.25, 2.1, 0.25, 0x555566); p.position.set(x, 1.05, z); g.add(p); });
      const cadeira = new THREE.Group(); cadeira.position.set(0, 0, 1.8);
      const assento = bloco(1.6, 0.25, 1.4, 0x3a7ad9); assento.position.y = 1.3; cadeira.add(assento);
      const costas = bloco(1.6, 1.6, 0.22, 0x3a7ad9); costas.position.set(0, 2.1, 0.6); cadeira.add(costas);
      g.add(cadeira); w.grupo.add(g); carteiras.push({ g, cadeira });
    }
    const luz = new THREE.PointLight(0xbfd6ff, 30, 50, 1.2); luz.position.set(0, 11, 2); w.grupo.add(luz);
    return { quadro, carteiras };
  }
  // corredor com armários
  parede(-6, 0, 1, 90, 0xe0c890); parede(6, 0, 1, 90, 0xe0c890);
  const armarios = [];
  for (let i = 0; i < 12; i++) {
    const lado = i % 2 ? 1 : -1, z = 10 - Math.floor(i / 2) * 6;
    const g = new THREE.Group(); g.position.set(lado * 5.2, 0, z);
    const corpo = bloco(1.2, 6, 2.6, 0x3d8ad9); corpo.position.y = 3; g.add(corpo);
    const dob = new THREE.Group(); dob.position.set(-lado * 0.62, 0, 1.3); g.add(dob);
    const portinha = bloco(0.12, 5.6, 2.5, 0x2f6fbf); portinha.position.set(0, 3, -1.25); dob.add(portinha);
    w.grupo.add(g); armarios.push({ g, dob, lado });
  }
  for (let i = 0; i < 4; i++) { const l = bloco(3, 0.2, 1, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfe8ff, emissiveIntensity: 1.2 }), false); l.position.set(0, 13.9, 8 - i * 14); w.grupo.add(l); }
  const luz = new THREE.PointLight(0xdfe8ff, 26, 60, 1.2); luz.position.set(0, 12, 0); w.grupo.add(luz);
  return { armarios };
}

// ---------- ÔNIBUS AMARELO ----------
export function onibus(w, x = 0, z = 0, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const amarelo = 0xffc21f;
  const corpo = bloco(18, 6.5, 7, amarelo); corpo.position.y = 4.4; g.add(corpo);
  const teto = bloco(17.6, 0.6, 6.6, 0xf2b210); teto.position.y = 7.95; g.add(teto);
  const faixa = bloco(18.1, 0.5, 7.1, 0x222222); faixa.position.y = 3.2; g.add(faixa);
  const janelas = [];
  for (let i = 0; i < 5; i++) [-1, 1].forEach((l) => { const j = bloco(2.6, 2, 0.2, new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd27a, emissiveIntensity: 1.4 }), false); j.position.set(-6 + i * 3.2, 5.6, l * 3.55); g.add(j); janelas.push(j); });
  const vidro = bloco(0.2, 2.4, 5.6, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x6fb8ff, emissiveIntensity: 0.6 }), false); vidro.position.set(9.05, 5.6, 0); g.add(vidro);
  const rodas = [];
  [[-6, -3.6], [-6, 3.6], [6, -3.6], [6, 3.6]].forEach(([rx, rz]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1, 14), plastico(0x1e1e24)); r.rotation.x = Math.PI / 2; r.position.set(rx, 1.4, rz); r.castShadow = true; g.add(r); rodas.push(r); });
  [-1, 1].forEach((l) => { const f = bloco(0.3, 0.8, 1.2, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4c0, emissiveIntensity: 2 }), false); f.position.set(9.1, 2.6, l * 2.4); g.add(f); const b = brilho(0xfff4c0, 4, 0.8); b.position.set(9.6, 2.6, l * 2.4); g.add(b); });
  const porta = bloco(0.2, 4.5, 2.2, 0x333333); porta.position.set(6.6, 3.6, 3.58); g.add(porta);
  w.grupo.add(g);
  return { g, rodas, janelas, porta };
}
export function onibusDentro(w) {
  const piso = bloco(40, 1, 12, 0x4a4a58); piso.position.y = -0.5; w.grupo.add(piso);
  [-6, 6].forEach((z) => { const p = bloco(40, 10, 0.5, 0xffc21f); p.position.set(0, 5, z); w.grupo.add(p); for (let i = 0; i < 6; i++) { const j = bloco(3.6, 2.6, 0.3, new THREE.MeshStandardMaterial({ color: 0x1d2a66, emissive: 0x24357a, emissiveIntensity: 0.6 }), false); j.position.set(-14 + i * 5.6, 6, z * 0.96); w.grupo.add(j); } });
  const teto = bloco(40, 0.5, 12, 0xf6e6b0); teto.position.y = 10; w.grupo.add(teto);
  const bancos = [];
  for (let i = 0; i < 6; i++) [-1, 1].forEach((l) => {
    const g = new THREE.Group(); g.position.set(-13 + i * 5, 0, l * 3.6);
    const assento = bloco(2.6, 0.6, 3, 0x2f7ad9); assento.position.y = 1.6; g.add(assento);
    const costas = bloco(0.5, 2.6, 3, 0x2f7ad9); costas.position.set(-1.1, 2.9, 0); g.add(costas);
    w.grupo.add(g); bancos.push(g);
  });
  const luz = new THREE.PointLight(0xfff0c0, 30, 40, 1.3); luz.position.set(0, 8.5, 0); w.grupo.add(luz);
  const volante = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.18, 8, 20), plastico(0x222222)); volante.position.set(17, 4.2, -2.5); volante.rotation.y = Math.PI / 2; volante.rotation.x = 0.5; w.grupo.add(volante);
  return { bancos, volante };
}

// ---------- POÇO DE PEDRA ----------
export function poco(w, x = 0, z = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const r = rng(5);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const p = bloco(1.7, 2.4, 1.2, [0x8a8a96, 0x9a9aa6, 0x7a7a86][i % 3]); p.position.set(Math.cos(a) * 3, 1.2 + r() * 0.1, Math.sin(a) * 3); p.rotation.y = -a; g.add(p); }
  const agua = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.2, 20), new THREE.MeshStandardMaterial({ color: 0x0a1030, emissive: 0x0a1a5a, emissiveIntensity: 0.6 })); agua.position.y = 1.2; g.add(agua);
  [-3.2, 3.2].forEach((dx) => { const p = bloco(0.5, 6, 0.5, 0x7a4a24); p.position.set(dx, 3, 0); g.add(p); });
  const viga = bloco(7, 0.5, 0.5, 0x7a4a24); viga.position.y = 6; g.add(viga);
  const teto = bloco(8, 0.6, 4, 0xc0392b); teto.position.y = 6.8; g.add(teto);
  w.grupo.add(g); return g;
}

// ---------- FAROL (fora e lá em cima) ----------
export function farol(w, { tempestade = false } = {}) {
  C.chao(w.grupo, { cor1: '#d9c48a', cor2: '#c9b47a' });
  const mar = new THREE.Mesh(new THREE.BoxGeometry(400, 1, 200), new THREE.MeshStandardMaterial({ color: 0x14306a, emissive: 0x0a1a4a, emissiveIntensity: 0.4, roughness: 0.3 })); mar.position.set(0, -0.4, -110); w.grupo.add(mar);
  const g = new THREE.Group(); g.position.set(0, 0, -18); w.grupo.add(g);
  for (let i = 0; i < 9; i++) { const s = bloco(9 - i * 0.45, 3, 9 - i * 0.45, i % 2 ? 0xf2f2f2 : 0xd8262b); s.position.y = 1.5 + i * 3; g.add(s); }
  const sala = bloco(5.5, 4, 5.5, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.5, emissive: 0x335577, emissiveIntensity: 0.4 }), false); sala.position.y = 29; g.add(sala);
  const topo = bloco(7, 1, 7, 0x333344); topo.position.y = 31.5; g.add(topo);
  const lampada = bloco(2.2, 2.2, 2.2, new THREE.MeshStandardMaterial({ color: 0x777788, emissive: 0xfff0a0, emissiveIntensity: 0 }), false); lampada.position.y = 29; g.add(lampada);
  const brilhoL = M.brilho(0xfff2b0, 30, 0); brilhoL.position.y = 29; g.add(brilhoL);
  const porta = bloco(3, 4.6, 0.4, 0x5a3a1a); porta.position.set(0, 2.3, 4.55); g.add(porta);
  const fechaduras = [-0.9, -0.3, 0.3, 0.9].map((dx) => { const f = bloco(0.36, 0.5, 0.2, new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffd76a, emissiveIntensity: 0 }), false); f.position.set(dx, 2.6, 4.8); g.add(f); return f; });
  let chuva = null;
  if (tempestade) chuva = M.FX.particulas(w.grupo, 220, { cor: 0x9fc4ff, tam: 0.12, forma: 'cubo', caixa: [60, 40, 40], centro: [0, 20, 0], seed: 8 });
  return { g, lampada, brilhoL, porta, fechaduras, chuva };
}
export function farolTopo(w) {
  const piso = bloco(16, 1, 16, 0x555566); piso.position.y = -0.5; w.grupo.add(piso);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const v = bloco(0.4, 9, 6, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35 }), false); v.position.set(Math.cos(a) * 7.5, 4.5, Math.sin(a) * 7.5); v.rotation.y = -a; w.grupo.add(v); }
  const pedestal = bloco(3, 2.5, 3, 0x444455); pedestal.position.y = 1.25; w.grupo.add(pedestal);
  const lampada = new THREE.Group(); lampada.position.y = 4.4; w.grupo.add(lampada);
  const casco = bloco(3.6, 3.6, 3.6, new THREE.MeshStandardMaterial({ color: 0x8a8a9a, emissive: 0xfff0a0, emissiveIntensity: 0 })); lampada.add(casco);
  const encaixe = bloco(1.4, 1.4, 0.3, 0x111118); encaixe.position.z = 1.86; lampada.add(encaixe);
  const brilhoL = M.brilho(0xfff2b0, 14, 0); lampada.add(brilhoL);
  return { lampada, casco, encaixe, brilhoL };
}

// ---------- VAZIO COLORIDO (tobogã em espiral) ----------
export function vazio(w) {
  const cores = [0xff5a7a, 0xffc21f, 0x2fd18a, 0x3a8ad9, 0x9b46ea];
  const espiral = new THREE.Group(); w.grupo.add(espiral);
  for (let i = 0; i < 90; i++) { const a = i * 0.32, y = 40 - i * 0.55; const b = bloco(4, 0.4, 2.2, cores[i % 5]); b.position.set(Math.cos(a) * 7, y, Math.sin(a) * 7); b.rotation.y = -a; espiral.add(b); }
  const estrelas = M.FX.particulas(w.grupo, 60, { cores, tam: 0.5, caixa: [60, 60, 60], centro: [0, 20, 0], seed: 12 });
  return { espiral, estrelas };
}
// sala cheia de lâmpadas apagadas
export function salaLampadas(w) {
  const piso = bloco(50, 1, 50, 0x3a3550); piso.position.y = -0.5; w.grupo.add(piso);
  const lampadas = [];
  const r = rng(77);
  for (let i = 0; i < 40; i++) {
    const g = new THREE.Group(); g.position.set((r() - 0.5) * 30, 0, -4 - r() * 22);
    const fio = bloco(0.1, 6, 0.1, 0x222222); fio.position.y = 9 + r() * 3; g.add(fio);
    const l = bloco(0.9, 1.1, 0.9, new THREE.MeshStandardMaterial({ color: 0x8a8aa0, emissive: 0xffd27a, emissiveIntensity: 0 })); l.position.y = fio.position.y - 3.5; g.add(l);
    w.grupo.add(g); lampadas.push(l);
  }
  return { lampadas };
}
