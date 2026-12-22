// ============================================================
// episodios.js — Série "Ilhas Perdidas" (v2, vertical 15 s)
// Elenco fixo: Kiko, Mel e o Encapuzado (Sombra).
// Cada episódio = um mundo montado uma vez + uma lista de planos (cortes rápidos).
// Plano: { ate: segundo em que o plano termina, cam(t), anim(t) }
// Falas: [segundo, quem, texto] -> viram voz (Kokoro), boca mexendo e legenda.
// ============================================================
import * as M from './motor2.js';
const { mix, mixV, seg, lin, pulo, mola, clamp } = M;

export const EP = {};

// mundo padrão: ilha principal com caminho, ilhas ao fundo, cachoeiras, pilares e runas
function mundoIlhas({ ceu, pilares = true } = {}) {
  M.novaCena(); M.ceu(ceu); M.luzes();
  M.ilha(0, 0, 0, 15, { semente: 2, caminho: true });
  const fundo = [[-70, 10, -25, 10, 4], [-60, 22, 30, 8, 6], [40, 18, -70, 11, 8], [55, 8, 40, 9, 10], [-20, 30, -90, 12, 12], [20, 26, 70, 10, 14]];
  fundo.forEach(([x, y, z, r, s]) => M.ilha(x, y, z, r, { semente: s, flores: false }));
  const cachoeiras = [M.cachoeira(-70, 9.5, -16, 4, 45), M.cachoeira(40, 17.5, -60, 5, 50), M.cachoeira(-60, 21.5, 38.5, 3.5, 40, 0)];
  [[-9, -8, 1.1, 3], [-4, 9, 1.0, 5], [12, -10, 1.2, 7], [14, 9, 0.9, 9], [-13, 4, 1.0, 11]].forEach(([x, z, e, s]) => M.arvore(x, 0, z, e, s));
  const p = pilares ? [M.pilar(7, -3.2), M.pilar(7, 3.2), M.pilar(11, -3.2, 10), M.pilar(11, 3.2, 10)] : [];
  // ilha com cachoeira bem atrás do caminho (aparece no plano de quem anda para a câmera)
  M.ilha(-48, 23, -3, 9, { semente: 21, flores: false }); M.arvore(-48, 23, -6, 1.3, 23); M.arvore(-46, 23, 0, 1.0, 25);
  cachoeiras.push(M.cachoeira(-38.6, 22.6, -3, 4, 40, Math.PI / 2));
  const brilhos = M.brilhinhos(40, [0, 5, 0], [30, 8, 24]);
  return { cachoeiras, p, brilhos, animar: (t) => { cachoeiras.forEach((c) => c.animar(t)); brilhos.animar(t); } };
}
const elenco = (...nomes) => Object.fromEntries(nomes.map((n) => { const p = M.personagem(n); M.cena.add(p.raiz); return [n, p]; }));
const por = (p, x, z, rot = 0, y = 0) => { p.raiz.position.set(x, y, z); p.raiz.rotation.y = rot; };
// direção: o modelo olha para +z; rot = Math.PI/2 olha para +x
const X = Math.PI / 2;

// ---------------- EP. 1 — A ilha que não estava no mapa ----------------
EP[1] = {
  titulo: 'A ilha que não estava no mapa',
  falas: [
    [0.35, 'kiko', 'Mel, essa ilha não tava no mapa!'],
    [2.45, 'mel', 'E o chão tá brilhando...'],
    [7.05, 'mel', 'Kiko... atrás de você!'],
    [8.75, 'kiko', 'Aaah!'],
    [9.9, 'sombra', 'Vocês acharam a ilha perdida.'],
    [12.25, 'kiko', 'Quem é você?!'],
    [13.7, 'sombra', 'Logo vão saber.'],
  ],
  sons: [[4.5, 'misterio'], [5.2, 'brilho'], [7.0, 'susto'], [8.6, 'pulo'], [9.0, 'queda'], [9.6, 'whoosh'], [12.2, 'tremor'], [13.6, 'whoosh']],
  montar() {
    const mundo = mundoIlhas();
    const ps = elenco('kiko', 'mel', 'sombra');
    const runa = M.runas(1.5, 0, 8);
    // luz roxa/ciano no esconderijo do Encapuzado (sem ela o pilar some no escuro)
    const luzS = new M.THREE.PointLight(0x9b7bff, 40, 14, 1.6); luzS.position.set(4.5, 5, -6); M.cena.add(luzS);
    const luzS2 = new M.THREE.PointLight(0x45f0ff, 25, 10, 1.6); luzS2.position.set(9, 4, 2.5); M.cena.add(luzS2);
    return { mundo, ps, runa };
  },
  planos: [
    { ate: 4.4, // A: andando pelo caminho, câmera baixa recuando (como a referência)
      anim(t, { ps, runa }) {
        const x = mix(-9, -2.5, t / 4.4);
        por(ps.kiko, x, -0.9, X); por(ps.mel, x - 0.4, 1.0, X);
        ps.kiko.andar(t * 7.5, 1); ps.mel.andar(t * 7.5 + 0.6, 1);
        ps.kiko.expr = t < 2.3 ? 'feliz' : 'surpreso'; ps.mel.expr = t < 2.3 ? 'feliz' : 'surpreso';
        if (t > 2.4) { ps.mel.olhar(0, 0.35); }
        if (t < 2.3) ps.kiko.olhar(-0.5, 0);
        runa.acender(0); ps.sombra.raiz.visible = false;
        return { x };
      },
      cam(t, r) { const x = r.x; M.cam([x + 10.5, 2.3, 1.4], [x, 3.4, 0.1], { fov: 38, abertura: 0.0025 }); } },
    { ate: 7.0, // B: alguém espia atrás do pilar; o chão acende
      anim(t, { ps, runa }) {
        const k = t - 4.4;
        por(ps.kiko, -1.6, -0.9, X); por(ps.mel, -2.0, 1.0, X);
        ps.kiko.andar(t * 7.5, 0.6); ps.mel.andar(t * 7.5 + 0.6, 0.6);
        ps.sombra.raiz.visible = true;
        por(ps.sombra, mix(7.3, 6.5, seg(k, 0, 0.9)), -4.4, -2.14); ps.sombra.tronco.rotation.z = 0.25 * seg(k, 0.3, 1.3);
        ps.sombra.brilhar(seg(k, 0.5, 1.0) * (0.85 + Math.sin(t * 9) * 0.15)); ps.sombra.sorrir(0);
        runa.acender(seg(k, 0.6, 1.6) * (0.7 + Math.sin(t * 6) * 0.3));
      },
      cam(t) { M.cam([-3.2, 4.3, -11.5], [6.2, 3.8, -4.6], { fov: 36, abertura: 0.003 }); } },
    { ate: 9.6, // C: de frente; o chão pisca, eles pulam e caem sentados
      anim(t, { ps, runa }) {
        const k = t - 7.0;
        ps.sombra.raiz.visible = false;
        por(ps.kiko, 1.4, -1.0, X); por(ps.mel, 1.1, 1.0, X);
        runa.acender(k < 1.4 ? 0.6 + Math.sin(t * 25) * 0.4 : 1);
        ps.mel.expr = 'medo'; ps.kiko.expr = k < 1.5 ? 'surpreso' : 'medo';
        ps.mel.apontar(0, seg(k, 0.1, 0.4) * (1 - seg(k, 1.4, 1.6)));
        ps.kiko.olhar(k < 1.5 ? -0.6 * seg(k, 0.6, 1.0) : 0, 0);
        const cai = seg(k, 1.75, 2.1);
        [ps.kiko, ps.mel].forEach((p, i) => { p.raiz.position.y = pulo(k, 1.55 + i * 0.05, 0.45, 1.6); if (k > 1.55 && k < 1.8) p.bracosCima(1); if (k > 1.8) p.sentarChao(cai); });
        return { k };
      },
      cam(t, r) { M.cam([12.5, 3.4, 0.3], [1.2, mix(3.1, 2.5, seg(r.k, 1.6, 2.2)), 0], { fov: 38, tremor: r.k > 1.9 && r.k < 2.3 ? 0.12 : 0, t }); } },
    { ate: 12.2, // D: revelação — o Encapuzado no círculo, braços cruzados
      anim(t, { ps, runa }) {
        const k = t - 9.6;
        ps.sombra.raiz.visible = true;
        por(ps.kiko, 1.4, -1.0, X); por(ps.mel, 1.1, 1.0, X);
        ps.kiko.sentarChao(1); ps.mel.sentarChao(1); ps.kiko.expr = 'medo'; ps.mel.expr = 'medo';
        por(ps.sombra, 9.0, 0, -X); ps.sombra.brilhar(0.9 + Math.sin(t * 7) * 0.1); ps.sombra.sorrir(0);
        ps.sombra.raiz.position.y = Math.sin(t * 2) * 0.08; // flutua de leve
        runa.acender(0.5);
      },
      cam(t) { const k = t - 9.6; M.cam([mix(-4.5, -3.2, k / 2.6), 6.0, 3.4], [9, 3.9, 0], { fov: 32, foco: mix(13.7, 12.4, k / 2.6), abertura: 0.003 }); } },
    { ate: 13.6, // E: close dos dois com medo
      anim(t, { ps }) {
        ps.sombra.raiz.visible = false;
        por(ps.kiko, 1.4, -1.0, X); por(ps.mel, 1.1, 1.0, X);
        ps.kiko.sentarChao(1); ps.mel.sentarChao(1); ps.kiko.expr = 'medo'; ps.mel.expr = 'medo';
        ps.kiko.tremer(t, 0.6); ps.mel.tremer(t + 1, 0.6); ps.mel.encolher(0.5);
      },
      cam(t) { const k = t - 12.2; M.cam([mix(12.5, 11.5, k / 1.4), 3.0, 0.1], [1.25, 2.9, 0], { fov: 34, abertura: 0.004, tremor: 0.03, t }); } },
    { ate: 15.0, // F: close extremo do Encapuzado; o sorriso aparece
      anim(t, { ps }) {
        const k = t - 13.6;
        ps.sombra.raiz.visible = true; por(ps.sombra, 9.0, 0, -X);
        ps.sombra.brilhar(1); ps.sombra.sorrir(seg(k, 0.2, 0.7));
      },
      cam(t) { const k = t - 13.6; M.cam([mix(3.6, 4.0, k / 1.4), 4.0, 0], [9, 3.95, 0], { fov: 34, abertura: 0.005 }); } },
  ],
};
