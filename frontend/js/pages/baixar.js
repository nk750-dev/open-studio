// ============================================================
// pages/baixar.js — Biblioteca de vídeos brutos
// Baixe por link (YouTube, TikTok, Twitch, Kick, Instagram...)
// ou envie um arquivo do computador.
// ============================================================
import { api, post, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, toast, dataBR } from '../ui.js';

export default async function baixar(el) {
  const midias = await api('/api/midias');

  el.innerHTML = `
    ${cabecalho({ icone: 'baixar', rotulo: 'Baixar', titulo: 'Sua biblioteca de vídeos', texto: 'Vídeos brutos que viram cortes e edições. Baixamos também a legenda, quando existe, para gerar as legendas animadas.' })}
    <div class="grade g-2">
      <section class="painel">
        <h2>Baixar por link</h2>
        <p class="sub">YouTube, TikTok, Twitch, Kick, Instagram e muitos outros.</p>
        <form id="form-link" class="barra-link">
          ${icone('link')}
          <input name="url" type="url" placeholder="https://…" required aria-label="Link do vídeo" />
          <button class="btn">Baixar</button>
        </form>
      </section>
      <section class="painel">
        <h2>Enviar do computador</h2>
        <p class="sub">MP4, MOV, WEBM, MKV ou AVI, até 2 GB.</p>
        <form id="form-arquivo" class="linha">
          <input type="file" name="video" accept="video/*" required style="flex:1" aria-label="Arquivo de vídeo" />
          <button class="btn sec">${icone('enviar')} Enviar</button>
        </form>
      </section>
    </div>
    <div class="nota-rodape">${icone('escudo')} Baixe só vídeos seus ou que você tem autorização para usar.</div>

    <section class="mt">
      ${midias.length ? `<div class="cartoes">${midias.map((m) => `
        <article class="cartao">
          <div class="capa" style="background-image:url('/arquivos/midias/${m.miniatura}')"><span class="tempo">${tc(m.duracao)}</span></div>
          <div class="corpo">
            <h3 title="${esc(m.titulo)}">${esc(m.titulo)}</h3>
            <div class="linha" style="gap:6px">
              <span class="tag">${esc(m.origem)}</span>
              <span class="tag ${m.legenda ? 'ok' : ''}">${m.legenda ? 'com legenda' : 'sem legenda'}</span>
              <span class="mono muted">${dataBR(m.criadoEm)}</span>
            </div>
            <div class="acoes">
              <a class="btn mini" href="#/cortes?midia=${m.id}">${icone('cortes')} Cortar</a>
              <a class="btn sec mini" href="#/editor?midia=${m.id}">${icone('editor')} Editar</a>
              <a class="btn fantasma mini" href="/arquivos/midias/${m.arquivo}" download aria-label="Salvar no computador">${icone('baixar')}</a>
              <button class="btn fantasma mini perigo" data-apagar="${m.id}" aria-label="Apagar">${icone('lixo')}</button>
            </div>
          </div>
        </article>`).join('')}</div>` : `<div class="painel">${vazio({ icone: 'baixar', titulo: 'Sua biblioteca está vazia.', texto: 'Cole um link acima ou encontre vídeos em alta no <a href="#/minerar" style="color:var(--brasa)">Minerar</a>.' })}</div>`}
    </section>`;

  el.querySelector('#form-link').onsubmit = async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    try {
      const t = await post('/api/midias/baixar', { url: new FormData(e.target).get('url') });
      e.target.reset();
      toast('Download iniciado');
      await acompanharTarefa(t);
      toast('Vídeo salvo');
      if (location.hash.startsWith('#/baixar')) baixar(el);
    } catch (err) { toast(err.message, true); }
    botao.disabled = false;
  };

  el.querySelector('#form-arquivo').onsubmit = async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Enviando…';
    try {
      await api('/api/midias/enviar', { method: 'POST', body: new FormData(e.target) });
      toast('Vídeo enviado');
      baixar(el);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
      botao.innerHTML = `${icone('enviar')} Enviar`;
    }
  };

  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este vídeo da biblioteca?')) return;
    await apagar(`/api/midias/${b.dataset.apagar}`);
    baixar(el);
  }));
}
