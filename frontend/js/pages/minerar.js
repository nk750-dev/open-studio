// ============================================================
// pages/minerar.js — Encontrar vídeos em alta por palavra-chave
// ============================================================
import { api, post, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, numeroBR, toast, parametros, dataHoraBR } from '../ui.js';

let ultimaBusca = null; // guarda a última busca ao trocar de página e voltar

const abas = (atual) => `
    <div class="abas-massa" role="tablist">
      ${[['tema', 'Por tema', 'minerar'], ['perfis', 'Perfis que eu acompanho (fura-bolha)', 'paginas']].map(([id, nome, ic]) => `
        <a role="tab" class="aba ${atual === id ? 'ativa' : ''}" href="#/minerar?aba=${id}" aria-selected="${atual === id}">${icone(ic)}${nome}</a>`).join('')}
    </div>`;

export default async function minerar(el) {
  if (parametros().aba === 'perfis') return minerarPerfis(el);
  el.innerHTML = `
    ${cabecalho({ icone: 'minerar', rotulo: 'Minerar', titulo: 'Ache o que já está viralizando', texto: 'Pesquise um tema e veja os vídeos com mais visualizações no YouTube. Mande os melhores direto para os Cortes.' })}
    ${abas('tema')}
    <section class="painel">
      <form id="form">
        <div class="barra-link">
          ${icone('minerar')}
          <input name="termo" placeholder="Ex.: curiosidades sobre o espaço, podcast finanças, história do Brasil" required aria-label="O que buscar" value="${esc(ultimaBusca?.termo || '')}" />
          <button class="btn">Buscar</button>
        </div>
        <div class="linha mt">
          <select name="formato" style="width:auto"><option value="todos">Todos os formatos</option><option value="longos">Só vídeos longos (bons para cortes)</option><option value="curtos">Só Shorts (até 60s)</option></select>
          <select name="ordem" style="width:auto"><option value="views">Mais vistos primeiro</option><option value="relevancia">Mais relevantes</option></select>
          <select name="quantidade" style="width:auto"><option>20</option><option>30</option><option>50</option></select>
        </div>
      </form>
    </section>
    <section class="mt" id="resultados"></section>`;

  const res = el.querySelector('#resultados');
  const form = el.querySelector('#form');

  function desenhar(lista) {
    if (!lista.length) {
      res.innerHTML = `<div class="painel">${vazio({ icone: 'minerar', titulo: 'Nada encontrado com esse filtro.', texto: 'Tente outra palavra-chave ou mude para "Todos os formatos".' })}</div>`;
      return;
    }
    res.innerHTML = `<div class="cartoes">${lista.map((v) => `
      <article class="cartao">
        <div class="capa" style="background-image:url('${esc(v.thumb)}')"><span class="tempo">${v.duracao ? tc(v.duracao) : 'ao vivo'}</span></div>
        <div class="corpo">
          <h3 title="${esc(v.titulo)}">${esc(v.titulo)}</h3>
          <p class="muted" style="margin:0;font-size:13px">${esc(v.canal)} · <span class="mono">${numeroBR(v.views)} views</span></p>
          <div class="acoes">
            <a class="btn mini" href="#/cortes?url=${encodeURIComponent(v.url)}">${icone('cortes')} Cortar</a>
            <button class="btn sec mini" data-baixar="${esc(v.url)}">${icone('baixar')} Baixar</button>
            <a class="btn fantasma mini" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="Abrir no YouTube">${icone('externo')}</a>
          </div>
        </div>
      </article>`).join('')}</div>`;
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const q = new URLSearchParams(new FormData(form));
    const botao = form.querySelector('button');
    botao.disabled = true;
    res.innerHTML = `<div class="painel"><p class="muted">Buscando vídeos… isso leva de 5 a 20 segundos.</p><div class="progresso"><i style="width:60%"></i></div></div>`;
    try {
      const lista = await api(`/api/minerar?${q}`);
      ultimaBusca = { termo: q.get('termo'), lista };
      desenhar(lista);
    } catch (err) {
      res.innerHTML = `<div class="aviso">${icone('alerta')}<div><b>A busca falhou.</b><br>${esc(err.message)}<br>Verifique se o yt-dlp está instalado em <a href="#/configuracoes">Configurações</a>.</div></div>`;
    } finally {
      botao.disabled = false;
    }
  };

  res.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-baixar]');
    if (!b) return;
    b.disabled = true;
    try {
      const t = await post('/api/midias/baixar', { url: b.dataset.baixar });
      toast('Download iniciado');
      await acompanharTarefa(t);
      toast('Vídeo salvo na biblioteca (Baixar)');
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });

  if (ultimaBusca) desenhar(ultimaBusca.lista);
  else res.innerHTML = `<div class="painel">${vazio({ icone: 'minerar', titulo: 'Comece por um tema do seu nicho.', texto: 'Vídeos longos com muitas visualizações costumam render os melhores cortes.' })}</div>`;
}

// ============================================================
// PERFIS: lê os últimos posts de cada perfil e acha os que "furaram a bolha"
// (views bem acima da mediana do PRÓPRIO perfil)
// ============================================================
async function minerarPerfis(el) {
  const perfis = await api('/api/minerar/perfis');
  const virais = perfis.flatMap((p) => (p.virais || []).map((v) => ({ ...v, perfil: p.nome || p.url, rede: p.rede, mediana: p.mediana }))).sort((a, b) => b.vezes - a.vezes);
  el.innerHTML = `
    ${cabecalho({ icone: 'minerar', rotulo: 'Minerar', titulo: 'O que furou a bolha nos perfis que você acompanha', texto: 'O app lê os últimos posts de cada perfil e marca os que tiveram muito mais views que o normal <b>daquele perfil</b>. Esses são os temas e formatos para estudar (extraia o molde), não para repostar.' })}
    ${abas('perfis')}
    <div class="grade" style="grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);align-items:start">
      <section class="painel pilha" style="gap:12px">
        <h2 style="margin:0">Perfis (${perfis.length})</h2>
        <form id="form-perfil" class="linha" style="gap:8px;flex-wrap:nowrap">
          <input name="url" type="url" required placeholder="https://www.youtube.com/@canal · https://www.tiktok.com/@perfil" aria-label="Link do perfil" />
          <button class="btn sec">${icone('mais')} Adicionar</button>
        </form>
        <p class="sub" style="margin:0">YouTube e TikTok funcionam direto. Instagram pede login: coloque o arquivo <code>cookies.txt</code> do navegador em Configurações → Avançado.</p>
        <div class="pilha" style="gap:8px">${perfis.map((p) => `
          <div class="perfil-linha">
            <div style="min-width:0"><b style="font-size:14px">${esc(p.nome || p.rede)}</b>
              <div class="url">${esc(p.url)}</div>
              <span class="mono muted" style="font-size:11.5px">${p.erro ? `<span style="color:var(--rosa)">${esc(p.erro)}</span>` : p.lidoEm ? `${p.lidos || 0} posts · mediana ${numeroBR(p.mediana)} views · ${dataHoraBR(p.lidoEm)}` : 'ainda não lido'}</span></div>
            <span class="tag ${p.virais?.length ? 'brasa' : ''}">${p.virais?.length || 0} furaram</span>
            <button class="btn fantasma mini perigo" data-apagar="${p.id}" aria-label="Tirar perfil">${icone('lixo')}</button>
          </div>`).join('') || '<p class="muted" style="font-size:14px">Adicione os perfis de referência do seu nicho.</p>'}</div>
        <div class="linha" style="gap:8px">
          <select id="fator" style="width:auto"><option value="2">2× a mediana</option><option value="3" selected>3× a mediana</option><option value="5">5× a mediana</option></select>
          <select id="qtd" style="width:auto"><option value="20">últimos 20 posts</option><option value="30" selected>últimos 30</option><option value="60">últimos 60</option></select>
          <button class="btn" id="varrer" ${perfis.length ? '' : 'disabled'}>${icone('minerar')} Varrer agora</button>
        </div>
      </section>
      <section class="painel">
        <h2 style="margin:0">Furaram a bolha (${virais.length})</h2>
        <p class="sub">Ordenados por quantas vezes passaram a mediana do próprio perfil.</p>
        ${virais.length ? `<div class="cartoes">${virais.map((v) => `
          <article class="cartao">
            <div class="capa" style="background-image:url('${esc(v.thumb || '')}')"><span class="tempo">${v.duracao ? tc(v.duracao) : ''}</span></div>
            <div class="corpo">
              <div class="linha entre" style="gap:8px"><span class="selo-vezes">${String(v.vezes).replace('.', ',')}×</span><span class="mono muted">${numeroBR(v.views)} views</span></div>
              <h3 title="${esc(v.titulo)}">${esc(v.titulo)}</h3>
              <p class="muted" style="margin:0;font-size:12.5px">${esc(v.perfil)} · normal: ${numeroBR(v.mediana)}</p>
              <div class="acoes">
                <button class="btn sec mini" data-baixar="${esc(v.url)}">${icone('baixar')} Baixar p/ estudar</button>
                <a class="btn fantasma mini" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="Abrir">${icone('externo')}</a>
              </div>
            </div>
          </article>`).join('')}</div>` : vazio({ icone: 'minerar', titulo: 'Nada ainda.', texto: 'Adicione perfis e clique em "Varrer agora".' })}
        <p class="nota-rodape">${icone('escudo')} Baixe para estudar o formato (aba Roteiros → Extrair molde). Repostar conteúdo de outro perfil gera denúncia.</p>
      </section>
    </div>`;

  el.querySelector('#form-perfil').onsubmit = async (e) => {
    e.preventDefault();
    try { await post('/api/minerar/perfis', { url: e.target.url.value }); toast('Perfil adicionado'); minerarPerfis(el); } catch (err) { toast(err.message, true); }
  };
  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => { await apagar(`/api/minerar/perfis/${b.dataset.apagar}`); minerarPerfis(el); }));
  el.querySelector('#varrer').onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const t = await post('/api/minerar/perfis/varrer', { fator: el.querySelector('#fator').value, quantidade: el.querySelector('#qtd').value });
      toast('Lendo os perfis… pode levar alguns minutos');
      const r = await acompanharTarefa(t);
      toast(`${r.lidos || 0} posts lidos · ${r.achados || 0} furaram a bolha`);
    } catch (err) { toast(err.message, true); }
    minerarPerfis(el);
  };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-baixar]');
    if (!b) return;
    b.disabled = true;
    try {
      const t = await post('/api/midias/baixar', { url: b.dataset.baixar });
      toast('Download iniciado');
      await acompanharTarefa(t);
      toast('Salvo na biblioteca. Extraia o molde em Roteiros.');
    } catch (err) { toast(err.message, true); b.disabled = false; }
  });
}
