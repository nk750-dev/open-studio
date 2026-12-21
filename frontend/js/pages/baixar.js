// ============================================================
// pages/baixar.js — Biblioteca de vídeos brutos
// Baixe por link (YouTube, TikTok, Twitch, Kick, Instagram...)
// ou envie um arquivo do computador.
// ============================================================
import { api, post, put, apagar, acompanharTarefa } from '../api.js';
import { icone, esc, cabecalho, vazio, tc, toast, dataBR, janela } from '../ui.js';

export default async function baixar(el) {
  const [midias, cfg] = await Promise.all([api('/api/midias'), api('/api/config')]);

  el.innerHTML = `
    ${cabecalho({ icone: 'baixar', rotulo: 'Baixar', titulo: 'Sua biblioteca de vídeos', texto: 'Vídeos brutos que viram cortes e edições. Baixamos também a legenda, quando existe, para gerar as legendas animadas.' })}
    <div class="grade g-2">
      <section class="painel">
        <h2>Baixar por link</h2>
        <p class="sub">YouTube, TikTok, Twitch, Kick, Instagram e muitos outros.</p>
        <form id="form-link" class="barra-link">
          ${icone('link')}
          <input name="url" type="url" placeholder="https://…" required aria-label="Link do vídeo" />
          <button class="btn">Baixar</button>
        </form>
      </section>
      <section class="painel">
        <h2>Enviar do computador</h2>
        <p class="sub">MP4, MOV, WEBM, MKV ou AVI, até 2 GB. Tem a legenda (.srt/.vtt do CapCut, por exemplo)? Envie junto: as legendas animadas saem sem pagar transcrição.</p>
        <form id="form-arquivo" class="pilha" style="gap:10px">
          <input type="file" name="video" accept="video/*" required aria-label="Arquivo de vídeo" />
          <div class="linha" style="gap:10px;flex-wrap:wrap">
            <label class="campo" style="flex:1;min-width:200px">Legenda (opcional)<input type="file" name="legenda" accept=".srt,.vtt" aria-label="Arquivo de legenda" /></label>
            <button class="btn sec" style="align-self:flex-end">${icone('enviar')} Enviar</button>
          </div>
        </form>
      </section>
    </div>
    <div class="nota-rodape">${icone('escudo')} Baixe só vídeos seus ou que você tem autorização para usar.</div>

    <section class="mt">
      ${midias.length ? `<div class="cartoes">${midias.map((m) => `
        <article class="cartao">
          <div class="capa" style="background-image:url('/arquivos/midias/${m.miniatura}')"><span class="tempo">${tc(m.duracao)}</span></div>
          <div class="corpo">
            <h3 title="${esc(m.titulo)}">${esc(m.titulo)}</h3>
            <div class="linha" style="gap:6px">
              <span class="tag">${esc(m.origem)}</span>
              <span class="tag ${m.transcricao || m.legenda ? 'ok' : ''}">${m.transcricao ? 'transcrito' : m.legenda ? 'com legenda' : 'sem fala'}</span>
              <span class="mono muted">${dataBR(m.criadoEm)}</span>
            </div>
            <div class="acoes">
              <a class="btn mini" href="#/cortes?midia=${m.id}">${icone('cortes')} Cortar</a>
              <a class="btn sec mini" href="#/editor?midia=${m.id}">${icone('editor')} Editar</a>
              ${m.transcricao || m.legenda
                ? `<button class="btn fantasma mini" data-falas="${m.id}" data-dica="Ver e corrigir a transcrição">${icone('legenda')}</button>`
                : `<button class="btn fantasma mini" data-transcrever="${m.id}" data-dica="${cfg.transcricaoAtiva ? 'Transcrever a fala' : 'Ative a transcrição em Configurações'}">${icone('legenda')}</button>`}
              <button class="btn fantasma mini" data-trocar-legenda="${m.id}" data-dica="Enviar/trocar legenda (.srt/.vtt), ex.: uma versão em outro idioma">${icone('texto')}</button>
              <a class="btn fantasma mini" href="/arquivos/midias/${m.arquivo}" download data-dica="Salvar no computador">${icone('baixar')}</a>
              <button class="btn fantasma mini perigo" data-apagar="${m.id}" aria-label="Apagar">${icone('lixo')}</button>
            </div>
          </div>
        </article>`).join('')}</div>` : `<div class="painel">${vazio({ icone: 'baixar', titulo: 'Sua biblioteca está vazia.', texto: 'Cole um link acima ou encontre vídeos em alta no <a href="#/minerar" style="color:var(--brasa)">Minerar</a>.' })}</div>`}
    </section>`;

  el.querySelector('#form-link').onsubmit = async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    try {
      const t = await post('/api/midias/baixar', { url: new FormData(e.target).get('url') });
      e.target.reset();
      toast('Download iniciado');
      await acompanharTarefa(t);
      toast('Vídeo salvo');
      if (location.hash.startsWith('#/baixar')) baixar(el);
    } catch (err) { toast(err.message, true); }
    botao.disabled = false;
  };

  el.querySelector('#form-arquivo').onsubmit = async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Enviando…';
    try {
      const dados = new FormData(e.target);
      if (!dados.get('legenda')?.size) dados.delete('legenda'); // sem legenda: não envia campo vazio
      const m = await api('/api/midias/enviar', { method: 'POST', body: dados });
      toast(m.aviso ? `Vídeo enviado, mas a legenda falhou: ${m.aviso}` : m.legenda ? 'Vídeo e legenda enviados' : 'Vídeo enviado', Boolean(m.aviso));
      baixar(el);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
      botao.innerHTML = `${icone('enviar')} Enviar`;
    }
  };

  // Trocar a legenda de um vídeo da biblioteca (ex.: legenda em japonês, espanhol, inglês…)
  el.querySelectorAll('[data-trocar-legenda]').forEach((b) => (b.onclick = () => {
    const seletor = document.createElement('input');
    seletor.type = 'file';
    seletor.accept = '.srt,.vtt';
    seletor.onchange = async () => {
      const dados = new FormData();
      dados.append('legenda', seletor.files[0]);
      try {
        const r = await api(`/api/midias/${b.dataset.trocarLegenda}/legenda`, { method: 'POST', body: dados });
        toast(`Legenda nova ligada ao vídeo (${r.falas} frases)`);
        baixar(el);
      } catch (err) { toast(err.message, true); }
    };
    seletor.click();
  }));

  el.querySelectorAll('[data-apagar]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar este vídeo da biblioteca?')) return;
    await apagar(`/api/midias/${b.dataset.apagar}`);
    toast('Vídeo apagado');
    baixar(el);
  }));

  // Transcrever a fala (Whisper)
  el.querySelectorAll('[data-transcrever]').forEach((b) => (b.onclick = async () => {
    if (!cfg.transcricaoAtiva) {
      toast('Cole uma chave do Groq ou da OpenAI em Configurações para transcrever.', true);
      return void (location.hash = '#/configuracoes');
    }
    b.disabled = true;
    try {
      const t = await post(`/api/midias/${b.dataset.transcrever}/transcrever`, {});
      toast('Transcrevendo… acompanhe no canto da tela.');
      await acompanharTarefa(t);
      toast('Transcrição pronta');
      if (location.hash.startsWith('#/baixar')) baixar(el);
    } catch (err) { toast(err.message, true); b.disabled = false; }
  }));

  // Ver e corrigir a transcrição (corrige nomes e gírias antes de gerar as legendas)
  el.querySelectorAll('[data-falas]').forEach((b) => (b.onclick = async () => {
    const m = midias.find((x) => x.id === b.dataset.falas);
    const { falas, tipo } = await api(`/api/midias/${m.id}/falas`);
    const j = janela({
      titulo: `Transcrição · ${esc(m.titulo)}`,
      corpo: `
        <p class="sub">${tipo === 'transcricao' ? 'Corrija palavras erradas: as legendas usam este texto.' : 'Esta é a legenda baixada com o vídeo. Você pode corrigir o texto.'}</p>
        <div class="pilha" style="gap:2px">${falas.map((f, i) => `
          <div class="fala-edit"><time>${tc(f.inicio)}</time><textarea rows="1" data-i="${i}">${esc(f.texto)}</textarea></div>`).join('') || '<p class="muted">Nenhuma fala encontrada.</p>'}
        </div>`,
      rodape: `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" id="salvar-falas">${icone('check')} Salvar correções</button>`,
    });
    // Caixas de texto crescem conforme o texto
    j.querySelectorAll('textarea').forEach((t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; t.oninput = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }; });
    j.querySelector('#salvar-falas').onclick = async () => {
      try {
        await put(`/api/midias/${m.id}/falas`, { falas: [...j.querySelectorAll('textarea')].map((t) => ({ texto: t.value })) });
        toast('Transcrição salva');
        j.close();
        baixar(el);
      } catch (err) { toast(err.message, true); }
    };
  }));
}
