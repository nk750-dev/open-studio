// ============================================================
// pages/ideias.js — Roteiros, ganchos e legendas com IA
// ============================================================
import { api, post, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, copiar, dadosForm } from '../ui.js';

export default async function ideias(el) {
  const lista = await api('/api/ideias');

  el.innerHTML = `
    ${cabecalho({ icone: 'ideias', rotulo: 'Ideias com IA', titulo: 'Nunca fique sem pauta', texto: 'Título, gancho dos 3 primeiros segundos, roteiro, legenda e hashtags para o seu nicho.' })}
    <section class="painel">
      <form id="form" class="form-grade">
        <label class="campo largo">Nicho<input name="nicho" placeholder="Ex.: finanças pessoais, curiosidades, motivação" required /></label>
        <label class="campo">Rede<select name="rede"><option>TikTok</option><option>Instagram Reels</option><option>YouTube Shorts</option></select></label>
        <label class="campo">Tom<select name="tom"><option>curioso</option><option>polêmico</option><option>motivacional</option><option>engraçado</option><option>educativo</option></select></label>
        <label class="campo">Quantidade<select name="quantidade"><option>3</option><option selected>5</option><option>10</option></select></label>
        <div class="largo"><button class="btn">${icone('brilho')} Gerar ideias</button></div>
      </form>
    </section>
    <section class="mt pilha" id="lista">
      ${lista.map((i) => `
        <article class="painel" style="margin:0">
          <div class="linha entre">
            <h2>${esc(i.titulo)}</h2>
            <div class="linha" style="gap:6px"><span class="tag">${esc(i.nicho)}</span>${i.fonte === 'ia' ? '<span class="tag brasa">IA</span>' : '<span class="tag">modelo</span>'}</div>
          </div>
          <p style="margin:12px 0 6px"><b>Gancho:</b> ${esc(i.gancho)}</p>
          <p class="muted" style="margin:0 0 6px">${esc(i.roteiro)}</p>
          <p class="muted" style="margin:0 0 10px"><b style="color:var(--osso)">Legenda:</b> ${esc(i.legenda)}</p>
          <div class="linha" style="gap:6px">${(i.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('')}</div>
          <div class="linha mt">
            <button class="btn sec mini" data-copiar="roteiro" data-id="${i.id}">${icone('copiar')} Copiar roteiro</button>
            <button class="btn sec mini" data-copiar="legenda" data-id="${i.id}">${icone('copiar')} Copiar legenda</button>
            <button class="btn fantasma mini perigo" data-apagar="${i.id}">${icone('lixo')} Apagar</button>
          </div>
        </article>`).join('') || `<div class="painel">${vazio({ icone: 'ideias', titulo: 'Nenhuma ideia salva.', texto: 'Digite seu nicho acima. Com a chave da IA configurada, as ideias ficam muito melhores.' })}</div>`}
    </section>`;

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Gerando…';
    try {
      const r = await post('/api/ideias/gerar', dadosForm(e.target));
      toast(`${r.ideias.length} ideias geradas${r.fonte === 'ia' ? ' pela IA' : ' (modelos prontos)'}`);
      ideias(el);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
      botao.innerHTML = `${icone('brilho')} Gerar ideias`;
    }
  };

  el.querySelector('#lista').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = lista.find((x) => x.id === b.dataset.id || x.id === b.dataset.apagar);
    if (b.dataset.copiar === 'roteiro') copiar(i.roteiro, 'Roteiro copiado');
    if (b.dataset.copiar === 'legenda') copiar(`${i.legenda}\n\n${(i.hashtags || []).join(' ')}`, 'Legenda copiada');
    if (b.dataset.apagar) { await apagar(`/api/ideias/${b.dataset.apagar}`); ideias(el); }
  });
}
