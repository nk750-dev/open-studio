// ============================================================
// semana2.js — Episódios 8 a 14: "o segredo do Vigia"
// ============================================================
import * as M from './motor.js';
import * as S from './sets.js';
import { elenco, base, pos, anda, angulo, papel, desenho, nuvens, portal, corvo, gatinho } from './comum.js';
const { THREE, C, FX, cam, camMix, seg, lin, mix, mola, pulo, clamp, bloco, brilho, texturaCanvas, plastico } = M;

export const EP = {};
const NOITE_CLARA = { fog: [0x1c2a5c, 30, 120] };

// mapa em pedaços (8 peças de uma folha 6x4)
function pecasMapa(w, faltando = true) {
  const tex = texturaCanvas(384, 256, (c, W, H) => desenho.mapa(c, W, H, false));
  const pecas = [];
  for (let i = 0; i < 8; i++) {
    const cx = i % 4, cy = Math.floor(i / 4);
    const g = new THREE.PlaneGeometry(1.5, 2);
    const uv = g.attributes.uv; // recorte certo de cada peça
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + (k % 2)) / 4, 1 - (cy + (k < 2 ? 0 : 1)) / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }));
    m.castShadow = true; w.grupo.add(m); pecas.push({ m, cx, cy });
  }
  return pecas;
}

// ---------------- EP. 8 — O mapa rasgado ----------------
EP[8] = { titulo: 'O mapa rasgado', cenas: [
  { // 1 ★ pedaços de mapa saem da lanterna do Vigia num redemoinho
    legenda: 'O mapa fugiu!', quem: 'luna', leg: [3, 9.6], reels: [1.4, 6.4],
    sons: [[1.0, 'vento'], [1.4, 'papel'], [2.6, 'susto']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 1, postesLigados: false, casasApagadas: true }); const ps = elenco(w, 'vigia', 'blokito', 'luna'); const pecas = pecasMapa(w); return { w, ps, pecas }; },
    animar(t, { ps, pecas }) {
      const { vigia: g, blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      pos(g, 0, -2, 0); g.bracos[0].rotation.x = -1.6; g.rosto(t < 1 ? 'normal' : 'surpreso');
      pos(b, -4, 4, 0.5); pos(l, 4, 4, -0.5);
      const lant = new THREE.Vector3(); g.extras.lanterna.getWorldPosition(lant);
      pecas.forEach((p, i) => {
        const k = clamp((t - 1 - i * 0.12) / 6), a = k * 14 + i, r = 1 + k * 7;
        p.m.position.set(lant.x + Math.cos(a) * r, lant.y + k * 7 + Math.sin(a * 2) * 0.6, lant.z + Math.sin(a) * r * 0.6 + k * 2);
        p.m.rotation.set(t * 3 + i, t * 2 + i, 0); p.m.visible = t > 1 + i * 0.12;
      });
      [b, l].forEach((p, i) => { if (t > 2.6) { p.olhar(0, -0.4); p.apontar(1, i ? 0 : 1); p.bracos[i ? 0 : 1].rotation.x = -2.4; } });
      b.rosto(t < 2.6 ? 'normal' : 'surpreso'); l.rosto(t < 2.6 ? 'normal' : 'surpreso');
      cam(camMix([0, 5, 20], [0, 7, 17], seg(t, 0, 10)), [0, 6, -1], { fov: 42 });
    } },
  { // 2 pulam pegando as peças no ar
    legenda: 'Pega todos!', quem: 'blokito', leg: [0.8, 6],
    sons: [[1.2, 'pulo'], [2.6, 'pulo'], [4.0, 'pulo'], [5.4, 'pulo'], [7, 'vitoria']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); const ps = elenco(w, 'blokito', 'luna'); const pecas = pecasMapa(w); return { w, ps, pecas }; },
    animar(t, { ps, pecas }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      const saltos = [1.2, 2.6, 4.0, 5.4];
      pos(b, -2.5 + Math.sin(t) * 2, 2, 0.3); pos(l, 2.5 - Math.sin(t * 1.1) * 2, 2.5, -0.3);
      let yb = 0, yl = 0; saltos.forEach((s, i) => { yb += pulo(t, s, 0.8, 3.2); yl += pulo(t, s + 0.35, 0.8, 3.4); });
      b.raiz.position.y = yb; l.raiz.position.y = yl;
      if (yb > 0.2) { b.bracosCima(1); b.pernasVoando(t, 0.4); } if (yl > 0.2) { l.bracosCima(1); l.pernasVoando(t, 0.4); }
      pecas.forEach((p, i) => {
        const pegaEm = saltos[i % 4] + (i > 3 ? 0.35 : 0) + 0.4, quem = i > 3 ? l : b;
        if (t < pegaEm) { p.m.position.set(Math.cos(t + i) * 5, 7 + Math.sin(t * 1.5 + i) * 1.2, -1 + Math.sin(t + i * 2) * 2); p.m.rotation.set(t * 2 + i, t + i, 0); p.m.visible = true; }
        else { p.m.visible = false; }
        void quem;
      });
      b.rosto(t < 7 ? 'firme' : 'feliz'); l.rosto(t < 7 ? 'firme' : 'feliz');
      cam([0, 5, 19], [0, 4.6, 0], { fov: 44 });
    } },
  { // 3 montam o mapa no chão: falta um pedaço
    legenda: 'Falta um pedaço', quem: 'luna', leg: [5.2, 9.8],
    sons: [[1, 'papel'], [2, 'papel'], [3, 'papel'], [4, 'papel'], [5, 'triste']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); const ps = elenco(w, 'blokito', 'luna'); const pecas = pecasMapa(w); return { w, ps, pecas }; },
    animar(t, { ps, pecas }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      pos(b, -4, 1, Math.PI / 2); pos(l, 4.2, 1.2, -Math.PI / 2); b.agachar(1); l.agachar(1);
      b.bracos[0].rotation.x = -0.9; l.bracos[1].rotation.x = -0.9;
      pecas.forEach((p, i) => {
        const chega = seg(t, 0.6 + i * 0.55, 1.2 + i * 0.55);
        const x = -2.25 + p.cx * 1.5, z = -1 + p.cy * 2;
        p.m.position.set(mix(p.cx < 2 ? -4 : 4, x, chega), mix(2.5, 0.2, chega), mix(1, z, chega));
        p.m.rotation.set(-Math.PI / 2, 0, (1 - chega) * 3);
        p.m.visible = !(p.cx === 3 && p.cy === 0); // o pedaço do canto (o farol) sumiu
      });
      b.rosto(t < 5 ? 'firme' : 'triste'); l.rosto(t < 5 ? 'firme' : 'surpreso');
      cam(camMix([0, 9, 9], [0, 12, 3.5], seg(t, 0, 6)), [0, 0, 0], { fov: 44 });
    } },
  { // 4 ★ um corvo rouba o último pedaço e dá um rasante
    legenda: 'Devolve!', quem: 'blokito', leg: [3.6, 9.6], reels: [1.4, 6.4],
    sons: [[1, 'asas'], [2.6, 'corvo'], [3.2, 'whoosh'], [3.4, 'susto']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); const ps = elenco(w, 'blokito', 'luna'); const cv = corvo(); w.grupo.add(cv); const peca = papel(1.4, 1.8, (c, W, H) => desenho.farol(c, W, H)); w.grupo.add(peca); return { w, ps, cv, peca }; },
    animar(t, { ps, cv, peca }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      pos(b, -1.6, 3, 0); pos(l, 2.4, 2, -0.3);
      // rasante: vem do alto, passa pela cabeça do Blokito e sobe
      const k = lin(t, 0.6, 5.2);
      const x = mix(-22, 22, k), y = 4 + Math.pow((k - 0.5) * 2, 2) * 12, z = mix(-6, 4, k);
      cv.position.set(x, y + 4, z); cv.rotation.y = Math.PI / 2; cv.rotation.z = -(k - 0.5) * 0.8; cv.bater(t);
      peca.position.set(x + 1.2, y + 2.8, z); peca.rotation.set(0.4, t * 3, 0.2);
      peca.visible = true;
      if (t > 3 && t < 3.8) b.agachar(seg(t, 3, 3.2) * (1 - seg(t, 3.5, 3.8)));
      if (t > 3.8) { b.raiz.rotation.y = mix(0, Math.PI / 2, seg(t, 3.8, 4.2)); b.apontar(1, 0); b.raiz.position.y = pulo((t - 3.8) % 0.6, 0, 0.5, 0.8); }
      b.rosto(t < 3 ? 'normal' : t < 3.8 ? 'medo' : 'firme'); l.rosto(t < 3 ? 'normal' : 'surpreso');
      cam([0, 5, 19], [0, 6, 0], { fov: 46, tremor: t > 3 && t < 3.6 ? 0.12 : 0, t });
    } },
  { // 5 perseguição pelos telhados
    legenda: 'Pelo telhado!', quem: 'luna', leg: [0.8, 5.5],
    sons: [[0.5, 'passos'], [1.6, 'pulo'], [3.6, 'pulo'], [5.6, 'pulo'], [7.6, 'pulo'], [9, 'corvo']],
    montar() {
      const w = M.novaCena(NOITE_CLARA); C.chao(w.grupo);
      const casas = [-24, -12, 0, 12, 24, 36].map((x, i) => C.casa(w.grupo, x, 0, { cor: [0xe8d6b0, 0xb7d7f0, 0xf3c2c2, 0xd8f0c0, 0xfff0b0, 0xe0d0ff][i], telhado: [0xc0392b, 0x2d6fb5, 0x8a3a9a, 0x2f8a46, 0xd9731f, 0x5b48c9][i], rot: Math.PI / 2 }));
      const ps = elenco(w, 'blokito', 'luna'); const cv = corvo(); w.grupo.add(cv); return { w, ps, cv, casas };
    },
    animar(t, { ps, cv }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      // cumeeira dos telhados em y≈11; pulam de casa em casa (vão entre casas)
      const xb = mix(-28, 30, t / 10), xl = xb + 3;
      const alturaTelhado = (x) => { const m = ((x + 30) % 12 + 12) % 12; return m < 8 ? 10.6 : 6; };
      [[b, xb], [l, xl]].forEach(([p, x]) => {
        let y = 8.2; const m = ((x + 30) % 12 + 12) % 12; if (m >= 7.2) y = 8.2 + pulo(m, 7.2, 4.8, 3.2);
        pos(p, x, 0, Math.PI / 2, y); p.andar(t * 16, 1, true);
        if (m >= 7.2) { p.bracosCima(0.8); p.pernasVoando(t, 0.6); }
        void alturaTelhado;
      });
      cv.position.set(xl + 7, 15 + Math.sin(t * 3) * 0.8, 0); cv.rotation.y = Math.PI / 2; cv.bater(t);
      b.rosto('firme'); l.rosto('firme');
      cam([xb + 3, 12.5, 21], [xb + 3, 9.5, 0], { fov: 42, tremor: 0.05, t });
    } },
  { // 6 ★ o mapa completo mostra o farol abandonado
    legenda: 'O farol abandonado', quem: 'blokito', leg: [3.8, 9.8], reels: [2.6, 7.6],
    sons: [[1.2, 'papel'], [2.4, 'brilho'], [3.6, 'misterio']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); const ps = elenco(w, 'blokito', 'luna'); const mapa = papel(5.6, 3.8, (c, W, H) => desenho.mapa(c, W, H, false), { brilho: 0.4 }); w.grupo.add(mapa); const x = FX.particulas(w.grupo, 16, { cor: 0xffd76a, tam: 0.25, caixa: [1, 1, 0.4], centro: [1.9, 5.8, 1.2], seed: 4 }); return { w, ps, mapa, x }; },
    animar(t, { ps, mapa, x }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, -3, 3, 0.4); pos(l, 3, 3, -0.4);
      b.bracos.forEach((br) => (br.rotation.x = -1.5)); l.bracos.forEach((br) => (br.rotation.x = -1.5));
      mapa.position.set(0, 4.8 + Math.sin(t * 2) * 0.05, 4.2); mapa.rotation.set(-0.25, 0, 0);
      mapa.scale.setScalar(mola(lin(t, 0.6, 1.8)));
      x.forEach((p) => { p.m.visible = t > 2.4; p.m.material.opacity = 0.5 + Math.sin(t * 6 + p.fase) * 0.5; });
      b.rosto(t < 2.4 ? 'feliz' : 'surpreso'); l.rosto(t < 2.4 ? 'feliz' : 'surpreso');
      cam(camMix([0, 6, 15], [1.2, 6.2, 9], seg(t, 2, 6)), camMix([0, 4.4, 3], [1.4, 5.2, 4], seg(t, 2, 6)), { fov: 40 });
    } },
] };

// ---------------- EP. 9 — A escola vazia ----------------
EP[9] = { titulo: 'A escola vazia', cenas: [
  { // 1 ★ o giz escreve sozinho: desenha uma chave
    legenda: 'Quem está escrevendo?', quem: 'luna', leg: [3.2, 9.6], reels: [1.2, 6.2],
    sons: [[1, 'giz'], [2.2, 'giz'], [3.4, 'giz'], [4.6, 'susto']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: false }); const es = S.escola(w); const ps = elenco(w, 'blokito', 'luna');
      const lousa = document.createElement('canvas'); lousa.width = 512; lousa.height = 220; const tex = new THREE.CanvasTexture(lousa); tex.colorSpace = THREE.SRGBColorSpace;
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 5.8), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 })); placa.position.set(0, 6, -9.2); w.grupo.add(placa);
      const giz = bloco(0.6, 0.15, 0.15, 0xffffff, false); w.grupo.add(giz);
      return { w, es, ps, lousa, tex, giz };
    },
    animar(t, { ps, lousa, tex, giz }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const k = seg(t, 0.8, 4.4);
      const c = lousa.getContext('2d'); c.fillStyle = '#1f4a35'; c.fillRect(0, 0, 512, 220);
      c.strokeStyle = '#f4f4ec'; c.lineWidth = 7; c.lineCap = 'round'; desenho.chave(c, 512, 220, k);
      tex.needsUpdate = true;
      giz.position.set(mix(-3.5, 3.5, k) + Math.sin(t * 20) * 0.1, 6 + Math.cos(k * 9) * 1.2, -9); giz.rotation.z = t * 2;
      pos(b, -5.4, 3.4, Math.PI * 0.8); pos(l, 5.4, 3.6, -Math.PI * 0.8);
      if (t > 4.6) { b.tremer(t); l.raiz.position.y = pulo(t, 4.6, 0.4, 0.9); }
      b.rosto(t < 1 ? 'normal' : t < 4.6 ? 'surpreso' : 'medo'); l.rosto(t < 1 ? 'normal' : 'surpreso');
      cam(camMix([3, 6, 16], [1.5, 6.4, 12.5], seg(t, 0, 10)), [0, 5, -6], { fov: 44 });
    } },
  { // 2 as cadeiras andam em fila
    legenda: 'As cadeiras andam!', quem: 'blokito', leg: [2.2, 8],
    sons: [[1.4, 'arrasta'], [3, 'arrasta'], [4.6, 'arrasta'], [6.2, 'boing']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const es = S.escola(w); const ps = elenco(w, 'blokito', 'luna'); return { w, es, ps }; },
    animar(t, { es, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      anda(b, t, 0.5, 8, [-10, 7], [8, 7], { passo: 7 }); anda(l, t, 0.8, 8.3, [-12, 8.6], [6, 8.6], { passo: 7 });
      es.carteiras.forEach(({ cadeira, g }, i) => {
        const seguindo = seg(t, 1.2 + i * 0.4, 2 + i * 0.4);
        cadeira.position.set(mix(0, b.raiz.position.x - g.position.x - 3 - i * 2.2, seguindo), Math.abs(Math.sin(t * 9 + i)) * 0.3 * seguindo, mix(1.8, 8.6 - g.position.z, seguindo));
        cadeira.rotation.y = Math.sin(t * 6 + i) * 0.2;
      });
      [b, l].forEach((p) => p.olhar(0.8 * seg(t, 2, 3)));
      b.rosto(t < 2 ? 'normal' : 'surpreso'); l.rosto(t < 2 ? 'normal' : 'medo');
      cam([b.raiz.position.x - 2, 6, 19], [b.raiz.position.x - 3, 3, 4], { fov: 44 });
    } },
  { // 3 o armário guarda uma foto antiga do Vigia
    legenda: 'É o Vigia!', quem: 'luna', leg: [4.4, 9.8],
    sons: [[1.2, 'porta'], [2.6, 'papel'], [4.2, 'brilho']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const es = S.escola(w, { corredor: true }); const ps = elenco(w, 'luna', 'blokito'); const foto = papel(2.4, 2.6, (c, W, H) => desenho.foto(c, W, H), { brilho: 0.35 }); w.grupo.add(foto); return { w, es, ps, foto }; },
    animar(t, { es, ps, foto }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      const arm = es.armarios[2]; arm.dob.rotation.y = -arm.lado * 1.6 * seg(t, 1.1, 1.6);
      pos(l, -2.5, 4.5, -Math.PI / 2 + 0.3); pos(b, 1.2, 3.2, -Math.PI / 2 - 0.4);
      const tira = seg(t, 2.2, 3.4);
      l.bracos.forEach((br) => (br.rotation.x = -1.5 * tira));
      foto.position.set(mix(-5, -1.2, tira), mix(3.4, 4.9, tira), mix(4, 5.6, tira)); foto.rotation.set(0, mix(Math.PI / 2, 0.3, tira), 0);
      foto.scale.setScalar(t > 3.6 ? 1 + seg(t, 3.6, 4.4) * 0.15 : 1);
      l.rosto(t < 3.4 ? 'firme' : 'surpreso'); b.rosto(t < 3.4 ? 'normal' : 'surpreso');
      cam(camMix([6, 6, 16], [2, 5.4, 11], seg(t, 2.5, 5)), camMix([-3, 4, 4], [-1.2, 4.8, 5.6], seg(t, 2.5, 5)), { fov: 42 });
    } },
  { // 4 ★ todos os armários abrem: chuva de papel
    legenda: 'Ai!', quem: 'blokito', leg: [2.6, 6.5], reels: [1.2, 6.2],
    sons: [[1.2, 'porta'], [1.5, 'porta'], [1.8, 'porta'], [2.1, 'porta'], [2.3, 'vento'], [2.6, 'susto']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const es = S.escola(w, { corredor: true }); const ps = elenco(w, 'blokito', 'luna'); const papeis = FX.particulas(w.grupo, 70, { cores: [0xffffff, 0xfff2b0, 0xbfe8ff, 0xffc6e0], tam: 0.7, forma: 'papel', aditivo: false, caixa: [9, 0.5, 30], centro: [0, 3, 0], seed: 11 }); return { w, es, ps, papeis }; },
    animar(t, { es, ps, papeis }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      es.armarios.forEach((a, i) => (a.dob.rotation.y = -a.lado * 1.7 * mola(lin(t, 1.1 + (i % 6) * 0.15, 1.6 + (i % 6) * 0.15))));
      papeis.forEach((p) => { const k = clamp((t - 1.6 - p.fase * 0.1) / 4); p.m.visible = t > 1.6; p.m.position.set(p.base.x * (0.5 + k), 3 + pulo(k, 0, 1, 7) + Math.sin(t * 3 + p.fase) * 0.4, p.base.z); p.m.rotation.set(t * p.giro.x, t * p.giro.y, t * p.giro.z); });
      pos(b, -1.4, 3, 0); pos(l, 1.4, 3.4, 0);
      if (t > 2.4) { b.bracosCima(1); b.bracos[0].rotation.z = -2.9; b.bracos[1].rotation.z = 2.9; b.agachar(0.5); l.abracar(1); l.tremer(t); b.tremer(t + 1, 0.5); }
      b.rosto(t < 1.2 ? 'normal' : t < 2.4 ? 'surpreso' : 'medo'); l.rosto(t < 2.4 ? 'surpreso' : 'medo');
      cam([0, 5, 16], [0, 4, 0], { fov: 46, tremor: t > 1.2 && t < 2.4 ? 0.12 : 0, t });
    } },
  { // 5 surfando numa carteira com rodinhas
    legenda: 'Segura firme!', quem: 'luna', leg: [1, 6],
    sons: [[0.4, 'rolando'], [3, 'whoosh'], [6, 'whoosh'], [8.4, 'risada']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); S.escola(w, { corredor: true }); const ps = elenco(w, 'luna', 'blokito'); const mesa = new THREE.Group(); const tampo = bloco(4, 0.4, 2.4, 0xd9a35a); tampo.position.y = 1.3; mesa.add(tampo); [[-1.6, -0.9], [1.6, -0.9], [-1.6, 0.9], [1.6, 0.9]].forEach(([x, z]) => { const r = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), plastico(0x222222)); r.position.set(x, 0.35, z); mesa.add(r); const p = bloco(0.2, 0.8, 0.2, 0x555566); p.position.set(x, 0.8, z); mesa.add(p); }); w.grupo.add(mesa); return { w, ps, mesa }; },
    animar(t, { ps, mesa }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      const z = mix(14, -40, t / 10);
      mesa.position.set(Math.sin(t * 2) * 1.2, 0, z); mesa.rotation.y = Math.PI / 2 + Math.sin(t * 2) * 0.15;
      pos(l, mesa.position.x - 0.8, z, Math.PI, 1.5); pos(b, mesa.position.x + 0.9, z + 0.6, Math.PI, 1.5);
      [l, b].forEach((p, i) => { p.bracos[0].rotation.z = -1.4 + Math.sin(t * 6 + i) * 0.3; p.bracos[1].rotation.z = 1.4; p.bracos[1].rotation.x = 0; p.agachar(0.3); p.corpo.rotation.z = Math.sin(t * 2 + i) * 0.2; });
      l.rosto('feliz'); b.rosto(t < 4 ? 'medo' : 'feliz');
      cam([0, 5, z + 12], [0, 3, z - 2], { fov: 48 });
    } },
  { // 6 ★ atrás da foto: o desenho de um farol
    legenda: 'Ele morava no farol', quem: 'luna', leg: [4, 9.8], reels: [2.4, 7.4],
    sons: [[1.6, 'papel'], [2.8, 'brilho'], [4, 'misterio']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: false }); S.escola(w, { corredor: true }); const ps = elenco(w, 'luna', 'blokito');
      const frente = papel(2.6, 2.8, (c, W, H) => desenho.foto(c, W, H), { brilho: 0.4 }); const verso = papel(2.6, 2.8, (c, W, H) => desenho.farol(c, W, H), { brilho: 0.4 }); verso.rotation.y = Math.PI; verso.position.z = -0.03;
      const foto = new THREE.Group(); foto.add(frente, verso); w.grupo.add(foto); return { w, ps, foto };
    },
    animar(t, { ps, foto }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      pos(l, -1.6, 2, 0.15); pos(b, 1.8, 2.4, -0.2);
      l.bracos.forEach((br) => (br.rotation.x = -1.5));
      foto.position.set(-0.3, 4.6, 4.2); foto.rotation.y = Math.PI * mola(lin(t, 1.6, 2.6));
      b.olhar(0, 0.2);
      l.rosto(t < 2.6 ? 'normal' : 'surpreso'); b.rosto(t < 2.6 ? 'normal' : t < 6 ? 'surpreso' : 'triste');
      cam(camMix([0, 5.4, 14], [-0.2, 5, 9.5], seg(t, 1, 5)), [-0.2, 4.4, 3.6], { fov: 40 });
    } },
] };

// ---------------- EP. 10 — O poço dos ecos ----------------
function caixinha() {
  const g = new THREE.Group();
  const caixa = bloco(1.4, 0.8, 1, 0xc9a23a); caixa.position.y = 0.4; g.add(caixa);
  const piv = new THREE.Group(); piv.position.set(0, 0.8, -0.5); g.add(piv);
  const tampa = bloco(1.45, 0.18, 1.05, 0xb08a2a); tampa.position.set(0, 0.09, 0.5); piv.add(tampa);
  const manivela = bloco(0.5, 0.1, 0.1, 0x888899); manivela.position.set(0.85, 0.45, 0); g.add(manivela);
  const estrela = brilho(0xfff2b0, 1.6, 0); estrela.position.y = 1.2; g.add(estrela);
  g.abrir = (k) => { piv.rotation.x = -1.6 * k; estrela.material.opacity = 0.9 * k; };
  g.manivela = manivela; return g;
}
EP[10] = { titulo: 'O poço dos ecos', cenas: [
  { // 1 ★ o Blokito grita no poço e anéis de som voltam
    legenda: 'O poço respondeu!', quem: 'blokito', leg: [3.4, 9.6], reels: [1, 6],
    sons: [[1.0, 'grito'], [2.2, 'eco'], [2.9, 'eco'], [3.6, 'eco'], [4, 'susto']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); S.poco(w, 0, 0); const ps = elenco(w, 'blokito', 'luna'); const aneis = [0xff5a7a, 0xffc21f, 0x2fd18a, 0x3a8ad9, 0x9b46ea].map((c) => FX.anel(w.grupo, c)); return { w, ps, aneis }; },
    animar(t, { ps, aneis }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, 0, 3.6, Math.PI); b.corpo.rotation.x = 0.4 * seg(t, 0.6, 1); b.pescoco.rotation.x = 0.3;
      aneis.forEach((a, i) => { const k = clamp((t - 2 - i * 0.4) / 2.2); a.visible = k > 0 && k < 1; a.position.set(0, 2 + k * 10, 0); a.rotation.x = Math.PI / 2; a.scale.setScalar(1 + k * 4); a.material.opacity = 1 - k; });
      if (t > 4) { b.raiz.position.z = 3.6 + seg(t, 4, 4.4) * 2; b.corpo.rotation.x = -0.2; b.raiz.position.y = pulo(t, 4, 0.5, 1); }
      pos(l, -4.5, 4.5, 0.6);
      b.rosto(t < 2 ? 'firme' : 'surpreso'); l.rosto(t < 2 ? 'normal' : 'feliz');
      cam([12, 6, 8], [0, 4.2, 1.6], { fov: 44 });
    } },
  { // 2 Luna desce a mochila na corda
    legenda: 'O que tem lá?', quem: 'luna', leg: [3, 9.6],
    sons: [[1.2, 'corda'], [4, 'corda']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); S.poco(w, 0, 0); const ps = elenco(w, 'luna', 'blokito'); const corda = bloco(0.12, 1, 0.12, 0xd9c48a, false); w.grupo.add(corda); const moch = bloco(1.4, 1.5, 0.6, 0x15b3a8); w.grupo.add(moch); return { w, ps, corda, moch }; },
    animar(t, { ps, corda, moch }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      pos(l, 0, 3.4, Math.PI); pos(b, -3.4, 3, Math.PI * 0.8);
      l.bracos.forEach((br) => (br.rotation.x = -1.3 + Math.sin(t * 4) * 0.1));
      l.extras.mochila.visible = false;
      const desce = seg(t, 1, 8); const y = mix(5.2, -2, desce);
      corda.scale.y = 6 - y; corda.position.set(0, (6 + y) / 2, 0.4); moch.position.set(0, y, 0.4);
      b.olhar(0, 0.3); l.rosto('firme'); b.rosto('surpreso');
      cam(camMix([11, 7, 8], [9, 8.5, 6], seg(t, 0, 10)), [0, 2.6, 1], { fov: 44 });
    } },
  { // 3 sobe uma caixinha de música
    legenda: 'Uma caixinha', quem: 'luna', leg: [4.2, 9.6],
    sons: [[1, 'corda'], [3.8, 'brilho'], [5, 'caixinha']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); S.poco(w, 0, 0); const ps = elenco(w, 'luna', 'blokito'); const cx = caixinha(); w.grupo.add(cx); return { w, ps, cx }; },
    animar(t, { ps, cx }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      pos(l, -1.8, -4, 0.15); pos(b, 1.8, -4, -0.15);
      const sobe = seg(t, 0.6, 3.6);
      cx.position.set(0, mix(-2, 3.4, sobe), mix(0, -2.6, seg(t, 3.6, 4.4))); cx.rotation.y = t * 0.8; cx.abrir(0);
      if (t > 4.4) { cx.position.y = 3.6 + Math.sin(t * 2) * 0.05; l.bracos.forEach((br) => (br.rotation.x = -1.3)); }
      l.rosto(t < 3.6 ? 'firme' : 'surpreso'); b.rosto(t < 3.6 ? 'surpreso' : 'feliz');
      cam(camMix([0, 5.4, 13], [0, 5, 9], seg(t, 2, 6)), [0, 3.6, -2.4], { fov: 42 });
    } },
  { // 4 ★ a corda puxa o Blokito e a Luna segura as pernas dele
    legenda: 'Me puxa!', quem: 'blokito', leg: [1.8, 9.6], reels: [1, 6],
    sons: [[1, 'corda'], [1.2, 'susto'], [2, 'whoosh'], [4, 'grito']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); S.poco(w, 0, 0); const ps = elenco(w, 'blokito', 'luna'); const corda = bloco(0.14, 1, 0.14, 0xd9c48a, false); w.grupo.add(corda); return { w, ps, corda }; },
    animar(t, { ps, corda }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      const puxao = seg(t, 1, 1.8), balanco = Math.sin(t * 6) * 0.3 * (t > 1.8);
      // Blokito vai de cara para o poço, deitado, os braços na corda
      pos(b, 0, mix(4, 2.2, puxao) + balanco, Math.PI, mix(0, 2.6, puxao));
      b.corpo.rotation.x = 1.3 * puxao; b.bracos.forEach((br) => (br.rotation.x = mix(-1.4, -2.9, puxao))); b.pernasVoando(t, 0.5 * puxao);
      // Luna agarra as pernas e faz força para trás
      pos(l, 0, mix(7, 5.6, puxao) + balanco, Math.PI, 0); l.corpo.rotation.x = -0.4 * puxao; l.abracar(puxao); l.tremer(t, 0.5 * puxao);
      corda.scale.y = 7; corda.position.set(0, -1, 0.4 + balanco * 0.3); corda.rotation.x = -0.2;
      b.rosto(t < 1 ? 'normal' : 'medo'); l.rosto(t < 1 ? 'normal' : 'firme');
      cam([9, 6, 12], [0, 2.8, 2.8], { fov: 42, tremor: t > 1 && t < 2 ? 0.12 : 0, t });
    } },
  { // 5 caem para trás e sai a quarta chave
    legenda: 'Quarta chave!', quem: 'luna', leg: [3.6, 9.6],
    sons: [[1.6, 'queda'], [2.4, 'pop'], [3, 'brilho'], [3.6, 'vitoria']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); S.poco(w, 0, 0); const ps = elenco(w, 'blokito', 'luna'); const chave = C.chave(w.grupo, 0, 2, 0); return { w, ps, chave }; },
    animar(t, { ps, chave }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      const cai = seg(t, 1.2, 1.8);
      pos(b, -0.6, mix(4, 6.4, cai), Math.PI, 0); pos(l, 0.6, mix(5.4, 8, cai), Math.PI, 0);
      [b, l].forEach((p) => { p.corpo.rotation.x = -1.4 * cai; p.corpo.position.y += 1 * cai; p.pernas.forEach((pe) => (pe.rotation.x = -0.8 * cai)); });
      if (t > 3.2) [b, l].forEach((p, i) => { p.corpo.rotation.x = -1.4 * (1 - seg(t, 3.2, 3.8)); p.corpo.position.y = 0; if (t > 3.8) { p.bracosCima(1, Math.sin(t * 10 + i) * 0.3); p.raiz.position.y = pulo((t - 3.8 + i * 0.2) % 0.7, 0, 0.6, 1); } });
      const voa = lin(t, 2.2, 3.4);
      chave.position.set(mix(0, 0.4, voa), 2 + pulo(voa, 0, 1, 6) + (voa >= 1 ? 3 + Math.sin(t * 2.5) * 0.3 : 0), mix(0, 3.4, voa)); chave.rotation.y = t * 5; chave.visible = t > 2.2;
      b.rosto(t < 3.4 ? 'surpreso' : 'feliz'); l.rosto(t < 3.4 ? 'surpreso' : 'feliz');
      cam([13, 5.5, 8], [0, 2.8, 4.2], { fov: 44 });
    } },
  { // 6 ★ a caixinha toca e o Vigia, longe, vira a cabeça
    legenda: 'Ele conhece a música', quem: 'blokito', leg: [4.2, 9.8], reels: [2.4, 7.4],
    sons: [[0.8, 'caixinha'], [4, 'misterio']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 2 }); const ps = elenco(w, 'blokito', 'luna', 'vigia'); const cx = caixinha(); cx.position.set(0, 0, 6.2); cx.scale.setScalar(1.6); w.grupo.add(cx); const notas = FX.particulas(w.grupo, 14, { cores: [0xffd76a, 0xff9ad5, 0x9fe8ff], tam: 0.3, caixa: [2, 4, 1], centro: [0, 4, 6.2], seed: 7 }); pos(ps.vigia, 0, -30, -Math.PI / 2); return { w, ps, cx, notas }; },
    animar(t, { ps, cx, notas }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(false);
      cx.abrir(seg(t, 0.6, 1.4)); cx.manivela.rotation.x = t * 3;
      notas.forEach((p) => { const k = ((t * 0.3 * p.vel + p.fase * 0.1) % 1); p.m.position.set(p.base.x + Math.sin(t * 2 + p.fase), 3 + k * 6, p.base.z); p.m.material.opacity = (1 - k) * (t > 1); });
      pos(b, -2.4, 3.4, 0.35); pos(l, 2.4, 3.4, -0.35); b.agachar(0.4); l.agachar(0.4);
      // longe, o Vigia vira a cabeça para a música
      g.raiz.rotation.y = mix(-Math.PI / 2, -0.4, seg(t, 4, 5.4)); g.rosto(t < 5.4 ? 'normal' : 'surpreso');
      b.rosto(t < 4 ? 'feliz' : 'surpreso'); l.rosto('feliz');
      const muda = seg(t, 3.6, 5.6);
      cam(camMix([0, 5, 17], [-1, 8.5, 15], muda), camMix([0, 3.4, 4], [0, 5, -30], muda), { fov: mix(42, 20, muda) });
    } },
] };

// ---------------- EP. 11 — A noite sem lanterna ----------------
EP[11] = { titulo: 'A noite sem lanterna', cenas: [
  { // 1 ★ a lanterna pisca e apaga: só os olhos aparecem
    legenda: 'Minha lanterna!', quem: 'blokito', leg: [2.6, 9.6], reels: [0.8, 5.8],
    sons: [[0.6, 'clique'], [1.2, 'clique'], [1.8, 'clique'], [2.4, 'apagou'], [3, 'susto']],
    montar() { const w = M.novaCena({ fog: [0x101a40, 20, 90] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'blokito', 'luna'); const ob = FX.olhos(w.grupo, 0, 0, 0, 0.8), ol = FX.olhos(w.grupo, 0, 0, 0, 0.8); return { w, ps, ob, ol }; },
    animar(t, { ps, ob, ol }) {
      const { blokito: b, luna: l } = ps; base(ps, t);
      const pisca = t < 2.4 ? (Math.sin(t * 40) > (t - 0.5) * 0.6 ? 1 : 0.1) : 0;
      b.lanterna(t < 2.4, pisca);
      pos(b, -1.2, 3, 0.2); pos(l, 1.4, 3, -0.2);
      if (t < 2.4) { b.bracos[1].rotation.x = -1.35 + Math.sin(t * 30) * 0.15; }
      if (t > 3) { b.tremer(t, 0.5); l.tremer(t + 2, 0.5); }
      b.rosto(t < 2.4 ? 'surpreso' : 'medo'); l.rosto(t < 2.4 ? 'normal' : 'medo');
      // no escuro só os olhos brilham
      [[ob, b], [ol, l]].forEach(([o, p]) => { const v = new THREE.Vector3(); p.cabeca.getWorldPosition(v); o.position.set(v.x, v.y + 0.1, v.z + 0.85); o.visible = t > 2.4; o.piscar(t + (p === l ? 1.3 : 0)); });
      cam([0, 5, 14], [0, 4, 0], { fov: 40 });
      return { escuro: 0.72 * seg(t, 2.3, 2.6) };
    } },
  { // 2 Luna sacode um pote: saem vaga-lumes
    legenda: 'Ideia!', quem: 'luna', leg: [1.4, 6],
    sons: [[1.2, 'ideia'], [2.4, 'chacoalha'], [3.6, 'brilho'], [4.2, 'brilho']],
    montar() { const w = M.novaCena({ fog: [0x101a40, 20, 90] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'luna', 'blokito'); const pote = bloco(0.9, 1.2, 0.9, new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45 }), false); w.grupo.add(pote); const vg = FX.particulas(w.grupo, 30, { cor: 0xdfff6a, tam: 0.22, caixa: [0.5, 0.5, 0.5], centro: [0, 0, 0], seed: 15 }); return { w, ps, pote, vg }; },
    animar(t, { ps, pote, vg }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      pos(l, 0.8, 3, -0.2); pos(b, -2.2, 3.4, 0.3);
      l.bracos.forEach((br) => (br.rotation.x = -1.5 + (t > 2.2 && t < 3.4 ? Math.sin(t * 30) * 0.3 : 0)));
      const mao = new THREE.Vector3(); l.mao[0].getWorldPosition(mao);
      pote.position.set(mao.x + 0.5, mao.y + 0.3, mao.z + 0.6);
      vg.forEach((p) => { const k = clamp((t - 3.4 - p.fase * 0.05) / 3); p.m.position.set(pote.position.x + (p.giro.x - 2) * k * 2 + Math.sin(t * 3 + p.fase) * 0.3 * k, pote.position.y + k * 4 + Math.cos(t * 2 + p.fase) * 0.3, pote.position.z + (p.giro.z - 2) * k); p.m.visible = t > 3.4 || p.fase < 3; p.m.material.opacity = 0.6 + Math.sin(t * 8 + p.fase) * 0.4; });
      l.rosto(t < 1.2 ? 'normal' : 'feliz'); b.rosto(t < 3.4 ? 'triste' : 'surpreso');
      if (t > 1.2 && t < 2) l.bracos[1].rotation.x = -2.9;
      cam([0, 4.6, 12], [0, 4, 0], { fov: 40 });
      return { escuro: mix(0.55, 0.2, seg(t, 3.4, 6)) };
    } },
  { // 3 os vaga-lumes formam um caminho
    legenda: 'Sigam os vagalumes', quem: 'luna', leg: [2.6, 9.6],
    sons: [[1, 'brilho'], [2.5, 'passos'], [5, 'brilho']],
    montar() { const w = M.novaCena({ fog: [0x101a40, 20, 90] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'luna', 'blokito'); const vg = FX.particulas(w.grupo, 40, { cor: 0xdfff6a, tam: 0.25, caixa: [8, 4, 8], centro: [0, 3, 2], seed: 16 }); return { w, ps, vg }; },
    animar(t, { ps, vg }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      vg.forEach((p, i) => { const alvoZ = 4 - i * 1.1, alvoX = Math.sin(i * 0.5) * 2; const k = seg(t, 0.4 + i * 0.03, 2.2 + i * 0.03); p.m.position.set(mix(p.base.x, alvoX, k), mix(p.base.y, 0.6 + Math.sin(t * 3 + i) * 0.2, k), mix(p.base.z, alvoZ, k)); p.m.material.opacity = 0.6 + Math.sin(t * 7 + i) * 0.4; });
      anda(l, t, 2.4, 10, [0.8, -10], [0.4, 2.4], { passo: 8 }); anda(b, t, 2.8, 10, [-1, -12], [-1.6, 1], { passo: 8 });
      l.rosto('feliz'); b.rosto(t < 4 ? 'normal' : 'feliz');
      cam([2.5, 4.6, 12], [0, 2.4, mix(-6, 0, seg(t, 2, 10))], { fov: 44 });
      return { escuro: 0.12 };
    } },
  { // 4 ★ muitos olhos redondos aparecem em volta
    legenda: 'Estamos cercados!', quem: 'blokito', leg: [3.4, 9.6], reels: [1.4, 6.4],
    sons: [[1.2, 'misterio'], [2.2, 'pop'], [2.6, 'pop'], [3, 'pop'], [3.3, 'susto']],
    montar() { const w = M.novaCena({ fog: [0x101a40, 20, 90] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'blokito', 'luna'); const olhos = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; olhos.push(FX.olhos(w.grupo, Math.cos(a) * (7 + (i % 3)), 0.9 + (i % 4) * 0.5, Math.sin(a) * (6 + (i % 2) * 2), 0.7, i % 3 ? 0xdfff9a : 0xffffff)); } return { w, ps, olhos }; },
    animar(t, { ps, olhos }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, -0.8, 0, Math.PI / 2); pos(l, 0.8, 0, -Math.PI / 2); // costas com costas
      olhos.forEach((o, i) => { o.visible = t > 1.8 + i * 0.1; o.piscar(t + i * 0.7); });
      if (t > 3.2) { b.tremer(t); l.tremer(t + 1); b.olhar(Math.sin(t * 3) * 0.6); l.olhar(-Math.sin(t * 3) * 0.6); }
      b.rosto(t < 1.8 ? 'normal' : 'medo'); l.rosto(t < 1.8 ? 'normal' : 'medo');
      const a = mix(-0.45, 0.45, t / 10);
      cam([Math.sin(a) * 11, 6.5, Math.cos(a) * 11], [0, 2.6, 0], { fov: 46 });
      return { escuro: 0.32 };
    } },
  { // 5 os olhos eram gatinhos!
    legenda: 'São gatinhos!', quem: 'luna', leg: [2.2, 9],
    sons: [[1, 'miau'], [1.6, 'miau'], [2.2, 'risada'], [3, 'boing'], [5, 'miau']],
    montar() { const w = M.novaCena({ fog: [0x1c2a5c, 25, 100], ambiente: 1.3 }); S.floresta(w, { cogumelos: 6 }); const ps = elenco(w, 'blokito', 'luna'); const gatos = [0xff9a3a, 0xf2f2f2, 0x5a5a66, 0xffd27a, 0xd9a3ff, 0xff9a3a].map((c) => { const g = gatinho(c); w.grupo.add(g); return g; }); return { w, ps, gatos }; },
    animar(t, { ps, gatos }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, -1.6, 2, 0.3); pos(l, 1.8, 2.2, -0.3);
      gatos.forEach((g, i) => {
        const a = (i / gatos.length) * Math.PI * 2, r = mix(7, 2.6, seg(t, 0.8 + i * 0.2, 2 + i * 0.2));
        g.position.set(Math.cos(a + t * 0.6) * r, pulo((t + i * 0.27) % 0.8, 0, 0.6, 1.4), Math.sin(a + t * 0.6) * r + 2);
        g.rotation.y = -(a + t * 0.6) + Math.PI; g.rabo.rotation.y = Math.sin(t * 8 + i) * 0.5;
      });
      if (t > 2) { b.sentar(seg(t, 2, 2.5)); b.bracosCima(0.5, Math.sin(t * 8) * 0.3); l.dancar(t, 0.6); }
      b.rosto(t < 1.6 ? 'medo' : 'feliz'); l.rosto(t < 1.6 ? 'surpreso' : 'feliz');
      cam([0, 6, 14], [0, 2, 1.5], { fov: 42 });
    } },
  { // 6 ★ o Vigia oferece a lanterna dele ao Blokito
    legenda: 'Ele quer ajudar', quem: 'luna', leg: [4.4, 9.8], reels: [3, 8],
    sons: [[1.2, 'passos'], [3.2, 'brilho'], [5.4, 'magico']],
    montar() { const w = M.novaCena({ fog: [0x1c2a5c, 25, 100] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'vigia', 'blokito', 'luna'); return { w, ps }; },
    animar(t, { ps }) {
      const { vigia: g, blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(g, mix(9, 3, seg(t, 0.8, 3)), 0, -Math.PI / 2); if (t > 0.8 && t < 3) g.andar(t * 5, 0.8);
      g.bracos[0].rotation.x = mix(-0.4, -1.6, seg(t, 3, 4)); g.rosto(t < 4.4 ? 'normal' : 'feliz');
      pos(b, -1, 0.4, Math.PI / 2); pos(l, -3.6, -1.2, Math.PI / 2 - 0.2);
      if (t > 4.6) { b.bracos[0].rotation.x = -1.5 * seg(t, 4.6, 5.2); }
      b.rosto(t < 3 ? 'medo' : t < 5.2 ? 'surpreso' : 'feliz'); l.rosto(t < 4 ? 'surpreso' : 'feliz');
      cam(camMix([0.5, 5, 15], [0.8, 4.6, 11], seg(t, 2, 8)), [0.5, 3.8, 0], { fov: 42 });
    } },
] };

// ---------------- EP. 12 — A escada do farol ----------------
EP[12] = { titulo: 'A escada do farol', cenas: [
  { // 1 ★ a porta do farol com quatro fechaduras brilha
    legenda: 'Quatro fechaduras', quem: 'blokito', leg: [3.4, 9.6], reels: [1, 6],
    sons: [[0.6, 'vento'], [2, 'brilho'], [2.6, 'brilho'], [3.2, 'misterio']],
    montar() { const w = M.novaCena(NOITE_CLARA); const fa = S.farol(w); const ps = elenco(w, 'blokito', 'luna'); return { w, fa, ps }; },
    animar(t, { fa, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      fa.fechaduras.forEach((f, i) => (f.material.emissiveIntensity = (t > 1.8 + i * 0.25 ? 1.5 : 0) * (0.7 + Math.sin(t * 5 + i) * 0.3)));
      anda(b, t, 0, 2.6, [-5, 10], [-3.4, -9.6]); anda(l, t, 0.3, 2.9, [5, 10.6], [3.4, -9.4]);
      if (t > 2.6) b.raiz.rotation.y = angulo(-3.4, -9.6, 0, -13.4); if (t > 2.9) l.raiz.rotation.y = angulo(3.4, -9.4, 0, -13.4);
      b.rosto(t < 2.6 ? 'firme' : 'surpreso'); l.rosto(t < 2.6 ? 'firme' : 'surpreso');
      cam(camMix([0, 30, 30], [0, 5, -0.5], seg(t, 0, 4)), camMix([0, 20, -18], [0, 3, -13], seg(t, 0, 4)), { fov: 44 });
    } },
  { // 2 as chaves entram uma por uma e acendem
    legenda: '1, 2, 3, 4!', quem: 'blokito', leg: [1.4, 7.4],
    sons: [[1.4, 'clique'], [2.8, 'clique'], [4.2, 'clique'], [5.6, 'clique'], [6.2, 'vitoria']],
    montar() { const w = M.novaCena(NOITE_CLARA); const fa = S.farol(w); const ps = elenco(w, 'blokito', 'luna'); const chaves = [0, 1, 2, 3].map(() => C.chave(w.grupo, 0, 0, 0)); return { w, fa, ps, chaves }; },
    animar(t, { fa, ps, chaves }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, -0.6, -11.6, Math.PI); pos(l, -3.2, -10.6, angulo(-3.2, -10.6, 0, -13.4));
      chaves.forEach((c, i) => { const t0 = 1.0 + i * 1.4, entra = seg(t, t0, t0 + 0.4); const alvo = fa.fechaduras[i].getWorldPosition(new THREE.Vector3()); c.position.set(alvo.x, alvo.y + 0.2, mix(alvo.z + 1.6, alvo.z + 0.5, entra)); c.rotation.set(0, 0, Math.PI / 2 * entra); c.visible = t > t0 - 0.3; c.scale.setScalar(0.55); fa.fechaduras[i].material.emissiveIntensity = t > t0 + 0.4 ? 2.4 : 0.4; });
      b.bracos[0].rotation.x = -1.6 + Math.sin(t * 4.5) * 0.15;
      if (t > 6.2) { b.bracosCima(1, Math.sin(t * 12) * 0.2); l.bracosCima(1, Math.sin(t * 12 + 1) * 0.2); }
      b.rosto(t < 6.2 ? 'firme' : 'feliz'); l.rosto(t < 6.2 ? 'surpreso' : 'feliz');
      cam([7.5, 4.4, -6.5], [-0.6, 2.9, -12.6], { fov: 42 });
    } },
  { // 3 aparece uma escada em espiral
    legenda: 'Lá em cima!', quem: 'luna', leg: [4, 9.6],
    sons: [[1, 'porta'], [2, 'pop'], [3, 'pop'], [4, 'pop'], [5, 'magico']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: [0x1a1a30, 30, 100] });
      const parede = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 60, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9d4c8, side: THREE.BackSide })); parede.position.y = 30; w.grupo.add(parede);
      const piso = bloco(20, 1, 20, 0x8a7a6a); piso.position.y = -0.5; w.grupo.add(piso);
      const degraus = []; for (let i = 0; i < 40; i++) { const a = i * 0.42; const d = bloco(4, 0.6, 2, [0xd8262b, 0xf2f2f2][i % 2]); d.position.set(Math.cos(a) * 5, 0.5 + i * 0.9, Math.sin(a) * 5); d.rotation.y = -a; w.grupo.add(d); degraus.push(d); }
      const luz = new THREE.PointLight(0xfff0c0, 40, 60, 1.2); luz.position.set(0, 20, 0); w.grupo.add(luz);
      const ps = elenco(w, 'luna', 'blokito'); return { w, degraus, ps };
    },
    animar(t, { degraus, ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      degraus.forEach((d, i) => { const k = mola(lin(t, 1.2 + i * 0.08, 1.6 + i * 0.08)); d.scale.set(k, k, k); d.visible = k > 0.01; });
      pos(l, 1, -1.6, 0); pos(b, -1.2, -1.4, 0);
      if (t > 4) { l.apontar(1, 1); l.bracos[1].rotation.x = -2.6; } l.olhar(0, -0.6 * seg(t, 1.2, 2.4)); b.olhar(0, -0.6 * seg(t, 1.4, 2.6));
      l.rosto(t < 4 ? 'surpreso' : 'firme'); b.rosto('surpreso');
      cam(camMix([0, 4, 2.8], [0, 2.8, 2.4], seg(t, 0, 3)), camMix([0, 3.8, -1.5], [0, 26, -0.5], seg(t, 3, 9)), { fov: 62 });
    } },
  { // 4 ★ os degraus viram um escorregador
    legenda: 'A escada sumiu!', quem: 'luna', leg: [2, 9.6], reels: [1, 6],
    sons: [[1.2, 'clique'], [1.4, 'susto'], [1.8, 'whoosh'], [3.6, 'whoosh'], [6, 'queda']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: [0x1a1a30, 30, 100] });
      const parede = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 60, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9d4c8, side: THREE.BackSide })); parede.position.y = 30; w.grupo.add(parede);
      const piso = bloco(20, 1, 20, 0x8a7a6a); piso.position.y = -0.5; w.grupo.add(piso);
      const degraus = []; for (let i = 0; i < 40; i++) { const a = i * 0.42; const d = bloco(4, 0.6, 2, [0xd8262b, 0xf2f2f2][i % 2]); d.position.set(Math.cos(a) * 5, 0.5 + i * 0.9, Math.sin(a) * 5); d.rotation.y = -a; w.grupo.add(d); degraus.push(d); }
      const luz = new THREE.PointLight(0xfff0c0, 40, 60, 1.2); luz.position.set(0, 20, 0); w.grupo.add(luz);
      const ps = elenco(w, 'luna', 'blokito'); return { w, degraus, ps };
    },
    animar(t, { degraus, ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      const achata = seg(t, 1.2, 1.8);
      degraus.forEach((d) => (d.rotation.z = 0.45 * achata));
      const caminho = (i) => { const a = i * 0.42; return [Math.cos(a) * 5, 1.1 + i * 0.9, Math.sin(a) * 5, a]; };
      [[l, 20], [b, 18]].forEach(([p, i0], k) => {
        const i = t < 1.8 ? i0 : Math.max(0, i0 - (t - 1.8) * 4.5);
        const [x, y, z, a] = caminho(i);
        pos(p, x, z, -a - Math.PI / 2, y);
        if (t > 1.8 && i > 0) { p.corpo.rotation.x = -0.6; p.bracosCima(1, Math.sin(t * 12 + k) * 0.3); p.pernas.forEach((pe) => (pe.rotation.x = -1.2)); }
        if (i <= 0) p.sentar(1);
      });
      l.rosto(t < 1.4 ? 'firme' : t < 6 ? 'medo' : 'surpreso'); b.rosto(t < 1.4 ? 'normal' : 'medo');
      const alvo = l.raiz.position;
      cam([0, alvo.y + 3.5, 0], [alvo.x, alvo.y + 1.6, alvo.z], { fov: 62, tremor: t > 1.2 && t < 1.8 ? 0.12 : 0, t });
    } },
  { // 5 o Vigia estica o cachecol como corda
    legenda: 'Segurem no cachecol!', quem: 'vigia', leg: [1.2, 6.5],
    sons: [[1, 'whoosh'], [2.4, 'corda'], [5, 'esforco'], [8.4, 'vitoria']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: [0x1a1a30, 30, 100] });
      const parede = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 60, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9d4c8, side: THREE.BackSide })); parede.position.y = 30; w.grupo.add(parede);
      const topo = bloco(8, 1, 8, 0x555566); topo.position.set(0, 18.5, -4); w.grupo.add(topo);
      const ps = elenco(w, 'vigia', 'luna', 'blokito');
      const fita = new THREE.Group(); w.grupo.add(fita); for (let i = 0; i < 20; i++) { const b = bloco(0.7, 0.9, 0.16, i % 2 ? 0x1fa64a : 0x22b852); b.position.y = -i * 0.9; fita.add(b); }
      const luz = new THREE.PointLight(0xfff0c0, 40, 60, 1.2); luz.position.set(0, 16, 4); w.grupo.add(luz);
      return { w, ps, fita };
    },
    animar(t, { ps, fita }) {
      const { vigia: g, luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      pos(g, 0, -2, 0, 19); g.corpo.rotation.x = 0.5; g.bracos.forEach((br) => (br.rotation.x = -2.2)); g.rosto(t < 8 ? 'normal' : 'feliz');
      const desce = seg(t, 0.6, 2.2); fita.position.set(0, 19.5, -0.4 + desce * 0.6); fita.scale.y = desce; fita.rotation.z = Math.sin(t * 1.5) * 0.05;
      const sobe = seg(t, 2.6, 9);
      pos(l, 0.4, 0.4, Math.PI, mix(0, 13.6, sobe)); pos(b, -0.4, 0.5, Math.PI, mix(-2, 10.6, sobe));
      [l, b].forEach((p, i) => { if (t > 2.6) p.escalar(t + i, 1); });
      l.rosto(t < 8 ? 'firme' : 'feliz'); b.rosto(t < 3 ? 'medo' : t < 8 ? 'firme' : 'feliz');
      cam([7.5, mix(7, 15, sobe), 5], [0, mix(7, 15, sobe), -0.5], { fov: 52 });
    } },
  { // 6 ★ a grande lâmpada do farol está quebrada
    legenda: 'Está quebrado...', quem: 'luna', leg: [4.2, 9.8], reels: [2.6, 7.6],
    sons: [[1, 'vento'], [3, 'faisca'], [4, 'triste']],
    montar() { const w = M.novaCena(NOITE_CLARA); const ft = S.farolTopo(w); const ps = elenco(w, 'luna', 'blokito', 'vigia'); const rachas = []; for (let i = 0; i < 6; i++) { const r = bloco(0.08, 1.2 + (i % 3) * 0.4, 0.05, 0x111118, false); r.position.set(-1.2 + i * 0.5, 4.6 + Math.sin(i) * 0.6, 1.83); r.rotation.z = 0.6 - i * 0.25; w.grupo.add(r); rachas.push(r); } return { w, ft, ps }; },
    animar(t, { ft, ps }) {
      const { luna: l, blokito: b, vigia: g } = ps; base(ps, t); b.lanterna(t > 1.2);
      ft.casco.material.emissiveIntensity = t > 2.8 && t < 3.4 ? (Math.sin(t * 60) > 0 ? 0.6 : 0) : 0;
      pos(l, -4, 2.6, angulo(-4, 2.6, 0, 0)); pos(b, 4, 2.6, angulo(4, 2.6, 0, 0)); pos(g, -4.6, -2.6, angulo(-4.6, -2.6, 0, 0));
      g.rosto('triste'); g.pescoco.rotation.x = 0.3;
      l.rosto(t < 3.4 ? 'surpreso' : 'triste'); b.rosto(t < 3.4 ? 'surpreso' : 'triste');
      cam(camMix([0, 6, 16], [0, 5, 11], seg(t, 0, 10)), [0, 4.2, 0], { fov: 42 });
    } },
] };

// ---------------- EP. 13 — Consertando a luz ----------------
EP[13] = { titulo: 'Consertando a luz', cenas: [
  { // 1 ★ a tempestade gira em volta do farol
    legenda: 'A tempestade!', quem: 'blokito', leg: [2.6, 9.6], reels: [1, 6],
    sons: [[0.4, 'vento'], [1.8, 'trovao'], [4.6, 'trovao'], [7.6, 'trovao']],
    montar() { const w = M.novaCena({ fog: [0x161a30, 20, 110], lua: 0.6, ambiente: 0.9 }); const fa = S.farol(w, { tempestade: true }); const nv = nuvens(w); const ps = elenco(w, 'blokito', 'luna'); return { w, fa, nv, ps }; },
    animar(t, { fa, nv, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      nv.rotation.y = t * 0.35;
      fa.chuva.forEach((p) => { p.m.scale.set(0.4, 8, 0.4); p.m.position.y = ((p.base.y - t * 40 * p.vel) % 40 + 40) % 40; p.m.position.x = p.base.x - p.m.position.y * 0.3; });
      pos(b, -1.6, 0, 0.3); pos(l, 1.6, 0.4, -0.3);
      [b, l].forEach((p, i) => { p.corpo.rotation.z = Math.sin(t * 2 + i) * 0.12; p.corpo.rotation.x = 0.15; p.bracos.forEach((br) => (br.rotation.z = (i ? 1 : -1) * (0.4 + Math.sin(t * 9) * 0.1))); });
      b.extras.bone.rotation.y = Math.sin(t * 7) * 0.2;
      b.rosto('medo'); l.rosto('firme');
      const raio = [1.8, 4.6, 7.6].some((x) => t > x && t < x + 0.25);
      cam(camMix([4, 6, 18], [2, 8, 22], seg(t, 0, 10)), [0, 12, -10], { fov: 46, tremor: 0.06, t });
      return { flash: raio ? 0.65 : 0 };
    } },
  { // 2 o Vigia mostra o encaixe vazio: falta a luz do coração
    legenda: 'Falta a luz do coração', quem: 'luna', leg: [3.6, 9.8],
    sons: [[1, 'hum'], [3, 'magico']],
    montar() { const w = M.novaCena({ fog: [0x161a30, 20, 110] }); const ft = S.farolTopo(w); const ps = elenco(w, 'vigia', 'luna', 'blokito'); const coracao = brilho(0xff6a8a, 2.4, 0); w.grupo.add(coracao); return { w, ft, ps, coracao }; },
    animar(t, { ft, ps, coracao }) {
      const { vigia: g, luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      pos(g, -3, 3.6, Math.PI * 0.7); pos(l, 2.6, 4.6, -0.9); pos(b, 4.8, 3.4, -0.7);
      if (t < 3) { g.apontar(1, 1); g.bracos[1].rotation.x = -1.4; g.raiz.rotation.y = Math.PI * 0.55; }
      else { g.raiz.rotation.y = mix(Math.PI * 0.55, 0.2, seg(t, 3, 3.6)); g.abracar(1); g.bracos.forEach((br) => (br.rotation.x = -1.8)); }
      coracao.position.set(-3, 5.2, 5); coracao.material.opacity = seg(t, 3.4, 4) * (0.7 + Math.sin(t * 6) * 0.3);
      ft.encaixe.material = ft.encaixe.material; g.rosto(t < 3 ? 'normal' : 'triste');
      l.rosto(t < 3.4 ? 'surpreso' : 'triste'); b.rosto('surpreso');
      cam([0, 6, 15], [0, 4.4, 1], { fov: 42 });
    } },
  { // 3 juntam engrenagens e lentes que brilham
    legenda: 'Juntando as peças', quem: 'blokito', leg: [1.6, 8],
    sons: [[1, 'brilho'], [2.4, 'brilho'], [3.8, 'brilho'], [5.2, 'brilho'], [6.6, 'vitoria']],
    montar() {
      const w = M.novaCena({ fog: [0x161a30, 20, 110] }); S.farolTopo(w); const ps = elenco(w, 'blokito', 'luna');
      const pecas = [0, 1, 2, 3, 4].map((i) => { const g = new THREE.Group(); const m = i % 2 ? new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6fc8ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 })) : bloco(0.9, 0.9, 0.3, new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffa82a, emissiveIntensity: 1.1 })); if (i % 2) m.rotation.x = Math.PI / 2; g.add(m); const b = brilho(i % 2 ? 0x8fd8ff : 0xffd76a, 2.4, 0.8); g.add(b); w.grupo.add(g); return g; });
      return { w, ps, pecas };
    },
    animar(t, { ps, pecas }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      anda(b, t, 0, 9, [-5, 4], [-1, 5.4], { passo: 6 }); anda(l, t, 0.3, 9, [5, 3], [1.2, 5.6], { passo: 6 });
      pecas.forEach((p, i) => { const pega = seg(t, 1 + i * 1.4, 1.8 + i * 1.4); const alvo = (i % 2 ? l : b).mao[i % 2 ? 1 : 0].getWorldPosition(new THREE.Vector3()); p.position.set(mix(-5 + i * 2.4, alvo.x, pega), mix(0.7 + Math.sin(t * 2 + i) * 0.2, alvo.y + 0.6 + i * 0.3, pega), mix(-1 + (i % 2) * 2, alvo.z + 0.4, pega)); p.rotation.y = t * 2 + i; });
      [b, l].forEach((p) => { p.bracos.forEach((br) => (br.rotation.x = Math.min(br.rotation.x, -0.9 * seg(t, 1, 2)))); });
      b.rosto(t < 6.6 ? 'firme' : 'feliz'); l.rosto(t < 6.6 ? 'firme' : 'feliz');
      cam([0, 7, 17], [0, 2.6, 1.6], { fov: 44 });
    } },
  { // 4 ★ um raio e a lente grande rola para a beirada
    legenda: 'Vai cair!', quem: 'luna', leg: [2.4, 9.6], reels: [1, 6],
    sons: [[1.0, 'trovao'], [1.4, 'rolando'], [2.4, 'susto']],
    montar() { const w = M.novaCena({ fog: [0x161a30, 20, 110], lua: 0.6 }); S.farolTopo(w); const ps = elenco(w, 'luna', 'blokito'); const lente = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 24), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6fc8ff, emissiveIntensity: 1, transparent: true, opacity: 0.9 })); lente.rotation.z = Math.PI / 2; w.grupo.add(lente); const b = brilho(0x8fd8ff, 6, 0.6); w.grupo.add(b); return { w, ps, lente, b }; },
    animar(t, { ps, lente, b: bri }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      const rola = seg(t, 1.2, 6.5);
      lente.position.set(mix(0, 6.4, rola), 1.6, 3); lente.rotation.x = -rola * 9; bri.position.copy(lente.position);
      pos(l, -3, 3.6, Math.PI / 2); pos(b, -4.4, 5.2, Math.PI / 2);
      if (t > 2.4) { l.raiz.position.x = mix(-3, 3.4, seg(t, 2.4, 6.2)); l.andar(t * 15, 1, true); l.apontar(1, 1); b.raiz.position.x = mix(-4.4, 1, seg(t, 2.6, 6.4)); b.andar(t * 15, 1, true); }
      l.rosto(t < 2.4 ? 'surpreso' : 'firme'); b.rosto(t < 2.4 ? 'surpreso' : 'medo');
      const raio = t > 1 && t < 1.25;
      cam([1, 6, 16], [2, 2.6, 3], { fov: 44, tremor: raio ? 0.2 : 0.03, t });
      return { flash: raio ? 0.7 : 0 };
    } },
  { // 5 os três fazem uma corrente e puxam a lente de volta
    legenda: 'Juntos!', quem: 'luna', leg: [1.6, 7],
    sons: [[1, 'esforco'], [3, 'esforco'], [5.6, 'vitoria']],
    montar() { const w = M.novaCena({ fog: [0x161a30, 20, 110] }); S.farolTopo(w); const ps = elenco(w, 'vigia', 'blokito', 'luna'); const lente = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 24), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6fc8ff, emissiveIntensity: 1, transparent: true, opacity: 0.9 })); lente.rotation.z = Math.PI / 2; w.grupo.add(lente); return { w, ps, lente }; },
    animar(t, { ps, lente }) {
      const { vigia: g, blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      const puxa = seg(t, 1.6, 5.6), tremor = t < 5.6 ? Math.sin(t * 20) * 0.05 : 0;
      const x0 = mix(6.6, 3.4, puxa);
      lente.position.set(x0 + 1.8, 1.6, 3); lente.rotation.x = puxa * 3;
      pos(l, x0, 3, Math.PI / 2); pos(b, x0 - 2.2, 3, Math.PI / 2); pos(g, x0 - 4.8, 3, Math.PI / 2);
      [l, b, g].forEach((p, i) => { p.corpo.rotation.x = -0.35 * (t < 5.6); p.corpo.position.x += tremor; p.bracos.forEach((br) => (br.rotation.x = -1.5)); if (t > 5.6) p.bracosCima(1, Math.sin(t * 10 + i) * 0.3); });
      l.rosto(t < 5.6 ? 'firme' : 'feliz'); b.rosto(t < 5.6 ? 'firme' : 'feliz'); g.rosto(t < 5.6 ? 'normal' : 'feliz');
      cam([0, 5, 16], [1.6, 3, 3], { fov: 44 });
    } },
  { // 6 ★ as três mãos na lâmpada e uma faísca aparece
    legenda: 'Acende, por favor!', quem: 'blokito', leg: [3, 9.6], reels: [3.4, 8.4],
    sons: [[1, 'hum'], [3.6, 'magico'], [6, 'brilho'], [8, 'brilho']],
    montar() { const w = M.novaCena({ fog: [0x161a30, 20, 110] }); const ft = S.farolTopo(w); const ps = elenco(w, 'blokito', 'luna', 'vigia'); const faisca = brilho(0xfff2b0, 1, 0); faisca.position.set(0, 4.4, 1.95); w.grupo.add(faisca); return { w, ft, ps, faisca }; },
    animar(t, { ft, ps, faisca }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(false);
      pos(b, -1.5, 4, Math.PI); pos(l, 1.5, 4, Math.PI); pos(g, 0, 5.2, Math.PI);
      const encosta = seg(t, 0.6, 2.2);
      b.bracos[1].rotation.x = -1.4 * encosta; l.bracos[0].rotation.x = -1.4 * encosta; g.bracos[1].rotation.x = -1.2 * encosta; g.bracos[1].rotation.z = 0.2;
      const k = seg(t, 3.4, 9.4);
      faisca.scale.setScalar(0.5 + k * 5 + Math.sin(t * 9) * 0.4 * k); faisca.material.opacity = k;
      ft.casco.material.emissiveIntensity = k * 0.5;
      [b, l, g].forEach((p) => p.rosto(t < 3.4 ? (p.tipo === 'vigia' ? 'normal' : 'firme') : 'surpreso'));
      cam(camMix([5, 10.5, 9], [4.4, 9.5, 8], seg(t, 0, 10)), [0, 4.4, 2.4], { fov: 46 });
    } },
] };

// ---------------- EP. 14 — Luz para todos ----------------
EP[14] = { titulo: 'Luz para todos', cenas: [
  { // 1 ★ ACENDEU: o feixe do farol atravessa a vila
    legenda: 'ACENDEU!', quem: 'blokito', leg: [1.4, 7], reels: [0.4, 5.4],
    sons: [[0.6, 'magico'], [1.0, 'explosao'], [1.6, 'vitoria'], [4, 'whoosh']],
    montar() { const w = M.novaCena(NOITE_CLARA); const fa = S.farol(w); const fx = FX.feixe(w.grupo, 0xfff2b0, 120, 9, 0.22); fx.position.set(0, 29, -18); const ps = elenco(w, 'blokito', 'luna', 'vigia'); return { w, fa, fx, ps }; },
    animar(t, { fa, fx, ps }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(false);
      const liga = seg(t, 0.8, 1.2);
      fa.lampada.material.emissiveIntensity = 4 * liga; fa.brilhoL.material.opacity = liga; fa.brilhoL.scale.setScalar(30 + Math.sin(t * 6) * 3);
      fx.visible = liga > 0; fx.material.opacity = 0.35 * liga; fx.rotation.set(Math.PI / 2 - 0.12, 0, 0); fx.rotation.z = 0; fx.rotation.y = t * 0.9;
      pos(b, -2.6, 6, Math.PI); pos(l, 0, 6.6, Math.PI); pos(g, 2.8, 6, Math.PI);
      if (t > 1.2) [b, l, g].forEach((p, i) => { p.bracosCima(1, Math.sin(t * 10 + i) * 0.3); p.raiz.position.y = pulo((t + i * 0.25) % 0.8, 0, 0.6, 1.2); p.rosto('feliz'); });
      else [b, l, g].forEach((p) => p.rosto('surpreso'));
      cam(camMix([0, 6, 26], [0, 10, 32], seg(t, 0, 10)), [0, 14, -14], { fov: 50 });
      return { flash: t > 0.95 && t < 1.25 ? 0.8 * (1 - lin(t, 0.95, 1.25)) : 0 };
    } },
  { // 2 os postes acendem um a um e os moradores comemoram
    legenda: 'A vila voltou!', quem: 'luna', leg: [3.4, 9.6],
    sons: [[0.8, 'clique'], [1.4, 'clique'], [2.0, 'clique'], [2.6, 'clique'], [3.2, 'clique'], [3.8, 'clique'], [4.2, 'festa']],
    montar() {
      const w = M.novaCena(NOITE_CLARA); const v = S.vila(w, { luzesReais: 3, postesLigados: false, casasApagadas: true });
      const ps = elenco(w, 'blokito', 'luna');
      const cores = [{ cabeca: 0xf2c418, braco: 0xf2c418, tronco: 0xd94a4a, perna: 0x3a3a90 }, { cabeca: 0xe9c49c, braco: 0x2fb344, tronco: 0x2fb344, perna: 0x5a3a1a }, { cabeca: 0x8a5a3a, braco: 0x8a5a3a, tronco: 0x9b46ea, perna: 0x222244 }, { cabeca: 0xf2c418, braco: 0xffffff, tronco: 0xffffff, perna: 0x3a8ad9 }, { cabeca: 0xe9c49c, braco: 0xff8ac0, tronco: 0xff8ac0, perna: 0x444444 }];
      const aldeoes = cores.map((c, i) => { const p = M.personagem('aldeao', { cores: c, chapeu: i % 2 ? 0x3a8ad9 : null }); w.grupo.add(p.raiz); return p; });
      return { w, v, ps, aldeoes };
    },
    animar(t, { v, ps, aldeoes }) {
      const { blokito: b, luna: l } = ps; base(ps, t); base(aldeoes, t); b.lanterna(false);
      v.postes.forEach((p, i) => p.nivel(seg(t, 0.6 + i * 0.6, 0.8 + i * 0.6)));
      v.casas.forEach((c, i) => c.apagar(1 - seg(t, 1 + (i % 6) * 0.5, 1.4 + (i % 6) * 0.5)));
      pos(b, -1.6, 2, 0.2); pos(l, 1.6, 2, -0.2);
      aldeoes.forEach((a, i) => { const sai = seg(t, 3.6 + i * 0.3, 4.6 + i * 0.3); pos(a, [-22, -8, 8, 22, 36][i] + 0.2, mix(-9.6, -5, sai), 0); a.raiz.visible = t > 3.5 + i * 0.3; if (sai > 0.99) { a.bracosCima(1, Math.sin(t * 9 + i) * 0.4); a.raiz.position.y = pulo((t + i * 0.2) % 0.7, 0, 0.6, 1); a.rosto('feliz'); } else if (sai > 0) a.andar(t * 10, 1); });
      if (t > 3.4) { b.bracosCima(1, Math.sin(t * 10) * 0.3); l.dancar(t, 0.8); }
      b.rosto(t < 1 ? 'surpreso' : 'feliz'); l.rosto('feliz');
      cam(camMix([18, 8, 20], [0, 6, 19], seg(t, 0, 10)), [0, 4, -3], { fov: 48 });
    } },
  { // 3 o Vigia se esconde, tímido, atrás de um muro
    legenda: 'Ele apagava para ser notado', quem: 'luna', leg: [3, 9.8],
    sons: [[1, 'hum'], [3, 'triste']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 3 }); const muro = bloco(6, 5, 1.2, 0xd9c8a0); muro.position.set(0, 2.5, -1); w.grupo.add(muro); const ps = elenco(w, 'vigia', 'luna'); return { w, ps }; },
    animar(t, { ps }) {
      const { vigia: g, luna: l } = ps; base(ps, t);
      pos(g, 3.6, -2.4, -0.4); g.corpo.rotation.z = 0.3 * (0.6 + Math.sin(t * 1.2) * 0.4); g.olhar(-0.4, 0.2); g.rosto(t < 5 ? 'triste' : 'normal');
      g.bracos[1].rotation.x = -0.6; g.bracos[1].rotation.z = 0.4;
      anda(l, t, 1, 4, [-8, 4], [-2.6, 2.2]); if (t > 4) { l.raiz.rotation.y = 0.9; l.rosto('triste'); } else l.rosto('normal');
      if (t > 6) { l.acenar(t, 0); l.rosto('feliz'); }
      cam([-1, 5.5, 17], [1, 4, -1], { fov: 42 });
    } },
  { // 4 ★ Luna puxa o Vigia para a festa e ele tropeça
    legenda: 'Vem com a gente!', quem: 'luna', leg: [1.4, 7.4], reels: [1, 6],
    sons: [[1.4, 'whoosh'], [3.2, 'tropeco'], [3.6, 'queda'], [4.4, 'risada']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 3 }); const ps = elenco(w, 'vigia', 'luna', 'blokito'); return { w, ps }; },
    animar(t, { ps }) {
      const { vigia: g, luna: l, blokito: b } = ps; base(ps, t);
      const anda1 = seg(t, 1.2, 3.2);
      pos(l, mix(0, -5, anda1), 2, -Math.PI / 2); pos(g, mix(2.4, -2.4, anda1), 2, -Math.PI / 2);
      if (t > 1.2 && t < 3.2) { l.andar(t * 12, 1); g.andar(t * 10, 1); }
      l.bracos[1].rotation.x = -1.4; g.bracos[1].rotation.x = -1.4;
      // tropeço: cai de cara e levanta rindo
      const cai = seg(t, 3.2, 3.6) * (1 - seg(t, 5.2, 6));
      g.corpo.rotation.x = 1.45 * cai; g.corpo.position.y = -0.3 * cai; g.pernas.forEach((p) => (p.rotation.x = -0.6 * cai));
      g.rosto(t < 3.2 ? 'surpreso' : t < 5.2 ? 'surpreso' : 'feliz');
      pos(b, -6, 6, Math.PI * 0.75); if (t > 4) { b.bracos[0].rotation.z = -0.4; b.corpo.rotation.z = Math.sin(t * 14) * 0.1; }
      l.rosto(t < 3.6 ? 'feliz' : t < 5 ? 'surpreso' : 'feliz'); b.rosto(t < 4 ? 'normal' : 'feliz');
      cam([2, 5, 15], [-1.4, 3.4, 2], { fov: 42, tremor: t > 3.5 && t < 3.8 ? 0.12 : 0, t });
    } },
  { // 5 todo mundo dança com confete
    legenda: 'Festa!', quem: 'blokito', leg: [0.8, 6],
    sons: [[0.4, 'festa'], [3, 'boing'], [6, 'boing']],
    montar() {
      const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 3 }); const ps = elenco(w, 'blokito', 'luna', 'vigia');
      const aldeoes = [0xd94a4a, 0x2fb344, 0x9b46ea, 0x3a8ad9].map((c, i) => { const p = M.personagem('aldeao', { cores: { cabeca: i % 2 ? 0xe9c49c : 0xf2c418, braco: c, tronco: c, perna: 0x333355 } }); w.grupo.add(p.raiz); return p; });
      const confete = FX.particulas(w.grupo, 110, { cores: [0xff5a7a, 0xffc21f, 0x2fd18a, 0x3a8ad9, 0x9b46ea], tam: 0.32, forma: 'papel', aditivo: false, caixa: [30, 1, 16], centro: [0, 16, 0], seed: 21 });
      return { w, ps, aldeoes, confete };
    },
    animar(t, { ps, aldeoes, confete }) {
      base(ps, t); base(aldeoes, t); ps.blokito.lanterna(false);
      const todos = [ps.blokito, ps.luna, ps.vigia, ...aldeoes];
      todos.forEach((p, i) => { const x = (i - 3) * 3.2, z = i % 2 ? 0.5 : -1.8; pos(p, x, z, 0); p.dancar(t + i * 0.37, 1); p.rosto('feliz'); });
      confete.forEach((p) => { p.m.position.y = ((p.base.y - t * 3 * p.vel) % 18 + 18) % 18; p.m.position.x = p.base.x + Math.sin(t * 2 + p.fase) * 0.8; p.m.rotation.set(t * p.giro.x, t * p.giro.y, 0); });
      cam([Math.sin(t * 0.3) * 6, 6, 18], [0, 4, -1], { fov: 46 });
    } },
  { // 6 ★ um portal roxo abre no céu: Temporada 2?
    legenda: 'Temporada 2?', quem: 'blokito', leg: [4.4, 9.8], reels: [3.4, 8.4],
    sons: [[1.4, 'magico'], [2.2, 'tremor'], [4.2, 'misterio']],
    montar() { const w = M.novaCena(NOITE_CLARA); S.vila(w, { luzesReais: 3 }); const pt = portal(w, 6); pt.position.set(0, 26, -30); const ps = elenco(w, 'blokito', 'luna', 'vigia'); const fag = FX.particulas(w.grupo, 40, { cores: [0x9b46ea, 0xff6ad5], tam: 0.6, caixa: [16, 16, 2], centro: [0, 26, -30], seed: 5 }); return { w, pt, ps, fag }; },
    animar(t, { pt, ps, fag }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(false);
      const abre = mola(lin(t, 1.4, 3.4));
      pt.scale.setScalar(Math.max(0.001, abre)); pt.girar(t);
      fag.forEach((p) => { const k = ((t * 0.5 * p.vel + p.fase * 0.1) % 1); p.m.position.set(0 + (p.base.x) * (1 - k), 26 + (p.base.y - 26) * (1 - k), -30); p.m.visible = t > 1.6; });
      const vira = seg(t, 1.8, 2.6);
      pos(b, -2.6, 3, mix(0, 2.4, vira)); pos(l, 0, 3.4, mix(0, Math.PI, vira)); pos(g, 2.8, 3, mix(0, -2.4, vira));
      [b, l, g].forEach((p) => { p.olhar(0, -0.5 * seg(t, 2.4, 3.2)); p.rosto(t < 1.6 ? 'feliz' : 'surpreso'); });
      if (t > 4.4) { l.apontar(1, 1); l.bracos[1].rotation.x = -2.5; }
      cam(camMix([0, 4, 15], [0, 7, 19], seg(t, 0, 10)), camMix([0, 4, 2], [0, 16, -26], seg(t, 2, 4.8)), { fov: 50 });
    } },
] };
