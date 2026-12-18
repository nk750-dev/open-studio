// ============================================================
// pages/metricas.js — Resultados: posts, views e cliques
// Views/curtidas você anota no Histórico (as redes não liberam
// esses números sem API oficial).
// ============================================================
import { api } from '../api.js';
import { esc, cabecalho, numeroBR } from '../ui.js';

export default async function metricas(el) {
  const m = await api('/api/metricas');
  const max = Math.max(1, ...m.dias.map((d) => Math.max(d.posts, d.cliques)));
  const diaCurto = (iso) => iso.slice(8, 10);

  el.innerHTML = `
    ${cabecalho({ icone: 'metricas', rotulo: 'Métricas', titulo: 'Como suas páginas estão indo', texto: 'Posts publicados e cliques nos seus links de afiliado nos últimos 14 dias. Anote views e curtidas no <a href="#/historico" style="color:var(--brasa)">Histórico</a>.' })}

    <div class="faixa-numeros">
      <div class="numero"><b>${m.totais.posts}</b><span>Posts publicados</span></div>
      <div class="numero"><b>${numeroBR(m.totais.views)}</b><span>Views anotadas</span></div>
      <div class="numero"><b>${m.totais.cortes}</b><span>Cortes gerados</span></div>
      <div class="numero"><b>${numeroBR(m.totais.cliques)}</b><span>Cliques afiliados</span></div>
    </div>

    <section class="painel mt">
      <div class="linha entre">
        <h2>Últimos 14 dias</h2>
        <div class="legenda-grafico"><span><i></i>Posts</span><span><i class="b2"></i>Cliques</span></div>
      </div>
      <div class="grafico" role="img" aria-label="Posts e cliques por dia">
        ${m.dias.map((d) => `
          <div class="coluna">
            <div class="linha" style="gap:3px;align-items:flex-end;height:100%;width:100%;justify-content:center;flex-wrap:nowrap">
              <div class="barra" data-v="${d.posts}" style="height:${(d.posts / max) * 100}%"></div>
              <div class="barra b2" data-v="${d.cliques}" style="height:${(d.cliques / max) * 100}%"></div>
            </div>
            <span>${diaCurto(d.dia)}</span>
          </div>`).join('')}
      </div>
    </section>

    <div class="grade g-2 mt">
      <section class="painel">
        <h2>Por página</h2>
        ${m.paginas.length ? `
        <table class="mt">
          <thead><tr><th>Página</th><th class="num">Posts</th><th class="num">Views</th><th class="num">Curtidas</th></tr></thead>
          <tbody>${m.paginas.sort((a, b) => b.views - a.views).map((p) => `
            <tr><td><b>${esc(p.nome)}</b> <span class="tag">${esc(p.rede)}</span></td><td class="num">${p.posts}</td><td class="num">${numeroBR(p.views)}</td><td class="num">${numeroBR(p.curtidas)}</td></tr>`).join('')}
          </tbody>
        </table>` : '<p class="muted">Cadastre páginas para ver os números aqui.</p>'}
      </section>
      <section class="painel">
        <h2>De onde vêm os cliques</h2>
        <p class="sub">Use <code>?src=tiktok</code> no fim do link para saber a origem.</p>
        ${m.origens.length ? `<table><tbody>${m.origens.sort((a, b) => b.total - a.total).map((o) => `<tr><td>${esc(o.origem)}</td><td class="num">${o.total}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nenhum clique ainda.</p>'}
      </section>
    </div>`;
}
