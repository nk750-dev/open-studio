// ============================================================
// pages/paginas.js — Seus perfis (TikTok, Reels, Shorts...)
// ============================================================
import { api, post, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, dadosForm } from '../ui.js';

export default async function paginas(el) {
  const [lista, metricas] = await Promise.all([api('/api/paginas'), api('/api/metricas')]);
  const porNome = Object.fromEntries(metricas.paginas.map((p) => [p.nome, p]));

  el.innerHTML = `
    ${cabecalho({ icone: 'paginas', rotulo: 'Páginas', titulo: 'Suas páginas', texto: 'Cada perfil que você administra. O nicho ajuda a IA a sugerir ideias certas.' })}
    <section class="painel">
      <h2>Adicionar página</h2>
      <form id="form" class="form-grade mt">
        <label class="campo">Nome<input name="nome" placeholder="Curiosidades BR" required /></label>
        <label class="campo">Rede
          <select name="rede"><option>TikTok</option><option>Instagram</option><option>YouTube Shorts</option><option>Kwai</option><option>Facebook</option></select>
        </label>
        <label class="campo">Usuário<input name="usuario" placeholder="@curiosidadesbr" /></label>
        <label class="campo">Nicho<input name="nicho" placeholder="curiosidades" /></label>
        <div class="largo"><button class="btn">${icone('mais')} Adicionar página</button></div>
      </form>
    </section>
    <section class="mt">
      ${lista.length ? `<div class="cartoes">${lista.map((p) => {
        const m = porNome[p.nome] || { posts: 0, views: 0 };
        return `
          <article class="cartao">
            <div class="corpo">
              <div class="linha entre"><span class="tag brasa">${esc(p.rede)}</span><button class="btn fantasma mini perigo" data-apagar="${p.id}" aria-label="Apagar página">${icone('lixo')}</button></div>
              <h3 style="font:700 19px/1.2 var(--f-titulo);margin-top:6px">${esc(p.nome)}</h3>
              <p class="muted" style="margin:0">${esc(p.usuario || 'sem @')} · ${esc(p.nicho || 'sem nicho')}</p>
              <div class="linha mt" style="gap:18px">
                <div><b class="mono" style="font-size:16px">${m.posts}</b> <span class="muted" style="font-size:13px">posts</span></div>
                <div><b class="mono" style="font-size:16px">${m.views}</b> <span class="muted" style="font-size:13px">views</span></div>
              </div>
            </div>
          </article>`;
      }).join('')}</div>` : `<div class="painel">${vazio({ icone: 'paginas', titulo: 'Nenhuma página ainda.', texto: 'Cadastre o primeiro perfil acima para começar a agendar posts.' })}</div>`}
    </section>`;

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await post('/api/paginas', dadosForm(e.target));
      toast('Página adicionada');
      paginas(el);
    } catch (err) { toast(err.message, true); }
  };
  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar esta página? Os agendamentos dela vão falhar.')) return;
    await apagar(`/api/paginas/${b.dataset.apagar}`);
    paginas(el);
  }));
}
