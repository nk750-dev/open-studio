// ============================================================
// pages/roteiros.js — Do assunto ao vídeo narrado
// Abas:
//  • Criar roteiro  → escolhe um molde testado, cola seus fatos, gera e narra
//  • Banco de moldes → 13 estruturas + 88 ganchos + os seus moldes (com desempenho)
//  • Extrair molde   → "engenharia reversa" de um vídeo de referência
// ============================================================
import { api, post, put, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, copiar, parametros, numeroBR, tc } from '../ui.js';

const FUNDOS = [['noite', 'Noite'], ['brasa', 'Brasa'], ['oceano', 'Oceano'], ['neon', 'Neon']];
const COR_FUNDO = { noite: 'linear-gradient(160deg,#0b0a1a,#2a1050,#0a2a4a)', brasa: 'linear-gradient(160deg,#1b0a05,#5a1e08,#2a0a1a)', oceano: 'linear-gradient(160deg,#02121f,#08405a,#0b1f3a)', neon: 'linear-gradient(160deg,#10031f,#3a0a5a,#02303a)' };

export default async function roteiros(el) {
  const p = parametros();
  const aba = ['criar', 'banco', 'extrair'].includes(p.aba) ? p.aba : 'criar';
  const [banco, midias, narr] = await Promise.all([api('/api/moldes'), api('/api/midias'), api('/api/narracao/config')]);

  el.innerHTML = `
    ${cabecalho({ icone: 'roteiros', rotulo: 'Roteiros', titulo: 'Do assunto ao vídeo narrado', texto: `Escolha um dos <b>${banco.total} moldes</b> (estruturas e ganchos testados), cole seus fatos e gere o roteiro. Depois é só narrar: o vídeo entra na biblioteca já com legenda.` })}
    <div class="abas-massa" role="tablist">
      ${[['criar', 'Criar roteiro', 'texto'], ['banco', `Banco de moldes (${banco.total})`, 'roteiros'], ['extrair', 'Extrair molde de um vídeo', 'busca']].map(([id, nome, ic]) => `
        <a role="tab" class="aba ${aba === id ? 'ativa' : ''}" href="#/roteiros?aba=${id}" aria-selected="${aba === id}">${icone(ic)}${nome}</a>`).join('')}
    </div>
    <div id="conteudo"></div>`;

  const conteudo = el.querySelector('#conteudo');
  if (aba === 'banco') abaBanco(conteudo, banco);
  else if (aba === 'extrair') abaExtrair(conteudo, midias, () => roteiros(el));
  else abaCriar(conteudo, banco, midias, narr, p);
}

// ---------- desempenho ("testado: 4 posts · média 12 mil views") ----------
const selo = (d) => (d ? `<span class="tag ok" title="Posts publicados com este molde e views anotadas no Histórico">testado: ${d.posts} post(s) · média ${numeroBR(d.media)} views</span>` : '<span class="tag">ainda sem dados seus</span>');

// ============================================================
// CRIAR ROTEIRO (+ narrar)
// ============================================================
function abaCriar(el, banco, midias, narr, p) {
  const { estruturas, ganchos, chamadas, meus, desempenho, ia } = banco;
  const molde = meus.find((m) => m.id === p.molde);
  let estruturaId = molde ? null : estruturas.find((e) => e.id === p.estrutura)?.id || 'tres-fatos';
  let roteiro = null;

  el.innerHTML = `
    <div class="grade" style="grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);align-items:start">
      <form id="form" class="painel pilha" style="gap:16px">
        <div class="linha entre"><h2 style="margin:0">1. O assunto</h2><span class="tag ${ia ? 'ok' : ''}">${ia ? 'IA ligada: roteiro escrito pela IA' : 'modo offline: seus fatos entram no molde'}</span></div>
        <label class="campo">Tema do vídeo<input name="tema" required maxlength="200" placeholder="Ex.: buracos negros, juros compostos, história do Coliseu" value="${esc(p.tema || '')}" /></label>
        <label class="campo">Seus fatos ou pontos (1 por linha)
          <textarea name="pontos" rows="5" placeholder="Um fato por linha. Ex.:&#10;Perto de um buraco negro o tempo quase para.&#10;O GPS do celular corrige esse efeito todo dia."></textarea></label>
        <p class="sub" style="margin:-6px 0 0">${ia ? 'A IA usa só os fatos que você der (não inventa números).' : 'Sem IA: cada linha vira um bloco do molde, na ordem. Blocos que faltarem ficam marcados para você completar.'}</p>

        <h2 style="margin:6px 0 0">2. O molde</h2>
        ${molde ? `<div class="aviso">${icone('roteiros')}<div>Usando o seu molde <b>${esc(molde.nome)}</b> (${molde.blocos.length} blocos). <a href="#/roteiros">Trocar</a></div></div>` : `
        <div class="estruturas" id="estruturas">${estruturas.map((e) => `
          <label class="estrutura ${e.id === estruturaId ? 'ativa' : ''}"><input type="radio" name="estruturaId" value="${e.id}" ${e.id === estruturaId ? 'checked' : ''} />
            <b>${esc(e.nome)}</b><small>${esc(e.uso)} · ${esc(e.duracao)}</small>
            <span class="blocos-mini">${e.blocos.map(([n, s]) => `<i style="flex:${s}" title="${esc(n)} · ~${s}s">${esc(n)}</i>`).join('')}</span>
            ${desempenho[e.id] ? selo(desempenho[e.id]) : ''}
          </label>`).join('')}</div>`}
        <label class="campo">Gancho (primeira frase)
          <select name="ganchoId" id="gancho"><option value="auto">Sortear um que combine com a estrutura</option>${ganchos.map((g) => `<option value="${g.id}">${esc(g.categoria)}: ${esc(g.formula.replaceAll('{tema}', '…'))}</option>`).join('')}</select></label>
        <label class="campo">Chamada final<select name="chamada"><option value="">Sortear</option>${chamadas.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
        <button class="btn grande" id="gerar">${icone('brilho')} Gerar roteiro</button>
      </form>

      <section class="pilha" style="gap:16px">
        <div class="painel" id="saida">${vazio({ icone: 'roteiros', titulo: 'Seu roteiro aparece aqui.', texto: 'Cada bloco pode ser editado antes de narrar.' })}</div>
        <div class="painel pilha" id="narrar" hidden style="gap:14px">
          <h2 style="margin:0">3. Narrar e virar vídeo</h2>
          <p class="sub" style="margin:0">Voz: <b>${narr.provedor === 'elevenlabs' ? `ElevenLabs${narr.elevenlabs.voz ? ' (sua voz)' : ' (escolha a voz em Configurações)'}` : `Kokoro, grátis no seu PC (${esc(narr.vozesKokoro.find(([v]) => v === narr.kokoroVoz)?.[1] || narr.kokoroVoz)})`}</b> · <a href="#/configuracoes">trocar</a></p>
          <div><span class="rotulo-mini">Fundo do vídeo</span>
            <div class="fundos">${FUNDOS.map(([v, n], i) => `<label class="fundo"><input type="radio" name="fundo" value="cor:${v}" ${i === 0 ? 'checked' : ''} /><i style="background:${COR_FUNDO[v]}"></i><span>${n}</span></label>`).join('')}
              ${midias.slice(0, 8).map((m) => `<label class="fundo"><input type="radio" name="fundo" value="midia:${m.id}" /><i style="background-image:url('/arquivos/midias/${esc(m.miniatura)}')"></i><span title="${esc(m.titulo)}">${esc(m.titulo)}</span></label>`).join('')}
            </div>
            <p class="sub" style="margin:6px 0 0">Vídeo da biblioteca = ele roda em loop, sem o som original. Depois dá para editar em massa com legenda "Em alta", música e capa.</p>
          </div>
          <button class="btn grande" id="btn-narrar">${icone('audio')} Narrar e criar vídeo</button>
        </div>
      </section>
    </div>`;

  const form = el.querySelector('#form');
  const saida = el.querySelector('#saida');
  const painelNarrar = el.querySelector('#narrar');

  // Ao escolher a estrutura, o seletor de gancho mostra primeiro os que combinam
  const filtrarGanchos = () => {
    const e = estruturas.find((x) => x.id === estruturaId);
    form.querySelectorAll('#gancho option[value^="g"]').forEach((o) => {
      const g = ganchos.find((x) => x.id === o.value);
      o.hidden = Boolean(e?.ganchos && !e.ganchos.includes(g.categoria));
    });
  };
  form.addEventListener('change', (e) => {
    if (e.target.name !== 'estruturaId') return;
    estruturaId = e.target.value;
    form.querySelectorAll('.estrutura').forEach((l) => l.classList.toggle('ativa', l.contains(e.target)));
    form.querySelector('#gancho').value = 'auto';
    filtrarGanchos();
  });
  filtrarGanchos();

  function desenharRoteiro() {
    saida.innerHTML = `
      <div class="linha entre" style="gap:10px;flex-wrap:wrap">
        <div><h2 style="margin:0">Roteiro</h2><p class="sub" style="margin:2px 0 0">${esc(roteiro.estruturaNome || '')} · ${roteiro.fonte === 'ia' ? 'escrito pela IA' : 'montado offline'}</p></div>
        <div class="linha" style="gap:6px"><button class="btn fantasma mini" id="copiar">${icone('copiar')} Copiar</button><button class="btn sec mini" id="salvar">${icone('check')} Salvar edição</button></div>
      </div>
      <label class="campo mt">Título no topo do vídeo<input id="rt-titulo" maxlength="80" value="${esc(roteiro.titulo || '')}" /></label>
      <div class="falas-roteiro">${roteiro.falas.map((f, i) => `
        <div class="fala-rt ${/\[[^\]]+\]/.test(f.texto) ? 'pendente' : ''}"><span class="tag">${esc(f.bloco || `Bloco ${i + 1}`)}</span>
          <textarea data-i="${i}" rows="2">${esc(f.texto)}</textarea></div>`).join('')}</div>
      ${roteiro.legenda ? `<div class="mt"><span class="rotulo-mini">Descrição sugerida</span><p class="legenda-post" style="-webkit-line-clamp:unset">${esc(roteiro.legenda)}</p><p class="mono muted" style="margin:4px 0 0">${roteiro.hashtags.map(esc).join(' ')}</p></div>` : ''}`;
    painelNarrar.hidden = false;
    const ler = () => ({ titulo: saida.querySelector('#rt-titulo').value, falas: [...saida.querySelectorAll('textarea')].map((t) => ({ bloco: roteiro.falas[t.dataset.i].bloco, texto: t.value })) });
    saida.querySelector('#copiar').onclick = () => copiar([ler().titulo, ...ler().falas.map((f) => f.texto)].join('\n'), 'Roteiro copiado');
    saida.querySelector('#salvar').onclick = async () => {
      try { roteiro = await put(`/api/moldes/roteiros/${roteiro.id}`, ler()); toast('Roteiro salvo'); desenharRoteiro(); } catch (err) { toast(err.message, true); }
    };
    saida.querySelectorAll('textarea').forEach((t) => (t.oninput = () => t.closest('.fala-rt').classList.toggle('pendente', /\[[^\]]+\]/.test(t.value))));
    roteiro.ler = ler;
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const botao = el.querySelector('#gerar');
    botao.disabled = true;
    botao.innerHTML = `<span class="girando"></span> ${ia ? 'A IA está escrevendo…' : 'Montando…'}`;
    try {
      const d = Object.fromEntries(new FormData(form));
      roteiro = await post('/api/moldes/roteiro', { ...d, moldeId: molde?.id });
      desenharRoteiro();
      saida.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { toast(err.message, true); }
    botao.disabled = false;
    botao.innerHTML = `${icone('brilho')} Gerar roteiro`;
  };

  el.querySelector('#btn-narrar').onclick = async (e) => {
    if (!roteiro) return;
    const botao = e.currentTarget;
    botao.disabled = true;
    try {
      roteiro = await put(`/api/moldes/roteiros/${roteiro.id}`, roteiro.ler()); // narra o texto como está na tela
      const [tipo, valor] = el.querySelector('[name="fundo"]:checked').value.split(':');
      const tarefa = await post('/api/narracao', { roteiroId: roteiro.id, fundo: tipo === 'midia' ? { tipo, midiaId: valor } : { tipo: 'cor', cor: valor } });
      toast('Narrando… acompanhe no canto da tela');
      const r = await acompanharTarefa(tarefa);
      const id = r?.resultado?.midia?.id || r?.midia?.id;
      if (id) sessionStorage.setItem('os-massa-sel', JSON.stringify([id]));
      toast('Vídeo narrado na biblioteca! Abrindo o Em massa para editar…');
      location.hash = '#/massa?aba=editar';
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };
}

// ============================================================
// BANCO DE MOLDES
// ============================================================
function abaBanco(el, banco) {
  const { estruturas, ganchos, meus, desempenho } = banco;
  const categorias = [...new Set(ganchos.map((g) => g.categoria))];
  el.innerHTML = `
    <section class="painel">
      <div class="linha entre"><h2 style="margin:0">Estruturas (${estruturas.length})</h2><span class="muted" style="font-size:13px">"Testado" usa as views que você anota no Histórico</span></div>
      <div class="lista-moldes mt">${estruturas.map((e) => `
        <article class="molde">
          <div class="linha entre" style="gap:8px;flex-wrap:wrap"><b>${esc(e.nome)}</b>${selo(desempenho[e.id])}</div>
          <small class="muted">${esc(e.uso)} · ${esc(e.duracao)}</small>
          <span class="blocos-mini grande">${e.blocos.map(([n, s, d]) => `<i style="flex:${s}" title="${esc(d || n)}">${esc(n)}<em>${s}s</em></i>`).join('')}</span>
          <a class="btn sec mini" href="#/roteiros?estrutura=${e.id}">${icone('texto')} Usar</a>
        </article>`).join('')}</div>
    </section>
    <section class="painel">
      <h2 style="margin:0">Seus moldes (${meus.length})</h2>
      ${meus.length ? `<div class="lista-moldes mt">${meus.map((m) => `
        <article class="molde">
          <div class="linha entre" style="gap:8px;flex-wrap:wrap"><b>${esc(m.nome)}</b>${selo(desempenho[m.id])}</div>
          ${m.gancho ? `<small class="muted">Gancho: ${esc(m.gancho)}</small>` : ''}
          <span class="blocos-mini grande">${m.blocos.map(([n, s, d]) => `<i style="flex:${s}" title="${esc(d || n)}">${esc(n)}<em>${s}s</em></i>`).join('')}</span>
          <div class="linha" style="gap:6px"><a class="btn sec mini" href="#/roteiros?molde=${m.id}">${icone('texto')} Usar</a>
            <button class="btn fantasma mini perigo" data-apagar="${m.id}" aria-label="Apagar molde">${icone('lixo')}</button></div>
        </article>`).join('')}</div>` : `<p class="sub">Extraia o molde de um vídeo que bombou (aba "Extrair molde") e ele aparece aqui.</p>`}
    </section>
    <section class="painel">
      <h2 style="margin:0">Ganchos (${ganchos.length})</h2>
      <p class="sub">Troque "{tema}" pelo seu assunto. Varie a categoria de um post para o outro.</p>
      ${categorias.map((c) => `
        <h3 class="mt" style="font-size:14px">${esc(c)} ${selo(null).replace('ainda sem dados seus', `${ganchos.filter((g) => g.categoria === c).length} ganchos`)}</h3>
        <div class="ganchos">${ganchos.filter((g) => g.categoria === c).map((g) => `
          <button class="gancho-item" data-copiar="${esc(g.formula)}" title="Copiar">${esc(g.formula)}${desempenho[g.id] ? ` <span class="tag ok">média ${numeroBR(desempenho[g.id].media)}</span>` : ''}</button>`).join('')}</div>`).join('')}
    </section>`;
  el.querySelectorAll('[data-copiar]').forEach((b) => (b.onclick = () => copiar(b.dataset.copiar, 'Gancho copiado')));
  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este molde?')) return;
    await apagar(`/api/moldes/${b.dataset.apagar}`);
    toast('Molde apagado');
    location.reload();
  }));
}

// ============================================================
// EXTRAIR MOLDE DE UM VÍDEO DE REFERÊNCIA
// ============================================================
function abaExtrair(el, midias, recarregar) {
  el.innerHTML = `
    <section class="painel pilha" style="gap:14px">
      <h2 style="margin:0">Vídeo de referência</h2>
      <p class="sub" style="margin:0">Um vídeo que bombou (seu ou de referência) que esteja na biblioteca. Com legenda/transcrição, o roteiro também é analisado. Use a fórmula, nunca copie o conteúdo.</p>
      ${midias.length ? `
      <div class="linha" style="gap:10px;flex-wrap:wrap">
        <select id="midia" style="flex:1;min-width:220px">${midias.map((m) => `<option value="${m.id}">${esc(m.titulo)} (${tc(m.duracao)})${m.transcricao || m.legenda ? '' : ' · sem legenda'}</option>`).join('')}</select>
        <button class="btn" id="extrair">${icone('busca')} Extrair molde</button>
      </div>` : vazio({ icone: 'baixar', titulo: 'Sua biblioteca está vazia.', texto: 'Envie o vídeo de referência em Baixar (com a legenda .srt, se tiver).' })}
    </section>
    <div id="resultado"></div>`;
  const res = el.querySelector('#resultado');
  el.querySelector('#extrair')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const tarefa = await post('/api/moldes/extrair', { midiaId: el.querySelector('#midia').value });
      const r = await acompanharTarefa(tarefa);
      desenharMolde(res, (r?.resultado || r).molde, el.querySelector('#midia').value, recarregar);
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  });
}

function desenharMolde(el, m, midiaId, recarregar) {
  const n = (v, suf = '') => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')}${suf}`);
  const ia = m.ia;
  const blocos = ia?.blocos?.length ? ia.blocos.map((b) => [b.nome, Number(b.segundos) || 5, b.objetivo]) : m.blocos.map((b) => [b.nome, Math.max(1, Math.round(b.fim - b.ini)), b.texto.slice(0, 120)]);
  el.innerHTML = `
    <section class="painel mt">
      <div class="linha entre" style="flex-wrap:wrap;gap:10px"><h2 style="margin:0">Receita de "${esc(m.titulo)}"</h2>
        ${blocos.length >= 2 ? `<div class="linha" style="gap:6px"><input id="nome-molde" placeholder="Nome do molde" value="${esc(`Molde: ${m.titulo}`.slice(0, 70))}" style="min-width:220px" /><button class="btn mini" id="salvar-molde">${icone('check')} Salvar no banco</button></div>` : ''}</div>
      <div class="faixa-numeros mt">
        <div class="numero"><b>${n(m.duracao, ' s')}</b><span>Duração</span></div>
        <div class="numero"><b>${n(m.mudancasPorMinuto)}</b><span>Mudanças de cena/min</span></div>
        <div class="numero"><b>${n(m.tempoMedioPorCena, ' s')}</b><span>Tempo por cena</span></div>
        <div class="numero"><b>${n(m.palavrasPorSegundo)}</b><span>Palavras/segundo</span></div>
        <div class="numero"><b>${n(m.pausaPercentual, '%')}</b><span>Silêncio</span></div>
        <div class="numero"><b>${n(m.volumeLUFS)}</b><span>Volume (LUFS)</span></div>
      </div>
      ${m.gancho ? `<p class="mt"><span class="rotulo-mini">Gancho</span>${esc(m.gancho)}</p>` : ''}
      ${m.chamada ? `<p><span class="rotulo-mini">Chamada final</span>${esc(m.chamada)}</p>` : ''}
      ${blocos.length ? `<span class="rotulo-mini mt">Esqueleto</span><span class="blocos-mini grande">${blocos.map(([nome, s, d]) => `<i style="flex:${s}" title="${esc(d || '')}">${esc(nome)}<em>${s}s</em></i>`).join('')}</span>` : ''}
      ${m.mudancas?.length ? `<span class="rotulo-mini mt">Linha do tempo das mudanças de cena</span><div class="linha-mudancas">${m.mudancas.map((t) => `<i style="left:${(t / m.duracao) * 100}%" title="${n(t, ' s')}"></i>`).join('')}</div>` : ''}
      <h3 class="mt" style="font-size:15px">Leitura automática</h3>
      <ul class="lista-dicas">${m.dicas.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
      ${ia ? `
      <h3 class="mt" style="font-size:15px">${icone('brilho')} Análise da IA</h3>
      <p><b>Tipo de gancho:</b> ${esc(ia.tipo_de_gancho || '')}${ia.gancho_generico ? ` · fórmula: <i>${esc(ia.gancho_generico)}</i>` : ''}</p>
      ${ia.por_que_funciona?.length ? `<p><b>Por que funciona</b></p><ul class="lista-dicas">${ia.por_que_funciona.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${ia.o_que_melhorar?.length ? `<p><b>O que melhorar</b></p><ul class="lista-dicas">${ia.o_que_melhorar.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}` : ''}
    </section>`;
  el.querySelector('#salvar-molde')?.addEventListener('click', async () => {
    try {
      await post('/api/moldes', { nome: el.querySelector('#nome-molde').value, blocos, gancho: ia?.gancho_generico || '', origem: { midiaId }, notas: { mudancasPorMinuto: m.mudancasPorMinuto, palavrasPorSegundo: m.palavrasPorSegundo } });
      toast('Molde salvo no banco');
      location.hash = '#/roteiros?aba=banco';
    } catch (err) { toast(err.message, true); }
  });
}
