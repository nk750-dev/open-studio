// ============================================================
// limpeza.js — Tela "Limpeza & Versões 3D" do Painel (#/limpeza)
//   1) Escolher o vídeo  2a) Limpar metadados  2b) Criar versões com movimento 3D
// A prévia imita os efeitos no navegador (CSS) para você ver antes de gerar;
// o arquivo final é feito pelo FFmpeg (+ ExifTool) no servidor.
// ============================================================
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function api(url, corpo) {
  const r = await fetch(url, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Algo deu errado. Tente de novo.');
  return d;
}
// Acompanha uma tarefa do servidor até terminar, chamando aoMudar(tarefa) a cada passo
export async function acompanhar(tarefa, aoMudar) {
  for (;;) {
    aoMudar(tarefa);
    if (tarefa.estado === 'pronta') return tarefa.resultado;
    if (tarefa.estado === 'erro' || tarefa.estado === 'cancelada') throw new Error(tarefa.erro || 'Cancelado.');
    await new Promise((r) => setTimeout(r, 700));
    tarefa = await api(`/api/tarefas/${tarefa.id}`);
  }
}

// Como a prévia imita cada cor (o FFmpeg faz a versão de verdade)
const CSS_LOOK = {
  natural: '', vivo: 'contrast(1.08) saturate(1.25)', quente: 'sepia(.18) saturate(1.12)', frio: 'hue-rotate(-12deg) saturate(1.02)',
  cinema: 'contrast(1.12) saturate(.86) brightness(.98)', claro: 'brightness(1.06) contrast(.96)', pb: 'grayscale(1) contrast(1.1)',
};
const AUTO_PREVIA = [
  { estilo: 'camera', look: 'vivo', zoom: 1.04, x: -0.5, y: 0, velocidade: 1.03, espelhar: false },
  { estilo: 'aproximacao', look: 'quente', zoom: 1, x: 0, y: 0, velocidade: 0.97, espelhar: false },
  { estilo: 'cartao3d', look: 'cinema', zoom: 1, x: 0, y: 0, velocidade: 1.04, espelhar: true },
  { estilo: 'camera', look: 'frio', zoom: 1.1, x: -0.3, y: -0.4, velocidade: 1, espelhar: false },
  { estilo: 'aproximacao', look: 'claro', zoom: 1, x: 0.4, y: 0.3, velocidade: 1.02, espelhar: true },
];

const estado = {
  fontes: [], looks: {}, estilos: {}, acabamentos: {}, exiftool: false,
  fonte: null, aba: 'versoes', quantidade: 3, modo: 'auto', qualidade: 'rapida', previaAuto: 0,
  opcoes: { estilo: 'camera', look: 'vivo', zoom: 1.04, x: 0, y: 0, velocidade: 1, espelhar: false, cortarInicio: 0, cortarFim: 0, acabamento: { brilho: true, vinheta: true, grao: false, nitidez: true, flash: true } },
  gancho: '',
  selecionados: new Set(), // vídeos marcados para trabalhar em massa
};
let raiz;

export async function abrirLimpeza(el) {
  raiz = el;
  raiz.innerHTML = '<p class="sub">Carregando…</p>';
  try {
    const d = await api('/api/limpeza/fontes');
    Object.assign(estado, { fontes: d.fontes, looks: d.looks, estilos: d.estilos, acabamentos: d.acabamentos, exiftool: d.exiftool });
    // Atalho do editor: #/limpeza?fonte=export:video.mp4&aba=metadados
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    const pedida = d.fontes.find((f) => f.id === q.get('fonte'));
    if (pedida) estado.fonte = pedida;
    if (['metadados', 'versoes'].includes(q.get('aba'))) estado.aba = q.get('aba');
    if (q.toString()) history.replaceState(null, '', '#/limpeza');
    if (!estado.fonte || !d.fontes.some((f) => f.id === estado.fonte.id)) estado.fonte = d.fontes[0] || null;
  } catch (e) { raiz.innerHTML = `<p class="sub">${esc(e.message)}</p>`; return; }
  desenhar();
}

function desenhar() {
  const f = estado.fonte;
  raiz.innerHTML = `
    <header class="cabeca">
      <div>
        <span class="etapa">PRO · PRIVACIDADE E VERSÕES</span>
        <h1>Limpeza & Versões 3D</h1>
        <p class="sub">Tire do arquivo o que ele revela sobre você e crie versões com movimento e acabamento de cinema para cada conta.</p>
      </div>
      <div class="motores">
        <span class="motor ok">FFmpeg</span>
        <span class="motor ${estado.exiftool ? 'ok' : 'falta'}" title="${estado.exiftool ? 'Segunda varredura de metadados ligada' : 'Instale para uma limpeza ainda mais completa'}">ExifTool${estado.exiftool ? '' : ' · não instalado'}</span>
      </div>
    </header>
    ${estado.exiftool ? '' : '<div class="aviso">Para a limpeza mais completa, instale o ExifTool (uma vez só): <code>sudo apt install -y libimage-exiftool-perl</code> e religue o editor. Sem ele, a limpeza funciona só com o FFmpeg.</div>'}
    <div class="limpeza">
      <article class="cartao fontes">
        <div class="cartao-topo"><h2>1. Escolha os vídeos</h2><span class="nota">${estado.selecionados.size ? `${estado.selecionados.size} marcados` : estado.fontes.length}</span></div>
        <label class="soltar" id="soltar">
          <input type="file" id="enviar-varios" accept="video/*" multiple hidden>
          <b>＋ Enviar vários vídeos</b><span>Arraste aqui ou clique para escolher do computador</span>
        </label>
        ${estado.fontes.length ? `
        <label class="marcar-todos"><input type="checkbox" id="marcar-todos" ${estado.selecionados.size === estado.fontes.length ? 'checked' : ''}> Selecionar todos</label>
        <div class="lista-fontes">${estado.fontes.map((x) => `
          <div class="fonte${f?.id === x.id ? ' ativa' : ''}${estado.selecionados.has(x.id) ? ' marcada' : ''}" data-fonte="${esc(x.id)}" role="button" tabindex="0">
            <input type="checkbox" class="marca" data-marca="${esc(x.id)}" ${estado.selecionados.has(x.id) ? 'checked' : ''} aria-label="Marcar ${esc(x.nome)}">
            <video src="${x.url}#t=0.5" muted preload="metadata"></video>
            <span><b>${esc(x.nome)}</b><small>${x.origem}</small></span>
          </div>`).join('')}</div>`
        : '<p class="sub">Nenhum vídeo ainda. Importe ou exporte um vídeo no <a href="/editor" style="color:#ff8a3d">editor</a>.</p>'}
      </article>
      <article class="cartao palco-limpeza">
        ${f ? `
        <div class="abas-pill">
          <button data-aba="versoes" class="${estado.aba === 'versoes' ? 'ativa' : ''}">Versões 3D</button>
          <button data-aba="metadados" class="${estado.aba === 'metadados' ? 'ativa' : ''}">Limpar metadados</button>
        </div>
        <div class="area-limpeza">
          <div class="previa-coluna">
            <div class="previa" id="previa"><div class="previa-fundo"></div><div class="previa-placa"><video id="previa-video" src="${f.url}" muted loop playsinline autoplay></video></div><div class="previa-vinheta"></div><div class="previa-gancho" id="previa-gancho"></div></div>
            <p class="dica-previa">${estado.aba === 'versoes' ? 'Prévia aproximada no navegador. O arquivo final sai do FFmpeg.' : esc(f.nome)}</p>
          </div>
          <div class="controles" id="controles"></div>
        </div>` : '<p class="sub">Escolha um vídeo à esquerda.</p>'}
      </article>
    </div>
    <div id="resultado"></div>
    <p class="rodape-limpeza">Use em vídeos seus ou de quem autorizou. As versões são edições visíveis para variar o seu conteúdo entre contas, não um disfarce para repostar vídeo dos outros (isso gera denúncia e queda da conta).</p>`;

  raiz.querySelectorAll('[data-fonte]').forEach((b) => b.onclick = (ev) => {
    if (ev.target.matches('.marca')) return; // clicar na caixinha só marca, não troca a prévia
    estado.fonte = estado.fontes.find((x) => x.id === b.dataset.fonte); raiz.querySelector('#resultado').innerHTML = ''; desenhar();
  });
  raiz.querySelectorAll('[data-marca]').forEach((c) => c.onchange = () => { c.checked ? estado.selecionados.add(c.dataset.marca) : estado.selecionados.delete(c.dataset.marca); desenhar(); });
  const todos = raiz.querySelector('#marcar-todos');
  if (todos) todos.onchange = () => { estado.selecionados = todos.checked ? new Set(estado.fontes.map((x) => x.id)) : new Set(); desenhar(); };
  ligarEnvio();
  raiz.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { estado.aba = b.dataset.aba; desenhar(); });
  if (!f) return;
  if (estado.aba === 'versoes') controlesVersoes(); else controlesMetadados();
  atualizarPrevia();
}

// ---------- Aba: LIMPAR METADADOS ----------
function controlesMetadados() {
  const c = raiz.querySelector('#controles');
  c.innerHTML = `
    <h3>O que este vídeo revela?</h3>
    <p class="sub">Vídeos de celular guardam localização, modelo do aparelho, data e o programa usado. Quem baixar o arquivo pode ler tudo isso.</p>
    <div class="botoes"><button class="btn btn-claro" id="analisar">Analisar este</button><button class="btn${estado.selecionados.size ? ' btn-claro' : ''}" id="limpar">Limpar este vídeo</button></div>
    ${estado.selecionados.size ? `<button class="btn btn-gerar" id="limpar-massa">Limpar ${estado.selecionados.size} ${estado.selecionados.size === 1 ? 'vídeo marcado' : 'vídeos marcados'} →</button>` : '<p class="dica-massa">Dica: marque vários vídeos na lista (ou "Selecionar todos") para limpar tudo de uma vez.</p>'}
    <div id="relatorio"></div>`;
  c.querySelector('#analisar').onclick = analisar;
  c.querySelector('#limpar').onclick = limpar;
  const massa = c.querySelector('#limpar-massa');
  if (massa) massa.onclick = limparMassa;
  analisar();
}
const RISCO = { alto: 'Alto', medio: 'Médio', baixo: 'Baixo' };
function listaItens(itens) {
  if (!itens.length) return '<p class="limpo">✓ Nenhuma informação pessoal encontrada.</p>';
  const grupos = {};
  for (const i of itens) (grupos[i.nomeCategoria] ||= []).push(i);
  return Object.entries(grupos).map(([nome, lista]) => `
    <div class="grupo-meta"><div class="grupo-meta-topo"><b>${esc(nome)}</b><span class="risco ${lista[0].risco}">${RISCO[lista[0].risco]}</span></div>
    ${lista.map((i) => `<div class="meta-linha"><span>${esc(i.chave)}</span><code>${esc(i.valor)}</code></div>`).join('')}</div>`).join('');
}
async function analisar() {
  const rel = raiz.querySelector('#relatorio');
  rel.innerHTML = '<p class="sub">Lendo o arquivo…</p>';
  try {
    const r = await api('/api/limpeza/inspecionar', { fonte: estado.fonte.id });
    rel.innerHTML = `<div class="placar"><b>${r.total}</b><span>informações encontradas</span>${r.riscos.alto ? `<span class="risco alto">${r.riscos.alto} de risco alto</span>` : ''}</div>${listaItens(r.itens)}`;
  } catch (e) { rel.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
}
async function limpar() {
  const botao = raiz.querySelector('#limpar');
  botao.disabled = true;
  const res = raiz.querySelector('#resultado');
  try {
    const r = await acompanhar(await api('/api/limpeza/limpar', { fonte: estado.fonte.id }), (t) => { res.innerHTML = barra(t); });
    res.innerHTML = `
      <article class="cartao resultado-limpeza">
        <div class="placar grande"><b>${r.antes}</b><span>→</span><b class="verde">${r.depois}</b><span>informações · motores: ${r.motores.join(' + ')}</span></div>
        <p class="sub">Imagem e som não foram mexidos (cópia sem perda de qualidade). Novo arquivo: <b>${esc(r.arquivo)}</b></p>
        ${r.restantes.length ? `<details class="tabela"><summary>O que sobrou (técnico, não identifica você)</summary>${listaItens(r.restantes)}</details>` : ''}
        <div class="botoes"><a class="btn" href="/editor#postar">Publicar nas contas →</a><a class="btn btn-claro" href="${r.url}" download>Baixar</a></div>
      </article>`;
    await abrirLimpeza(raiz); // a lista de vídeos ganha o arquivo limpo
    raiz.querySelector('#resultado').innerHTML = res.innerHTML;
  } catch (e) { res.innerHTML = `<div class="aviso">${esc(e.message)}</div>`; botao.disabled = false; }
}
export const barra = (t) => `<article class="cartao progresso-limpeza"><div class="progresso-topo"><b>${esc(t.mensagem || 'Trabalhando…')}</b><span>${t.progresso || 0}%</span></div><div class="trilho"><i style="width:${t.progresso || 0}%"></i></div></article>`;

// ---------- Aba: VERSÕES 3D ----------
function chips(lista, atual, attr) {
  return Object.entries(lista).map(([k, nome]) => `<button class="chip-l${k === atual ? ' ativo' : ''}" data-${attr}="${k}">${esc(nome)}</button>`).join('');
}
function controlesVersoes() {
  const o = estado.opcoes;
  const c = raiz.querySelector('#controles');
  const manual = estado.modo === 'manual';
  c.innerHTML = `
    <label class="rotulo">Quantas versões</label>
    <div class="chips-l">${[1, 2, 3, 4, 5].map((n) => `<button class="chip-l${estado.quantidade === n ? ' ativo' : ''}" data-qtd="${n}">${n}</button>`).join('')}</div>
    <label class="rotulo">Modo</label>
    <div class="chips-l">${chips({ auto: 'Automático (cada uma diferente)', manual: 'Manual' }, estado.modo, 'modo')}</div>
    ${manual ? `
      <label class="rotulo">Movimento</label><div class="chips-l">${chips(estado.estilos, o.estilo, 'estilo')}</div>
      <label class="rotulo">Cor</label><div class="chips-l">${chips(estado.looks, o.look, 'look')}</div>
      <div class="deslizadores">
        ${deslizador('zoom', 'Reenquadrar (zoom)', 1, 1.3, 0.01, o.zoom, (v) => `${Math.round((v - 1) * 100)}%`)}
        ${deslizador('x', 'Posição ←→', -1, 1, 0.05, o.x, (v) => v.toFixed(2))}
        ${deslizador('y', 'Posição ↑↓', -1, 1, 0.05, o.y, (v) => v.toFixed(2))}
        ${deslizador('velocidade', 'Velocidade', 0.8, 1.25, 0.01, o.velocidade, (v) => `${v.toFixed(2)}×`)}
      </div>
      <label class="alternar-l"><input type="checkbox" id="espelhar" ${o.espelhar ? 'checked' : ''}> Espelhar (cuidado com textos no vídeo)</label>`
    : `<div class="auto-lista">${AUTO_PREVIA.slice(0, estado.quantidade).map((a, i) => `<button class="auto-item${estado.previaAuto === i ? ' ativo' : ''}" data-previa="${i}"><b>V${i + 1}</b> ${esc(estado.estilos[a.estilo])} · ${esc(estado.looks[a.look])}${a.espelhar ? ' · espelhado' : ''}</button>`).join('')}</div>`}
    <label class="rotulo">Acabamento</label>
    <div class="chips-l">${Object.entries(estado.acabamentos).map(([k, nome]) => `<button class="chip-l${o.acabamento[k] ? ' ativo' : ''}" data-acab="${k}">${o.acabamento[k] ? '✓ ' : ''}${esc(nome)}</button>`).join('')}</div>
    <div class="linha-dupla">
      <div><label class="rotulo">Cortar início (s)</label><input type="number" min="0" max="30" step="0.5" id="cortarInicio" value="${o.cortarInicio}"></div>
      <div><label class="rotulo">Cortar fim (s)</label><input type="number" min="0" max="30" step="0.5" id="cortarFim" value="${o.cortarFim}"></div>
    </div>
    <label class="rotulo">Gancho de texto (primeiros 3,5 s) — opcional</label>
    <input type="text" id="gancho" maxlength="80" placeholder="Ex.: Ninguém te conta isso…" value="${esc(estado.gancho)}">
    <label class="rotulo">Qualidade</label>
    <div class="chips-l">${chips({ rapida: 'Rápida', maxima: 'Máxima (mais lenta)' }, estado.qualidade, 'qual')}</div>
    ${estado.selecionados.size
    ? `<button class="btn btn-gerar" id="gerar-massa">Gerar para ${estado.selecionados.size} ${estado.selecionados.size === 1 ? 'vídeo' : 'vídeos'} · ${estado.selecionados.size * estado.quantidade} versões →</button>
       <button class="btn btn-claro btn-so-este" id="gerar">Só este vídeo</button>`
    : `<button class="btn btn-gerar" id="gerar">Gerar ${estado.quantidade} ${estado.quantidade === 1 ? 'versão' : 'versões'} →</button><p class="dica-massa">Dica: marque vários vídeos na lista para gerar as versões de todos de uma vez.</p>`}`;

  const ligar = (sel, fn) => c.querySelectorAll(sel).forEach((b) => b.onclick = () => { fn(b); controlesVersoes(); atualizarPrevia(); });
  ligar('[data-qtd]', (b) => { estado.quantidade = Number(b.dataset.qtd); estado.previaAuto = Math.min(estado.previaAuto, estado.quantidade - 1); });
  ligar('[data-modo]', (b) => { estado.modo = b.dataset.modo; });
  ligar('[data-estilo]', (b) => { o.estilo = b.dataset.estilo; });
  ligar('[data-look]', (b) => { o.look = b.dataset.look; });
  ligar('[data-acab]', (b) => { o.acabamento[b.dataset.acab] = !o.acabamento[b.dataset.acab]; });
  ligar('[data-qual]', (b) => { estado.qualidade = b.dataset.qual; });
  ligar('[data-previa]', (b) => { estado.previaAuto = Number(b.dataset.previa); });
  c.querySelectorAll('input[type=range]').forEach((r) => r.oninput = () => {
    o[r.dataset.chave] = Number(r.value);
    r.previousElementSibling.querySelector('em').textContent = r.dataset.fmt === 'pct' ? `${Math.round((o.zoom - 1) * 100)}%` : r.dataset.fmt === 'x' ? `${Number(r.value).toFixed(2)}×` : Number(r.value).toFixed(2);
    atualizarPrevia();
  });
  const esp = c.querySelector('#espelhar');
  if (esp) esp.onchange = () => { o.espelhar = esp.checked; atualizarPrevia(); };
  for (const id of ['cortarInicio', 'cortarFim']) c.querySelector(`#${id}`).onchange = (e) => { o[id] = Math.max(0, Math.min(30, Number(e.target.value) || 0)); };
  c.querySelector('#gancho').oninput = (e) => { estado.gancho = e.target.value; atualizarPrevia(); };
  c.querySelector('#gerar').onclick = gerar;
  const gm = c.querySelector('#gerar-massa');
  if (gm) gm.onclick = gerarMassa;
}
function deslizador(chave, nome, min, max, passo, valor, fmt) {
  const tipo = chave === 'zoom' ? 'pct' : chave === 'velocidade' ? 'x' : 'n';
  return `<div class="desl"><label>${nome} <em>${fmt(valor)}</em></label><input type="range" min="${min}" max="${max}" step="${passo}" value="${valor}" data-chave="${chave}" data-fmt="${tipo}"></div>`;
}

// Prévia: imita cor, reenquadramento, espelho, velocidade, movimento 3D e acabamento
function atualizarPrevia() {
  const p = raiz.querySelector('#previa');
  const video = raiz.querySelector('#previa-video');
  if (!p || !video) return;
  const versoes = estado.aba === 'versoes';
  const base = estado.modo === 'auto' ? { ...estado.opcoes, ...AUTO_PREVIA[estado.previaAuto] } : estado.opcoes;
  const o = versoes ? base : { estilo: 'nenhum', look: 'natural', zoom: 1, x: 0, y: 0, velocidade: 1, espelhar: false, acabamento: {} };
  pintarPrevia(p, o, versoes ? estado.gancho : '');
}
export function pintarPrevia(p, o, gancho) {
  const video = p.querySelector('video');
  p.className = `previa${p.classList.contains('previa-pasta') ? ' previa-pasta' : ''} estilo-${o.estilo}${o.acabamento.vinheta ? ' com-vinheta' : ''}${o.acabamento.grao ? ' com-grao' : ''}`;
  const brilho = o.acabamento.brilho ? ' brightness(1.04) contrast(1.03)' : '';
  video.style.filter = (CSS_LOOK[o.look] || '') + brilho || 'none';
  video.style.transform = `scale(${o.zoom}) translate(${(-o.x * (o.zoom - 1) * 50).toFixed(2)}%, ${(-o.y * (o.zoom - 1) * 50).toFixed(2)}%)${o.espelhar ? ' scaleX(-1)' : ''}`;
  video.playbackRate = o.velocidade;
  const g = p.querySelector('.previa-gancho');
  g.textContent = gancho;
  g.hidden = !g.textContent;
}

// Desenha o gancho num PNG transparente do tamanho do vídeo (o servidor cola por cima)
async function ganchoPng() {
  const texto = estado.gancho.trim();
  const video = raiz.querySelector('#previa-video');
  if (!texto || !video?.videoWidth) return '';
  return desenharGancho(texto, video.videoWidth, video.videoHeight);
}
export async function desenharGancho(texto, W, H) {
  await document.fonts.load('800 64px Bricolage').catch(() => {});
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = cv.getContext('2d');
  const tam = Math.round(Math.min(W, H * 0.8) * 0.075);
  ctx.font = `800 ${tam}px Bricolage, Manrope, sans-serif`;
  // Quebra em linhas que cabem em 84% da largura
  const palavras = texto.split(/\s+/);
  const linhas = [];
  let atual = '';
  for (const pal of palavras) {
    const teste = atual ? `${atual} ${pal}` : pal;
    if (ctx.measureText(teste).width > W * 0.84 && atual) { linhas.push(atual); atual = pal; } else atual = teste;
  }
  linhas.push(atual);
  const alturaLinha = tam * 1.18;
  const topo = H * 0.16;
  linhas.forEach((l, i) => {
    const w = ctx.measureText(l).width;
    const x = (W - w) / 2;
    const y = topo + i * (alturaLinha + tam * 0.18);
    ctx.fillStyle = 'rgba(12, 12, 16, .82)';
    ctx.beginPath();
    ctx.roundRect(x - tam * 0.45, y - tam * 0.2, w + tam * 0.9, alturaLinha + tam * 0.25, tam * 0.4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'top';
    ctx.fillText(l, x, y);
  });
  return cv.toDataURL('image/png');
}

async function gerar() {
  const botao = raiz.querySelector('#gerar');
  botao.disabled = true;
  const res = raiz.querySelector('#resultado');
  try {
    const corpo = { fonte: estado.fonte.id, quantidade: estado.quantidade, modo: estado.modo, qualidade: estado.qualidade, opcoes: estado.opcoes, gancho: await ganchoPng() };
    const r = await acompanhar(await api('/api/limpeza/versoes', corpo), (t) => { res.innerHTML = barra(t); });
    const html = `
      <article class="cartao">
        <div class="cartao-topo"><h2>Suas versões estão prontas</h2><a class="nota" href="/editor#postar">publicar nas contas ↗</a></div>
        <div class="grade-versoes">${r.versoes.map((v, i) => `
          <figure><video src="${v.url}" controls muted loop playsinline preload="metadata"></video>
          <figcaption><b>V${i + 1}</b> ${esc(estado.estilos[v.opcoes.estilo])} · ${esc(estado.looks[v.opcoes.look])}<a href="${v.url}" download>baixar</a></figcaption></figure>`).join('')}</div>
        <p class="sub">Todas saíram sem metadados e já aparecem na aba Postar do editor. Dica: no modo Direto, escolha uma versão por conta.</p>
      </article>`;
    await abrirLimpeza(raiz);
    raiz.querySelector('#resultado').innerHTML = html;
  } catch (e) { res.innerHTML = `<div class="aviso">${esc(e.message)}</div>`; botao.disabled = false; }
}

// ---------- EM MASSA ----------
const zipUrl = (arquivos) => `/api/limpeza/zip?arquivos=${encodeURIComponent(JSON.stringify(arquivos))}`;
// Mantém a lista selecionada só com vídeos que ainda existem
function marcados() { return [...estado.selecionados].filter((id) => estado.fontes.some((x) => x.id === id)); }

async function limparMassa() {
  const fontes = marcados();
  if (!fontes.length) return;
  raiz.querySelectorAll('#limpar-massa, #limpar').forEach((b) => { b.disabled = true; });
  const res = raiz.querySelector('#resultado');
  try {
    const r = await acompanhar(await api('/api/limpeza/limpar-massa', { fontes }), (t) => { res.innerHTML = barra(t); });
    const prontos = r.resultados.filter((x) => x.ok).map((x) => x.arquivo);
    const html = `
      <article class="cartao resultado-limpeza">
        <div class="placar grande"><b class="verde">${r.limpos}</b><span>${r.limpos === 1 ? 'vídeo limpo' : 'vídeos limpos'} · ${r.removidas} informações removidas${r.falhas ? ` · <span class="risco alto">${r.falhas} com problema</span>` : ''} · ${r.motores.join(' + ')}</span></div>
        <div class="tabela-massa">${r.resultados.map((x) => `
          <div class="linha-massa ${x.ok ? '' : 'falhou'}">
            <span class="estado-massa">${x.ok ? '✓' : '!'}</span>
            <span class="nome-massa">${esc(x.nome)}</span>
            <span>${x.ok ? `${x.antes} → <b class="verde">${x.depois}</b>` : esc(x.erro)}</span>
            ${x.ok ? `<a href="${x.url}" download>baixar</a>` : '<span></span>'}
          </div>`).join('')}</div>
        <div class="botoes">${prontos.length ? `<a class="btn" href="${zipUrl(prontos)}">Baixar tudo (.zip)</a>` : ''}<a class="btn btn-claro" href="/editor#postar">Publicar nas contas →</a></div>
      </article>`;
    estado.selecionados.clear();
    await abrirLimpeza(raiz);
    raiz.querySelector('#resultado').innerHTML = html;
  } catch (e) { res.innerHTML = `<div class="aviso">${esc(e.message)}</div>`; desenhar(); }
}

async function gerarMassa() {
  const fontes = marcados();
  if (!fontes.length) return;
  raiz.querySelectorAll('#gerar-massa, #gerar').forEach((b) => { b.disabled = true; });
  const res = raiz.querySelector('#resultado');
  try {
    // O gancho é desenhado no tamanho do vídeo da prévia; o servidor ajusta para cada vídeo
    const corpo = { fontes, quantidade: estado.quantidade, modo: estado.modo, qualidade: estado.qualidade, opcoes: estado.opcoes, gancho: await ganchoPng() };
    const r = await acompanhar(await api('/api/limpeza/versoes-massa', corpo), (t) => { res.innerHTML = barra(t); });
    const todos = r.resultados.flatMap((x) => (x.versoes || []).map((v) => v.arquivo));
    const html = `
      <article class="cartao">
        <div class="cartao-topo"><h2>${r.versoes} ${r.versoes === 1 ? 'versão pronta' : 'versões prontas'} de ${r.videos} ${r.videos === 1 ? 'vídeo' : 'vídeos'}</h2>${r.falhas ? `<span class="risco alto">${r.falhas} com problema</span>` : ''}</div>
        ${r.resultados.map((x) => x.ok ? `
          <h3 class="titulo-massa">${esc(x.nome)}</h3>
          <div class="grade-versoes">${x.versoes.map((v, i) => `
            <figure><video src="${v.url}" controls muted loop playsinline preload="metadata"></video>
            <figcaption><b>V${i + 1}</b> ${esc(estado.estilos[v.opcoes.estilo])} · ${esc(estado.looks[v.opcoes.look])}<a href="${v.url}" download>baixar</a></figcaption></figure>`).join('')}</div>`
          : `<div class="linha-massa falhou"><span class="estado-massa">!</span><span class="nome-massa">${esc(x.nome)}</span><span>${esc(x.erro)}</span><span></span></div>`).join('')}
        <div class="botoes">${todos.length ? `<a class="btn" href="${zipUrl(todos)}">Baixar todas (.zip)</a>` : ''}<a class="btn btn-claro" href="/editor#postar">Publicar nas contas →</a></div>
      </article>`;
    estado.selecionados.clear();
    await abrirLimpeza(raiz);
    raiz.querySelector('#resultado').innerHTML = html;
  } catch (e) { res.innerHTML = `<div class="aviso">${esc(e.message)}</div>`; desenhar(); }
}

// Enviar vários vídeos do computador (de 10 em 10) e já deixar todos marcados
function ligarEnvio() {
  const area = raiz.querySelector('#soltar');
  const input = raiz.querySelector('#enviar-varios');
  if (!area) return;
  input.onchange = () => enviarVarios([...input.files]);
  area.ondragover = (e) => { e.preventDefault(); area.classList.add('sobre'); };
  area.ondragleave = () => area.classList.remove('sobre');
  area.ondrop = (e) => { e.preventDefault(); area.classList.remove('sobre'); enviarVarios([...e.dataTransfer.files].filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name))); };
}
async function enviarVarios(arquivos) {
  if (!arquivos.length) return;
  const res = raiz.querySelector('#resultado');
  const novos = [];
  const falhas = [];
  for (let i = 0; i < arquivos.length; i += 10) {
    const lote = arquivos.slice(i, i + 10);
    res.innerHTML = barra({ mensagem: `Enviando ${Math.min(i + lote.length, arquivos.length)} de ${arquivos.length}…`, progresso: Math.round((i / arquivos.length) * 100) });
    const fd = new FormData();
    lote.forEach((f) => fd.append('arquivos', f));
    try {
      const r = await fetch('/api/midias', { method: 'POST', body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro || 'Falha no envio.');
      novos.push(...d.midias.map((m) => `midia:${m.id}`));
      falhas.push(...d.falhas);
    } catch (e) { falhas.push(...lote.map((f) => ({ nome: f.name, erro: e.message }))); }
  }
  novos.forEach((id) => estado.selecionados.add(id));
  await abrirLimpeza(raiz);
  raiz.querySelector('#resultado').innerHTML = `<div class="aviso">${novos.length} ${novos.length === 1 ? 'vídeo enviado e marcado' : 'vídeos enviados e marcados'}. Agora é só limpar ou gerar as versões.${falhas.length ? ` Não deu certo: ${falhas.map((f) => esc(f.nome)).join(', ')}.` : ''}</div>`;
}
