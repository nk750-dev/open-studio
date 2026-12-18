// ============================================================
// pages/minerar.js — Encontrar vídeos em alta por palavra-chave
// ============================================================
import { api, post, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, numeroBR, toast } from '../ui.js';

let ultimaBusca = null; // guarda a última busca ao trocar de página e voltar

export default async function minerar(el) {
  el.innerHTML = `
    ${cabecalho({ icone: 'minerar', rotulo: 'Minerar', titulo: 'Ache o que já está viralizando', texto: 'Pesquise um tema e veja os vídeos com mais visualizações no YouTube. Mande os melhores direto para os Cortes.' })}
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
