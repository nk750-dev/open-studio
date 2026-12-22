// ============================================================
// semana1.js — Episódios 1 a 7: "as luzes sumindo"
// Cada cena: legenda (o que aparece na tela), quem fala (vozinha),
// sons, janela do Reels (cenas ★), montar() e animar(t).
// ============================================================
import * as M from './motor.js';
import * as S from './sets.js';
import { elenco, base, pos, anda, virarPara, angulo, sombra, papel, desenho, portal } from './comum.js';
const { THREE, C, FX, cam, camMix, seg, lin, mix, mola, pulo, clamp, bloco, brilho } = M;

export const EP = {};

// engrenagem solta (cenas de close)
function engrenagemLocal(w, x, y, z, raio, cor, dentes = 12) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, 0.8, 24), M.plastico(cor, { metalness: 0.4, roughness: 0.35 })); disco.rotation.x = Math.PI / 2; g.add(disco);
  for (let i = 0; i < dentes; i++) { const d = bloco(raio * 0.32, raio * 0.3, 0.8, cor); const a = (i / dentes) * Math.PI * 2; d.position.set(Math.cos(a) * raio, Math.sin(a) * raio, 0); d.rotation.z = a; g.add(d); }
  g.add(bloco(raio * 0.4, raio * 0.4, 1, 0x333344));
  w.grupo.add(g); return g;
}

// ---------------- EP. 1 — A luz que apagou ----------------
EP[1] = { titulo: 'A luz que apagou', cenas: [
  { // 1 ★ gancho: postes apagam um a um até o Blokito
    legenda: 'As luzes estão sumindo!', quem: 'blokito', leg: [5.6, 9.8], reels: [2.5, 7.5],
    sons: [[1.2, 'clique'], [2.1, 'clique'], [3.0, 'clique'], [3.9, 'clique'], [4.8, 'clique'], [5.3, 'susto'], [5.4, 'pulo'], [6.8, 'lanterna']],
    montar() { const w = M.novaCena(); const v = S.vila(w, { luzesReais: 4 }); const ps = elenco(w, 'blokito'); pos(ps.blokito, 4, 1, 0.15); return { w, v, ps }; },
    animar(t, { v, ps }) {
      const b = ps.blokito; base(ps, t);
      // apagam do mais longe (x=-30) até o mais perto (x=18)
      v.postes.forEach((p, i) => { const tOff = 1.2 + i * 0.9; const pisca = t > tOff - 0.25 && t < tOff ? (Math.sin(t * 90) > 0 ? 1 : 0.2) : 1; p.nivel(t < tOff ? pisca : 0); });
      b.lanterna(t > 6.8, t > 6.8 ? (t < 7.1 ? (Math.sin(t * 80) > 0 ? 1 : 0.2) : 1) : 0);
      b.olhar(t < 5.3 ? mix(-1.0, 0.3, seg(t, 1, 5)) : 0); // segue os postes apagando da esquerda para a direita
      const j = pulo(t, 5.3, 0.6, 2.6); b.raiz.position.y = j;
      if (t > 5.3 && t < 5.9) b.bracosCima(1);
      if (t > 5.9 && t < 6.15) b.esmagar(1 - lin(t, 5.9, 6.15));
      if (t > 5.9) b.tremer(t, t < 7.5 ? 1 : 0.3);
      b.rosto(t < 3 ? 'normal' : t < 5.3 ? 'surpreso' : 'medo');
      const k = seg(t, 0, 10);
      cam(camMix([3, 5.5, 20], [4.5, 4.6, 13], k), camMix([2, 4.5, -5], [4, 3.8, 0], seg(t, 4.5, 6.5)), { fov: 40, tremor: t > 5.3 && t < 6.2 ? 0.25 : 0, t });
    } },
  { // 2 bate na porta da Luna
    legenda: 'Luna, preciso de ajuda!', quem: 'blokito', leg: [1.5, 6],
    sons: [[2.6, 'toc'], [3.0, 'toc'], [3.4, 'toc'], [4.6, 'porta'], [4.9, 'pop'], [5.5, 'boing']],
    montar() { const w = M.novaCena(); const v = S.vila(w, { luzesReais: 2, postesLigados: false }); const ps = elenco(w, 'blokito', 'luna'); return { w, v, ps, casa: v.casas[6] }; },
    animar(t, { v, ps, casa }) {
      const { blokito: b, luna: l } = ps; base(ps, t); v.postes.forEach((p) => p.nivel(0)); b.lanterna(true);
      // a casa da Luna é a 4ª do lado de cima (x=8, porta em z≈-9.4)
      anda(b, t, 0, 2.3, [1, -1], [5.4, -6.6]);
      if (t >= 2.3) b.raiz.rotation.y = Math.PI * 0.8;
      if (t > 2.5 && t < 3.7) { b.bracos[0].rotation.x = -1.4 + Math.sin(t * 25) * 0.35; }
      casa.userData.porta.visible = t < 4.6;
      // Luna "pula" de dentro da casa
      const sai = seg(t, 4.6, 5.4);
      pos(l, 8, mix(-11.5, -8.2, sai), 0, pulo(t, 4.6, 0.8, 1.6));
      l.raiz.visible = t > 4.55;
      if (t > 4.6 && t < 5.4) l.bracosCima(1);
      if (t > 5.4) l.acenar(t, 1);
      l.rosto(t < 6 ? 'feliz' : 'firme');
      // Blokito leva um susto e depois sorri
      if (t > 4.6 && t < 5.4) { b.raiz.position.z = mix(-6.6, -5.2, seg(t, 4.6, 5.0)); b.raiz.position.y = pulo(t, 4.6, 0.5, 1.2); }
      else if (t >= 5.4) { b.raiz.position.z = -5.2; b.raiz.rotation.y = 0.6; }
      b.rosto(t < 4.6 ? 'firme' : t < 5.8 ? 'surpreso' : 'feliz');
      cam(camMix([20, 5.5, 4], [17, 4.8, 1], seg(t, 0, 10)), [7.2, 3.4, -7.6], { fov: 38 });
    } },
  { // 3 pegadas que brilham
    legenda: 'Pegadas que brilham...', quem: 'luna', leg: [4, 9.6],
    sons: [[2.2, 'passos'], [3.6, 'brilho'], [5.0, 'brilho'], [6.4, 'brilho']],
    montar() { const w = M.novaCena(); const v = S.vila(w, { luzesReais: 1, postesLigados: false }); const ps = elenco(w, 'blokito', 'luna'); const pe = FX.pegadas(w.grupo, [-3, 1], [-15, -2], 9); return { w, v, ps, pe }; },
    animar(t, { v, ps, pe }) {
      const { blokito: b, luna: l } = ps; base(ps, t); v.postes.forEach((p) => p.nivel(0)); b.lanterna(true);
      anda(b, t, 0, 2.2, [6, 4], [0, 1.6]); anda(l, t, 0, 2.2, [7.5, 2], [0.6, -0.8]);
      if (t >= 2.2) { b.raiz.rotation.y = -Math.PI / 2; l.raiz.rotation.y = -Math.PI / 2 - 0.2; }
      const ag = seg(t, 2.2, 3.0); b.agachar(ag); l.agachar(ag);
      if (t > 2.6) b.bracos[1].rotation.x = mix(-1.35, -0.9, seg(t, 2.6, 3.2)) + Math.sin(t * 1.5) * 0.12;
      pe.forEach((p, i) => (p.material.opacity = 0.85 * seg(t, 3.2 + i * 0.45, 3.6 + i * 0.45) * (0.8 + Math.sin(t * 6 + i) * 0.2)));
      b.rosto(t < 3.5 ? 'firme' : 'surpreso'); l.rosto(t < 4 ? 'normal' : 'surpreso');
      l.apontar(seg(t, 5.5, 6), 1);
      cam(camMix([-10, 3.2, 7], [-11, 2.6, 4], seg(t, 0, 10)), camMix([0, 2.2, 0.4], [-3, 1.0, 0], seg(t, 3, 8)), { fov: 42 });
    } },
  { // 4 ★ olhos no escuro, eles giram
    legenda: 'Tem alguém aqui!', quem: 'luna', leg: [4.6, 9.8], reels: [2.2, 7.2],
    sons: [[2.6, 'misterio'], [4.4, 'susto'], [4.5, 'whoosh']],
    montar() { const w = M.novaCena({ lua: 0.9, ambiente: 0.8 }); const v = S.vila(w, { luzesReais: 0, postesLigados: false, casasApagadas: true }); const ps = elenco(w, 'blokito', 'luna'); const olhos = FX.olhos(w.grupo, 0.5, 5.2, -9, 1.6); return { w, v, ps, olhos }; },
    animar(t, { v, ps, olhos }) {
      const { blokito: b, luna: l } = ps; base(ps, t); v.postes.forEach((p) => p.nivel(0)); b.lanterna(true);
      pos(b, -1.6, 3); pos(l, 1.8, 2.8);
      const gira = seg(t, 4.4, 4.8);
      b.raiz.rotation.y = mix(0, Math.PI, gira); l.raiz.rotation.y = mix(0, -Math.PI, gira);
      b.raiz.position.y = pulo(t, 4.4, 0.45, 1); l.raiz.position.y = pulo(t, 4.45, 0.45, 1);
      olhos.scale.setScalar(seg(t, 2.4, 3.2)); olhos.visible = t > 2.4; olhos.piscar(t, 1);
      if (t > 4.8) { b.tremer(t); l.tremer(t + 1); b.abracar(0.6); }
      b.rosto(t < 2.6 ? 'normal' : t < 4.4 ? 'firme' : 'medo'); l.rosto(t < 4.4 ? 'normal' : 'medo');
      b.olhar(t > 2.6 && t < 4.4 ? Math.sin(t * 3) * 0.2 : 0);
      const push = seg(t, 2.0, 7);
      cam(camMix(camMix([0, 4.5, 14], [0, 4.8, 10.5], push), [10, 4.6, 8], seg(t, 5.2, 7.5)), camMix([0, 4, -2], [0, 4.2, -3], seg(t, 5.2, 7.5)), { fov: 38, tremor: t > 4.4 && t < 5.3 ? 0.18 : 0, t });
    } },
  { // 5 correm pulando as cercas
    legenda: 'Corre!', quem: 'luna', leg: [0.6, 4.5],
    sons: [[0.3, 'passos'], [2.0, 'pulo'], [4.6, 'pulo'], [7.2, 'pulo'], [9.2, 'whoosh']],
    montar() {
      const w = M.novaCena(); const v = S.vila(w, { luzesReais: 2, postesLigados: false, casasApagadas: true }); const ps = elenco(w, 'blokito', 'luna');
      const cercas = [-14, 0, 14].map((x) => C.cerca(w.grupo, x, 0, 6, Math.PI / 2, 0xffd65a));
      return { w, v, ps, cercas };
    },
    animar(t, { v, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); v.postes.forEach((p) => p.nivel(0)); b.lanterna(true);
      const xb = mix(-30, 26, t / 10), xl = xb + 2.5;
      [[b, xb, -1.2], [l, xl, 1.2]].forEach(([p, x, z]) => {
        pos(p, x, z, Math.PI / 2);
        p.andar(t * 16, 1, true);
        let y = 0; [-14, 0, 14].forEach((cx) => { y += pulo(x, cx - 2.2, 4.4, 2.4); });
        p.raiz.position.y = y;
        if (y > 0.3) { p.bracosCima(0.7); p.pernasVoando(t, 0.6); }
      });
      b.rosto('medo'); l.rosto('firme');
      cam([xb + 5, 5.5, 17], [xb + 2.5, 3, 0], { fov: 40, tremor: 0.05, t });
    } },
  { // 6 ★ a chave dourada e a silhueta do Vigia
    legenda: 'Ele deixou uma chave?', quem: 'blokito', leg: [3.2, 9.8], reels: [3.5, 8.5],
    sons: [[0.8, 'brilho'], [2.6, 'brilho'], [5.4, 'misterio'], [8.6, 'whoosh']],
    montar() {
      const w = M.novaCena(); const v = S.vila(w, { luzesReais: 1, postesLigados: false, casasApagadas: true }); const ps = elenco(w, 'blokito', 'luna', 'vigia');
      const chave = C.chave(w.grupo, 0, 1.3, 2); pos(ps.vigia, 0, -44, 0); return { w, v, ps, chave };
    },
    animar(t, { v, ps, chave }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); v.postes.forEach((p) => p.nivel(0)); b.lanterna(true);
      chave.rotation.y = t * 3; chave.position.y = 1.3 + Math.sin(t * 2.5) * 0.25;
      anda(b, t, 0, 2.2, [-8, 5], [-2.4, 3]); anda(l, t, 0, 2.2, [8, 5], [2.4, 3]);
      if (t > 2.2) { b.raiz.rotation.y = angulo(-2.4, 3, 0, 2); l.raiz.rotation.y = angulo(2.4, 3, 0, 2); b.agachar(seg(t, 2.2, 2.8) * 0.5); l.agachar(seg(t, 2.2, 2.8) * 0.5); }
      b.rosto(t < 2.2 ? 'surpreso' : t < 5.6 ? 'feliz' : 'surpreso'); l.rosto(t < 5.6 ? 'surpreso' : 'firme');
      // Vigia aparece longe e some
      g.raiz.visible = t > 5.2 && t < 9.2;
      g.raiz.scale.setScalar(t > 8.6 ? 1 - seg(t, 8.6, 9.2) : 1);
      if (t > 5.6) { b.olhar(0, -0.15); l.olhar(0, -0.15); }
      const sobe = seg(t, 4.8, 6.6);
      cam(camMix([0, 4.2, 15], [0, 5, 14], sobe), camMix([0, 1.8, 2], [0, 4, -30], sobe), { fov: mix(38, 30, sobe) });
    } },
] };

// ---------------- EP. 2 — A porta sem casa ----------------
EP[2] = { titulo: 'A porta sem casa', cenas: [
  { // 1 ★ porta sobe do chão
    legenda: 'Isso não estava aqui!', quem: 'luna', leg: [3.8, 9.6], reels: [1, 6],
    sons: [[1.0, 'tremor'], [3.6, 'pop'], [3.8, 'susto']],
    montar() { const w = M.novaCena(); C.chao(w.grupo); [[-14, -12], [12, -16], [-20, 4], [22, 6]].forEach(([x, z]) => C.arvore(w.grupo, x, z, { esc: 1.2 })); const porta = C.porta(w.grupo, 0, -3); const ps = elenco(w, 'blokito', 'luna'); pos(ps.blokito, -3, 4, Math.PI * 0.85); pos(ps.luna, 3, 4.5, -Math.PI * 0.85); const terra = FX.particulas(w.grupo, 30, { cor: 0x8a5a2b, tam: 0.35, forma: 'cubo', aditivo: false, caixa: [4, 0.5, 2], centro: [0, 0.3, -3], seed: 3 }); return { w, ps, porta, terra }; },
    animar(t, { ps, porta, terra }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const sobe = seg(t, 1, 3.6);
      porta.position.y = mix(-5, 0, sobe) + (t > 1 && t < 3.6 ? Math.sin(t * 50) * 0.06 : 0);
      terra.forEach((p) => { const k = clamp((t - 1) / 2.6); p.m.visible = t > 1 && t < 4.5; p.m.position.y = p.base.y + pulo(t, 1 + p.fase * 0.2, 1.2, 2 + p.vel); p.m.position.x = p.base.x * (1 + k); });
      [b, l].forEach((p, i) => { p.raiz.position.y = pulo(t, 3.7 + i * 0.1, 0.45, 1.1); if (t > 3.7) p.tremer(t + i, 0.5); });
      b.rosto(t < 1 ? 'normal' : t < 3.7 ? 'surpreso' : 'medo'); l.rosto(t < 1 ? 'normal' : 'surpreso');
      cam(camMix([0, 4, 22], [0, 4.5, 17], seg(t, 0, 10)), [0, 2.8, -1.5], { fov: 38, tremor: t > 1 && t < 3.6 ? 0.1 : 0, t });
    } },
  { // 2 Luna dá a volta na porta
    legenda: 'Não tem nada atrás', quem: 'luna', leg: [5.5, 9.8],
    sons: [[1, 'passos'], [6.0, 'hum']],
    montar() { const w = M.novaCena(); C.chao(w.grupo); [[-14, -12], [12, -16], [-20, 4]].forEach(([x, z]) => C.arvore(w.grupo, x, z, { esc: 1.2 })); const porta = C.porta(w.grupo, 0, 0); const ps = elenco(w, 'blokito', 'luna'); return { w, ps, porta }; },
    animar(t, { ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const a = mix(-0.3, Math.PI * 2 - 0.3, seg(t, 0.8, 5.6));
      pos(l, Math.sin(a) * 3.4, Math.cos(a) * 3.4 + 0.2, a + Math.PI / 2);
      if (t > 0.8 && t < 5.6) l.andar(t * 9, 1);
      if (t > 5.6) { l.raiz.rotation.y = 0; l.bracos[0].rotation.z = -0.9; l.bracos[1].rotation.z = 0.9; l.pescoco.rotation.z = Math.sin(t * 3) * 0.2; }
      pos(b, -4.5, 4.5, 0.5); b.olhar(Math.sin(t * 1.2) * 0.5);
      b.rosto('surpreso'); l.rosto(t < 5.6 ? 'firme' : 'surpreso');
      const o = t * 0.18;
      cam([Math.sin(o) * 14, 6, Math.cos(o) * 14], [0, 2.4, 0], { fov: 38 });
    } },
  { // 3 a chave puxa o Blokito até a fechadura
    legenda: 'A chave quer abrir!', quem: 'blokito', leg: [2.6, 9.6],
    sons: [[1.0, 'brilho'], [2.5, 'whoosh'], [6.6, 'clique'], [6.8, 'brilho']],
    montar() { const w = M.novaCena(); C.chao(w.grupo); const porta = C.porta(w.grupo, 0, -4); const ps = elenco(w, 'blokito', 'luna'); const chave = C.chave(w.grupo, 0, 0, 0); return { w, ps, porta, chave }; },
    animar(t, { ps, chave }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      const puxa = seg(t, 2.5, 6.4);
      pos(b, mix(-1, 0.7, puxa), mix(4, -2.6, puxa), Math.PI);
      b.corpo.rotation.x = t > 2.5 && t < 6.4 ? 0.25 : 0; // inclina para trás resistindo
      if (t > 2.5 && t < 6.4) { b.pernas[0].rotation.x = 0.4; b.pernas[1].rotation.x = 0.2; b.tremer(t, 0.4); }
      b.bracos[0].rotation.x = -1.5;
      // a chave fica na mão e depois voa para a fechadura (x≈0.75, y≈1.7, z≈-3.8)
      const mao = new THREE.Vector3(); b.mao[0].getWorldPosition(mao);
      const voa = seg(t, 5.8, 6.6);
      chave.position.set(mix(mao.x, 0.75, voa), mix(mao.y + 0.3, 1.9, voa), mix(mao.z - 0.4, -3.75, voa));
      chave.rotation.set(0, voa * Math.PI / 2, voa * Math.PI / 2);
      chave.children.at(-1).scale.setScalar(3 + Math.sin(t * 8) * 0.8 + puxa * 3);
      pos(l, -4, 3, Math.PI * 0.8); l.rosto('surpreso'); l.apontar(seg(t, 3, 3.5), 1);
      b.rosto(t < 2.5 ? 'surpreso' : t < 6.4 ? 'medo' : 'feliz');
      cam(camMix([12, 5.5, 12], [9, 4.8, 8], seg(t, 0, 10)), [-0.6, 2.6, -0.5], { fov: 40 });
    } },
  { // 4 ★ a porta abre com vento e eles se seguram
    legenda: 'SEGURA!', quem: 'luna', leg: [2.2, 9.6], reels: [1.5, 6.5],
    sons: [[1.4, 'porta'], [1.6, 'vento'], [5.0, 'vento']],
    montar() { const w = M.novaCena(); C.chao(w.grupo); const porta = C.porta(w.grupo, 0, 0); const pt = portal(w, 1.9); pt.position.set(0, 2.2, -0.05); const ps = elenco(w, 'blokito', 'luna'); const vento = FX.particulas(w.grupo, 40, { cor: 0xd8b0ff, tam: 0.25, caixa: [10, 6, 14], centro: [0, 2.5, 8], seed: 6 }); return { w, ps, porta, pt, vento }; },
    animar(t, { ps, porta, pt, vento }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      porta.abrir(mola(lin(t, 1.4, 2.4)));
      pt.visible = t > 1.4; pt.girar(t); pt.scale.setScalar(seg(t, 1.4, 2.2));
      vento.forEach((p) => { const k = ((t * p.vel * 0.6 + p.fase) % 1); p.m.position.set(p.base.x * (1 - k), 2.2 + (p.base.y - 2.5) * (1 - k), mix(p.base.z, 0, k)); p.m.visible = t > 1.6; });
      // seguram no batente com as pernas voando em direção à porta
      const puxa = seg(t, 1.8, 2.6);
      [[b, -1.5, 1], [l, 1.5, -1]].forEach(([p, x, s], i) => {
        pos(p, x, mix(3, 1.2, puxa), Math.PI, 2.2 * puxa);
        p.corpo.rotation.x = -1.35 * puxa + Math.sin(t * 9 + i) * 0.12 * puxa;
        if (puxa > 0.1) { p.pernasVoando(t + i, 1); p.bracos.forEach((br) => (br.rotation.x = -2.9)); p.bracos[0].rotation.z = s * 0.3; }
      });
      b.rosto(t < 1.4 ? 'surpreso' : 'medo'); l.rosto(t < 1.4 ? 'surpreso' : 'firme');
      cam([7, 5, 11], [0, 2.6, 0.5], { fov: 40, tremor: t > 1.6 ? 0.12 : 0, t });
    } },
  { // 5 descem o tobogã em espiral
    legenda: 'Aaaaah!', quem: 'blokito', leg: [0.8, 6],
    sons: [[0.4, 'whoosh'], [2.5, 'whoosh'], [5.0, 'whoosh'], [7.5, 'whoosh']],
    montar() { const w = M.novaCena({ ceu: false, fog: [0x1a0a3a, 30, 120], ambiente: 1.3 }); const vz = S.vazio(w); const ps = elenco(w, 'blokito', 'luna'); return { w, vz, ps }; },
    animar(t, { vz, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      vz.estrelas.forEach((p) => (p.m.position.y = p.base.y + ((t * 6 * p.vel) % 30)));
      const caminho = (i) => { const a = i * 0.32, y = 40 - i * 0.55; return [Math.cos(a) * 7, y + 0.4, Math.sin(a) * 7, a]; };
      [[b, 0], [l, -1.6]].forEach(([p, atraso], k) => {
        const i = clamp((t + atraso + 1.6) * 7, 0, 89);
        const [x, y, z, a] = caminho(i);
        pos(p, x, z, -a + Math.PI, y);
        p.corpo.rotation.z = Math.sin(t * 6 + k) * 0.5; p.corpo.rotation.x = -0.4;
        p.bracosCima(1, Math.sin(t * 14 + k) * 0.3); p.pernasVoando(t + k, 0.6);
      });
      b.rosto('medo'); l.rosto(t < 5 ? 'surpreso' : 'feliz');
      const [cx, cy, cz] = caminho(clamp((t + 1.6) * 7 - 6, 0, 89));
      cam([cx * 1.9, cy + 5, cz * 1.9], [b.raiz.position.x, b.raiz.position.y + 2, b.raiz.position.z], { fov: 46 });
    } },
  { // 6 ★ caem numa sala cheia de lâmpadas apagadas
    legenda: 'Todas as luzes da vila...', quem: 'luna', leg: [3.4, 9.8], reels: [1.2, 6.2],
    sons: [[1.2, 'queda'], [1.4, 'queda'], [3.0, 'lanterna'], [6.4, 'misterio']],
    montar() { const w = M.novaCena({ ceu: false, fog: [0x14102a, 20, 70], ambiente: 0.9 }); const sl = S.salaLampadas(w); const ps = elenco(w, 'blokito', 'luna'); return { w, sl, ps }; },
    animar(t, { sl, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t);
      [[b, -1.8, 1.0], [l, 1.8, 1.2]].forEach(([p, x, tq], i) => {
        const caindo = t < tq;
        pos(p, x, 6, 0, caindo ? mix(18, 0, (t / tq) ** 2) : pulo(t, tq, 0.4, 0.8));
        if (caindo) { p.bracosCima(1); p.pernasVoando(t, 0.8); }
        if (t > tq && t < tq + 0.3) p.esmagar(1 - lin(t, tq, tq + 0.3));
      });
      b.lanterna(t > 3, 1);
      if (t > 3) { b.raiz.rotation.y = mix(0.6, -0.6, (Math.sin(t * 0.8) + 1) / 2); b.bracos[1].rotation.x = -1.6; }
      l.raiz.rotation.y = t > 4 ? Math.PI : 0; l.olhar(Math.sin(t) * 0.4, -0.3);
      sl.lampadas.forEach((lp, i) => (lp.material.emissiveIntensity = t > 8.6 ? (Math.sin(t * 40 + i) > 0.6 ? 0.5 : 0) : 0));
      b.rosto(t < 3 ? 'medo' : 'surpreso'); l.rosto('surpreso');
      cam(camMix([0, 5, 16], [0, 8, 13], seg(t, 3, 9)), camMix([0, 3, 4], [0, 7, -10], seg(t, 3, 9)), { fov: 42, tremor: t > 1 && t < 1.5 ? 0.2 : 0, t });
    } },
] };

// ---------------- EP. 3 — O relógio ao contrário ----------------
EP[3] = { titulo: 'O relógio ao contrário', cenas: [
  { // 1 ★ ponteiros girando ao contrário, Blokito anda de costas
    legenda: 'O tempo voltou?!', quem: 'blokito', leg: [3.2, 9.6], reels: [1, 6],
    sons: [[0.5, 'tique'], [1.5, 'tique'], [2.5, 'tique'], [3.0, 'susto'], [4, 'whoosh']],
    montar() { const w = M.novaCena(); const tr = S.torreFora(w); const ps = elenco(w, 'blokito'); return { w, tr, ps }; },
    animar(t, { tr, ps }) {
      const b = ps.blokito; base(ps, t); b.lanterna(true);
      tr.minutos.rotation.z = t * 4; tr.horas.rotation.z = t * 0.6;
      // anda de costas sem querer (moonwalk) em direção à câmera
      pos(b, Math.sin(t * 1.5) * 0.6, mix(-12, 2, seg(t, 1.2, 9.5)), 0);
      if (t > 1.2) { b.andar(-t * 9, 1); b.bracos[0].rotation.z = -1.4 + Math.sin(t * 9) * 0.5; b.corpo.rotation.x = -0.15; }
      b.rosto(t < 1.2 ? 'surpreso' : 'medo'); b.olhar(0, -0.25);
      cam(camMix([0, 4, 14], [0, 6, 16], seg(t, 0, 10)), camMix([0, 14, -28], [0, 4, -4], seg(t, 0.5, 4)), { fov: 40 });
    } },
  { // 2 folhas voltando para a árvore
    legenda: 'Tudo está voltando', quem: 'luna', leg: [2.5, 9.6],
    sons: [[0.6, 'brilho'], [3.0, 'pulo'], [5.5, 'pulo']],
    montar() { const w = M.novaCena(); C.chao(w.grupo); const arv = C.arvore(w.grupo, 0, -4, { esc: 1.5 }); const ps = elenco(w, 'luna', 'blokito'); const folhas = FX.particulas(w.grupo, 40, { cor: 0x4fc85a, tam: 0.35, forma: 'cubo', aditivo: false, caixa: [10, 0.2, 8], centro: [0, 0.2, -2], seed: 8 }); return { w, arv, ps, folhas }; },
    animar(t, { ps, folhas }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      folhas.forEach((p, i) => { const k = clamp((t - p.fase * 0.4) / 5); p.m.position.set(mix(p.base.x, (p.base.x) * 0.3, k), mix(0.2, 9 + (i % 4), k), mix(p.base.z, -4, k)); p.m.rotation.set(t * p.giro.x, t * p.giro.y, 0); });
      pos(l, Math.sin(t * 0.8) * 2.5, 1.5, 0, pulo(t, 3, 0.6, 2.2) + pulo(t, 5.5, 0.6, 2.4));
      if ((t > 3 && t < 3.6) || (t > 5.5 && t < 6.1)) l.bracosCima(1);
      pos(b, -5, 4, 0.6); b.olhar(0, -0.3);
      l.rosto(t < 3 ? 'surpreso' : 'feliz'); b.rosto('surpreso');
      cam([3, 4, 15], [0, 5, -2], { fov: 42 });
    } },
  { // 3 sobem a escada da torre, engrenagens girando
    legenda: 'O relógio!', quem: 'blokito', leg: [5, 9.6],
    sons: [[0.5, 'engrenagem'], [3, 'passos'], [6, 'engrenagem']],
    montar() { const w = M.novaCena({ ceu: false, fog: [0x2a2030, 30, 90] }); const td = S.torreDentro(w); const ps = elenco(w, 'luna', 'blokito'); return { w, td, ps }; },
    animar(t, { td, ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      td.engrenagens.forEach((g, i) => (g.rotation.z = t * (i % 2 ? -0.8 : 0.5)));
      [[l, 0], [b, -1.4]].forEach(([p, atr]) => {
        const i = clamp((t + atr) * 1.6, 0, 16);
        pos(p, -8 + i * 1.1, -6 + i * 0.25 + 0.2, Math.PI / 2 - 0.2, 0.8 + i * 0.9);
        if (i > 0 && i < 16) p.andar(t * 10, 1);
      });
      l.rosto('firme'); b.rosto(t < 5 ? 'normal' : 'surpreso');
      if (t > 5) b.olhar(0, -0.4);
      cam([14, 9 + t * 0.6, 14], [b.raiz.position.x + 2, b.raiz.position.y + 3, -6], { fov: 44 });
    } },
  { // 4 ★ engrenagem rola escada abaixo
    legenda: 'Cuidado!', quem: 'luna', leg: [2.6, 9], reels: [1.5, 6.5],
    sons: [[1.4, 'engrenagem'], [2.4, 'susto'], [3.6, 'pulo'], [4.4, 'queda']],
    montar() { const w = M.novaCena({ ceu: false, fog: [0x2a2030, 30, 90] }); const td = S.torreDentro(w); const ps = elenco(w, 'luna', 'blokito'); const roda = td.engrenagem(0, 0, 0, 2, 0xd07a2a, 9); roda.rotation.y = Math.PI / 2; return { w, td, ps, roda }; },
    animar(t, { td, ps, roda }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      td.engrenagens.forEach((g, i) => (g.rotation.z = t * (i % 2 ? -0.8 : 0.5)));
      // os dois estão no meio da escada (degrau 6) olhando para cima
      pos(l, -8 + 6 * 1.1, -6 + 6 * 0.25 + 0.8, Math.PI / 2 - 0.3, 0.8 + 6 * 0.9);
      pos(b, -8 + 5 * 1.1, -6 + 5 * 0.25 - 0.4, Math.PI / 2 - 0.3, 0.8 + 5 * 0.9);
      const desce = lin(t, 1.4, 5.2), i = mix(17, 0, desce);
      roda.position.set(-8 + i * 1.1, 0.8 + i * 0.9 + 2.2 + Math.abs(Math.sin(t * 9)) * 0.4, -6 + i * 0.25); roda.children.forEach((c) => (c.rotation.y = 0)); roda.rotation.z = -t * 6;
      roda.rotation.x = t * 8;
      // pulam para os lados
      const pula = seg(t, 3.5, 4.1);
      l.raiz.position.z += mix(0, 3.2, pula); b.raiz.position.z -= mix(0, 3.2, pula);
      l.raiz.position.y += pulo(t, 3.5, 0.6, 1.6); b.raiz.position.y += pulo(t, 3.5, 0.6, 1.6);
      if (t > 3.5) { l.corpo.rotation.z = -0.6 * seg(t, 3.5, 4); b.corpo.rotation.z = 0.6 * seg(t, 3.5, 4); l.bracosCima(0.8); b.bracosCima(0.8); }
      l.rosto(t < 2.4 ? 'firme' : 'medo'); b.rosto(t < 2.4 ? 'surpreso' : 'medo');
      cam([12, 13, 11], [-1, 7, -4], { fov: 46, tremor: t > 4.2 && t < 4.8 ? 0.2 : 0, t });
    } },
  { // 5 a lanterna trava as engrenagens
    legenda: 'Parou!', quem: 'blokito', leg: [5.8, 9.8],
    sons: [[1, 'engrenagem'], [3.8, 'faisca'], [4.2, 'faisca'], [5.2, 'clique'], [6, 'vitoria']],
    montar() {
      const w = M.novaCena({ ceu: false, fog: [0x2a2030, 30, 90] });
      const fundo = bloco(60, 40, 1, 0xbfae8c); fundo.position.set(0, 18, -14); w.grupo.add(fundo);
      const plat = bloco(10, 1, 6, 0x8a6a4a); plat.position.set(9, 14.3, -9.5); w.grupo.add(plat);
            const g1 = engrenagemLocal(w, 6.2, 18.4, -12, 3, 0xc9a23a, 10), g2 = engrenagemLocal(w, 11.8, 18.4, -12, 3, 0xb0b0c0, 10);
      const luz = new THREE.PointLight(0xffc27a, 30, 30, 1.4); luz.position.set(9, 20, -4); w.grupo.add(luz);
      const ps = elenco(w, 'blokito');
      const faiscas = FX.particulas(w.grupo, 30, { cor: 0xffd76a, tam: 0.18, caixa: [0.5, 0.5, 0.5], centro: [0, 0, 0], seed: 2 });
      return { w, g1, g2, ps, faiscas };
    },
    animar(t, { g1, g2, ps, faiscas }) {
      const b = ps.blokito; base(ps, t); b.lanterna(t < 3.8);
      const giro = t < 5 ? t : 5 + (1 - Math.exp(-(t - 5) * 4)) * 0.15;
      g1.rotation.z = giro * 0.9; g2.rotation.z = -giro * 0.9 + 0.3;
      pos(b, 9, -9.2, Math.PI, 14.8);
      const enfia = seg(t, 3.0, 3.8);
      b.bracos[1].rotation.x = mix(-1.35, -2.6, enfia); b.bracos[0].rotation.x = mix(0, -2.5, enfia);
      if (t > 3.8 && t < 5.2) b.tremer(t, 0.6);
      faiscas.forEach((p) => { const k = ((t * 2 * p.vel + p.fase) % 1); p.m.visible = t > 3.8 && t < 5.4; p.m.position.set(9 + (p.giro.x - 2) * k, 18.4 - k * 2 + (p.giro.y - 2) * k * 0.4, -11.2); });
      if (t > 6) b.bracosCima(1, Math.sin(t * 10) * 0.2);
      b.raiz.position.y = 14.8 + pulo(t, 6, 0.5, 1.2);
      b.rosto(t < 3.8 ? 'firme' : t < 5.6 ? 'medo' : 'feliz');
      cam([9, 18, 3], [9, 17.5, -11], { fov: 46 });
    } },
  { // 6 ★ cai a segunda chave e um cachecol verde some na esquina
    legenda: 'O cachecol de quem?', quem: 'luna', leg: [6.4, 9.8], reels: [3.6, 8.6],
    sons: [[0.6, 'brilho'], [2.4, 'queda'], [3.5, 'passos'], [6.2, 'whoosh'], [6.6, 'misterio']],
    montar() {
      const w = M.novaCena(); const tr = S.torreFora(w); const ps = elenco(w, 'blokito', 'luna'); const chave = C.chave(w.grupo, 0, 20, -23);
      const ponta = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = bloco(0.7, 0.55, 0.16, i % 2 ? 0x1fa64a : 0x22b852); b.position.x = -i * 0.6; ponta.add(b); } ponta.position.set(-9.5, 4.5, -9); w.grupo.add(ponta);
      return { w, tr, ps, chave, ponta };
    },
    animar(t, { tr, ps, chave, ponta }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      tr.minutos.rotation.z = 0; tr.horas.rotation.z = 0;
      const cai = lin(t, 0.6, 2.4);
      chave.position.set(0, mix(20, 1.3, cai * cai) + (t > 2.4 ? pulo(t, 2.4, 0.4, 0.8) + Math.sin(t * 2.5) * 0.2 : 0), mix(-23, -2, cai));
      chave.rotation.y = t * 4; chave.rotation.z = cai < 1 ? t * 5 : 0;
      anda(b, t, 3.3, 5, [-8, 8], [-2.4, 0.5]); anda(l, t, 3.3, 5, [8, 8], [2.4, 0.5]);
      if (t > 5) { b.raiz.rotation.y = 0.2 - Math.PI; l.raiz.rotation.y = -0.2 - Math.PI; }
      // cachecol passa correndo e some na esquina
      ponta.position.x = mix(-6.5, -14, seg(t, 6.0, 6.9)); ponta.visible = t > 5.8 && t < 6.9; ponta.children.forEach((c, i) => (c.position.y = Math.sin(t * 14 + i) * 0.25));
      if (t > 6.2) { b.raiz.rotation.y = mix(b.raiz.rotation.y, -2.4, seg(t, 6.2, 6.6)); l.raiz.rotation.y = -2.2; l.apontar(1, 1); }
      b.rosto(t < 5 ? 'surpreso' : t < 6.2 ? 'feliz' : 'surpreso'); l.rosto(t < 6.2 ? 'feliz' : 'firme');
      cam(camMix([0, 6, 16], [4, 5, 14], seg(t, 4, 9)), camMix([0, 10, -10], [-4, 3, -3], seg(t, 1.8, 6.5)), { fov: 42 });
    } },
] };

// ---------------- EP. 4 — A sombra que dança ----------------
function paredeSombra(w) {
  C.chao(w.grupo); C.rua(w.grupo, 0, 4, 80, 6, Math.PI / 2);
  const parede = bloco(40, 14, 1, 0xf2e6c4); parede.position.set(0, 7, -3); w.grupo.add(parede);
  const topo = bloco(41, 1, 2, 0xc0392b); topo.position.set(0, 14.4, -3); w.grupo.add(topo);
  const poste = C.poste(w.grupo, -9, 6, { luzReal: true }); poste.rotation.y = Math.PI;
  return { parede };
}
EP[4] = { titulo: 'A sombra que dança', cenas: [
  { // 1 ★ a sombra do Blokito dança sozinha
    legenda: 'Minha sombra está viva!', quem: 'blokito', leg: [3.6, 9.6], reels: [1.2, 6.2],
    sons: [[1.2, 'misterio'], [2.2, 'boing'], [3.4, 'susto']],
    montar() { const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito'); const sb = sombra('blokito'); w.grupo.add(sb.raiz); return { w, ps, sb }; },
    animar(t, { ps, sb }) {
      const b = ps.blokito; base(ps, t); sb.neutro(); b.lanterna(false);
      pos(b, 1, 2.5, 0); pos(sb, 2.4, -2.45, 0); sb.raiz.scale.set(1.15, 1.15, 0.03);
      if (t > 1.2) sb.dancar(t, 1);
      if (t > 3.4) { b.tremer(t, 0.7); b.olhar(0.9 * seg(t, 3.4, 3.8)); b.abracar(0.5); }
      b.rosto(t < 1.6 ? 'normal' : t < 3.4 ? 'surpreso' : 'medo');
      cam(camMix([0, 5, 16], [1.5, 5, 13], seg(t, 0, 10)), [1.8, 4.8, -2], { fov: 40 });
    } },
  { // 2 a sombra da Luna acena sozinha
    legenda: 'A minha também!', quem: 'luna', leg: [3.6, 9.6],
    sons: [[1, 'boing'], [3.2, 'boing']],
    montar() { const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito', 'luna'); const sl = sombra('luna'); w.grupo.add(sl.raiz); return { w, ps, sl }; },
    animar(t, { ps, sl }) {
      const { blokito: b, luna: l } = ps; base(ps, t); sl.neutro(); b.lanterna(false);
      pos(l, 0, 2.5, 0); pos(b, -4, 3, 0.3); pos(sl, 1.5, -2.45, 0); sl.raiz.scale.set(1.15, 1.15, 0.03);
      // Luna mexe os braços, a sombra faz outra coisa
      l.bracos[0].rotation.z = -1.4 - Math.sin(t * 3) * 0.8; l.bracos[1].rotation.z = 1.4 + Math.sin(t * 3) * 0.8;
      if (t > 1) sl.acenar(t, 1);
      if (t > 3) { sl.raiz.position.y = pulo(t % 1.2, 0.1, 0.6, 1); }
      l.rosto(t < 2 ? 'firme' : 'surpreso'); b.rosto('medo');
      cam([0, 5, 15], [0.5, 4.5, -2], { fov: 42 });
    } },
  { // 3 as sombras apontam o parquinho e correm
    legenda: 'Elas querem mostrar algo', quem: 'blokito', leg: [4, 9.8],
    sons: [[1, 'hum'], [3.2, 'passos'], [6.5, 'brilho']],
    montar() {
      const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito', 'luna');
      const sb = sombra('blokito'), sl = sombra('luna'); w.grupo.add(sb.raiz, sl.raiz);
      // parquinho: escorregador e balanço
      const par = new THREE.Group(); par.position.set(26, 0, 2); w.grupo.add(par);
      const esc = bloco(2, 0.4, 7, 0xff5a7a); esc.position.set(0, 2.5, 0); esc.rotation.x = 0.55; par.add(esc);
      const torre = bloco(2.4, 4.4, 2.4, 0x3a8ad9); torre.position.set(0, 2.2, -3.6); par.add(torre);
      [-3, 3].forEach((dx) => { const p = bloco(0.4, 6, 0.4, 0xffc21f); p.position.set(5 + dx, 3, 0); par.add(p); });
      const v = bloco(6.4, 0.4, 0.4, 0xffc21f); v.position.set(5, 6, 0); par.add(v);
      return { w, ps, sb, sl };
    },
    animar(t, { ps, sb, sl }) {
      const { blokito: b, luna: l } = ps; base(ps, t); sb.neutro(); sl.neutro(); b.lanterna(false);
      pos(b, -1.5, 2.5, 0); pos(l, 1.5, 2.6, 0);
      const corre = seg(t, 3, 6.5);
      pos(sb, mix(0, 14, corre), -2.45, Math.PI / 2); pos(sl, mix(3, 17, corre), -2.45, Math.PI / 2);
      [sb, sl].forEach((s) => { s.raiz.scale.set(1.15, 1.15, 0.03); if (t < 3) s.apontar(1, 1); else if (t < 6.5) s.andar(t * 14, 1, true); });
      if (t > 3) { b.raiz.rotation.y = Math.PI / 2 * seg(t, 3, 3.6); l.raiz.rotation.y = Math.PI / 2 * seg(t, 3, 3.6); }
      b.rosto('surpreso'); l.rosto(t < 3 ? 'surpreso' : 'firme');
      cam(camMix([0, 5, 15], [18, 6, 16], seg(t, 3.5, 8.5)), camMix([0, 4, -2], [22, 3, 0], seg(t, 3.5, 8.5)), { fov: 42 });
    } },
  { // 4 ★ as sombras viram uma sombra gigante
    legenda: 'Ficou gigante!', quem: 'luna', leg: [3.4, 9.6], reels: [1.2, 6.2],
    sons: [[1.0, 'misterio'], [2.6, 'susto'], [3.0, 'tremor']],
    montar() { const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito', 'luna'); const sg = sombra('blokito'); w.grupo.add(sg.raiz); return { w, ps, sg }; },
    animar(t, { ps, sg }) {
      const { blokito: b, luna: l } = ps; base(ps, t); sg.neutro(); b.lanterna(false);
      pos(b, -1.1, 3, 0); pos(l, 1.1, 3, 0);
      const cresce = mola(lin(t, 1.0, 3.0));
      pos(sg, 0, -2.45, 0); sg.raiz.scale.set(mix(1, 2.6, cresce), mix(1, 2.6, cresce), 0.03);
      if (t > 3) sg.bracosCima(1, Math.sin(t * 4) * 0.3);
      if (t > 2.6) { b.abracar(1); l.abracar(1); b.raiz.rotation.y = 0.5; l.raiz.rotation.y = -0.5; b.tremer(t); l.tremer(t + 2); }
      b.rosto(t < 2.6 ? 'surpreso' : 'medo'); l.rosto(t < 2.6 ? 'surpreso' : 'medo');
      cam(camMix([0, 4, 15], [0, 7, 19], seg(t, 1, 4)), [0, 7, -2], { fov: 42, tremor: t > 2.8 && t < 3.6 ? 0.15 : 0, t });
    } },
  { // 5 o Blokito dança e a sombra gigante dança junto
    legenda: 'Dança com ela!', quem: 'luna', leg: [0.8, 5],
    sons: [[1, 'boing'], [3, 'boing'], [5, 'boing'], [7, 'risada']],
    montar() { const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito', 'luna'); const sg = sombra('blokito'); w.grupo.add(sg.raiz); return { w, ps, sg }; },
    animar(t, { ps, sg }) {
      const { blokito: b, luna: l } = ps; base(ps, t); sg.neutro(); b.lanterna(false);
      pos(b, 0, 3, 0); pos(l, 4.5, 4, -0.4); pos(sg, 0, -2.45, 0); sg.raiz.scale.set(2.6, 2.6, 0.03);
      if (t > 1.2) { b.dancar(t, 1); sg.dancar(t, 1); }
      if (t > 6) { l.dancar(t + 0.3, 1); }
      b.rosto(t < 1.2 ? 'medo' : 'feliz'); l.rosto(t < 3 ? 'firme' : 'feliz');
      cam([2, 6, 20], [1, 6.5, -2], { fov: 42 });
    } },
  { // 6 ★ a sombra desenha uma seta para a floresta
    legenda: 'Para a floresta...', quem: 'blokito', leg: [5.6, 9.8], reels: [2.6, 7.6],
    sons: [[2.4, 'giz'], [4.6, 'brilho'], [6, 'whoosh']],
    montar() {
      const w = M.novaCena(); paredeSombra(w); const ps = elenco(w, 'blokito', 'luna'); const sg = sombra('blokito'); w.grupo.add(sg.raiz);
      const preto = new THREE.MeshBasicMaterial({ color: 0x05060f, transparent: true, opacity: 0.85 });
      const haste = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.1), preto); haste.position.set(1.2, 6.5, -2.48); w.grupo.add(haste);
      const ponta = new THREE.Mesh(new THREE.CircleGeometry(1.6, 3), preto); ponta.position.set(13.2, 6.5, -2.47); w.grupo.add(ponta);
      [[30, -8], [34, -12], [26, -14], [38, -6]].forEach(([x, z]) => C.arvore(w.grupo, x, z, { esc: 1.4 }));
      return { w, ps, sg, haste, ponta };
    },
    animar(t, { ps, sg, haste, ponta }) {
      const { blokito: b, luna: l } = ps; base(ps, t); sg.neutro(); b.lanterna(false);
      pos(b, -1.4, 3, 0); pos(l, 1.4, 3, 0); pos(sg, 0, -2.45, 0); sg.raiz.scale.set(2.6, 2.6, 0.03);
      const desenha = seg(t, 2.4, 4.6);
      sg.apontar(1, 0); sg.bracos[0].rotation.z = -1.4 - Math.sin(t * 8) * 0.1 * (desenha > 0 && desenha < 1);
      haste.scale.x = Math.max(0.01, desenha * 12); haste.position.x = 1.2 + desenha * 6; // cresce da mão para a direita
      ponta.visible = desenha > 0.95; ponta.scale.setScalar(seg(t, 4.5, 4.9));
      if (t > 5.6) { b.raiz.rotation.y = mix(0, Math.PI / 2, seg(t, 5.6, 6.2)); l.raiz.rotation.y = b.raiz.rotation.y; l.apontar(1, 1); }
      b.rosto(t < 4.6 ? 'surpreso' : 'firme'); l.rosto(t < 4.6 ? 'surpreso' : 'firme');
      cam(camMix([0, 6, 18], [14, 6, 18], seg(t, 5.8, 9.6)), camMix([3, 6, -2], [30, 4, -8], seg(t, 5.8, 9.6)), { fov: 44 });
    } },
] };

// ---------------- EP. 5 — O ônibus da meia-noite ----------------
EP[5] = { titulo: 'O ônibus da meia-noite', cenas: [
  { // 1 ★ ônibus sem motorista para e abre a porta
    legenda: 'Sem motorista!', quem: 'blokito', leg: [4.6, 9.6], reels: [1.2, 6.2],
    sons: [[0.2, 'motor'], [3.6, 'freio'], [4.6, 'porta'], [5, 'susto']],
    montar() { const w = M.novaCena(); S.vila(w, { luzesReais: 2 }); const bus = S.onibus(w, -60, 1, 0); const ps = elenco(w, 'blokito', 'luna'); pos(ps.blokito, 4, 5, -Math.PI / 2 + 0.6); pos(ps.luna, 7, 5.6, -Math.PI / 2 + 0.6); return { w, bus, ps }; },
    animar(t, { bus, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const k = 1 - (1 - seg(t, 0, 4)) ** 1; const x = mix(-60, -3, 1 - (1 - lin(t, 0, 4)) ** 2.4);
      bus.g.position.x = x; bus.g.rotation.z = t > 3.6 && t < 4.2 ? Math.sin((t - 3.6) * 18) * 0.02 : 0;
      bus.rodas.forEach((r) => (r.rotation.y = 0, r.rotation.z = -x * 0.7));
      bus.porta.position.x = 6.6 + seg(t, 4.6, 5.2) * 1.8;
      [b, l].forEach((p, i) => { if (t > 4.8) { p.raiz.position.y = pulo(t, 4.8 + i * 0.1, 0.4, 0.9); p.tremer(t + i, 0.4); } });
      b.rosto(t < 3 ? 'normal' : t < 4.8 ? 'surpreso' : 'medo'); l.rosto(t < 3 ? 'normal' : 'surpreso');
      cam(camMix([2, 5, 24], [3, 4.6, 19], seg(t, 0, 10)), [1, 3.6, 1], { fov: 40 });
    } },
  { // 2 entram na ponta dos pés, os bancos pulam
    legenda: 'Vamos entrar?', quem: 'luna', leg: [1.2, 6],
    sons: [[1.5, 'passos'], [4, 'boing'], [5.2, 'boing'], [6.4, 'boing']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const od = S.onibusDentro(w); const ps = elenco(w, 'luna', 'blokito'); return { w, od, ps }; },
    animar(t, { od, ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true, 0.6);
      anda(l, t, 0.5, 9, [16, 0], [-6, 0], { passo: 5 }); anda(b, t, 1.2, 9.6, [17, 0.6], [-4, 0.6], { passo: 5 });
      [l, b].forEach((p) => { p.agachar(0.35); p.bracos[0].rotation.x = -0.8; });
      od.bancos.forEach((bn, i) => { const pulou = pulo(t, 3.8 + (i % 6) * 0.55, 0.4, 0.6); bn.position.y = pulou; bn.scale.y = 1 + pulou * 0.2; });
      l.rosto('firme'); b.rosto(t < 3.8 ? 'medo' : 'surpreso');
      cam([-14, 7, 3.5], [l.raiz.position.x, 3, 0], { fov: 48 });
    } },
  { // 3 o Blokito acha a passagem com o desenho da chave
    legenda: 'Passagem para quem?', quem: 'blokito', leg: [3.2, 9.6],
    sons: [[1.6, 'papel'], [3, 'brilho']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); S.onibusDentro(w); const ps = elenco(w, 'blokito', 'luna'); const pass = papel(2.2, 1.2, (c, w2, h2) => desenho.passagem(c, w2, h2), { brilho: 0.4 }); w.grupo.add(pass); return { w, ps, pass }; },
    animar(t, { ps, pass }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, 0, 0, Math.PI / 2 + 0.6); pos(l, -3, -2.5, Math.PI / 2);
      const pega = seg(t, 1.2, 2.2), mostra = seg(t, 2.4, 3.2);
      b.agachar(pega * (1 - mostra)); b.bracos[0].rotation.x = mix(-0.8, -1.7, mostra); b.bracos[1].rotation.x = mix(-0.8, -1.7, mostra);
      const mao = new THREE.Vector3(); b.mao[0].getWorldPosition(mao);
      pass.position.set(mix(1.5, mao.x + 0.6, pega), mix(1.0, mao.y + 0.4, pega), mix(1.2, mao.z + 0.8, pega));
      pass.rotation.set(mix(-Math.PI / 2, 0, pega), mix(0, Math.PI / 2 + 0.6, pega), 0);
      b.rosto(t < 2.4 ? 'firme' : 'surpreso'); l.rosto('surpreso');
      cam(camMix([8, 6.5, 0.4], [6, 5.8, 0.2], seg(t, 0, 10)), [0.6, 3.4, 0.3], { fov: 42 });
    } },
  { // 4 ★ o ônibus acelera e eles deslizam
    legenda: 'Ele acelerou!', quem: 'blokito', leg: [1.4, 7.5], reels: [1, 6],
    sons: [[0.8, 'motor'], [1.2, 'susto'], [2.5, 'whoosh'], [4.5, 'whoosh'], [6.5, 'whoosh']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const od = S.onibusDentro(w); const ps = elenco(w, 'blokito', 'luna'); const linhas = FX.particulas(w.grupo, 40, { cor: 0xffffff, tam: 0.2, caixa: [40, 4, 0.5], centro: [0, 6, -6.6], seed: 5 }); return { w, od, ps, linhas }; },
    animar(t, { od, ps, linhas }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const lado = Math.sin(t * 2.2) * 3.4 * seg(t, 1, 1.6);
      pos(b, -2 + lado * 0.3, lado - 0.8, Math.PI / 2 + lado * 0.2); pos(l, 2 + lado * 0.3, lado + 0.8, Math.PI / 2 + lado * 0.2);
      [b, l].forEach((p, i) => { p.corpo.rotation.z = -Math.cos(t * 2.2) * 0.4 * seg(t, 1, 1.6); p.bracosCima(0.6 * seg(t, 1, 1.4), Math.sin(t * 10 + i) * 0.3); p.pernasVoando(t, 0.3); });
      linhas.forEach((p) => { p.m.scale.set(1 + 6 * seg(t, 1, 2), 0.2, 1); p.m.position.x = ((p.base.x - t * 60 * p.vel) % 40 + 40) % 40 - 20; });
      od.bancos.forEach((bn, i) => (bn.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.3));
      b.rosto(t < 1 ? 'normal' : 'medo'); l.rosto(t < 1 ? 'normal' : 'surpreso');
      cam([-12, 6, 0], [0, 3, 0], { fov: 46, tremor: t > 1 ? 0.12 : 0, t });
    } },
  { // 5 Luna pega o volante e faz a curva (tudo inclina)
    legenda: 'Deixa comigo!', quem: 'luna', leg: [0.8, 5],
    sons: [[0.6, 'motor'], [2.4, 'pulo'], [4.0, 'pneu'], [5, 'whoosh'], [8.5, 'vitoria']],
    montar() { const w = M.novaCena({ ceu: false, fog: false }); const od = S.onibusDentro(w); const ps = elenco(w, 'luna', 'blokito'); const linhas = FX.particulas(w.grupo, 30, { cor: 0xffffff, tam: 0.2, caixa: [40, 3, 0.4], centro: [0, 6, 5.4], seed: 5 }); return { w, od, ps, linhas }; },
    animar(t, { od, ps, linhas }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      // Luna corre até o volante e pula no lugar do motorista
      anda(l, t, 0, 2.2, [6, 0], [15.6, -2.5], { correr: true });
      if (t >= 2.2) { pos(l, 15.6, -2.5, Math.PI / 2, pulo(t, 2.2, 0.5, 1)); l.bracos.forEach((br) => (br.rotation.x = -1.4)); }
      const curva = t > 3.6 && t < 6.6 ? Math.sin((t - 3.6) / 3 * Math.PI) : 0; // 0→1→0
      od.volante.rotation.z = -curva * 2.4 + (t > 2.4 && t < 3.6 ? Math.sin(t * 9) * 0.2 : 0);
      if (t > 2.4) l.bracos[0].rotation.z = -curva * 0.6;
      // todo mundo e os bancos inclinam para o lado da curva
      pos(b, mix(6, 11, seg(t, 0.4, 2.6)), 0.6 + curva * 2.6, Math.PI / 2, 0);
      [l, b].forEach((p, i) => { p.corpo.rotation.z = -curva * 0.45; if (i === 1) { if (t < 2.6) p.andar(t * 12, 1, true); else { p.bracosCima(curva, Math.sin(t * 12) * 0.3); p.pernasVoando(t, curva * 0.5); } } });
      od.bancos.forEach((bn, i) => { bn.rotation.x = curva * 0.12; bn.position.y = Math.abs(Math.sin(t * 8 + i)) * 0.15; });
      linhas.forEach((p) => { p.m.scale.set(6, 0.2, 1); p.m.position.x = ((p.base.x - t * 70 * p.vel) % 40 + 40) % 40 - 20; p.m.visible = t > 3; });
      l.rosto(t < 3.6 ? 'firme' : t < 6.6 ? 'firme' : 'feliz'); b.rosto(t < 3.6 ? 'surpreso' : t < 6.6 ? 'medo' : 'feliz');
      cam([19.4, 7, 2.4], [12.5, 3.6, -0.6], { fov: 52, tremor: curva > 0.1 ? 0.12 : 0.03, t });
    } },
  { // 6 ★ o ônibus para na floresta e uma lanterna acende entre as árvores
    legenda: 'Ele está esperando', quem: 'luna', leg: [5.2, 9.8], reels: [3.2, 8.2],
    sons: [[0.4, 'freio'], [2, 'passos'], [4.6, 'misterio'], [5, 'brilho']],
    montar() { const w = M.novaCena(); S.floresta(w, { cogumelos: 0 }); const bus = S.onibus(w, -14, 6, 0); const ps = elenco(w, 'blokito', 'luna', 'vigia'); pos(ps.vigia, 0.5, -16, 0); return { w, bus, ps }; },
    animar(t, { ps }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(true);
      // descem do ônibus e param de frente para a câmera; a lanterna acende ATRÁS deles
      anda(b, t, 0.8, 3.2, [-7, 9], [-2.2, 3.6]); anda(l, t, 1.2, 3.6, [-7, 9], [2.2, 3.8]);
      if (t > 3.2) b.raiz.rotation.y = 0; if (t > 3.6) l.raiz.rotation.y = 0;
      const vira = seg(t, 6.6, 7.4);
      if (t > 6.6) { b.raiz.rotation.y = mix(0, Math.PI * 0.8, vira); l.raiz.rotation.y = mix(0, -Math.PI * 0.8, vira); }
      g.raiz.visible = t > 4.6; g.tronco.visible = false; g.pernas.forEach((p) => (p.visible = false)); g.bracos[1].visible = false; g.pescoco.visible = t > 8; g.extras.cachecol.visible = false; g.extras.aura.visible = false;
      g.extras.luz.intensity = 40 * seg(t, 4.6, 5.4); g.extras.brilhoL.material.opacity = seg(t, 4.6, 5.4); g.extras.brilhoL.scale.setScalar(3 + Math.sin(t * 3) * 0.3);
      b.rosto(t < 6.6 ? 'normal' : 'surpreso'); l.rosto(t < 6.6 ? 'feliz' : 'surpreso');
      const vai = seg(t, 7.6, 9.8);
      cam(camMix([0, 4.4, 15], [0.4, 6.5, 10], vai), camMix([0, 4, -6], [0.5, 5, -16], vai), { fov: mix(42, 24, vai) });
    } },
] };

// ---------------- EP. 6 — A floresta que sussurra ----------------
EP[6] = { titulo: 'A floresta que sussurra', cenas: [
  { // 1 ★ as árvores viram para olhar
    legenda: 'As árvores olharam!', quem: 'blokito', leg: [4.6, 9.6], reels: [1.6, 6.6],
    sons: [[1.4, 'madeira'], [2.6, 'madeira'], [3.8, 'madeira'], [4.4, 'susto']],
    montar() { const w = M.novaCena(); const f = S.floresta(w, { rostos: true, cogumelos: 0 }); const ps = elenco(w, 'blokito'); pos(ps.blokito, 0, 4, Math.PI); return { w, f, ps }; },
    animar(t, { f, ps }) {
      const b = ps.blokito; base(ps, t); b.lanterna(true);
      f.arvores.forEach((a, i) => { const vira = seg(t, 1.2 + (i % 6) * 0.5, 1.8 + (i % 6) * 0.5); const alvo = angulo(a.position.x, a.position.z, 0, 4); a.rotation.y = mix(alvo + Math.PI * 0.6, alvo, vira); });
      b.raiz.rotation.y = Math.PI + Math.sin(t * 1.4) * 0.6 * (t < 4.4);
      if (t > 4.4) { b.tremer(t); b.abracar(0.6); }
      b.rosto(t < 1.4 ? 'normal' : t < 4.4 ? 'surpreso' : 'medo');
      cam(camMix([0, 9, 18], [0, 6, 14], seg(t, 0, 10)), [0, 4, -4], { fov: 44, tremor: t > 4.4 && t < 5 ? 0.12 : 0, t });
    } },
  { // 2 cogumelos acendem a cada passo
    legenda: 'Cada passo acende', quem: 'luna', leg: [3, 9.6],
    sons: [[1, 'passos'], [2, 'brilho'], [3.5, 'brilho'], [5, 'brilho'], [6.5, 'brilho']],
    montar() { const w = M.novaCena(); const f = S.floresta(w); const ps = elenco(w, 'luna', 'blokito'); return { w, f, ps }; },
    animar(t, { f, ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true, 0.5);
      anda(l, t, 0.5, 9.5, [-6, 8], [-6, -16], { passo: 6 }); anda(b, t, 1, 10, [-6.5, 10], [-6.5, -14], { passo: 6 });
      [l, b].forEach((p) => { p.agachar(0.25); p.bracos[0].rotation.x = -0.5; });
      f.cogs.forEach((c) => { const dz = Math.min(...[l, b].map((p) => Math.abs(p.raiz.position.z - c.position.z))); c.acender(Math.max(c.userData.ac || 0, dz < 1.6 ? 1 : 0)); if (dz < 1.6) c.userData.ac = 1; });
      l.rosto(t < 2 ? 'firme' : 'feliz'); b.rosto(t < 3 ? 'medo' : 'feliz');
      cam([6, 4, l.raiz.position.z + 9], [-6, 1.5, l.raiz.position.z - 2], { fov: 44 });
    } },
  { // 3 a placa com o desenho de dois amigos
    legenda: 'Um desenho antigo', quem: 'luna', leg: [3.6, 9.6],
    sons: [[1.2, 'passos'], [3.2, 'brilho']],
    montar() { const w = M.novaCena(); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'luna', 'blokito'); const placa = papel(3.2, 2.4, (c, w2, h2) => desenho.amigos(c, w2, h2), { brilho: 0.35 }); placa.position.set(0, 3.2, -1); w.grupo.add(placa); const poste = bloco(0.4, 2.2, 0.4, 0x7a4a24); poste.position.set(0, 1.1, -1.1); w.grupo.add(poste); return { w, ps, placa }; },
    animar(t, { ps }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(true);
      anda(l, t, 0.4, 2.6, [-7, 5], [-2.9, 0.4]); anda(b, t, 0.8, 3, [7, 6], [3, 0.6]);
      if (t > 2.6) l.raiz.rotation.y = 1.75; if (t > 3) b.raiz.rotation.y = -1.75;
      if (t > 3.2) l.apontar(seg(t, 3.2, 3.6), 0);
      l.rosto(t < 3 ? 'normal' : 'surpreso'); b.rosto(t < 3 ? 'normal' : t < 6 ? 'surpreso' : 'triste');
      cam(camMix([0, 4.6, 14], [0, 4, 11], seg(t, 2.5, 6)), [0, 3.1, -1], { fov: 42 });
    } },
  { // 4 ★ um galho agarra o Blokito e levanta
    legenda: 'Me solta!', quem: 'blokito', leg: [2.6, 9.4], reels: [2, 7],
    sons: [[1.4, 'madeira'], [2.2, 'susto'], [2.4, 'whoosh']],
    montar() { const w = M.novaCena(); S.floresta(w, { rostos: true, cogumelos: 0 }); const ps = elenco(w, 'blokito', 'luna'); const galho = new THREE.Group(); galho.position.set(-5.5, 8, -1); w.grupo.add(galho); for (let i = 0; i < 6; i++) { const g = bloco(1.2, 0.7, 0.7, 0x6a3f1e); g.position.x = i * 1.1; galho.add(g); } return { w, ps, galho }; },
    animar(t, { ps, galho }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      const estica = seg(t, 1.2, 2.2), ergue = seg(t, 2.3, 3.6);
      galho.children.forEach((g, i) => (g.position.x = i * 1.1 * mix(0.4, 1, estica)));
      galho.rotation.z = mix(-0.5, 0.25, ergue) + Math.sin(t * 3) * 0.06;
      const ponta = new THREE.Vector3(); galho.children[5].getWorldPosition(ponta);
      pos(b, t < 2.3 ? 0.6 : ponta.x + 0.2, 1, 0.4, t < 2.3 ? 0 : Math.max(0, ponta.y - 5.6));
      if (t > 2.3) { b.pernasVoando(t, 1); b.bracos[0].rotation.z = -1.8 + Math.sin(t * 14) * 0.6; b.corpo.rotation.z = Math.sin(t * 4) * 0.2; }
      pos(l, 4, 2.5, -0.6); if (t > 2.6) { l.bracosCima(0.7, Math.sin(t * 10) * 0.3); l.raiz.position.y = pulo(t % 1.1, 0.1, 0.5, 0.6); }
      b.rosto(t < 2.2 ? 'normal' : 'medo'); l.rosto(t < 2.6 ? 'normal' : 'firme');
      cam([2, 6, 17], [0, 5.5, 0], { fov: 42 });
    } },
  { // 5 Luna balança no cipó e resgata o Blokito
    legenda: 'Peguei você!', quem: 'luna', leg: [3.4, 9.4],
    sons: [[0.6, 'whoosh'], [2.4, 'whoosh'], [3.2, 'pop'], [6.2, 'queda'], [7, 'vitoria']],
    montar() { const w = M.novaCena(); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'luna', 'blokito'); const cipo = new THREE.Group(); cipo.position.set(0, 16, -1); w.grupo.add(cipo); for (let i = 0; i < 10; i++) { const c = bloco(0.3, 1.1, 0.3, 0x2e9a3a); c.position.y = -i * 1.1 - 0.5; cipo.add(c); } return { w, ps, cipo }; },
    animar(t, { ps, cipo }) {
      const { luna: l, blokito: b } = ps; base(ps, t); b.lanterna(false);
      const ang = t < 5.8 ? Math.cos(t * 1.4) * 1.0 : 0; cipo.rotation.z = ang;
      const ponta = new THREE.Vector3(0, -10.8, 0).applyMatrix4(cipo.matrixWorld); cipo.updateMatrixWorld();
      const solta = seg(t, 5.8, 6.4);
      pos(l, mix(ponta.x, 1.5, solta), -1, Math.PI / 2, mix(ponta.y - 6, 0, solta));
      l.bracos.forEach((br) => (br.rotation.x = -3 * (1 - solta))); if (t < 5.8) l.pernas.forEach((p) => (p.rotation.x = -0.6));
      // Blokito preso no galho até a Luna pegar (t≈3.2)
      const pego = t > 3.2;
      pos(b, pego ? l.raiz.position.x - 1.2 : 4.5, -1, Math.PI / 2, pego ? l.raiz.position.y : 5.6);
      if (!pego) { b.pernasVoando(t, 1); } else if (t < 5.8) { b.abracar(1); b.pernasVoando(t, 0.4); }
      if (t > 6.2) { l.bracosCima(1, Math.sin(t * 10) * 0.2); b.raiz.rotation.y = -Math.PI / 2 + 0.5; }
      l.rosto(t < 3.2 ? 'firme' : 'feliz'); b.rosto(t < 3.2 ? 'medo' : t < 6.2 ? 'surpreso' : 'feliz');
      cam([0, 6.5, 14], [0, 5.5, -1], { fov: 48 });
    } },
  { // 6 ★ terceira chave no galho mais alto
    legenda: 'Terceira chave!', quem: 'blokito', leg: [4.6, 9.8], reels: [3.6, 8.6],
    sons: [[1.0, 'brilho'], [3.8, 'brilho'], [4.6, 'vitoria']],
    montar() { const w = M.novaCena(); S.floresta(w, { cogumelos: 0 }); const alta = C.arvore(w.grupo, 0, -6, { alt: 12, esc: 1.2 }); const chave = C.chave(w.grupo, 2.2, 17, -4.4); const brilhos = FX.particulas(w.grupo, 24, { cor: 0xffe27a, tam: 0.3, caixa: [4, 4, 2], centro: [2.2, 17, -4.4], seed: 3 }); const ps = elenco(w, 'blokito', 'luna'); pos(ps.blokito, -1.4, 3, Math.PI); pos(ps.luna, 1.8, 3.2, Math.PI); return { w, chave, brilhos, ps }; }, // de costas p/ árvore: a câmera fica na frente deles
    animar(t, { chave, brilhos, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      chave.rotation.y = t * 2; chave.position.y = 17 + Math.sin(t * 2) * 0.3;
      brilhos.forEach((p) => { p.m.material.opacity = 0.5 + Math.sin(t * 4 + p.fase) * 0.5; p.m.position.y = p.base.y + Math.sin(t + p.fase) * 0.5; });
      const olha = seg(t, 1, 3.8);
      [b, l].forEach((p) => { p.olhar(0, -0.6 * olha); });
      if (t > 4.6) { b.bracosCima(1, Math.sin(t * 12) * 0.25); b.raiz.position.y = pulo((t - 4.6) % 0.7, 0, 0.6, 1.2); l.apontar(1, 1); l.bracos[1].rotation.x = -2.6; }
      b.rosto(t < 3.8 ? 'surpreso' : 'feliz'); l.rosto(t < 3.8 ? 'surpreso' : 'feliz');
      const sobe = seg(t, 0.8, 3.6), volta = seg(t, 4.4, 5.8);
      cam([5, 3.2, -1.5], camMix(camMix([0, 3.8, 3], [2.2, 16, -4.4], sobe), [0, 4, 3], volta), { fov: 48 });
    } },
] };

// ---------------- EP. 7 — O Vigia aparece ----------------
EP[7] = { titulo: 'O Vigia aparece', cenas: [
  { // 1 ★ lanterna dourada flutua na névoa
    legenda: 'Ele chegou...', quem: 'luna', leg: [4.4, 9.6], reels: [1.6, 6.6],
    sons: [[0.6, 'misterio'], [3, 'passos'], [4.6, 'brilho']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 10, 60] }); S.floresta(w, { nevoa: true, cogumelos: 0 }); const ps = elenco(w, 'vigia', 'blokito', 'luna'); pos(ps.blokito, -4, 8, Math.PI * 0.9); pos(ps.luna, 4, 8.4, -Math.PI * 0.9); return { w, ps }; },
    animar(t, { ps }) {
      const { vigia: g, blokito: b, luna: l } = ps; base(ps, t); b.lanterna(true);
      g.raiz.position.set(Math.sin(t * 0.6) * 1.2, 0, mix(-26, -4, seg(t, 0.5, 9)));
      g.raiz.rotation.y = 0; g.andar(t * 4, 0.6);
      g.bracos[0].rotation.x = -1.2; g.extras.lanterna.position.y = -0.55 + Math.sin(t * 2) * 0.2;
      [b, l].forEach((p, i) => { p.tremer(t + i, 0.6); p.abracar(0.4); });
      b.rosto('medo'); l.rosto(t < 4 ? 'firme' : 'surpreso');
      cam(camMix([0, 4.5, 23], [0, 5, 19], seg(t, 0, 10)), [0, 4.5, -6], { fov: 40 });
    } },
  { // 2 escondidos atrás do barril tremendo
    legenda: 'Não faz barulho', quem: 'luna', leg: [1.4, 8],
    sons: [[2, 'passos'], [5, 'passos']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 10, 60] }); S.floresta(w, { nevoa: true, cogumelos: 0 }); const barril = C.barril(w.grupo, 0, 2); const ps = elenco(w, 'blokito', 'luna', 'vigia'); return { w, barril, ps }; },
    animar(t, { ps }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(false);
      pos(b, -0.9, 0, Math.PI); pos(l, 0.9, -0.1, Math.PI);
      [b, l].forEach((p, i) => { p.agachar(0.8); p.tremer(t + i, 0.6); });
      l.bracos[1].rotation.x = -2.4; l.bracos[1].rotation.z = -0.5; // "shhh"
      pos(g, mix(-16, 14, lin(t, 0.5, 9.5)), 14, Math.PI / 2); g.andar(t * 5, 0.8);
      b.rosto('medo'); l.rosto('firme');
      cam([1.2, 3.6, -9], [0, 3, 4], { fov: 46 });
    } },
  { // 3 ATCHIM: o barril sai rolando
    legenda: 'ATCHIM!', quem: 'blokito', leg: [3.2, 8],
    sons: [[3.1, 'atchim'], [3.4, 'boing'], [4, 'rolando']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 10, 60] }); S.floresta(w, { nevoa: true, cogumelos: 0 }); const barril = C.barril(w.grupo, 0, 2); const ps = elenco(w, 'blokito', 'luna'); return { w, barril, ps }; },
    animar(t, { barril, ps }) {
      const { blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(b, -0.9, 0, 0); pos(l, 0.9, -0.1, 0);
      [b, l].forEach((p) => p.agachar(t < 3.3 ? 0.8 : 0.8 * (1 - seg(t, 4, 5))));
      if (t > 1.5 && t < 3.1) { b.pescoco.rotation.x = -0.4 * seg(t, 1.5, 3); b.esticar(seg(t, 1.5, 3) * 0.6); }
      if (t > 3.1 && t < 3.5) { b.pescoco.rotation.x = 0.5; b.esmagar(1); }
      const rola = seg(t, 3.3, 6.5);
      barril.position.set(mix(0, 14, rola), 1.1 * (rola > 0) , 2); barril.rotation.set(Math.PI / 2 * (rola > 0), 0, -rola * 12);
      b.rosto(t < 1.5 ? 'medo' : t < 3.1 ? 'surpreso' : t < 4 ? 'medo' : 'triste'); l.rosto(t < 3.3 ? 'firme' : 'medo');
      cam(camMix([0, 4, 9], [2, 4, 11], seg(t, 3, 7)), [1, 2.4, 0], { fov: 42, tremor: t > 3.1 && t < 3.4 ? 0.15 : 0, t });
    } },
  { // 4 ★ o Vigia se inclina sobre eles
    legenda: 'Pegou a gente!', quem: 'blokito', leg: [3.2, 9.6], reels: [1.6, 6.6],
    sons: [[1.2, 'passos'], [2.8, 'susto'], [3.2, 'tremor']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 10, 60] }); S.floresta(w, { nevoa: true, cogumelos: 0 }); const ps = elenco(w, 'blokito', 'luna', 'vigia'); return { w, ps }; },
    animar(t, { ps }) {
      const { blokito: b, luna: l, vigia: g } = ps; base(ps, t); b.lanterna(true);
      pos(b, -1.4, 3, Math.PI * 0.95); pos(l, 1.4, 3, -Math.PI * 0.95);
      pos(g, 0, mix(-6, -2.2, seg(t, 0.8, 2.6)), 0); if (t < 2.6) g.andar(t * 5, 1);
      g.corpo.rotation.x = 0.45 * seg(t, 2.4, 3.2); [b, l].forEach((p) => p.olhar(0, -0.5 * seg(t, 2.8, 3.4))); g.rosto(t < 4.5 ? 'surpreso' : 'normal');
      g.bracos[0].rotation.x = -1.2; g.bracos[1].rotation.x = -0.8 * seg(t, 2.6, 3.4);
      [b, l].forEach((p, i) => { if (t > 2.8) { p.tremer(t + i); p.esmagar(0.3); } });
      b.rosto(t < 2.8 ? 'firme' : 'medo'); l.rosto(t < 2.8 ? 'firme' : 'medo');
      cam(camMix([11, 3, 7], [9, 2.6, 6], seg(t, 0, 10)), [0, 4.6, 0.4], { fov: 46, tremor: t > 3 && t < 3.8 ? 0.15 : 0, t });
    } },
  { // 5 todos se assustam e correm em círculos
    legenda: 'Ele também se assustou?!', quem: 'luna', leg: [3.6, 9.8],
    sons: [[0.6, 'susto'], [1, 'passos'], [4, 'boing'], [7, 'risada']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 14, 70] }); S.floresta(w, { cogumelos: 0 }); const ps = elenco(w, 'blokito', 'luna', 'vigia'); return { w, ps }; },
    animar(t, { ps }) {
      base(ps, t); ps.blokito.lanterna(true);
      Object.values(ps).forEach((p, i) => {
        const a = t * 2.2 + i * (Math.PI * 2 / 3), r = 5;
        pos(p, Math.cos(a) * r, Math.sin(a) * r, -a, pulo((t + i * 0.3) % 0.9, 0, 0.45, 0.5));
        p.andar(t * 16, 1, true); p.bracosCima(0.9, Math.sin(t * 15 + i) * 0.4);
        p.rosto(t < 6 ? (p.tipo === 'vigia' ? 'surpreso' : 'medo') : (p.tipo === 'vigia' ? 'feliz' : 'surpreso'));
      });
      cam([0, 12, 16], [0, 2, 0], { fov: 44 });
    } },
  { // 6 ★ o Vigia senta sozinho, triste
    legenda: 'Será que ele é mau?', quem: 'blokito', leg: [5, 9.8], reels: [3.4, 8.4],
    sons: [[1, 'triste'], [4.6, 'hum']],
    montar() { const w = M.novaCena({ fog: [0x2a3466, 10, 60] }); S.floresta(w, { cogumelos: 0 }); const tronco = bloco(5, 1, 1.4, 0x7a4a24); tronco.position.set(0, 0.5, -1); w.grupo.add(tronco); const ps = elenco(w, 'vigia', 'blokito', 'luna'); return { w, ps }; },
    animar(t, { ps }) {
      const { vigia: g, blokito: b, luna: l } = ps; base(ps, t); b.lanterna(false);
      pos(g, 0, -1, 0, 1); g.sentar(1); g.pescoco.rotation.x = 0.35; g.rosto('triste');
      g.bracos[0].rotation.x = mix(-1.0, -0.2, seg(t, 1, 3)); g.extras.luz.intensity = mix(28, 10, seg(t, 1, 3));
      // os dois espiam atrás da árvore
      pos(b, 6.4, 3.4, -Math.PI / 2 + 0.4); pos(l, 7.6, 4.8, -Math.PI / 2 + 0.4);
      b.corpo.rotation.z = 0.25 * seg(t, 3, 4); l.corpo.rotation.z = 0.25 * seg(t, 3.4, 4.4);
      b.rosto(t < 5 ? 'surpreso' : 'triste'); l.rosto('triste');
      cam(camMix([0, 3.5, 13], [4, 4, 12], seg(t, 3, 9)), camMix([0, 3.4, -1], [3, 3.4, 0], seg(t, 3, 9)), { fov: 40 });
    } },
] };
