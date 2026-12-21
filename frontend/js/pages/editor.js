// ============================================================
// pages/editor.js — Estúdio de edição: um vídeo -> pronto para postar
// Esquerda: origem + opções PRO. Direita: prévia ao vivo (celular).
// Embaixo: vídeos prontos, com capa (thumbnail) gerada na hora.
// ============================================================
import { api, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, toast, parametros, janela } from '../ui.js';
import { opcoesHTML, previaHTML, ligarOpcoes } from '../componentes/opcoes.js';

export default async function editor(el) {
  const p = parametros();
  const [midias, videos, cfg, musicas] = await Promise.all([api('/api/midias'), api('/api/videos'), api('/api/config'), api('/api/musicas')]);
  const escolhida = midias.find((m) => m.id === p.midia);
  const temFala = (m) => Boolean(m && (m.transcricao || m.legenda));

  el.innerHTML = `
    ${cabecalho({ icone: 'editor', rotulo: 'Estúdio de edição', titulo: 'Deixe qualquer vídeo pronto para viralizar', texto: 'Legendas animadas palavra por palavra, cortes de silêncio, zoom dinâmico, áudio de estúdio e música. Tudo automático.' })}
    <div class="estudio">
      <form id="form" class="pilha" style="gap:14px">
        <section class="painel">
          <h2>1. Escolha o vídeo</h2>
          <div class="form-grade mt" style="margin-top:12px">
            <label class="campo largo">Vídeo da biblioteca
              <select name="midiaId" id="origem">
                <option value="">Enviar um arquivo agora…</option>
                ${midias.map((m) => `<option value="${m.id}" ${p.midia === m.id ? 'selected' : ''}>${esc(m.titulo)} (${tc(m.duracao)})${temFala(m) ? ' · com fala' : ''}</option>`).join('')}
              </select>
            </label>
            <label class="campo largo" id="campo-arquivo">Arquivo do computador<input type="file" name="video" accept="video/*" /></label>
            <label class="campo">Nome do vídeo<input name="nome" placeholder="Ex.: fato curioso 01" /></label>
            <label class="campo">Começar em (segundos)<input name="inicio" type="number" min="0" step="0.5" value="0" /></label>
            <label class="campo">Duração (s, 0 = até o fim)<input name="duracao" type="number" min="0" step="1" value="0" /></label>
          </div>
        </section>
        <div id="opcoes">${opcoesHTML({ cfg, musicas, modo: 'editor', temFala: temFala(escolhida), transcricaoAtiva: cfg.transcricaoAtiva })}</div>
        <div class="painel linha entre barra-acao">
          <span class="muted" style="font-size:13.5px">${cfg.transcricaoAtiva ? 'A fala é transcrita automaticamente se o vídeo não tiver legenda.' : 'Dica: ative a transcrição em Configurações para legendas em qualquer vídeo.'}</span>
          <button class="btn grande" id="editar">${icone('brilho')} Editar vídeo</button>
        </div>
      </form>
      ${previaHTML()}
    </div>

    <section class="mt" style="margin-top:40px">
      <div class="linha entre" style="margin-bottom:14px"><h2>Prontos para postar</h2><span class="mono muted">${videos.length} vídeo(s)</span></div>
      ${videos.length ? `<div class="cartoes" style="grid-template-columns:repeat(auto-fill,minmax(205px,1fr))">${videos.map((v) => `
        <article class="cartao">
          <div class="capa ${v.formato === 'horizontal' ? '' : 'vertical'}" style="${v.formato === 'quadrado' ? 'aspect-ratio:1' : ''}"><video src="/arquivos/editados/${v.arquivo}" poster="/arquivos/editados/${v.capa || v.miniatura}" controls preload="none"></video></div>
          <div class="corpo">
            <h3 title="${esc(v.nome)}">${esc(v.nome)}</h3>
            <div class="linha" style="gap:6px"><span class="tag ${v.origem === 'corte' ? 'brasa' : v.origem === 'montagem' ? 'menta' : ''}">${v.origem === 'corte' ? 'corte' : v.origem === 'montagem' ? 'montagem' : 'editado'}</span>${v.variacao ? `<span class="tag vai-bem">teste: ${esc(v.variacao)}</span>` : ''}${v.duracao ? `<span class="mono muted">${tc(v.duracao)}</span>` : ''}</div>
            <div class="acoes">
              <a class="btn mini" href="#/agendador?video=${v.id}">${icone('agendador')} Agendar</a>
              <button class="btn fantasma mini" data-capa="${v.id}" data-dica="Criar capa">${icone('imagem')}</button>
              <a class="btn fantasma mini" href="/arquivos/editados/${v.arquivo}" download data-dica="Baixar">${icone('baixar')}</a>
              <button class="btn fantasma mini perigo" data-apagar="${v.id}" data-dica="Apagar">${icone('lixo')}</button>
            </div>
          </div>
        </article>`).join('')}</div>` : `<div class="painel">${vazio({ icone: 'editor', titulo: 'Nenhum vídeo pronto ainda.', texto: 'Edite um vídeo acima ou gere cortes na página Cortes.' })}</div>`}
    </section>`;

  const form = el.querySelector('#form');
  const origem = el.querySelector('#origem');
  const controle = ligarOpcoes(el, { cfg });
  let urlLocal = null;

  // Troca a origem: mostra/esconde o campo de arquivo e atualiza a prévia
  const ajustar = () => {
    const m = midias.find((x) => x.id === origem.value);
    el.querySelector('#campo-arquivo').hidden = Boolean(origem.value);
    const legendas = form.querySelector('[name="legendas"]');
    const pode = temFala(m) || cfg.transcricaoAtiva;
    legendas.disabled = !pode && Boolean(m);
    if (m) controle.definirVideo(`/arquivos/midias/${m.arquivo}`, Number(form.inicio.value) || 0);
    else if (urlLocal) controle.definirVideo(urlLocal);
    else controle.definirVideo(null);
    controle.atualizarPrevia();
  };
  origem.onchange = ajustar;
  form.video.onchange = () => {
    if (urlLocal) URL.revokeObjectURL(urlLocal);
    const arq = form.video.files[0];
    urlLocal = arq ? URL.createObjectURL(arq) : null;     // prévia do arquivo sem enviar nada
    if (arq && !form.nome.value) form.nome.value = arq.name.replace(/\.[^.]+$/, '');
    ajustar();
  };
  form.inicio.onchange = ajustar;
  ajustar();

  // Enter num campo não dispara a edição (edição demora: só pelo botão)
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    const arq = form.video.files[0];
    if (!origem.value && !arq) return toast('Escolha um vídeo da biblioteca ou um arquivo.', true);
    const dados = new FormData();
    if (origem.value) dados.append('midiaId', origem.value);
    else dados.append('video', arq);
    for (const k of ['nome', 'inicio', 'duracao']) dados.append(k, form[k].value);
    for (const [k, v] of Object.entries(controle.ler())) dados.append(k, v);
    const botao = el.querySelector('#editar');
    botao.disabled = true;
    try {
      const tarefa = await api('/api/videos/editar', { method: 'POST', body: dados });
      toast('Editando… acompanhe no canto da tela.');
      const r = await acompanharTarefa(tarefa);
      toast(r.cortados > 0.5 ? `Vídeo pronto · ${r.cortados.toFixed(1)}s de pausas removidos` : 'Vídeo pronto');
      controle.parar();
      if (location.hash.startsWith('#/editor')) editor(el);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };

  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este vídeo? Agendamentos com ele vão falhar.')) return;
    await apagar(`/api/videos/${b.dataset.apagar}`);
    toast('Vídeo apagado');
    editor(el);
  }));

  // Gerador de capa: escolhe o quadro e escreve um título grande
  el.querySelectorAll('[data-capa]').forEach((b) => (b.onclick = () => {
    const v = videos.find((x) => x.id === b.dataset.capa);
    const j = janela({
      titulo: 'Criar capa do post',
      corpo: `
        <div class="grade" style="grid-template-columns:200px 1fr;gap:18px;align-items:start">
          <div class="pilha">
            <video id="quadro" src="/arquivos/editados/${v.arquivo}" muted preload="auto" style="border-radius:12px;background:#000;max-height:340px"></video>
            <img id="capa-pronta" alt="Capa gerada" hidden style="border-radius:12px" />
          </div>
          <div class="pilha" style="gap:14px">
            <label class="deslizante">Quadro do vídeo<output>0s</output><input type="range" id="segundo" min="0" max="${Math.max(0, (v.duracao || 1) - 0.2).toFixed(1)}" step="0.1" value="0" /></label>
            <label class="campo">Texto da capa<input id="texto-capa" maxlength="60" value="${esc(v.titulo || v.nome)}" /></label>
            <label class="chave" id="linha-limpo" hidden><span class="txt"><b>Quadro limpo</b><small>Sem a legenda, o título e a logo do vídeo por trás do texto da capa</small></span><input type="checkbox" id="capa-limpa" checked /><span class="trilho"></span></label>
            <p class="sub" style="margin:0">Capas com 2 a 5 palavras grandes funcionam melhor no perfil.</p>
          </div>
        </div>`,
      rodape: `<button class="btn sec" data-fechar>Fechar</button><button class="btn" id="gerar-capa">${icone('imagem')} Gerar capa</button>`,
    });
    const quadro = j.querySelector('#quadro');
    const seg = j.querySelector('#segundo');
    seg.oninput = () => {
      quadro.currentTime = Number(seg.value);
      seg.closest('label').querySelector('output').textContent = `${seg.value}s`;
      seg.style.setProperty('--p', `${(seg.value / seg.max) * 100}%`);
    };
    seg.oninput();
    // Quadro limpo: só quando o app sabe de onde o vídeo veio (original ainda na biblioteca)
    api(`/api/videos/${v.id}/capa-limpa`).then((r) => { j.querySelector('#linha-limpo').hidden = !r.disponivel; }).catch(() => {});
    j.querySelector('#gerar-capa').onclick = async (e) => {
      e.currentTarget.disabled = true;
      try {
        const r = await api(`/api/videos/${v.id}/capa`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ segundo: seg.value, titulo: j.querySelector('#texto-capa').value, limpo: j.querySelector('#capa-limpa').checked && !j.querySelector('#linha-limpo').hidden }) });
        const img = j.querySelector('#capa-pronta');
        img.src = r.capa;
        img.hidden = false;
        quadro.hidden = true;
        j.querySelector('.janela-rodape').innerHTML = `<button class="btn sec" data-fechar>Fechar</button><a class="btn" href="${r.capa}" download>${icone('baixar')} Baixar capa</a>`;
        toast('Capa pronta');
      } catch (err) {
        toast(err.message, true);
        e.target.closest('button').disabled = false;
      }
    };
  }));
}
