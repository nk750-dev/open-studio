// ============================================================
// pages/massa.js — Produção em massa
// 3 abas:
//   • Editar vários   → a mesma edição em N vídeos de uma vez
//   • Cortar vários   → cada vídeo vira N cortes (IA escolhe os trechos)
//   • Montagem        → junta vídeos prontos com transições + whoosh
// Embaixo: a fila de lotes, com progresso ao vivo, cancelar/retomar,
// "Agendar todos" e "Montar com transições".
// ============================================================
import { api, post, apagar, acompanharTarefa } from '../api.js';
import {
  icone, esc, cabecalho, vazio, tc, toast, parametros, janela, escolhas, chave, deslizante,
  ligarDeslizantes, paraCampoData, dataHoraBR,
} from '../ui.js';
import { opcoesHTML, previaHTML, ligarOpcoes } from '../componentes/opcoes.js';

const STATUS = {
  fila: ['Na fila', ''], rodando: ['Produzindo', 'brasa'], concluido: ['Concluído', 'menta'], pronto: ['Pronto', 'menta'],
  erro: ['Erro', 'rosa'], cancelado: ['Cancelado', ''], interrompido: ['Interrompido', 'rosa'],
};
const etiqueta = (s) => `<span class="tag ${STATUS[s]?.[1] || ''}">${STATUS[s]?.[0] || esc(s)}</span>`;

export default async function massa(el) {
  const p = parametros();
  const aba = ['editar', 'cortes', 'montagem'].includes(p.aba) ? p.aba : 'editar';
  const [midias, videos, cfg, musicas, lotes, transicoes] = await Promise.all([
    api('/api/midias'), api('/api/videos'), api('/api/config'), api('/api/musicas'), api('/api/lotes'), api('/api/videos/transicoes'),
  ]);

  el.innerHTML = `
    ${cabecalho({ icone: 'massa', rotulo: 'Produção em massa', titulo: 'Dezenas de vídeos prontos de uma vez', texto: 'Escolha vários vídeos, aplique a mesma edição (ou deixe a IA cortar todos) e agende tudo em sequência. A fila roda sozinha, um vídeo por vez.' })}
    <div class="abas-massa" role="tablist">
      ${[['editar', 'Editar vários', 'editor'], ['cortes', 'Cortar vários', 'cortes'], ['montagem', 'Montagem com transições', 'filme']].map(([id, nome, ic]) => `
        <a role="tab" class="aba ${aba === id ? 'ativa' : ''}" href="#/massa?aba=${id}" aria-selected="${aba === id}">${icone(ic)}${nome}</a>`).join('')}
    </div>
    <div id="conteudo"></div>
    <section style="margin-top:40px">
      <div class="linha entre" style="margin-bottom:14px"><h2>Fila de produção</h2><span class="mono muted" id="resumo-fila"></span></div>
      <div id="lotes" class="pilha" style="gap:14px"></div>
    </section>`;

  const conteudo = el.querySelector('#conteudo');
  if (aba === 'montagem') abaMontagem(conteudo, videos, transicoes, p.lote ? lotes.find((l) => l.id === p.lote) : null);
  else abaProducao(conteudo, { tipo: aba, midias, cfg, musicas, recarregar: () => massa(el) });

  desenharLotes(el.querySelector('#lotes'), lotes, videos);
  vigiarLotes(el, videos);
}

// ============================================================
// ABA: EDITAR VÁRIOS / CORTAR VÁRIOS
// ============================================================
function abaProducao(el, { tipo, midias, cfg, musicas, recarregar }) {
  const cortes = tipo === 'cortes';
  const selecionados = new Set(JSON.parse(sessionStorage.getItem('os-massa-sel') || '[]').filter((id) => midias.some((m) => m.id === id)));
  const temFala = (m) => Boolean(m.transcricao || m.legenda);

  el.innerHTML = `
    <div class="estudio">
      <form id="form" class="pilha" style="gap:14px">
        <section class="painel">
          <div class="linha entre"><h2>1. Escolha os vídeos</h2><span class="tag brasa" id="contador">0 selecionado(s)</span></div>
          <p class="sub">Vídeos da sua biblioteca (página Baixar). Também dá para enviar vários do computador de uma vez. Legendas <b>.srt/.vtt com o mesmo nome</b> do vídeo (ex.: <code>fato1.mp4</code> + <code>fato1.srt</code>) são ligadas sozinhas.</p>
          <div class="linha" style="gap:8px;flex-wrap:wrap">
            <input id="filtro" placeholder="Filtrar por nome…" style="flex:1;min-width:160px" aria-label="Filtrar vídeos" />
            <button type="button" class="btn sec mini" id="todos">${icone('check')} Todos</button>
            <button type="button" class="btn fantasma mini" id="nenhum">Limpar</button>
          </div>
          <div class="selecao-grade" id="grade">${midias.length ? midias.map((m) => `
            <label class="sel-card" data-nome="${esc(m.titulo.toLowerCase())}">
              <input type="checkbox" value="${m.id}" ${selecionados.has(m.id) ? 'checked' : ''} />
              <span class="sel-capa" style="background-image:url('/arquivos/midias/${esc(m.miniatura)}')"><i class="sel-marca">${icone('check')}</i><b class="mono">${tc(m.duracao)}</b></span>
              <span class="sel-nome" title="${esc(m.titulo)}">${esc(m.titulo)}</span>
              ${temFala(m) ? '<span class="tag menta">com fala</span>' : ''}
            </label>`).join('') : `<div style="grid-column:1/-1">${vazio({ icone: 'baixar', titulo: 'Sua biblioteca está vazia.', texto: 'Envie vários vídeos abaixo ou baixe por link na página Baixar.' })}</div>`}
          </div>
          <div class="linha envio-varios">
            <input type="file" id="arquivos" accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi,.srt,.vtt" multiple aria-label="Vídeos do computador (e legendas .srt/.vtt)" />
            <button type="button" class="btn sec mini" id="enviar">${icone('enviar')} Enviar vários</button>
          </div>
        </section>
        ${cortes ? `
        <section class="painel pilha" style="gap:12px">
          <h2>2. Quantos cortes por vídeo</h2>
          ${deslizante('quantidade', 'Cortes por vídeo', { min: 1, max: 10, valor: 3 })}
          ${deslizante('notaMinima', 'Nota mínima de viralização (0 = aceitar todos)', { min: 0, max: 90, passo: 5, valor: 0 })}
          <p class="sub" style="margin:0">${cfg.iaAtiva ? 'A IA lê a fala inteira e dá nota de 1 a 99 para cada trecho.' : 'Sem chave de IA: os cortes saem pelas pausas e palavras de impacto (notas mais baixas).'}</p>
        </section>` : ''}
        <div id="opcoes">${opcoesHTML({ cfg, musicas, modo: 'massa', temFala: true, transcricaoAtiva: cfg.transcricaoAtiva, tituloMassa: cortes ? 'Título de cada corte no topo' : 'Nome de cada vídeo como título' })}</div>
        <div class="painel linha entre barra-acao">
          <span class="muted" id="estimativa" style="font-size:13.5px"></span>
          <button class="btn grande" id="comecar">${icone('raio')} Começar produção</button>
        </div>
      </form>
      ${previaHTML()}
    </div>`;

  const form = el.querySelector('#form');
  const primeira = () => midias.find((m) => selecionados.has(m.id));
  const controle = ligarOpcoes(el, { cfg, tituloExemplo: () => primeira()?.titulo || 'Título do vídeo' });

  // Resumo: quantos vídeos vão sair
  const atualizar = () => {
    sessionStorage.setItem('os-massa-sel', JSON.stringify([...selecionados]));
    el.querySelector('#contador').textContent = `${selecionados.size} selecionado(s)`;
    const n = selecionados.size;
    const q = cortes ? Number(form.quantidade.value) : 1;
    el.querySelector('#estimativa').innerHTML = n
      ? `<b>${n}</b> vídeo(s) → até <b>${n * q}</b> vídeo(s) final(is). Roda em segundo plano: pode sair da página.`
      : 'Marque os vídeos que entram no lote.';
    el.querySelector('#comecar').disabled = !n;
    const m = primeira();
    controle.definirVideo(m ? `/arquivos/midias/${m.arquivo}` : null);
    controle.atualizarPrevia();
  };

  el.querySelector('#grade').addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    e.target.checked ? selecionados.add(e.target.value) : selecionados.delete(e.target.value);
    atualizar();
  });
  el.querySelector('#filtro').oninput = (e) => {
    const t = e.target.value.trim().toLowerCase();
    el.querySelectorAll('.sel-card').forEach((c) => (c.hidden = t && !c.dataset.nome.includes(t)));
  };
  el.querySelector('#todos').onclick = () => {
    el.querySelectorAll('.sel-card:not([hidden]) input').forEach((c) => { c.checked = true; selecionados.add(c.value); });
    atualizar();
  };
  el.querySelector('#nenhum').onclick = () => {
    selecionados.clear();
    el.querySelectorAll('.sel-card input').forEach((c) => (c.checked = false));
    atualizar();
  };
  form.quantidade?.addEventListener('input', atualizar);
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });

  // Enviar vários arquivos de uma vez (entram já selecionados)
  el.querySelector('#enviar').onclick = async (e) => {
    const arquivos = [...el.querySelector('#arquivos').files];
    if (!arquivos.length) return toast('Escolha um ou mais vídeos no computador.', true);
    if (arquivos.length > 30) return toast('No máximo 30 arquivos por envio (vídeos + legendas). Envie em partes.', true);
    const dados = new FormData();
    arquivos.forEach((a) => dados.append('videos', a));
    const botao = e.currentTarget;
    botao.disabled = true;
    botao.innerHTML = `<span class="girando"></span> Enviando ${arquivos.length}…`;
    try {
      const r = await api('/api/midias/enviar-varios', { method: 'POST', body: dados });
      r.midias.forEach((m) => selecionados.add(m.id));
      sessionStorage.setItem('os-massa-sel', JSON.stringify([...selecionados]));
      toast(`${r.midias.length} vídeo(s) enviado(s)${r.comLegenda ? `, ${r.comLegenda} com legenda` : ''}${r.falhas.length ? ` · ${r.falhas.length} com erro: ${r.falhas[0].erro}` : ''}`, r.falhas.length > 0);
      recarregar();
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
      botao.innerHTML = `${icone('enviar')} Enviar vários`;
    }
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!selecionados.size) return toast('Marque pelo menos um vídeo.', true);
    const botao = el.querySelector('#comecar');
    botao.disabled = true;
    try {
      const corpo = {
        ...controle.ler(),
        tipo,
        midiaIds: [...selecionados],
        ...(cortes ? { quantidade: form.quantidade.value, notaMinima: form.notaMinima.value } : {}),
      };
      await post('/api/lotes', corpo);
      toast('Lote na fila! Acompanhe o progresso logo abaixo.');
      controle.parar();
      recarregar();
      setTimeout(() => document.querySelector('#lotes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };

  atualizar();
}

// ============================================================
// ABA: MONTAGEM COM TRANSIÇÕES
// ============================================================
function abaMontagem(el, videos, transicoes, lote) {
  // Ordem dos vídeos escolhidos (clique = entra no fim da fila)
  const ordem = lote ? lote.videos.filter((id) => videos.some((v) => v.id === id)) : [];
  const nomeT = Object.fromEntries(transicoes.map((t) => [t.id, t.nome]));
  const padraoT = nomeT.smoothleft ? 'smoothleft' : transicoes[0]?.id; // começa em Deslizar

  el.innerHTML = `
    <div class="pilha" style="gap:14px">
      <section class="painel">
        <div class="linha entre"><h2>1. Escolha os vídeos, na ordem</h2><span class="tag brasa" id="contador-m"></span></div>
        <p class="sub">Clique nos vídeos na ordem em que devem aparecer. Clique de novo para tirar.${lote ? ` Já marcamos os vídeos do lote "${esc(lote.nome)}".` : ''}</p>
        ${videos.length ? `<div class="selecao-grade" id="grade-m">${videos.map((v) => `
          <button type="button" class="sel-card" data-id="${v.id}">
            <span class="sel-capa vertical" style="background-image:url('/arquivos/editados/${esc(v.capa || v.miniatura)}')"><i class="sel-ordem mono"></i><b class="mono">${tc(v.duracao)}</b></span>
            <span class="sel-nome" title="${esc(v.nome)}">${esc(v.nome)}</span>
          </button>`).join('')}</div>` : vazio({ icone: 'editor', titulo: 'Nenhum vídeo pronto ainda.', texto: 'Edite ou corte vídeos primeiro (aba Editar vários ou Cortar vários).' })}
      </section>

      <section class="painel pilha" style="gap:14px">
        <h2>2. Transição entre os vídeos</h2>
        <div class="transicoes" id="transicoes">${transicoes.map((t) => `
          <label class="tr-card"><input type="radio" name="transicao" value="${t.id}" ${t.id === padraoT ? 'checked' : ''} />
            <span class="tr-demo tr-${t.id}"><i class="a"></i><i class="b"></i></span><span class="tr-nome">${esc(t.nome)}</span></label>`).join('')}
        </div>
        ${deslizante('duracaoT', 'Duração da transição (segundos)', { min: 0.2, max: 1.2, passo: 0.1, valor: 0.5, sufixo: 's' })}
        ${chave('whoosh', 'Som de passagem (whoosh)', 'Um "vush" sutil em cada transição — gerado na hora, sem direitos autorais', true)}
        <label class="campo">Nome do vídeo final<input id="nome-m" maxlength="100" placeholder="Ex.: Top 5 fatos da semana" /></label>
        <p class="sub" style="margin:0">Dica: transições curtas (0,3–0,5s) prendem mais. "Variar" alterna 8 estilos para o vídeo não ficar repetitivo.</p>
      </section>

      <div class="painel linha entre barra-acao">
        <span class="muted" id="estimativa-m" style="font-size:13.5px"></span>
        <button class="btn grande" id="montar">${icone('filme')} Criar montagem</button>
      </div>
    </div>`;

  ligarDeslizantes(el);
  const desenhar = () => {
    el.querySelectorAll('#grade-m .sel-card').forEach((c) => {
      const pos = ordem.indexOf(c.dataset.id);
      c.classList.toggle('marcado', pos >= 0);
      c.querySelector('.sel-ordem').textContent = pos >= 0 ? pos + 1 : '';
    });
    const total = ordem.reduce((t, id) => t + (videos.find((v) => v.id === id)?.duracao || 0), 0);
    const T = Number(el.querySelector('[name="duracaoT"]').value);
    const tr = el.querySelector('[name="transicao"]:checked')?.value;
    const final = Math.max(0, total - (tr === 'corte' ? 0 : T * Math.max(0, ordem.length - 1)));
    el.querySelector('#contador-m').textContent = `${ordem.length} na sequência`;
    el.querySelector('#estimativa-m').innerHTML = ordem.length >= 2
      ? `<b>${ordem.length}</b> vídeos · ${nomeT[tr] || ''} · duração final ≈ <b>${tc(final)}</b>`
      : 'Escolha pelo menos 2 vídeos.';
    el.querySelector('#montar').disabled = ordem.length < 2;
  };
  el.querySelector('#grade-m')?.addEventListener('click', (e) => {
    const c = e.target.closest('.sel-card');
    if (!c) return;
    const i = ordem.indexOf(c.dataset.id);
    i >= 0 ? ordem.splice(i, 1) : ordem.push(c.dataset.id);
    desenhar();
  });
  el.addEventListener('input', desenhar);
  el.addEventListener('change', desenhar);

  el.querySelector('#montar').onclick = async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try {
      const tarefa = await post('/api/videos/montagem', {
        ids: ordem,
        transicao: el.querySelector('[name="transicao"]:checked').value,
        duracao: el.querySelector('[name="duracaoT"]').value,
        whoosh: el.querySelector('[name="whoosh"]').checked ? 'sim' : 'nao',
        nome: el.querySelector('#nome-m').value,
      });
      toast('Montando… acompanhe no canto da tela.');
      await acompanharTarefa(tarefa);
      toast('Montagem pronta! Está no Editor, em "Prontos para postar".');
      if (location.hash.startsWith('#/massa')) location.hash = '#/editor';
    } catch (err) {
      toast(err.message, true);
      botao.disabled = false;
    }
  };
  desenhar();
}

// ============================================================
// FILA DE LOTES
// ============================================================
function desenharLotes(el, lotes, videos) {
  if (!el) return;
  const ativos = lotes.filter((l) => ['rodando', 'fila'].includes(l.status)).length;
  const resumo = document.querySelector('#resumo-fila');
  if (resumo) resumo.textContent = lotes.length ? `${lotes.length} lote(s)${ativos ? ` · ${ativos} ativo(s)` : ''}` : '';
  if (!lotes.length) {
    el.innerHTML = `<div class="painel">${vazio({ icone: 'massa', titulo: 'Nenhum lote ainda.', texto: 'Escolha vídeos acima e clique em "Começar produção". Você pode sair da página: a fila continua.' })}</div>`;
    return;
  }
  const capa = (id) => videos.find((v) => v.id === id);
  el.innerHTML = lotes.map((l) => {
    const ativo = ['rodando', 'fila'].includes(l.status);
    const pendentes = l.itens.some((i) => i.status !== 'pronto');
    return `
    <article class="painel lote ${ativo ? 'ativo' : ''}" data-lote="${l.id}">
      <div class="linha entre" style="gap:10px;flex-wrap:wrap">
        <div><h3 style="margin:0">${esc(l.nome)}</h3>
          <div class="linha" style="gap:6px;margin-top:6px">${etiqueta(l.status)}<span class="tag">${l.tipo === 'cortes' ? 'cortes' : 'edição'}</span>
          <span class="mono muted">${dataHoraBR(l.criadoEm)} · ${l.prontos}/${l.itens.length} pronto(s)${l.erros ? ` · ${l.erros} erro(s)` : ''} · ${l.videos.length} vídeo(s)</span></div>
        </div>
        <div class="linha" style="gap:6px">
          ${ativo ? `<button class="btn sec mini" data-cancelar="${l.id}">${icone('pausa')} Cancelar</button>` : ''}
          ${!ativo && pendentes ? `<button class="btn sec mini" data-retomar="${l.id}">${icone('play')} Retomar</button>` : ''}
          ${l.videos.length ? `<button class="btn mini" data-agendar="${l.id}">${icone('agendador')} Agendar todos</button>
            <a class="btn sec mini" href="#/massa?aba=montagem&lote=${l.id}">${icone('filme')} Montar</a>` : ''}
          ${!ativo ? `<button class="btn fantasma mini perigo" data-apagar-lote="${l.id}" data-dica="Apagar registro (os vídeos ficam)">${icone('lixo')}</button>` : ''}
        </div>
      </div>
      <div class="progresso grande-p" style="margin:14px 0 10px"><i style="width:${l.progresso}%"></i></div>
      <div class="itens-lote">${l.itens.map((it) => `
        <div class="item-lote ${it.status}">
          <span class="nome" title="${esc(it.titulo)}">${esc(it.titulo)}</span>
          ${etiqueta(it.status)}
          <span class="msg ${it.status === 'erro' ? 'rosa' : 'muted'}" title="${esc(it.erro || it.mensagem || '')}">${esc(it.erro || it.mensagem || '')}</span>
          ${it.status === 'rodando' ? `<span class="progresso mini-p"><i style="width:${it.progresso || 0}%"></i></span>` : ''}
        </div>`).join('')}
      </div>
      ${l.videos.length ? `<div class="miniaturas-lote">${l.videos.slice(0, 12).map((id) => { const v = capa(id); return v ? `<a href="/arquivos/editados/${esc(v.arquivo)}" target="_blank" rel="noopener" title="${esc(v.nome)}"><img src="/arquivos/editados/${esc(v.capa || v.miniatura)}" alt="" loading="lazy" /></a>` : ''; }).join('')}${l.videos.length > 12 ? `<span class="mais mono">+${l.videos.length - 12}</span>` : ''}</div>` : ''}
    </article>`;
  }).join('');

  el.querySelectorAll('[data-cancelar]').forEach((b) => (b.onclick = async () => {
    await post(`/api/lotes/${b.dataset.cancelar}/cancelar`, {});
    toast('Cancelando: o vídeo atual termina e o resto para.');
    atualizarLotes(el, videos);
  }));
  el.querySelectorAll('[data-retomar]').forEach((b) => (b.onclick = async () => {
    await post(`/api/lotes/${b.dataset.retomar}/retomar`, {});
    toast('Lote retomado');
    atualizarLotes(el, videos);
  }));
  el.querySelectorAll('[data-apagar-lote]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Apagar o registro deste lote? Os vídeos gerados continuam no Editor.')) return;
    try { await apagar(`/api/lotes/${b.dataset.apagarLote}`); atualizarLotes(el, videos); } catch (e) { toast(e.message, true); }
  }));
  el.querySelectorAll('[data-agendar]').forEach((b) => (b.onclick = () => agendarTodos(lotes.find((l) => l.id === b.dataset.agendar))));
}

async function atualizarLotes(el, videosAntes) {
  try {
    const [lotes, videos] = await Promise.all([api('/api/lotes'), api('/api/videos')]);
    desenharLotes(el, lotes, videos.length ? videos : videosAntes);
    return lotes;
  } catch {
    return [];
  }
}

// Atualiza a fila a cada 2,5s enquanto houver lote ativo e a página estiver aberta
function vigiarLotes(raiz, videos) {
  const caixa = raiz.querySelector('#lotes');
  const tick = async () => {
    if (!document.body.contains(caixa)) return; // saiu da página: para de perguntar
    const lotes = await atualizarLotes(caixa, videos);
    if (lotes.some((l) => ['rodando', 'fila'].includes(l.status))) setTimeout(tick, 2500);
  };
  setTimeout(tick, 2500);
}

// Janela "Agendar todos": um post a cada X horas, a partir de uma data
async function agendarTodos(lote) {
  let paginas = [];
  try { paginas = await api('/api/paginas'); } catch { /* sem páginas */ }
  if (!paginas.length) {
    toast('Cadastre uma página primeiro (menu Páginas).', true);
    return;
  }
  const inicio = new Date(Date.now() + 60 * 60000);
  inicio.setMinutes(0, 0, 0);
  const j = janela({
    titulo: `Agendar ${lote.videos.length} vídeo(s)`,
    corpo: `
      <div class="pilha" style="gap:14px">
        <label class="campo">Página<select id="pg">${paginas.map((p) => `<option value="${p.id}">${esc(p.nome)} (${esc(p.rede)})</option>`).join('')}</select></label>
        <label class="campo">Primeiro post em<input type="datetime-local" id="ini" value="${paraCampoData(inicio)}" /></label>
        <div><span class="rotulo-mini">Um post a cada</span>${escolhas('intervalo', [['60', '1h'], ['120', '2h'], ['180', '3h'], ['360', '6h'], ['720', '12h'], ['1440', '1 dia']], '180')}</div>
        <label class="campo">Hashtags (opcional)<input id="tags" placeholder="#fy #viral #curiosidades" /></label>
        <p class="sub" style="margin:0">A legenda de cada post usa o título do vídeo. Você pode editar cada um depois no Agendador.</p>
      </div>`,
    rodape: `<button class="btn sec" data-fechar>Cancelar</button><button class="btn" id="confirmar">${icone('agendador')} Agendar</button>`,
  });
  j.querySelector('#confirmar').onclick = async (e) => {
    const quando = new Date(j.querySelector('#ini').value);
    if (isNaN(quando)) return toast('Escolha data e hora.', true);
    e.currentTarget.disabled = true;
    try {
      const r = await post('/api/agendamentos/varios', {
        paginaId: j.querySelector('#pg').value, videoIds: lote.videos, inicio: quando.toISOString(),
        intervaloMin: j.querySelector('[name="intervalo"]:checked').value, hashtags: j.querySelector('#tags').value,
      });
      toast(`${r.total} posts agendados · último em ${dataHoraBR(r.ultimo)}`);
      j.close();
    } catch (err) {
      toast(err.message, true);
      e.target.closest('button').disabled = false;
    }
  };
}
