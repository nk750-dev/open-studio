// ============================================================
// pages/metricas.js — Resultados: posts, views e cliques
// Views/curtidas você anota no Histórico (as redes não liberam
// esses números sem API oficial).
// ============================================================
import { api } from '../api.js';
import { esc, cabecalho, numeroBR, icone, contar } from '../ui.js';

export default async function metricas(el) {
  const [m, ins] = await Promise.all([api('/api/metricas'), api('/api/ia/insights').catch(() => null)]);
  const max = Math.max(1, ...m.dias.map((d) => Math.max(d.posts, d.cliques)));
  const diaCurto = (iso) => iso.slice(8, 10);

  el.innerHTML = `
    ${cabecalho({ icone: 'metricas', rotulo: 'Métricas', titulo: 'Como suas páginas estão indo', texto: 'Posts publicados e cliques nos seus links de afiliado nos últimos 14 dias. Anote views e curtidas no <a href="#/historico" style="color:var(--brasa)">Histórico</a>.' })}

    <div class="faixa-numeros">
      <div class="numero"><b data-contar="${m.totais.posts}">0</b><span>Posts publicados</span></div>
      <div class="numero"><b data-contar="${m.totais.views}" data-formato="compacto">0</b><span>Views anotadas</span></div>
      <div class="numero"><b data-contar="${m.totais.cortes}">0</b><span>Cortes gerados</span></div>
      <div class="numero"><b data-contar="${m.totais.cliques}" data-formato="compacto">0</b><span>Cliques afiliados</span></div>
      ${ins ? `<div class="numero"><b>${ins.numeros.engajamento ? ins.numeros.engajamento.toLocaleString('pt-BR') + '%' : '—'}</b><span>Engajamento</span></div>` : ''}
    </div>

    ${ins ? insightsHTML(ins) : ''}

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
  contar(el);
}

// ---------- INSIGHTS: melhor horário, mapa de calor e recomendações ----------
function insightsHTML(ins) {
  const n = ins.numeros;
  const porHora = Object.fromEntries((n.porHora || []).map((h) => [h.chave, h]));
  const maxHora = Math.max(1, ...(n.porHora || []).map((h) => h.media));
  return `
    <section class="painel mt">
      <div class="linha entre">
        <div><h2>${icone('brilho')} Insights</h2><p class="sub" style="margin:0">${ins.resumo ? esc(ins.resumo) : 'Calculado com as views que você anota no Histórico.'}</p></div>
        <span class="tag ${ins.fonte === 'ia' ? 'ok' : ''}">${ins.fonte === 'ia' ? 'análise da IA' : 'análise por regras'}</span>
      </div>
      <div class="grade g-3 mt">
        <div class="item-copiar" style="flex-direction:column"><span class="rotulo-mini" style="margin:0">Melhor horário</span><b style="font:700 26px var(--f-titulo)">${n.melhorHora ? esc(n.melhorHora.chave) : '—'}</b><small class="muted">${n.melhorHora ? `${numeroBR(n.melhorHora.media)} views de média` : 'precisa de dados'}</small></div>
        <div class="item-copiar" style="flex-direction:column"><span class="rotulo-mini" style="margin:0">Melhor dia</span><b style="font:700 26px var(--f-titulo)">${n.melhorDia ? esc(n.melhorDia.chave) : '—'}</b><small class="muted">${n.melhorDia ? `${numeroBR(n.melhorDia.media)} views de média` : 'precisa de dados'}</small></div>
        <div class="item-copiar" style="flex-direction:column"><span class="rotulo-mini" style="margin:0">Média por post</span><b style="font:700 26px var(--f-titulo)">${numeroBR(n.mediaViews)}</b><small class="muted">${n.comViews} post(s) com views anotadas</small></div>
      </div>
      <span class="rotulo-mini" style="margin-top:20px">Views médias por horário de publicação</span>
      <div class="horas">${Array.from({ length: 24 }, (_, h) => {
        const k = `${String(h).padStart(2, '0')}h`;
        const d = porHora[k];
        return `<div ${d ? `data-v="${k}: ${numeroBR(d.media)} views (${d.posts} post${d.posts > 1 ? 's' : ''})"` : ''} style="${d ? `background:rgba(255,122,61,${0.18 + (d.media / maxHora) * 0.82})` : ''}"></div>`;
      }).join('')}</div>
      <div class="horas-legenda"><span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>23h</span></div>
      ${ins.recomendacoes?.length ? `<span class="rotulo-mini" style="margin-top:20px">O que fazer agora</span>
        <div class="lista-copiar">${ins.recomendacoes.map((r, i) => `<div class="item-copiar"><span class="num">${String(i + 1).padStart(2, '0')}</span><div class="txt">${esc(r)}</div></div>`).join('')}</div>` : ''}
    </section>`;
}
