// ============================================================
// pages/agendador.js — Agendar posts (e ver a fila)
// ============================================================
import { api, post, patch, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, parametros, paraCampoData, horaBR, dataBR, janela } from '../ui.js';

export default async function agendador(el) {
  const p = parametros();
  const [paginas, videos, fila, cfg] = await Promise.all([
    api('/api/paginas'), api('/api/videos'), api('/api/agendamentos?status=agendado,revisao'), api('/api/dashboard'),
  ]);

  // Horário sugerido: data escolhida no calendário (19h) ou daqui a 1 hora
  const sugestao = p.data ? new Date(`${p.data}T19:00`) : new Date(Date.now() + 3600e3);

  // "Importar vídeo pronto": vídeo feito fora do app entra direto para agendar, sem recodificar
  const barraImportar = `
    <div class="painel mb linha entre" style="flex-wrap:wrap;gap:10px">
      <div><b>${icone('enviar')} Tem vídeo pronto feito fora do app?</b>
        <p class="sub" style="margin:4px 0 0">Importe o MP4 final (Remotion, CapCut, After Effects…). Ele entra sem ser recodificado: qualidade 100% original.</p></div>
      <label class="btn sec">${icone('enviar')} Importar vídeo pronto
        <input type="file" id="importar-prontos" accept="video/mp4" multiple hidden></label>
    </div>`;
  const ligarImportar = () => {
    const campo = el.querySelector('#importar-prontos');
    if (!campo) return;
    campo.addEventListener('change', async () => {
      const arquivos = [...campo.files];
      for (const [i, arq] of arquivos.entries()) {
        toast(`Importando ${i + 1} de ${arquivos.length}: ${arq.name}`);
        const fd = new FormData(); fd.append('video', arq); fd.append('nome', arq.name.replace(/\.mp4$/i, ''));
        try { await api('/api/videos/importar', { method: 'POST', body: fd }); }
        catch (e) { toast(`${arq.name}: ${e.message}`, true); }
      }
      toast('Vídeos prontos importados. Agora é só agendar.');
      agendador(el);
    });
  };

  if (!paginas.length || !videos.length) {
    el.innerHTML = `${cabecalho({ icone: 'agendador', rotulo: 'Agendador', titulo: 'Agende seus posts' })}
      ${paginas.length ? barraImportar : ''}
      <div class="painel">${vazio({ icone: 'agendador', titulo: !paginas.length ? 'Cadastre uma página primeiro.' : 'Você ainda não tem vídeos prontos.', texto: !paginas.length ? 'O agendador precisa saber em qual perfil postar.' : 'Gere cortes ou edite um vídeo para poder agendar.', acao: !paginas.length ? '<a class="btn" href="#/paginas">Cadastrar página</a>' : '<a class="btn" href="#/cortes">Criar cortes</a>' })}</div>`;
    ligarImportar();
    return;
  }

  const revisao = fila.filter((a) => a.status === 'revisao');
  const naFila = fila.filter((a) => a.status === 'agendado');
  el.innerHTML = `
    ${cabecalho({ icone: 'agendador', rotulo: 'Agendador', titulo: 'Agende seus posts', texto: cfg.modoPublicacao === 'webhook' ? 'Na hora marcada, o post é enviado para o seu webhook (n8n), que publica na rede.' : 'Na hora marcada, o vídeo e a legenda vão para a pasta <code>storage/prontos</code>. Configure um webhook para publicar sozinho.' })}
    ${barraImportar}
    ${revisao.length ? `
    <section class="painel revisao mb">
      <div class="linha entre" style="flex-wrap:wrap;gap:10px">
        <div><h2 style="margin:0">${icone('olho')} Aguardando sua aprovação <span class="tag brasa">${revisao.length}</span></h2>
          <p class="sub" style="margin:4px 0 0">Assista, confira a legenda e aprove. Nada sai sem o seu ok (Configurações → Revisão antes de publicar).</p></div>
        <button class="btn" id="aprovar-todos">${icone('check')} Aprovar todos</button>
      </div>
      <div class="grade-revisao">${revisao.map((a) => {
        const v = videos.find((x) => x.id === a.videoId);
        const atrasado = new Date(a.dataHora) < new Date();
        return `
        <article class="cartao-revisao">
          ${v ? `<video src="/arquivos/editados/${esc(v.arquivo)}" poster="/arquivos/editados/${esc(v.capa || v.miniatura)}" controls preload="none" playsinline></video>` : ''}
          <div class="corpo">
            <b>${esc(a.video)}</b>
            <span class="mono muted">${dataBR(a.dataHora)} · ${horaBR(a.dataHora)} · ${esc(a.rede || a.pagina)}${atrasado ? ' · <span style="color:var(--rosa)">horário passou: sai ao aprovar</span>' : ''}</span>
            <p class="legenda-post">${esc(a.legenda || '(sem legenda)')}</p>
            <div class="linha" style="gap:6px">
              <button class="btn mini" data-aprovar="${a.id}">${icone('check')} Aprovar</button>
              <button class="btn fantasma mini" data-editar="${a.id}">${icone('texto')} Editar</button>
              <button class="btn fantasma mini perigo" data-cancelar="${a.id}" aria-label="Cancelar">${icone('lixo')}</button>
            </div>
          </div>
        </article>`;
      }).join('')}</div>
    </section>` : ''}
    <div class="grade g-lado">
      <section class="painel">
        <form id="form" class="form-grade">
          <label class="campo">Página
            <select name="paginaId" required>${paginas.map((pg) => `<option value="${pg.id}">${esc(pg.nome)} · ${esc(pg.rede)}</option>`).join('')}</select>
          </label>
          <label class="campo">Data e hora<input name="dataHora" type="datetime-local" value="${paraCampoData(sugestao)}" required /></label>
          <label class="campo largo">Vídeo
            <select name="videoId" id="video" required>${videos.map((v) => `<option value="${v.id}" data-mini="${v.miniatura}" ${p.video === v.id ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}</select>
          </label>
          <div class="largo linha" style="align-items:flex-start;flex-wrap:nowrap">
            <div id="previa" style="width:92px;aspect-ratio:9/16;border-radius:10px;background:#0b0a10 center/cover;flex-shrink:0;border:1px solid var(--costura)"></div>
            <div class="pilha" style="flex:1">
              <label class="campo">Legenda<textarea name="legenda" rows="4" maxlength="2200" placeholder="Escreva a legenda com uma chamada: “Segue para a parte 2 👉 link na bio”"></textarea></label>
              <label class="campo">Hashtags<input name="hashtags" placeholder="#curiosidades #fyp #viral" /></label>
            </div>
          </div>
          <div class="largo linha">
            <button class="btn grande" name="acao" value="agendar">${icone('calendario')} Agendar</button>
            <button class="btn sec grande" name="acao" value="agora">${icone('agendador')} Postar agora</button>
          </div>
        </form>
      </section>
      <aside class="painel">
        <h2>Na fila</h2>
        <p class="sub">${naFila.length} post(s) aprovado(s), esperando a hora.</p>
        <div class="lista-linhas">
          ${naFila.map((a) => `
            <div class="item-linha">
              <div class="data-bloco"><b>${horaBR(a.dataHora)}</b><span>${dataBR(a.dataHora)}</span></div>
              <div class="info"><h3 style="font-size:14px">${esc(a.video)}</h3><p>${esc(a.pagina)}${a.rede ? ` · ${esc(a.rede)}` : ''}</p></div>
              <button class="btn fantasma mini" data-editar="${a.id}" aria-label="Editar legenda e horário" data-dica="Editar">${icone('texto')}</button>
              <button class="btn fantasma mini perigo" data-cancelar="${a.id}" aria-label="Cancelar">${icone('lixo')}</button>
            </div>`).join('') || '<p class="muted" style="font-size:14px">A fila está vazia.</p>'}
        </div>
      </aside>
    </div>`;

  // Miniatura do vídeo escolhido
  const sel = el.querySelector('#video');
  const mostrarPrevia = () => (el.querySelector('#previa').style.backgroundImage = `url('/arquivos/editados/${sel.selectedOptions[0].dataset.mini}')`);
  sel.onchange = mostrarPrevia;
  mostrarPrevia();

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    const agora = e.submitter?.value === 'agora';
    const d = Object.fromEntries(new FormData(e.target));
    if (!agora && new Date(d.dataHora) < new Date(Date.now() - 60e3)) return toast('Esse horário já passou. Use “Postar agora” ou escolha outro.', true);
    try {
      await post('/api/agendamentos', { ...d, dataHora: new Date(d.dataHora).toISOString(), agora });
      toast(agora ? 'Enviado para publicação (até 30s)' : 'Post agendado');
      if (location.hash !== '#/agendador') location.hash = '#/agendador'; // troca a rota (recarrega sozinho)
      else agendador(el);
    } catch (err) { toast(err.message, true); }
  };

  // Editar um post da fila: legenda, hashtags e horário
  el.querySelectorAll('[data-editar]').forEach((b) => (b.onclick = () => {
    const a = fila.find((x) => x.id === b.dataset.editar);
    const j = janela({
      titulo: 'Editar post agendado',
      corpo: `
        <div class="pilha" style="gap:14px">
          <p class="sub" style="margin:0">${esc(a.video)} · ${esc(a.pagina)}${a.rede ? ` (${esc(a.rede)})` : ''}</p>
          <label class="campo">Quando<input type="datetime-local" id="ed-data" value="${paraCampoData(new Date(a.dataHora))}" /></label>
          <label class="campo">Legenda<textarea id="ed-legenda" rows="5" maxlength="2200">${esc(a.legenda || '')}</textarea></label>
          <label class="campo">Hashtags<input id="ed-tags" value="${esc((a.hashtags || []).join(' '))}" /></label>
        </div>`,
      rodape: `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" id="ed-salvar">${icone('check')} Salvar</button>`,
    });
    j.querySelector('#ed-salvar').onclick = async () => {
      const quando = new Date(j.querySelector('#ed-data').value);
      if (isNaN(quando)) return toast('Escolha data e hora.', true);
      try {
        await patch(`/api/agendamentos/${a.id}`, { dataHora: quando.toISOString(), legenda: j.querySelector('#ed-legenda').value, hashtags: j.querySelector('#ed-tags').value });
        toast('Post atualizado');
        j.close();
        agendador(el);
      } catch (err) { toast(err.message, true); }
    };
  }));

  // Aprovação (revisão humana antes de publicar)
  const aprovar = async (ids) => {
    try {
      const r = await post('/api/agendamentos/aprovar', ids ? { ids } : {});
      toast(`${r.aprovados} post(s) aprovado(s)`);
      agendador(el);
    } catch (err) { toast(err.message, true); }
  };
  el.querySelectorAll('[data-aprovar]').forEach((b) => (b.onclick = () => aprovar([b.dataset.aprovar])));
  ligarImportar();
  const todos = el.querySelector('#aprovar-todos');
  if (todos) todos.onclick = () => aprovar(null);

  el.querySelectorAll('[data-cancelar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Cancelar este agendamento?')) return;
    await apagar(`/api/agendamentos/${b.dataset.cancelar}`);
    agendador(el);
  }));
}
