// ============================================================
// instagram.js — Tela "Baixar do Instagram" do Painel (#/instagram)
// Mostra os posts do SEU perfil (conta conectada) e baixa para a biblioteca do editor.
// ============================================================
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(url, corpo) {
  const r = await fetch(url, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Algo deu errado. Tente de novo.');
  return d;
}
const TIPOS = { reel: 'Reel', video: 'Vídeo', foto: 'Foto', carrossel: 'Carrossel' };
const estado = { contas: [], conta: null, posts: [], depois: '', marcados: new Set(), carregando: false };
let raiz;

export async function abrirInstagram(el) {
  raiz = el;
  raiz.innerHTML = '<p class="sub">Carregando…</p>';
  estado.contas = await api('/api/instagram/contas').catch(() => []);
  if (!estado.contas.some((c) => c.id === estado.conta)) estado.conta = estado.contas[0]?.id || null;
  estado.posts = [];
  estado.depois = '';
  estado.marcados.clear();
  desenhar();
  if (estado.conta) carregarMais();
}

function desenhar() {
  const n = estado.marcados.size;
  raiz.innerHTML = `
    <header class="cabeca">
      <div>
        <span class="etapa">SEU PERFIL · API OFICIAL</span>
        <h1>Baixar do Instagram</h1>
        <p class="sub">Abra o seu perfil, escolha posts, Reels e carrosséis e baixe tudo direto para a biblioteca do editor.</p>
      </div>
      ${estado.contas.length ? `<div class="chips-l">${estado.contas.map((c) => `<button class="chip-l${c.id === estado.conta ? ' ativo' : ''}" data-conta="${esc(c.id)}">${esc(c.nome)}</button>`).join('')}</div>` : ''}
    </header>
    ${!estado.contas.length ? `
      <article class="cartao vazio-ig">
        <h2>Conecte o seu Instagram primeiro</h2>
        <p class="sub">A ferramenta usa a mesma conta que você conecta para postar (login oficial do Instagram). Depois de conectar, volte aqui.</p>
        <div class="botoes"><a class="btn" href="/editor#config">Conectar conta →</a></div>
        <p class="rodape-limpeza">Só perfis que você conectou: o Instagram não libera o conteúdo de outras pessoas pela API, e baixar perfis alheios por raspagem é contra os termos (bloqueio e queda da conta).</p>
      </article>` : `
      <div class="barra-ig">
        <label class="marcar-todos"><input type="checkbox" id="ig-todos" ${n && n === estado.posts.length ? 'checked' : ''}> Selecionar todos os carregados</label>
        <span class="sub">${estado.posts.length} posts carregados${estado.depois ? '' : ' (perfil completo)'}</span>
        <div class="botoes">
          <button class="btn btn-claro" id="ig-tudo">Baixar o perfil inteiro</button>
          <button class="btn" id="ig-baixar" ${n ? '' : 'disabled'}>Baixar ${n || ''} ${n === 1 ? 'post' : 'posts'} →</button>
        </div>
      </div>
      <div id="ig-resultado"></div>
      <div class="grade-ig">${estado.posts.map((p) => `
        <button class="post-ig${estado.marcados.has(p.id) ? ' marcado' : ''}" data-post="${p.id}" title="${esc(p.legenda || TIPOS[p.tipo])}">
          ${p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="sem-capa">sem prévia</span>'}
          <span class="tipo-ig">${TIPOS[p.tipo]}${p.itens > 1 ? ` · ${p.itens}` : ''}</span>
          <span class="check-ig" aria-hidden="true">✓</span>
          <span class="info-ig">${p.curtidas !== null ? `♥ ${p.curtidas}` : ''}<span>${p.quando ? new Date(p.quando).toLocaleDateString('pt-BR') : ''}</span></span>
        </button>`).join('')}</div>
      ${estado.carregando ? '<p class="sub" style="text-align:center">Carregando posts…</p>' : estado.depois ? '<div style="text-align:center;margin-top:16px"><button class="btn btn-claro" id="ig-mais">Carregar mais</button></div>' : ''}
    `}`;

  raiz.querySelectorAll('[data-conta]').forEach((b) => b.onclick = () => { estado.conta = b.dataset.conta; estado.posts = []; estado.depois = ''; estado.marcados.clear(); desenhar(); carregarMais(); });
  raiz.querySelectorAll('[data-post]').forEach((b) => b.onclick = () => { const id = b.dataset.post; estado.marcados.has(id) ? estado.marcados.delete(id) : estado.marcados.add(id); desenhar(); });
  const todos = raiz.querySelector('#ig-todos');
  if (todos) todos.onchange = () => { estado.marcados = todos.checked ? new Set(estado.posts.map((p) => p.id)) : new Set(); desenhar(); };
  const mais = raiz.querySelector('#ig-mais');
  if (mais) mais.onclick = carregarMais;
  const baixar = raiz.querySelector('#ig-baixar');
  if (baixar) baixar.onclick = () => baixarPosts({ ids: [...estado.marcados] });
  const tudo = raiz.querySelector('#ig-tudo');
  if (tudo) tudo.onclick = () => baixarPosts({ tudo: true });
}

async function carregarMais() {
  if (estado.carregando) return;
  estado.carregando = true;
  desenhar();
  try {
    const r = await api(`/api/instagram/posts?conta=${encodeURIComponent(estado.conta)}&depois=${encodeURIComponent(estado.depois)}`);
    estado.posts.push(...r.posts.filter((p) => !estado.posts.some((x) => x.id === p.id)));
    estado.depois = r.depois;
    estado.carregando = false;
    desenhar();
  } catch (e) {
    estado.carregando = false;
    desenhar();
    raiz.querySelector('#ig-resultado').innerHTML = `<div class="aviso">${esc(e.message)}</div>`;
  }
}

async function baixarPosts(pedido) {
  const res = raiz.querySelector('#ig-resultado');
  raiz.querySelectorAll('#ig-baixar, #ig-tudo').forEach((b) => { b.disabled = true; });
  try {
    let t = await api('/api/instagram/baixar', { conta: estado.conta, ...pedido });
    while (t.estado !== 'pronta') {
      if (t.estado === 'erro' || t.estado === 'cancelada') throw new Error(t.erro || 'Cancelado.');
      res.innerHTML = `<article class="cartao progresso-limpeza"><div class="progresso-topo"><b>${esc(t.mensagem)}</b><span>${t.progresso || 0}%</span></div><div class="trilho"><i style="width:${t.progresso || 0}%"></i></div></article>`;
      await new Promise((r) => setTimeout(r, 800));
      t = await api(`/api/tarefas/${t.id}`);
    }
    const r = t.resultado;
    const falhas = r.resultados.filter((x) => !x.ok);
    res.innerHTML = `
      <article class="cartao resultado-limpeza">
        <div class="placar grande"><b class="verde">${r.baixados}</b><span>${r.baixados === 1 ? 'arquivo baixado' : 'arquivos baixados'} de ${esc(r.conta)} para a biblioteca${falhas.length ? ` · <span class="risco alto">${falhas.length} não liberados</span>` : ''}</span></div>
        ${falhas.length ? `<div class="tabela-massa">${falhas.map((x) => `<div class="linha-massa falhou"><span class="estado-massa">!</span><span class="nome-massa">${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">post ${esc(x.id)} ↗</a>` : `post ${esc(x.id)}`}</span><span>${esc(x.erro)}</span><span></span></div>`).join('')}</div>` : ''}
        <div class="botoes"><a class="btn" href="/editor">Abrir no editor →</a><a class="btn btn-claro" href="#/limpeza">Limpar metadados / Versões 3D</a></div>
      </article>`;
    estado.marcados.clear();
    raiz.querySelectorAll('.post-ig.marcado').forEach((b) => b.classList.remove('marcado'));
  } catch (e) {
    res.innerHTML = `<div class="aviso">${esc(e.message)}</div>`;
  } finally {
    raiz.querySelectorAll('#ig-tudo').forEach((b) => { b.disabled = false; });
  }
}
