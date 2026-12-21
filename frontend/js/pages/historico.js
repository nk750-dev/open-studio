// ============================================================
// pages/historico.js — O que já foi publicado (ou falhou)
// Aqui você anota views e curtidas de cada post -> Métricas.
// ============================================================
import { api, patch, post, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, dataHoraBR, janela } from '../ui.js';

export default async function historico(el, filtro = 'publicado,erro') {
  const [posts, tarefas] = await Promise.all([api(`/api/agendamentos?status=${filtro}`), api('/api/tarefas')]);
  posts.reverse(); // mais recentes primeiro

  el.innerHTML = `
    ${cabecalho({ icone: 'historico', rotulo: 'Histórico', titulo: 'Tudo que já saiu', texto: 'Anote views e curtidas de cada post. Quando um post passa de 2× a mediana da página, ele ganha o selo 🔥 e você pode criar <b>Reels de teste</b> dele para descobrir o que funcionou.' })}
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
              <td><span class="tag ${a.status}">${a.status}</span>${a.vaiBem ? ` <span class="tag vai-bem" title="Views ${a.vaiBem}× a mediana da página">🔥 ${String(a.vaiBem).replace('.', ',')}×</span>` : ''}</td>
              <td class="num">${a.status === 'publicado' ? `<input class="metrica" data-campo="views" type="number" min="0" value="${a.views || 0}" aria-label="Views" />` : '—'}</td>
              <td class="num">${a.status === 'publicado' ? `<input class="metrica" data-campo="curtidas" type="number" min="0" value="${a.curtidas || 0}" aria-label="Curtidas" />` : '—'}</td>
              <td style="text-align:right;white-space:nowrap">
                ${a.status === 'erro' ? `<button class="btn sec mini" data-tentar="${a.id}">Tentar de novo</button>` : ''}
                ${a.vaiBem ? `<button class="btn mini" data-teste="${a.videoId}" data-nome="${esc(a.video)}">${icone('raio')} Reels de teste</button>` : ''}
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

  // Reels de teste: o mesmo vídeo, mudando UMA coisa por vez
  el.querySelectorAll('[data-teste]').forEach((b) => (b.onclick = () => {
    const j = janela({
      titulo: 'Reels de teste',
      corpo: `
        <p class="sub" style="margin-top:0">"${esc(b.dataset.nome)}" foi bem. Crie versões mudando uma coisa por vez e poste em dias diferentes: a que for melhor mostra o que fez ele bombar.</p>
        <div class="pilha" style="gap:10px">
          <label class="check"><input type="checkbox" value="gancho" checked /> <b>Gancho novo</b>: outro título no topo (com IA, um gancho novo de verdade)</label>
          <label class="check"><input type="checkbox" value="ritmo" checked /> <b>Ritmo</b>: 1,1x, sem pausas, zoom em pulsos</label>
          <label class="check"><input type="checkbox" value="visual" /> <b>Visual</b>: outro estilo de legenda e outra cor</label>
        </div>`,
      rodape: `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" id="criar-teste">${icone('raio')} Criar testes</button>`,
    });
    j.querySelector('#criar-teste').onclick = async (e) => {
      const tipos = [...j.querySelectorAll('input:checked')].map((i) => i.value);
      if (!tipos.length) return toast('Marque pelo menos um teste.', true);
      e.currentTarget.disabled = true;
      try {
        const t = await post(`/api/videos/${b.dataset.teste}/variacoes`, { tipos });
        j.close();
        toast('Criando os testes… acompanhe no canto da tela');
        await acompanharTarefa(t);
        toast('Reels de teste prontos no Editor. Agende em dias diferentes.');
      } catch (err) { toast(err.message, true); }
    };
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
