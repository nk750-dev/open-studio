import { esc, api, acompanhar, barra, pintarPrevia, desenharGancho } from './limpeza.js';

const LOTE = 'editorpro:lote';
const ACOES = [
  ['limpar', 'Limpar metadados', 'Tira GPS, aparelho e data de todos. A imagem não muda.'],
  ['editar', 'Editar todos iguais', 'Cor, movimento, gancho e cortes: escolhe uma vez, vale para todos.'],
  ['padrao', 'Editar um e repetir', 'Edite um vídeo no editor completo. O resto sai no mesmo padrão.'],
];
const TAMANHOS_GANCHO = { v: [1080, 1920], q: [1080, 1080], h: [1920, 1080] };
const mb = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const q = (o) => new URLSearchParams(o).toString();

const estado = {
  dados: null, marcados: new Set(), modelo: null, acao: null, destino: 'pasta', qualidade: 'rapida', gancho: '', listas: null, seguindo: null,
  opcoes: { estilo: 'nenhum', look: 'vivo', zoom: 1, x: 0, y: 0, velocidade: 1, espelhar: false, cortarInicio: 0, cortarFim: 0, acabamento: { brilho: false, vinheta: true, grao: false, nitidez: true, flash: false } },
};
let raiz;
const $ = (s) => raiz.querySelector(s);
const $$ = (s) => raiz.querySelectorAll(s);

export async function abrirTelaPasta(el) {
  raiz = el;
  if (!estado.listas) estado.listas = await api('/api/limpeza/fontes').catch(() => ({ looks: {}, estilos: {}, acabamentos: {} }));
  if (estado.dados) await abrir(estado.dados.pasta); else await telaEscolher();
  const pendente = localStorage.getItem(LOTE);
  if (pendente) seguir(pendente);
}

const cabeca = (titulo, sub, extra = '') => `
  <header class="cabeca"><div><span class="etapa">PRODUÇÃO · EM LOTE</span><h1>${titulo}</h1><p class="sub">${sub}</p></div>${extra}</header>
  <div id="pasta-aviso" aria-live="polite"></div>`;
function avisar(msg) { const a = $('#pasta-aviso'); if (a) a.innerHTML = msg ? `<div class="aviso">${esc(msg)}</div>` : ''; }

async function telaEscolher() {
  estado.dados = null;
  raiz.innerHTML = `
    ${cabeca('Pasta em lote', 'Escolha uma pasta de vídeos e resolva todos de uma vez.')}
    <div class="escolhas-pasta">
      <button class="cartao escolha-pasta" id="do-linux"><b>Pasta dos Arquivos do Linux</b><span>Abre na hora, sem copiar nada. O resultado fica numa subpasta dela.</span><em>Procurar pasta →</em></button>
      <label class="cartao escolha-pasta"><input type="file" id="do-navegador" webkitdirectory multiple hidden><b>Outra pasta</b><span>Downloads, pendrive ou Drive. Os vídeos são copiados para o editor antes de abrir.</span><em>Escolher pasta →</em></label>
    </div>
    <div id="navegador"></div>
    <div id="resultado"></div>`;
  $('#do-linux').onclick = () => navegar('');
  $('#do-navegador').onchange = (e) => enviar([...e.target.files]);
  try {
    const d = await api('/api/pasta/navegar');
    if (d.recentes.length) {
      $('#navegador').innerHTML = `<p class="rotulo">Abertas há pouco</p><div class="chips-l">${d.recentes.map((r) => `<button class="chip-l" data-abrir="${esc(r.caminho)}" title="${esc(r.caminho)}">${esc(r.nome)}</button>`).join('')}</div>`;
      $$('[data-abrir]').forEach((b) => { b.onclick = () => abrir(b.dataset.abrir); });
    }
  } catch (e) { avisar(e.message); }
}

async function navegar(caminho) {
  const area = $('#navegador');
  let d;
  try { d = await api(`/api/pasta/navegar?${q({ caminho })}`); } catch (e) { return avisar(e.message); }
  avisar('');
  area.innerHTML = `
    <article class="cartao">
      <div class="cartao-topo"><h2>${esc(d.nome)}</h2><span class="nota">${qtd(d.videos, 'vídeo', 'vídeos')}</span></div>
      <div class="chips-l">${d.atalhos.map((a) => `<button class="chip-l${a.caminho === d.atual ? ' ativo' : ''}" data-ir="${esc(a.caminho)}">${esc(a.nome)}</button>`).join('')}</div>
      <div class="lista-pastas">
        ${d.pai ? `<button class="linha-pasta" data-ir="${esc(d.pai)}"><b>← Voltar</b></button>` : ''}
        ${d.pastas.map((p) => `<button class="linha-pasta" data-ir="${esc(p.caminho)}"><b>${esc(p.nome)}</b><span>${p.videos ? qtd(p.videos, 'vídeo', 'vídeos') : ''}</span></button>`).join('') || '<p class="sub">Não há outras pastas aqui dentro.</p>'}
      </div>
      <div class="botoes"><button class="btn" id="abrir-esta" ${d.videos ? '' : 'disabled'}>${d.videos ? `Abrir esta pasta (${qtd(d.videos, 'vídeo', 'vídeos')}) →` : 'Nenhum vídeo nesta pasta'}</button></div>
      <p class="dica-massa">Não achou a pasta? As do Chromebook só aparecem aqui depois de clicar nelas com o botão direito, no app Arquivos, e escolher "Compartilhar com o Linux". Ou volte e use "Outra pasta".</p>
    </article>`;
  area.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = () => navegar(b.dataset.ir); });
  $('#abrir-esta').onclick = () => abrir(d.atual);
}

async function enviar(arquivos) {
  const videos = arquivos.filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(f.name));
  if (!videos.length) return avisar('Essa pasta não tem vídeos.');
  const nome = (videos[0].webkitRelativePath || '').split('/')[0] || 'minha-pasta';
  const total = videos.reduce((n, f) => n + f.size, 0);
  let enviado = 0;
  let caminho = null;
  const falhas = [];
  for (const [i, f] of videos.entries()) {
    $('#resultado').innerHTML = barra({ mensagem: `Copiando ${i + 1} de ${videos.length} · ${f.name}`, progresso: Math.round((enviado / total) * 100) });
    const dados = new FormData();
    dados.append('pasta', nome);
    dados.append('nome', f.name);
    dados.append('arquivo', f);
    try {
      const r = await fetch('/api/pasta/enviar', { method: 'POST', body: dados });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      caminho = d.caminho;
    } catch { falhas.push(f.name); }
    enviado += f.size;
  }
  $('#resultado').innerHTML = '';
  if (!caminho) return avisar('Não consegui copiar os vídeos dessa pasta. Confira o espaço livre e tente de novo.');
  await abrir(caminho);
  if (falhas.length) avisar(`Não deu para copiar: ${falhas.join(', ')}.`);
}

async function abrir(caminho) {
  let d;
  try { d = await api(`/api/pasta/abrir?${q({ caminho })}`); } catch (e) { await telaEscolher(); return avisar(e.message); }
  const mesma = estado.dados?.pasta === d.pasta;
  const nomes = new Set(d.videos.map((v) => v.nome));
  estado.marcados = mesma ? new Set([...estado.marcados].filter((n) => nomes.has(n))) : nomes;
  if (!mesma || !nomes.has(estado.modelo)) estado.modelo = d.videos[0]?.nome || null;
  estado.dados = d;
  estado.destino = d.gravavel && !d.enviada ? 'pasta' : 'prontos';
  desenhar();
}

function desenhar() {
  const d = estado.dados;
  raiz.innerHTML = `
    ${cabeca(esc(d.nome), `${qtd(d.videos.length, 'vídeo', 'vídeos')} · ${mb(d.videos.reduce((n, v) => n + v.tamanho, 0))} · os originais nunca são alterados`,
    `<div class="botoes">${d.enviada ? '<button class="btn btn-claro" id="apagar-copia">Apagar cópia</button>' : ''}<button class="btn btn-claro" id="trocar">Trocar de pasta</button></div>`)}
    <div id="resultado"></div>
    ${d.videos.length ? `
    <div class="pasta-duas">
      <div>
        <div class="pasta-barra"><label class="marcar-todos"><input type="checkbox" id="p-todos"> Selecionar todos</label><span class="sub" id="p-conta"></span></div>
        <div class="grade-pasta">${d.videos.map((v) => `
          <div class="video-pasta" data-nome="${esc(v.nome)}">
            <input type="checkbox" aria-label="Marcar ${esc(v.nome)}">
            <button class="capa-pasta" title="Usar na prévia"><img loading="lazy" alt="" src="/api/pasta/miniatura?${q({ pasta: d.pasta, nome: v.nome })}"><i>Prévia</i></button>
            <span title="${esc(v.nome)}">${esc(v.nome)}</span>
          </div>`).join('')}</div>
      </div>
      <aside class="cartao pasta-acoes">
        <h2>O que fazer com ${estado.marcados.size === d.videos.length ? 'esta pasta' : 'os marcados'}?</h2>
        <div class="acoes-lista">${ACOES.map(([id, nome, dica]) => `<button class="acao-pasta" data-acao="${id}"><b>${nome}</b><span>${dica}</span></button>`).join('')}</div>
        <div id="p-controles"></div>
      </aside>
    </div>` : '<article class="cartao"><p class="sub">Não há vídeos nesta pasta.</p></article>'}`;
  $('#trocar').onclick = telaEscolher;
  const apagar = $('#apagar-copia');
  if (apagar) apagar.onclick = async () => {
    if (!apagar.dataset.certeza) { apagar.dataset.certeza = '1'; apagar.textContent = 'Apagar mesmo?'; return; }
    await fetch(`/api/pasta/enviada?${q({ caminho: d.pasta })}`, { method: 'DELETE' });
    telaEscolher();
  };
  if (!d.videos.length) return;
  $('#p-todos').onchange = (e) => { estado.marcados = new Set(e.target.checked ? d.videos.map((v) => v.nome) : []); marcar(); };
  $$('.video-pasta').forEach((c) => {
    const nome = c.dataset.nome;
    c.querySelector('input').onchange = (e) => { if (e.target.checked) estado.marcados.add(nome); else estado.marcados.delete(nome); marcar(); };
    c.querySelector('.capa-pasta').onclick = () => { estado.modelo = nome; marcar(); controles(); };
    c.querySelector('img').onerror = (e) => { e.target.remove(); c.classList.add('sem-capa'); };
  });
  $$('[data-acao]').forEach((b) => { b.onclick = () => { estado.acao = b.dataset.acao; controles(); }; });
  marcar();
  controles();
}

function marcar() {
  const n = estado.marcados.size;
  $$('.video-pasta').forEach((c) => {
    const ligado = estado.marcados.has(c.dataset.nome);
    c.classList.toggle('marcado', ligado);
    c.classList.toggle('modelo', c.dataset.nome === estado.modelo && estado.acao !== 'limpar' && Boolean(estado.acao));
    c.querySelector('input').checked = ligado;
  });
  $('#p-todos').checked = n === estado.dados.videos.length;
  $('#p-conta').textContent = `${n} de ${estado.dados.videos.length} marcados`;
  const ir = $('#p-ir');
  if (ir && ir.dataset.texto) { ir.textContent = `${ir.dataset.texto} ${qtd(n, 'vídeo', 'vídeos')} →`; ir.disabled = !n || Boolean(estado.seguindo); }
  const teste = $('#p-teste');
  if (teste) teste.disabled = Boolean(estado.seguindo);
}

const chips = (lista, atual, attr) => Object.entries(lista).map(([k, nome]) => `<button class="chip-l${k === atual ? ' ativo' : ''}" data-${attr}="${k}">${esc(nome)}</button>`).join('');
const deslizador = (chave, nome, min, max, passo, texto) => `<div class="desl"><label>${nome} <em>${texto}</em></label><input type="range" min="${min}" max="${max}" step="${passo}" value="${estado.opcoes[chave]}" data-chave="${chave}" aria-label="${nome}"></div>`;
const TEXTO = { zoom: (v) => `${Math.round((v - 1) * 100)}%`, velocidade: (v) => `${v.toFixed(2)}×` };

function campoDestino() {
  const d = estado.dados;
  if (!d.gravavel || d.enviada) return '<p class="dica-massa">O resultado vai para <b>Vídeos prontos</b>, na aba Postar do editor.</p>';
  const sub = { limpar: 'limpos', editar: 'editados', padrao: 'no-padrao' }[estado.acao];
  return `<label class="rotulo">Onde salvar</label><div class="chips-l">${chips({ pasta: `Na pasta, em "${sub}"`, prontos: 'Vídeos prontos (para postar)' }, estado.destino, 'destino')}</div>`;
}

function controles() {
  const c = $('#p-controles');
  $$('[data-acao]').forEach((b) => b.classList.toggle('ativa', b.dataset.acao === estado.acao));
  if (!estado.acao) { c.innerHTML = ''; return; }
  const o = estado.opcoes;
  const url = `/api/pasta/video?${q({ pasta: estado.dados.pasta, nome: estado.modelo || '' })}`;
  if (estado.acao === 'limpar') {
    c.innerHTML = `${campoDestino()}<button class="btn btn-gerar" id="p-ir" data-texto="Limpar"></button>`;
    $('#p-ir').onclick = () => executar();
  } else if (estado.acao === 'editar') {
    c.innerHTML = `
      <div class="editar-duas"><div class="previa-fixa">
      <div class="previa previa-pasta"><div class="previa-fundo"></div><div class="previa-placa"><video src="${url}" muted loop playsinline autoplay></video></div><div class="previa-vinheta"></div><div class="previa-gancho" hidden></div></div>
      <p class="dica-previa">Prévia em <b>${esc(estado.modelo)}</b>. Clique em outra capa para trocar.</p>
      </div><div>
      <label class="rotulo">Cor</label><div class="chips-l">${chips(estado.listas.looks, o.look, 'look')}</div>
      <label class="rotulo">Movimento</label><div class="chips-l">${chips(estado.listas.estilos, o.estilo, 'estilo')}</div>
      <label class="rotulo">Acabamento</label><div class="chips-l">${Object.entries(estado.listas.acabamentos).map(([k, n]) => `<button class="chip-l${o.acabamento[k] ? ' ativo' : ''}" data-acab="${k}">${esc(n)}</button>`).join('')}</div>
      <div class="deslizadores">${deslizador('zoom', 'Aproximar', 1, 1.3, 0.01, TEXTO.zoom(o.zoom))}${deslizador('velocidade', 'Velocidade', 0.8, 1.25, 0.01, TEXTO.velocidade(o.velocidade))}</div>
      <div class="linha-dupla"><div><label class="rotulo" for="p-ini">Cortar início (s)</label><input type="number" id="p-ini" min="0" max="30" step="0.5" value="${o.cortarInicio}"></div><div><label class="rotulo" for="p-fim">Cortar fim (s)</label><input type="number" id="p-fim" min="0" max="30" step="0.5" value="${o.cortarFim}"></div></div>
      </div></div>
      <label class="rotulo" for="p-gancho">Texto nos primeiros segundos (opcional)</label><input type="text" id="p-gancho" maxlength="80" placeholder="Ex.: Ninguém te conta isso…" value="${esc(estado.gancho)}">
      <label class="rotulo">Qualidade</label><div class="chips-l">${chips({ rapida: 'Rápida', maxima: 'Máxima (mais lenta)' }, estado.qualidade, 'qual')}</div>
      ${campoDestino()}
      <button class="btn btn-gerar" id="p-ir" data-texto="Editar"></button>
      <button class="btn btn-claro btn-so-este" id="p-teste">Testar só neste primeiro</button>`;
    const pintar = () => pintarPrevia($('.previa-pasta'), o, estado.gancho);
    const ligar = (sel, fn) => $$(sel).forEach((b) => { b.onclick = () => { fn(b); b.parentElement.querySelectorAll('.chip-l').forEach((x) => x.classList.toggle('ativo', x === b)); pintar(); }; });
    ligar('[data-look]', (b) => { o.look = b.dataset.look; });
    ligar('[data-estilo]', (b) => { o.estilo = b.dataset.estilo; });
    $$('[data-acab]').forEach((b) => { b.onclick = () => { o.acabamento[b.dataset.acab] = b.classList.toggle('ativo'); pintar(); }; });
    $$('#p-controles input[type=range]').forEach((r) => { r.oninput = () => { o[r.dataset.chave] = Number(r.value); r.previousElementSibling.querySelector('em').textContent = TEXTO[r.dataset.chave](o[r.dataset.chave]); pintar(); }; });
    const corte = (id, chave) => { $(id).onchange = (e) => { o[chave] = Math.max(0, Math.min(30, Number(e.target.value) || 0)); }; };
    corte('#p-ini', 'cortarInicio');
    corte('#p-fim', 'cortarFim');
    $('#p-gancho').oninput = (e) => { estado.gancho = e.target.value; pintar(); };
    $$('[data-qual]').forEach((b) => { b.onclick = () => { estado.qualidade = b.dataset.qual; $$('[data-qual]').forEach((x) => x.classList.toggle('ativo', x === b)); }; });
    $('#p-ir').onclick = () => executar();
    $('#p-teste').onclick = () => executar(estado.modelo);
    pintar();
  } else {
    const feitos = estado.dados.modelos;
    c.innerHTML = `
      <ol class="passos-padrao"><li><b>Clique na capa</b> do vídeo que vai ser o modelo.</li><li><b>Edite no editor</b>: textos, música, cor, transições, cortes.</li><li><b>Aplique no resto</b> pelo botão que aparece em cima da prévia.</li></ol>
      <div class="modelo-escolhido"><img alt="" src="/api/pasta/miniatura?${q({ pasta: estado.dados.pasta, nome: estado.modelo })}"><div><span class="nota">Modelo</span><b>${esc(estado.modelo)}</b></div></div>
      <button class="btn btn-gerar" id="p-ir">Editar este no editor →</button>
      ${feitos.length ? `<label class="rotulo">Modelos que você já começou</label>${feitos.map((m) => `<a class="linha-pasta" href="/editor#modelo=${m.projetoId}"><b>${esc(m.arquivo)}</b><span>continuar →</span></a>`).join('')}` : ''}`;
    $('#p-ir').onclick = async (e) => {
      e.target.disabled = true;
      e.target.textContent = 'Abrindo o modelo…';
      try {
        const r = await api('/api/pasta/modelo', { pasta: estado.dados.pasta, arquivo: estado.modelo });
        location.href = `/editor#modelo=${r.projetoId}`;
      } catch (erro) { avisar(erro.message); controles(); }
    };
  }
  $$('[data-destino]').forEach((b) => { b.onclick = () => { estado.destino = b.dataset.destino; $$('[data-destino]').forEach((x) => x.classList.toggle('ativo', x === b)); }; });
  marcar();
}

async function executar(soUm = null) {
  avisar('');
  const corpo = {
    acao: estado.acao, pasta: estado.dados.pasta, destino: soUm ? 'prontos' : estado.destino, teste: Boolean(soUm), qualidade: estado.qualidade, opcoes: estado.opcoes,
    arquivos: soUm ? [soUm] : estado.dados.videos.map((v) => v.nome).filter((n) => estado.marcados.has(n)),
  };
  try {
    const texto = estado.gancho.trim();
    if (estado.acao === 'editar' && texto) {
      corpo.imagens = Object.fromEntries(await Promise.all(Object.entries(TAMANHOS_GANCHO).map(async ([k, [w, h]]) => [k, await desenharGancho(texto, w, h)])));
    }
    const t = await api('/api/pasta/executar', corpo);
    localStorage.setItem(LOTE, t.id);
    seguir(t.id);
  } catch (e) { avisar(e.message); $('.cabeca').scrollIntoView({ behavior: 'smooth' }); }
}

async function seguir(id) {
  if (estado.seguindo === id) return;
  estado.seguindo = id;
  const area = () => $('#resultado');
  let primeiro = true;
  try {
    const r = await acompanhar(await api(`/api/tarefas/${id}`), (t) => {
      if (!area()) return;
      if (!area().querySelector('#p-cancelar')) {
        area().innerHTML = `<div id="p-barra"></div><div class="botoes"><button class="btn btn-claro" id="p-cancelar">Cancelar</button><span class="sub">Pode mudar de tela: o trabalho continua.</span></div>`;
        $('#p-cancelar').onclick = () => fetch(`/api/tarefas/${id}/cancelar`, { method: 'POST' });
        if ($('#p-conta')) marcar();
      }
      $('#p-barra').innerHTML = barra(t);
      if (primeiro && !raiz.hidden) { primeiro = false; area().scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
    if (area()) { area().innerHTML = relatorio(r); ligarRelatorio(r); }
  } catch (e) {
    if (area()) area().innerHTML = '';
    avisar(e.message === 'Cancelado.' ? 'Cancelado. Os vídeos que já tinham ficado prontos continuam salvos.' : e.message);
  } finally {
    localStorage.removeItem(LOTE);
    estado.seguindo = null;
    if ($('#p-conta')) marcar();
  }
}

export function relatorio(r) {
  const feito = { limpar: ['vídeo limpo', 'vídeos limpos'], editar: ['vídeo editado', 'vídeos editados'], padrao: ['vídeo no padrão', 'vídeos no padrão'] }[r.acao];
  const um = r.resultados.length === 1 && r.resultados[0].ok ? r.resultados[0] : null;
  const falhas = r.resultados.filter((x) => !x.ok);
  return `
    <article class="cartao resultado-limpeza">
      <div class="placar grande"><b class="verde">${r.prontos}</b><span>${r.prontos === 1 ? feito[0] : feito[1]}${r.acao === 'limpar' ? ` · ${r.removidas} informações removidas` : ''}</span>${r.falhas ? `<span class="risco alto">${r.falhas} com problema</span>` : ''}</div>
      <p class="sub">${r.pastaSaida ? `Salvos em <b class="caminho">${esc(r.pastaSaida)}</b>` : r.prontos ? 'Salvos em Vídeos prontos, na aba Postar do editor.' : ''}</p>
      ${um ? `<video class="video-teste" src="${um.url}" controls playsinline></video>` : ''}
      ${falhas.length ? `<div class="tabela-massa">${falhas.map((x) => `<div class="linha-massa falhou"><span class="estado-massa">!</span><span class="nome-massa">${esc(x.nome)}</span><span>${esc(x.erro)}</span><span></span></div>`).join('')}</div>` : ''}
      <div class="botoes">${!r.pastaSaida && r.prontos ? `<a class="btn" href="/editor#postar">Publicar nas contas →</a>${r.prontos > 1 ? `<a class="btn btn-claro" href="/api/limpeza/zip?arquivos=${encodeURIComponent(JSON.stringify(r.resultados.filter((x) => x.ok).map((x) => x.arquivo)))}">Baixar tudo (.zip)</a>` : ''}` : ''}${r.pastaSaida && r.prontos ? '<button class="btn" id="p-saida">Abrir a pasta do resultado →</button>' : ''}</div>
    </article>`;
}
function ligarRelatorio(r) {
  const b = $('#p-saida');
  if (b) b.onclick = () => abrir(r.pastaSaida);
}
