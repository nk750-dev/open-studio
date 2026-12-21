// ============================================================
// pages/historico.js — O que já foi publicado (ou falhou)
// Aqui você anota views e curtidas de cada post -> Métricas.
// ============================================================
import { api, patch, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, dataHoraBR } from '../ui.js';

export default async function historico(el, filtro = 'publicado,erro') {
  const [posts, tarefas] = await Promise.all([api(`/api/agendamentos?status=${filtro}`), api('/api/tarefas')]);
  posts.reverse(); // mais recentes primeiro

  el.innerHTML = `
    ${cabecalho({ icone: 'historico', rotulo: 'Histórico', titulo: 'Tudo que já saiu', texto: 'Anote views e curtidas de cada post para acompanhar em Métricas. Posts com erro podem ser tentados de novo.' })}
    <section class="painel">
      <div class="abas">
        <button data-f="publicado,erro" class="${filtro === 'publicado,erro' ? 'ativa' : ''}">Todos</button>
        <button data-f="publicado" class="${filtro === 'publicado' ? 'ativa' : ''}">Publicados</button>
        <button data-f="erro" class="${filtro === 'erro' ? 'ativa' : ''}">Com erro</button>
      </div>
      ${posts.length ? `
      <div style="overflow-x:auto" class="mt">
        <table>
          <thead><tr><th>Post</th><th>Quando</th><th>Status</th><th class="num">Views</th><th class="num">Curtidas</th><th></th></tr></thead>
          <tbody>${posts.map((a) => `
            <tr data-id="${a.id}">
              <td><b>${esc(a.video)}</b><br><span class="muted" style="font-size:13px">${esc(a.pagina)}${a.rede ? ` · ${esc(a.rede)}` : ''}</span>${a.status === 'erro' ? `<br><span style="color:var(--rosa);font-size:12.5px">${esc(a.resultado || '')}</span>` : ''}</td>
              <td class="mono muted">${dataHoraBR(a.dataHora)}</td>
              <td><span class="tag ${a.status}">${a.status}</span></td>
              <td class="num">${a.status === 'publicado' ? `<input class="metrica" data-campo="views" type="number" min="0" value="${a.views || 0}" aria-label="Views" />` : '—'}</td>
              <td class="num">${a.status === 'publicado' ? `<input class="metrica" data-campo="curtidas" type="number" min="0" value="${a.curtidas || 0}" aria-label="Curtidas" />` : '—'}</td>
              <td style="text-align:right;white-space:nowrap">
                ${a.status === 'erro' ? `<button class="btn sec mini" data-tentar="${a.id}">Tentar de novo</button>` : ''}
                <button class="btn fantasma mini perigo" data-apagar="${a.id}" aria-label="Apagar">${icone('lixo')}</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` : vazio({ icone: 'historico', titulo: 'Nada por aqui ainda.', texto: 'Quando um post agendado for publicado, ele aparece nesta lista.' })}
    </section>

    <section class="painel">
      <h2>Tarefas recentes</h2>
      <p class="sub">Downloads, análises e edições feitas pelo sistema.</p>
      <div class="lista-linhas">
        ${tarefas.map((t) => `
          <div class="item-linha">
            <span class="tag ${t.status}">${t.status}</span>
            <div class="info"><h3 style="font-size:14px">${esc(t.titulo)}</h3><p>${esc(t.mensagem)}</p></div>
            <span class="mono muted">${dataHoraBR(t.criadoEm)}</span>
          </div>`).join('') || '<p class="muted">Nenhuma tarefa ainda.</p>'}
      </div>
    </section>`;

  el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => historico(el, b.dataset.f)));

  // Salva a métrica ao sair do campo
  el.querySelectorAll('.metrica').forEach((inp) => (inp.onchange = async () => {
    try {
      await patch(`/api/agendamentos/${inp.closest('tr').dataset.id}`, { [inp.dataset.campo]: inp.value });
      toast('Métrica salva');
    } catch (err) { toast(err.message, true); }
  }));

  el.querySelectorAll('[data-tentar]').forEach((b) => (b.onclick = async () => {
    await patch(`/api/agendamentos/${b.dataset.tentar}`, { dataHora: new Date().toISOString() });
    toast('Vai ser publicado em até 30 segundos');
    historico(el, filtro);
  }));
  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este registro?')) return;
    await apagar(`/api/agendamentos/${b.dataset.apagar}`);
    historico(el, filtro);
  }));
}
