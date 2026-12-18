// ============================================================
// pages/agendador.js — Agendar posts (e ver a fila)
// ============================================================
import { api, post, apagar } from '../api.js';
import { icone, esc, cabecalho, vazio, toast, parametros, paraCampoData, horaBR, dataBR } from '../ui.js';

export default async function agendador(el) {
  const p = parametros();
  const [paginas, videos, fila, cfg] = await Promise.all([
    api('/api/paginas'), api('/api/videos'), api('/api/agendamentos?status=agendado'), api('/api/dashboard'),
  ]);

  // Horário sugerido: data escolhida no calendário (19h) ou daqui a 1 hora
  const sugestao = p.data ? new Date(`${p.data}T19:00`) : new Date(Date.now() + 3600e3);

  if (!paginas.length || !videos.length) {
    el.innerHTML = `${cabecalho({ icone: 'agendador', rotulo: 'Agendador', titulo: 'Agende seus posts' })}
      <div class="painel">${vazio({ icone: 'agendador', titulo: !paginas.length ? 'Cadastre uma página primeiro.' : 'Você ainda não tem vídeos prontos.', texto: !paginas.length ? 'O agendador precisa saber em qual perfil postar.' : 'Gere cortes ou edite um vídeo para poder agendar.', acao: !paginas.length ? '<a class="btn" href="#/paginas">Cadastrar página</a>' : '<a class="btn" href="#/cortes">Criar cortes</a>' })}</div>`;
    return;
  }

  el.innerHTML = `
    ${cabecalho({ icone: 'agendador', rotulo: 'Agendador', titulo: 'Agende seus posts', texto: cfg.modoPublicacao === 'webhook' ? 'Na hora marcada, o post é enviado para o seu webhook (n8n), que publica na rede.' : 'Na hora marcada, o vídeo e a legenda vão para a pasta <code>storage/prontos</code>. Configure um webhook para publicar sozinho.' })}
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
        <p class="sub">${fila.length} post(s) esperando a hora.</p>
        <div class="lista-linhas">
          ${fila.map((a) => `
            <div class="item-linha">
              <div class="data-bloco"><b>${horaBR(a.dataHora)}</b><span>${dataBR(a.dataHora)}</span></div>
              <div class="info"><h3 style="font-size:14px">${esc(a.video)}</h3><p>${esc(a.pagina)}</p></div>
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

  el.querySelectorAll('[data-cancelar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Cancelar este agendamento?')) return;
    await apagar(`/api/agendamentos/${b.dataset.cancelar}`);
    agendador(el);
  }));
}
