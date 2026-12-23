// ============================================================
// previa.js — A tela de prévia (o "monitor" do editor)
// ------------------------------------------------------------
// A cada quadro:
//   1. descobre quais camadas aparecem no instante atual (camadasVisuais)
//   2. calcula animação/transição de cada uma (valorMov, alfaEm)
//   3. desenha tudo num <canvas>, de baixo para cima
// O som sai dos próprios <video>/<audio>, sincronizados com a agulha.
// Tudo vem de /shared/modelo.js: a mesma regra que a exportação usa.
// ============================================================
import {
  FORMATOS, camadasVisuais, fontesDeAudio, valorMov, alfaEm, tamanhoBase, movimentoConteudo,
  filtroCorCSS, ganhoEm, tempoNaFonte,
} from '/shared/modelo.js';
import { estado } from './estado.js';
import { desenharTexto } from './texto.js';

const urlMidia = (m) => `/arquivos/midias/${encodeURIComponent(m.arquivo)}`;

export class Previa {
  constructor(canvas, moldura, area) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.moldura = moldura;
    this.area = area;
    this.elementos = new Map(); // clipId -> { el, midiaId }
    this.imagens = new Map();   // midiaId -> HTMLImageElement
    this.offscreen = document.createElement('canvas'); // usado no chroma key
    this.relogio = null;        // { t0, p0 } quando está tocando
    this.pedido = false;
    this.ultimaCamadas = [];
    new ResizeObserver(() => this.ajustarTamanho()).observe(area);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------- TAMANHO DA TELA ----------
  // Cabe na área disponível mantendo a proporção do formato (9:16, 16:9…)
  ajustarTamanho() {
    if (!estado.projeto) return;
    const { W, H } = FORMATOS[estado.projeto.formato];
    const r = this.area.getBoundingClientRect();
    const maxW = Math.max(50, r.width - 28);
    const maxH = Math.max(50, r.height - 28);
    const k = Math.min(maxW / W, maxH / H);
    const cssW = Math.floor(W * k);
    const cssH = Math.floor(H * k);
    this.moldura.style.width = `${cssW}px`;
    this.moldura.style.height = `${cssH}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Resolução interna: no máximo a do vídeo final (não gasta processamento à toa)
    this.canvas.width = Math.min(W, Math.round(cssW * dpr));
    this.canvas.height = Math.round((this.canvas.width * H) / W);
    this.escala = this.canvas.width / W; // pixels da tela por pixel do vídeo (1080p)
    this.cssEscala = cssW / W;
    this.redesenhar();
  }

  redesenhar() { this.pedido = true; }

  // ---------- TOCAR / PAUSAR ----------
  tocar() {
    if (estado.tocando) return;
    if (estado.tempo >= estado.duracao() - 0.05) estado.irPara(0);
    estado.tocando = true;
    this.relogio = { t0: estado.tempo, p0: performance.now() };
    estado.avisar('play');
  }
  pausar() {
    if (!estado.tocando) return;
    estado.tocando = false;
    this.relogio = null;
    for (const { el } of this.elementos.values()) el.pause();
    estado.avisar('play');
    this.redesenhar();
  }
  alternar() { estado.tocando ? this.pausar() : this.tocar(); }

  // ---------- LAÇO PRINCIPAL ----------
  loop() {
    requestAnimationFrame(this.loop);
    if (!estado.projeto) return;
    const agora = performance.now();
    const dt = agora - (this.ultimoTick ?? agora);
    this.ultimoTick = agora;
    if (!estado.tocando && !this.pedido) return;
    this.sincronizarMidias(estado.tempo);
    // "Buffering": se algum vídeo da tela ainda está carregando o quadro, seguramos o relógio
    // e mantemos a última imagem (em vez de piscar preto). Desistimos de esperar após 2 s.
    const esperando = this.esperandoMidia(estado.tempo);
    if (esperando) this.esperaDesde ??= agora; else this.esperaDesde = null;
    const segurar = esperando && agora - this.esperaDesde < 2000;
    if (estado.tocando && this.relogio) {
      if (segurar) this.relogio.p0 += dt; // o tempo "não anda" enquanto carrega
      else {
        const t = this.relogio.t0 + (agora - this.relogio.p0) / 1000;
        if (t >= estado.duracao()) { estado.irPara(estado.duracao()); this.pausar(); } else estado.irPara(t);
      }
    }
    if (segurar) return; // tenta de novo no próximo quadro
    this.pedido = false;
    this.desenhar(estado.tempo);
  }

  // Algum vídeo que deveria aparecer agora ainda não tem o quadro pronto?
  esperandoMidia(t) {
    for (const cam of camadasVisuais(estado.projeto, estado.midias)) {
      if (cam.tipo !== 'midia' && cam.tipo !== 'fundoDesfocado') continue;
      if (cam.midia.tipo !== 'video' || t < cam.inicio || t >= cam.fim) continue;
      const el = this.elementos.get(cam.clip.id)?.el;
      if (!el) return true;
      if (el.ended || (el.duration && tempoNaFonte(cam.clip, t) >= el.duration - 0.06)) continue; // fim do arquivo: nada a esperar
      if (el.readyState < 2 || el.seeking) return true;
    }
    return false;
  }

  // ---------- ELEMENTOS DE MÍDIA ----------
  elementoDoClipe(clip, midia) {
    let item = this.elementos.get(clip.id);
    if (item && item.midiaId === midia.id) return item.el;
    if (item) { item.el.pause(); item.el.removeAttribute('src'); item.el.load(); }
    const el = document.createElement(midia.tipo === 'audio' ? 'audio' : 'video');
    el.src = urlMidia(midia);
    el.preload = 'auto';
    el.playsInline = true;
    el.muted = true;
    // Quando a busca termina, a prévia mostra o quadro novo
    el.addEventListener('seeked', () => this.redesenhar());
    el.addEventListener('loadeddata', () => this.redesenhar());
    this.elementos.set(clip.id, { el, midiaId: midia.id });
    return el;
  }
  imagem(midia) {
    let img = this.imagens.get(midia.id);
    if (!img) {
      img = new Image();
      img.onload = () => this.redesenhar();
      img.src = urlMidia(midia);
      this.imagens.set(midia.id, img);
    }
    return img;
  }

  /**
   * Põe cada vídeo/áudio no ponto certo. Tocando: deixa rodar e só corrige se escapar
   * mais de 0,25 s. Pausado: busca o quadro exato.
   */
  sincronizarMidias(t) {
    const p = estado.projeto;
    const ativos = new Set();
    const sons = new Map(fontesDeAudio(p, estado.midias).map((f) => [f.id, f]));
    const lidar = (clip, midia, visivel) => {
      if (!midia || midia.tipo === 'imagem') return;
      const dentro = t >= clip.inicio && t < clip.inicio + clip.duracao;
      const perto = t >= clip.inicio - 1.5 && t < clip.inicio + clip.duracao;
      if (!perto && !this.elementos.has(clip.id)) return;
      const el = this.elementoDoClipe(clip, midia);
      ativos.add(clip.id);
      const som = sons.get(clip.id);
      el.muted = !som;
      if (som) el.volume = Math.max(0, Math.min(1, ganhoEm(som, t)));
      const alvo = tempoNaFonte(clip, Math.max(t, clip.inicio));
      if (!dentro) {
        if (!el.paused) el.pause();
        // Deixa o próximo clipe "engatilhado" no primeiro quadro
        if (perto && Math.abs(el.currentTime - clip.entrada) > 0.05 && !el.seeking) el.currentTime = clip.entrada;
        return;
      }
      el.playbackRate = clip.velocidade;
      if (estado.tocando) {
        // Perto do fim do arquivo não insiste: o último quadro já está na tela
        const noFim = el.duration && alvo >= el.duration - 0.06;
        if (el.paused) { if (!noFim) { el.currentTime = alvo; el.play().catch(() => {}); } } else if (!noFim && Math.abs(el.currentTime - alvo) > 0.25) el.currentTime = alvo;
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - alvo) > 0.02 && !el.seeking) el.currentTime = alvo;
      }
      void visivel;
    };
    for (const trilha of p.trilhas) {
      if (trilha.tipo === 'texto') continue;
      for (const clip of trilha.clipes) lidar(clip, estado.midias[clip.midiaId], !trilha.oculta);
    }
    // Para tudo que saiu da linha do tempo
    for (const [id, item] of this.elementos) {
      if (!ativos.has(id)) {
        item.el.pause();
        if (!p.trilhas.some((tr) => tr.clipes.some((c) => c.id === id))) { item.el.removeAttribute('src'); item.el.load(); this.elementos.delete(id); }
      }
    }
  }

  // ---------- DESENHO ----------
  desenhar(t) {
    const p = estado.projeto;
    const { W, H } = FORMATOS[p.formato];
    const ctx = this.ctx;
    const r = this.escala || 1;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.fillStyle = p.fundo;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const camadas = camadasVisuais(p, estado.midias);
    this.ultimaCamadas = camadas;
    for (const cam of camadas) {
      if (t < cam.inicio || t >= cam.fim) continue;
      const alfa = alfaEm(cam.alfa, t) * (cam.clip ? cam.clip.opacidade : 1);
      if (alfa <= 0.002) continue;
      const dx = valorMov(cam.mov, 'dx', t);
      const dy = valorMov(cam.mov, 'dy', t);
      const s = valorMov(cam.mov, 's', t);
      ctx.save();
      ctx.globalAlpha = alfa;
      if (cam.tipo === 'cor') {
        ctx.fillStyle = cam.cor;
        ctx.fillRect(dx * W * r, dy * H * r, W * r, H * r);
      } else if (cam.tipo === 'texto') {
        const img = desenharTexto(cam.clip, p.formato, r);
        ctx.translate((cam.clip.x + dx) * W * r, (cam.clip.y + dy) * H * r);
        ctx.scale(s, s);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
      } else {
        this.desenharMidia(ctx, cam, t, { dx, dy, s, W, H, r });
      }
      ctx.restore();
    }
    // Barra de progresso
    if (p.barraProgresso && estado.duracao() > 0) {
      const alturaBarra = Math.max(2, H * 0.006 * r);
      ctx.fillStyle = p.corBarra;
      ctx.fillRect(0, this.canvas.height - alturaBarra, (t / estado.duracao()) * this.canvas.width, alturaBarra);
    }
    ctx.restore();
    estado.avisar('quadro');
  }

  desenharMidia(ctx, cam, t, { dx, dy, s, W, H, r }) {
    const { clip, midia } = cam;
    const fonte = midia.tipo === 'imagem' ? this.imagem(midia) : this.elementos.get(clip.id)?.el;
    if (!fonte) return;
    const iw = fonte.videoWidth || fonte.naturalWidth;
    const ih = fonte.videoHeight || fonte.naturalHeight;
    if (!iw || !ih || (fonte.readyState !== undefined && fonte.readyState < 2)) return;

    if (cam.tipo === 'fundoDesfocado') {
      // Cobre a tela inteira, desfocado e um pouco mais escuro (igual à exportação)
      const k = Math.max(W / iw, H / ih) * 1.06; // 6% a mais: o desfoque não deixa borda escura
      const cor = { ...clip.cor, desfoque: 0 };
      ctx.filter = `blur(${(42 * W / 1080) * r}px) brightness(0.9) ${filtroCorCSS(cor) === 'none' ? '' : filtroCorCSS(cor)}`;
      ctx.translate((0.5 + dx) * W * r, (0.5 + dy) * H * r);
      ctx.scale(s, s);
      ctx.drawImage(fonte, (-iw * k * r) / 2, (-ih * k * r) / 2, iw * k * r, ih * k * r);
      return;
    }
    const { bw, bh } = tamanhoBase(clip, midia, W, H);
    const mc = movimentoConteudo(clip, t - clip.inicio);
    const sw = iw / mc.z;
    const sh = ih / mc.z;
    const sx = (iw - sw) * mc.fx;
    const sy = (ih - sh) * mc.fy;
    ctx.translate((clip.x + dx) * W * r, (clip.y + dy) * H * r);
    ctx.rotate((clip.rotacao * Math.PI) / 180);
    ctx.scale(s * (clip.espelharH ? -1 : 1), s * (clip.espelharV ? -1 : 1));
    ctx.filter = filtroCorCSS(clip.cor, r * W / 1080);
    const dw = bw * r;
    const dh = bh * r;
    if (clip.chroma.ativo) {
      ctx.drawImage(this.chroma(fonte, sx, sy, sw, sh, dw, dh, clip.chroma), -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.drawImage(fonte, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
    }
    if (clip.cor.vinheta) {
      ctx.filter = 'none';
      const g = ctx.createRadialGradient(0, 0, Math.min(dw, dh) * 0.25, 0, 0, Math.hypot(dw, dh) / 2);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${(0.35 + clip.cor.vinheta / 100 * 0.6).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
    }
  }

  // Chroma key: mesma conta do filtro "colorkey" do FFmpeg (distância de cor em RGB)
  chroma(fonte, sx, sy, sw, sh, dw, dh, ch) {
    const w = Math.max(1, Math.min(640, Math.round(dw)));
    const h = Math.max(1, Math.round((dh * w) / Math.max(1, dw)));
    const c = this.offscreen;
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(fonte, sx, sy, sw, sh, 0, 0, w, h);
    const img = x.getImageData(0, 0, w, h);
    const d = img.data;
    const kr = parseInt(ch.cor.slice(1, 3), 16);
    const kg = parseInt(ch.cor.slice(3, 5), 16);
    const kb = parseInt(ch.cor.slice(5, 7), 16);
    const norm = 255 * 255 * 3;
    for (let i = 0; i < d.length; i += 4) {
      const dr = d[i] - kr;
      const dg = d[i + 1] - kg;
      const db = d[i + 2] - kb;
      const dif = Math.sqrt((dr * dr + dg * dg + db * db) / norm);
      const a = ch.suavidade > 0.0001 ? Math.min(1, Math.max(0, (dif - ch.similaridade) / ch.suavidade)) : dif > ch.similaridade ? 1 : 0;
      d[i + 3] = Math.round(d[i + 3] * a);
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Retângulo (em pixels CSS da moldura) do clipe selecionado no instante t,
   * para desenhar a caixa de seleção com as alças de mover/escalar/girar.
   */
  caixaDoClipe(clipId, t) {
    const p = estado.projeto;
    if (!p) return null;
    const { W, H } = FORMATOS[p.formato];
    const cam = this.ultimaCamadas.find((c) => c.id === clipId && (c.tipo === 'midia' || c.tipo === 'texto'));
    if (!cam || t < cam.inicio || t >= cam.fim) return null;
    const k = this.cssEscala;
    const s = valorMov(cam.mov, 's', t);
    const cx = (cam.clip.x + valorMov(cam.mov, 'dx', t)) * W * k;
    const cy = (cam.clip.y + valorMov(cam.mov, 'dy', t)) * H * k;
    if (cam.tipo === 'texto') {
      // O texto já vem girado na imagem; a caixa usa o tamanho sem giro
      const img = desenharTexto({ ...cam.clip, rotacao: 0 }, p.formato, 1);
      return { cx, cy, w: img.width * k * s, h: img.height * k * s, rot: cam.clip.rotacao };
    }
    const { bw, bh } = tamanhoBase(cam.clip, cam.midia, W, H);
    return { cx, cy, w: bw * k * s, h: bh * k * s, rot: cam.clip.rotacao };
  }

  // Captura o quadro atual como imagem (botão "Salvar quadro")
  fotografar() { return this.canvas.toDataURL('image/png'); }
}
