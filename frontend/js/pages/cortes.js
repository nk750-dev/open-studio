// ============================================================
// pages/cortes.js — Um vídeo, vários cortes
// 1) Cole um link (ou escolha da biblioteca) -> análise
// 2) Veja a "fita": onde cada corte está no vídeo
// 3) Ajuste títulos/tempos, marque os melhores e gere os MP4
// ============================================================
import { api, post, patch, apagar, acompanharTarefa, mostrarErro } from '../api.js';
import { icone, esc, tc, deTc, toast, cabecalho, vazio, parametros } from '../ui.js';

export default async function cortes(el) {
  const p = parametros();
  el.innerHTML = `
    ${cabecalho({ icone: 'cortes', rotulo: 'Cortes de vídeos', titulo: 'Um vídeo. Vários cortes.', texto: 'Encontre os melhores trechos, gere os MP4 verticais com legenda e mande seus favoritos para o agendador.' })}
    <div class="grade g-lado">
      <div id="principal"></div>
      <aside class="painel" id="meus"></aside>
    </div>`;

  const principal = el.querySelector('#principal');
  desenharMeus(el.querySelector('#meus'), p.id);
  try {
    if (p.id) await desenharDetalhe(principal, p.id);
    else await desenharNovo(principal, p);
  } catch (e) {
    mostrarErro(principal, e);
  }
}

// ---------- NOVA ANÁLISE ----------
async function desenharNovo(el, p) {
  const midias = await api('/api/midias');
  el.innerHTML = `
    <section class="painel">
      <h2>Qual vídeo você quer transformar?</h2>
      <p class="sub">Cole o link público de um vídeo do YouTube, TikTok, Twitch ou Kick.</p>
      <form id="form-link">
        <div class="barra-link">
          ${icone('link')}
          <input name="url" type="url" placeholder="Cole o link do vídeo aqui" value="${esc(p.url || '')}" required aria-label="Link do vídeo" />
          <select name="quantidade" aria-label="Quantidade de cortes">
            <option value="5">5 cortes</option><option value="8" selected>8 cortes</option><option value="12">12 cortes</option>
          </select>
          <button class="btn">${icone('brilho')} Analisar vídeo</button>
        </div>
      </form>
      ${midias.length ? `
        <form id="form-biblioteca" class="linha mt">
          <span class="muted" style="font-size:14px">ou use um vídeo da biblioteca:</span>
          <select name="midiaId" style="flex:1;min-width:200px">
            ${midias.map((m) => `<option value="${m.id}" ${p.midia === m.id ? 'selected' : ''}>${esc(m.titulo)} (${tc(m.duracao)})${m.legenda ? '' : ' · sem legenda'}</option>`).join('')}
          </select>
          <button class="btn sec">Analisar este</button>
        </form>` : ''}
      <div class="nota-rodape">${icone('escudo')} Use vídeos seus ou de criadores que autorizam cortes. Repostar sem permissão gera denúncia e derruba a conta.</div>
    </section>
    <section class="painel">
      ${vazio({ icone: 'cortes', titulo: 'Seus próximos cortes começam aqui.', texto: 'Vídeos com conversa, história ou explicação rendem os melhores cortes: podcasts, lives, entrevistas e aulas.' })}
    </section>`;

  // Envia para análise e acompanha
  const iniciar = async (corpo, botao) => {
    botao.disabled = true;
    try {
      const tarefa = await post('/api/cortes/analisar', corpo);
      toast('Análise iniciada. Acompanhe no canto da tela.');
      const r = await acompanharTarefa(tarefa);
      location.hash = `#/cortes?id=${r.corteId}`;
    } catch (e) {
      toast(e.message, true);
    } finally {
      botao.disabled = false;
    }
  };
  el.querySelector('#form-link').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    iniciar({ url: f.get('url'), quantidade: f.get('quantidade') }, e.target.querySelector('button'));
  };
  el.querySelector('#form-biblioteca')?.addEventListener('submit', (e) => {
    e.preventDefault();
    iniciar({ midiaId: new FormData(e.target).get('midiaId'), quantidade: 8 }, e.target.querySelector('button'));
  });
  if (p.midia) el.querySelector('#form-biblioteca button')?.focus();
}

// ---------- LISTA "MEUS VÍDEOS" ----------
async function desenharMeus(el, ativoId, filtro = 'todos') {
  const lista = await api('/api/cortes').catch(() => []);
  const conta = (s) => lista.filter((c) => c.status === s).length;
  const visiveis = filtro === 'todos' ? lista : lista.filter((c) => c.status === filtro);
  el.innerHTML = `
    <h2>Meus vídeos</h2>
    <p class="sub">Você pode sair desta tela: as análises ficam salvas aqui.</p>
    <div class="abas" role="tablist">
      <button class="${filtro === 'todos' ? 'ativa' : ''}" data-f="todos">Todos <span class="mono">${lista.length}</span></button>
      <button class="${filtro === 'analisando' ? 'ativa' : ''}" data-f="analisando">Em análise <span class="mono">${conta('analisando')}</span></button>
      <button class="${filtro === 'pronto' ? 'ativa' : ''}" data-f="pronto">Prontos <span class="mono">${conta('pronto')}</span></button>
    </div>
    <div class="pilha mt">
      ${visiveis.map((c) => `
        <a class="analise ${c.id === ativoId ? 'ativa' : ''}" href="#/cortes?id=${c.id}">
          <div class="mini-capa" style="background-image:url('${c.miniatura || ''}')"></div>
          <div>
            <b>${esc(c.titulo)}</b>
            <span class="mono muted">${c.sugestoes.length} cortes · ${tc(c.duracao)}</span>
          </div>
        </a>`).join('') || `<p class="muted" style="font-size:13.5px">Os vídeos que você analisar aparecem aqui.</p>`}
    </div>
    ${ativoId ? `<a class="btn fantasma mt" href="#/cortes">${icone('mais')} Analisar outro vídeo</a>` : ''}`;
  el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => desenharMeus(el, ativoId, b.dataset.f)));
}

// ---------- DETALHE: FITA + LISTA DE CORTES ----------
async function desenharDetalhe(el, id) {
  const [c, cfg] = await Promise.all([api(`/api/cortes/${id}`), api('/api/config')]);
  const duracao = c.midia?.duracao || Math.max(...c.sugestoes.map((s) => s.fim), 1);
  const marcados = new Set(c.sugestoes.filter((s) => !s.videoId).map((s) => s.id));
  const fonte = c.sugestoes[0]?.fonte;
  const fonteTexto = { ia: 'escolhidos pela IA', palavras: 'por palavras de impacto', pausas: 'pelas pausas da fala' }[fonte] || '';

  if (!c.midia) {
    el.innerHTML = `<div class="painel">${vazio({ icone: 'alerta', titulo: 'O vídeo original foi apagado.', texto: 'Os cortes já gerados continuam no Editor e no Agendador.' })}</div>`;
    return;
  }

  el.innerHTML = `
    <section class="painel">
      <div class="linha entre">
        <div>
          <h2>${esc(c.titulo)}</h2>
          <div class="linha" style="gap:6px;margin-top:6px">
            <span class="tag">${tc(duracao)}</span>
            <span class="tag ${c.temTranscricao ? 'ok' : ''}">${c.temTranscricao ? 'com transcrição' : 'sem legenda'}</span>
            ${fonteTexto ? `<span class="tag brasa">${c.sugestoes.length} cortes ${fonteTexto}</span>` : ''}
          </div>
        </div>
        <button class="btn fantasma perigo" id="apagar-analise">${icone('lixo')} Apagar análise</button>
      </div>
      <div class="player-corte mt"><video id="player" src="${c.video}" controls preload="metadata"></video></div>

      <!-- A FITA: o vídeo inteiro, com cada corte marcado em brasa -->
      <div class="fita mt" id="fita" aria-label="Linha do tempo dos cortes">
        ${c.sugestoes.map((s, i) => `
          <button class="fita-trecho" data-id="${s.id}" title="${esc(s.titulo)}"
            style="left:${(s.inicio / duracao) * 100}%;width:${((s.fim - s.inicio) / duracao) * 100}%">
            ${i % 2 === 0 || c.sugestoes.length < 7 ? `<span>${tc(s.inicio)}</span>` : ''}
          </button>`).join('')}
        <div class="fita-cursor" id="cursor" style="left:0"></div>
      </div>
      <div class="fita-regua">${[0, 0.25, 0.5, 0.75, 1].map((f) => `<span>${tc(duracao * f)}</span>`).join('')}</div>
    </section>

    <section class="painel">
      <div class="linha entre">
        <div><h2>Cortes sugeridos</h2><p class="sub" style="margin:0">Clique no título para editar. Ajuste os tempos se quiser (mm:ss).</p></div>
        <div class="linha">
          <button class="btn fantasma mini" id="marcar-todos">Marcar todos</button>
          <button class="btn fantasma mini" id="desmarcar">Desmarcar</button>
        </div>
      </div>
      <div class="pilha mt" id="lista"></div>
    </section>

    <section class="painel">
      <h2>Como os cortes vão sair</h2>
      <p class="sub">Vertical 1080×1920, com o vídeo no centro e fundo desfocado.</p>
      <div class="form-grade">
        <label class="check"><input type="checkbox" id="op-legendas" ${c.temTranscricao ? 'checked' : 'disabled'} /> Legendas animadas ${c.temTranscricao ? '' : '<span class="muted">(vídeo sem legenda)</span>'}</label>
        <label class="check"><input type="checkbox" id="op-titulo" checked /> Título no topo</label>
        <label class="campo">Rodapé (@ da página)<input id="op-rodape" placeholder="@suapagina" value="${esc(cfg.rodapePadrao || '')}" /></label>
      </div>
      <div class="linha entre mt">
        <span class="muted" id="resumo"></span>
        <button class="btn grande" id="gerar">${icone('cortes')} Gerar cortes</button>
      </div>
    </section>`;

  const player = el.querySelector('#player');
  const lista = el.querySelector('#lista');
  let fimPrevia = null;

  // Lista de cortes
  function desenharLista() {
    lista.innerHTML = c.sugestoes.map((s) => `
      <article class="corte" data-id="${s.id}">
        <input type="checkbox" class="marca" ${marcados.has(s.id) ? 'checked' : ''} aria-label="Incluir este corte" />
        <div>
          <input class="titulo-corte" value="${esc(s.titulo)}" aria-label="Título do corte" maxlength="100" />
          <div class="tempos">
            <input class="t-inicio" value="${tc(s.inicio)}" aria-label="Início" />
            <span class="muted">→</span>
            <input class="t-fim" value="${tc(s.fim)}" aria-label="Fim" />
            <span class="tag">${Math.round(s.fim - s.inicio)}s</span>
          </div>
          <p class="motivo">${esc(s.motivo || '')}</p>
        </div>
        <div class="pilha" style="align-items:flex-end">
          <span class="nota" title="Potencial viral (1 a 99)">${s.nota}</span>
          <button class="btn sec mini previa">${icone('play')} Prévia</button>
          ${s.videoId ? `<a class="gerado" href="#/agendador?video=${s.videoId}">${icone('check')} Gerado · Agendar</a>` : ''}
        </div>
      </article>`).join('');
    atualizarResumo();
  }

  function atualizarResumo() {
    const n = marcados.size;
    el.querySelector('#resumo').textContent = n ? `${n} corte(s) marcado(s) · ${Math.round(c.sugestoes.filter((s) => marcados.has(s.id)).reduce((t, s) => t + s.fim - s.inicio, 0))}s no total` : 'Marque os cortes que quer gerar.';
    el.querySelector('#gerar').disabled = !n;
    el.querySelector('#gerar').innerHTML = `${icone('cortes')} Gerar ${n || ''} corte${n === 1 ? '' : 's'}`;
    el.querySelectorAll('.fita-trecho').forEach((b) => b.classList.toggle('desmarcado', !marcados.has(b.dataset.id) && !c.sugestoes.find((s) => s.id === b.dataset.id)?.videoId));
  }

  // Destaca o corte na fita e na lista ao mesmo tempo
  function focar(idCorte) {
    el.querySelectorAll('.fita-trecho, .corte').forEach((x) => x.classList.toggle('foco', x.dataset.id === idCorte));
  }

  function previa(s) {
    player.currentTime = s.inicio;
    fimPrevia = s.fim;
    player.play();
    focar(s.id);
    player.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  desenharLista();

  // Cursor da fita acompanha o vídeo; para no fim da prévia
  player.addEventListener('timeupdate', () => {
    el.querySelector('#cursor').style.left = `${(player.currentTime / duracao) * 100}%`;
    if (fimPrevia && player.currentTime >= fimPrevia) { player.pause(); fimPrevia = null; }
  });

  // Cliques na fita
  el.querySelector('#fita').addEventListener('click', (e) => {
    const b = e.target.closest('.fita-trecho');
    if (!b) return;
    const s = c.sugestoes.find((x) => x.id === b.dataset.id);
    previa(s);
    lista.querySelector(`[data-id="${s.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  el.querySelectorAll('.fita-trecho').forEach((b) => {
    b.onmouseenter = () => focar(b.dataset.id);
  });

  // Ações dentro da lista
  lista.addEventListener('click', (e) => {
    const art = e.target.closest('.corte');
    if (!art) return;
    const s = c.sugestoes.find((x) => x.id === art.dataset.id);
    if (e.target.closest('.previa')) previa(s);
    if (e.target.classList.contains('marca')) {
      e.target.checked ? marcados.add(s.id) : marcados.delete(s.id);
      atualizarResumo();
    }
  });
  lista.addEventListener('mouseover', (e) => {
    const art = e.target.closest('.corte');
    if (art) focar(art.dataset.id);
  });

  // Edição de título e tempos (salva ao sair do campo)
  lista.addEventListener('change', async (e) => {
    const art = e.target.closest('.corte');
    const s = c.sugestoes.find((x) => x.id === art?.dataset.id);
    if (!s || e.target.classList.contains('marca')) return;
    const mud = {};
    if (e.target.classList.contains('titulo-corte')) mud.titulo = e.target.value;
    if (e.target.classList.contains('t-inicio') || e.target.classList.contains('t-fim')) {
      const ini = deTc(art.querySelector('.t-inicio').value);
      const fim = deTc(art.querySelector('.t-fim').value);
      if (isNaN(ini) || isNaN(fim) || fim <= ini || fim > duracao + 1) {
        toast('Tempo inválido. Use mm:ss, com o fim depois do início.', true);
        art.querySelector('.t-inicio').value = tc(s.inicio);
        art.querySelector('.t-fim').value = tc(s.fim);
        return;
      }
      Object.assign(mud, { inicio: ini, fim });
    }
    try {
      Object.assign(s, await patch(`/api/cortes/${c.id}/sugestoes/${s.id}`, mud));
      const b = el.querySelector(`.fita-trecho[data-id="${s.id}"]`);
      b.style.left = `${(s.inicio / duracao) * 100}%`;
      b.style.width = `${((s.fim - s.inicio) / duracao) * 100}%`;
      art.querySelector('.tag').textContent = `${Math.round(s.fim - s.inicio)}s`;
      atualizarResumo();
      toast('Corte atualizado');
    } catch (err) { toast(err.message, true); }
  });

  el.querySelector('#marcar-todos').onclick = () => { c.sugestoes.forEach((s) => marcados.add(s.id)); desenharLista(); };
  el.querySelector('#desmarcar').onclick = () => { marcados.clear(); desenharLista(); };

  // Gerar os MP4
  el.querySelector('#gerar').onclick = async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try {
      const tarefa = await post(`/api/cortes/${c.id}/gerar`, {
        ids: [...marcados],
        legendas: el.querySelector('#op-legendas').checked,
        titulo: el.querySelector('#op-titulo').checked,
        rodape: el.querySelector('#op-rodape').value,
      });
      toast('Gerando os cortes…');
      await acompanharTarefa(tarefa);
      toast('Cortes prontos. Clique em “Agendar” em cada um.');
      if (location.hash.includes(c.id)) desenharDetalhe(el, c.id);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };

  el.querySelector('#apagar-analise').onclick = async () => {
    if (!confirm('Apagar esta análise? Os cortes já gerados continuam no Editor.')) return;
    await apagar(`/api/cortes/${c.id}`);
    location.hash = '#/cortes';
  };
}
