// ============================================================
// pages/afiliados.js — Links de afiliado com contador de cliques
// ============================================================
import { api, post, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, copiar, dadosForm, numeroBR } from '../ui.js';

export default async function afiliados(el) {
  const lista = await api('/api/afiliados');
  const base = location.origin;

  el.innerHTML = `
    ${cabecalho({ icone: 'afiliados', rotulo: 'Afiliados', titulo: 'Transforme views em comissão', texto: 'Cadastre seus links da Hotmart, Kiwify, Shopee, Amazon… e use o link curto na bio. Cada clique é contado, junto com a rede de origem.' })}
    <section class="painel">
      <form id="form" class="form-grade">
        <label class="campo">Produto<input name="nome" placeholder="Curso de Inglês" required /></label>
        <label class="campo largo">Seu link de afiliado<input name="url" type="url" placeholder="https://go.hotmart.com/…" required /></label>
        <label class="campo">Apelido do link (opcional)<input name="slug" placeholder="curso-ingles" /></label>
        <label class="campo">Comissão (R$)<input name="comissao" type="number" min="0" step="0.01" placeholder="47,00" /></label>
        <div class="largo"><button class="btn">${icone('mais')} Criar link</button></div>
      </form>
    </section>

    <section class="painel">
      ${lista.length ? `
      <div style="overflow-x:auto">
        <table>
          <thead><tr><th>Produto</th><th>Link curto</th><th class="num">7 dias</th><th class="num">Total</th><th class="num">Comissão</th><th></th></tr></thead>
          <tbody>${lista.map((a) => `
            <tr>
              <td><b>${esc(a.nome)}</b><br><a class="muted" style="font-size:12.5px" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.slice(0, 48))}${a.url.length > 48 ? '…' : ''}</a></td>
              <td><code>/r/${esc(a.slug)}</code></td>
              <td class="num">${a.cliques7d}</td>
              <td class="num"><b>${numeroBR(a.cliques)}</b></td>
              <td class="num">${a.comissao ? a.comissao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}</td>
              <td style="text-align:right;white-space:nowrap">
                <button class="btn sec mini" data-copiar="${esc(a.slug)}">${icone('copiar')} Copiar</button>
                <button class="btn fantasma mini perigo" data-apagar="${a.id}" aria-label="Apagar">${icone('lixo')}</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="aviso mt">${icone('alerta')}<div>Os cliques só são contados quando o app está <b>publicado na internet</b> (Railway, Render…). No seu computador, o link funciona só para você. Veja <a href="#/tutoriais">Tutoriais → Colocar online</a>.</div></div>` :
      vazio({ icone: 'afiliados', titulo: 'Nenhum link cadastrado.', texto: 'Crie o primeiro acima. Dica: use um link por página e acrescente <code>?src=tiktok</code> para saber de onde vem cada clique.' })}
    </section>`;

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const a = await post('/api/afiliados', dadosForm(e.target));
      copiar(`${base}/r/${a.slug}`, 'Link criado e copiado');
      afiliados(el);
    } catch (err) { toast(err.message, true); }
  };
  el.querySelectorAll('[data-copiar]').forEach((b) => (b.onclick = () => copiar(`${base}/r/${b.dataset.copiar}?src=tiktok`, 'Link copiado (com ?src=tiktok)')));
  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este link? Quem clicar nele vai ver "não encontrado".')) return;
    await apagar(`/api/afiliados/${b.dataset.apagar}`);
    afiliados(el);
  }));
}
