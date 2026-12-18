// ============================================================
// pages/editor.js — Edição manual: um vídeo -> formato 9:16
// ============================================================
import { api, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, toast, parametros } from '../ui.js';

export default async function editor(el) {
  const p = parametros();
  const [midias, videos, cfg] = await Promise.all([api('/api/midias'), api('/api/videos'), api('/api/config')]);

  el.innerHTML = `
    ${cabecalho({ icone: 'editor', rotulo: 'Editor', titulo: 'Deixe qualquer vídeo pronto para postar', texto: 'Formato vertical 1080×1920 com fundo desfocado, título, @ da página e legendas animadas.' })}
    <section class="painel">
      <form id="form" class="form-grade">
        <label class="campo">Vídeo de origem
          <select name="midiaId" id="origem">
            <option value="">Enviar um arquivo agora…</option>
            ${midias.map((m) => `<option value="${m.id}" data-legenda="${m.legenda ? 1 : 0}" ${p.midia === m.id ? 'selected' : ''}>${esc(m.titulo)} (${tc(m.duracao)})</option>`).join('')}
          </select>
        </label>
        <label class="campo" id="campo-arquivo">Arquivo<input type="file" name="video" accept="video/*" /></label>
        <label class="campo">Nome do vídeo<input name="nome" placeholder="Ex.: fato curioso 01" /></label>
        <label class="campo">Título no topo<input name="titulo" placeholder="Ex.: 3 fatos que ninguém te conta" maxlength="90" /></label>
        <label class="campo">Rodapé (@ da página)<input name="rodape" placeholder="@suapagina" value="${esc(cfg.rodapePadrao || '')}" /></label>
        <label class="campo">Começar em (segundos)<input name="inicio" type="number" min="0" step="0.5" value="0" /></label>
        <label class="campo">Duração (segundos, 0 = até o fim)<input name="duracao" type="number" min="0" step="1" value="0" /></label>
        <label class="campo">Velocidade
          <select name="velocidade"><option value="1">1x (normal)</option><option value="1.1">1.1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option></select>
        </label>
        <label class="campo">Volume
          <select name="volume"><option value="1">Normal</option><option value="0.5">Baixo</option><option value="0">Mudo</option></select>
        </label>
        <label class="check largo" id="campo-legendas"><input type="checkbox" name="legendas" value="sim" checked /> Legendas animadas (usa a legenda baixada com o vídeo)</label>
        <div class="largo"><button class="btn grande">${icone('editor')} Editar vídeo</button></div>
      </form>
    </section>

    <section class="mt">
      <div class="linha entre" style="margin-bottom:14px"><h2>Prontos para postar</h2><span class="mono muted">${videos.length} vídeo(s)</span></div>
      ${videos.length ? `<div class="cartoes" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">${videos.map((v) => `
        <article class="cartao">
          <div class="capa vertical"><video src="/arquivos/editados/${v.arquivo}" poster="/arquivos/editados/${v.miniatura}" controls preload="none"></video></div>
          <div class="corpo">
            <h3 title="${esc(v.nome)}">${esc(v.nome)}</h3>
            <div class="linha" style="gap:6px"><span class="tag ${v.origem === 'corte' ? 'brasa' : ''}">${v.origem === 'corte' ? 'corte' : 'editado'}</span>${v.duracao ? `<span class="mono muted">${tc(v.duracao)}</span>` : ''}</div>
            <div class="acoes">
              <a class="btn mini" href="#/agendador?video=${v.id}">${icone('agendador')} Agendar</a>
              <a class="btn fantasma mini" href="/arquivos/editados/${v.arquivo}" download aria-label="Baixar">${icone('baixar')}</a>
              <button class="btn fantasma mini perigo" data-apagar="${v.id}" aria-label="Apagar">${icone('lixo')}</button>
            </div>
          </div>
        </article>`).join('')}</div>` : `<div class="painel">${vazio({ icone: 'editor', titulo: 'Nenhum vídeo pronto ainda.', texto: 'Edite um vídeo acima ou gere cortes na página Cortes.' })}</div>`}
    </section>`;

  // Mostra "Arquivo" só quando não escolheu da biblioteca; legendas só se houver
  const origem = el.querySelector('#origem');
  const ajustar = () => {
    const opt = origem.selectedOptions[0];
    el.querySelector('#campo-arquivo').style.display = origem.value ? 'none' : '';
    el.querySelector('#campo-legendas').style.display = opt?.dataset.legenda === '1' ? '' : 'none';
  };
  origem.onchange = ajustar;
  ajustar();

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    const dados = new FormData(e.target);
    if (!dados.get('midiaId') && !dados.get('video')?.size) return toast('Escolha um vídeo da biblioteca ou um arquivo.', true);
    if (dados.get('midiaId')) dados.delete('video');
    const botao = e.target.querySelector('.btn');
    botao.disabled = true;
    try {
      const tarefa = await api('/api/videos/editar', { method: 'POST', body: dados });
      toast('Editando… acompanhe no canto da tela.');
      await acompanharTarefa(tarefa);
      toast('Vídeo pronto');
      if (location.hash.startsWith('#/editor')) editor(el);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };

  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este vídeo? Agendamentos com ele vão falhar.')) return;
    await apagar(`/api/videos/${b.dataset.apagar}`);
    editor(el);
  }));
}
