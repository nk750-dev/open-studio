// ============================================================
// app.js — Lógica do painel (roda no navegador)
// Conversa com o backend pela API (/api/...) e desenha as telas.
// ============================================================

// ---------- FUNÇÕES DE APOIO ----------

// Faz chamadas à API e já trata erros
async function api(url, opcoes = {}) {
  const resp = await fetch(url, opcoes);
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || `Erro ${resp.status}`);
  return dados;
}
// Envia JSON (POST)
const enviarJSON = (url, corpo) =>
  api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });

// Protege contra textos com HTML malicioso (sempre use ao mostrar texto do usuário/IA)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Mensagem rápida no canto da tela
function toast(msg, erro = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'mostrar' + (erro ? ' erro' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.className = ''), 3500);
}

// Copia texto para a área de transferência
async function copiar(texto) {
  await navigator.clipboard.writeText(texto);
  toast('Copiado! ✅');
}

const dataBR = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// ---------- NAVEGAÇÃO ENTRE ABAS ----------
document.querySelectorAll('.menu button').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.menu button').forEach((b) => b.classList.remove('ativo'));
    document.querySelectorAll('.aba').forEach((a) => a.classList.remove('ativa'));
    btn.classList.add('ativo');
    document.getElementById('aba-' + btn.dataset.aba).classList.add('ativa');
    carregar[btn.dataset.aba]();   // recarrega os dados da aba aberta
  })
);

// ---------- CARREGADORES DE CADA ABA ----------
const carregar = {
  async dashboard() {
    const d = await api('/api/dashboard');
    const cards = [
      ['Páginas', d.paginas], ['Ideias', d.ideias], ['Vídeos editados', d.videos],
      ['Agendados', d.agendados], ['Publicados', d.publicados], ['Erros', d.erros],
    ];
    document.getElementById('cards').innerHTML = cards
      .map(([nome, n]) => `<div class="card"><b>${n}</b><span>${nome}</span></div>`).join('');

    const avisos = [];
    if (!d.ia) avisos.push('IA desligada: as ideias usam modelos prontos. Coloque sua ANTHROPIC_API_KEY no arquivo .env para ideias geradas por IA.');
    if (!d.fonte) avisos.push('Nenhuma fonte encontrada: os vídeos sairão sem texto. Configure FONT_FILE no .env.');
    if (d.modoPublicacao === 'manual') avisos.push('Publicação em modo MANUAL: na hora agendada o vídeo e a legenda vão para a pasta storage/prontos.');
    document.getElementById('avisos').innerHTML = avisos.map((a) => `<div class="aviso">${esc(a)}</div>`).join('');

    document.getElementById('logs').innerHTML =
      d.logs.map((l) => `<li>${dataBR(l.quando)} — <b>${esc(l.tipo)}</b>: ${esc(l.mensagem)}</li>`).join('') || '<li>Nada ainda.</li>';
  },

  async paginas() {
    const lista = await api('/api/paginas');
    document.getElementById('lista-paginas').innerHTML =
      lista.map((p) => `
        <div class="item">
          <h4>${esc(p.nome)} <span class="tag">${esc(p.rede)}</span></h4>
          <p>${esc(p.usuario)} · nicho: ${esc(p.nicho || '—')}</p>
          <div class="acoes"><button class="mini perigo" onclick="apagar('paginas','${p.id}')">Apagar</button></div>
        </div>`).join('') || '<p>Nenhuma página ainda. Cadastre a primeira acima.</p>';
  },

  async ideias() {
    const lista = await api('/api/ideias');
    document.getElementById('lista-ideias').innerHTML = lista.map(cartaoIdeia).join('') || '<p>Gere suas primeiras ideias acima.</p>';
  },

  async editor() {
    const lista = await api('/api/videos');
    document.getElementById('lista-videos').innerHTML =
      lista.map((v) => `
        <div class="item">
          <video src="/arquivos/editados/${v.arquivo}" poster="/arquivos/editados/${v.miniatura}" controls preload="none"></video>
          <h4>${esc(v.nome)}</h4>
          <div class="acoes">
            <a href="/arquivos/editados/${v.arquivo}" download><button class="mini">Baixar</button></a>
            <button class="mini perigo" onclick="apagar('videos','${v.id}')">Apagar</button>
          </div>
        </div>`).join('') || '<p>Nenhum vídeo editado ainda.</p>';
  },

  async agenda() {
    // Preenche as listas de escolha (páginas e vídeos)
    const [paginas, videos, ags] = await Promise.all([api('/api/paginas'), api('/api/videos'), api('/api/agendamentos')]);
    document.getElementById('sel-pagina').innerHTML = paginas.map((p) => `<option value="${p.id}">${esc(p.nome)} (${esc(p.rede)})</option>`).join('');
    document.getElementById('sel-video').innerHTML = videos.map((v) => `<option value="${v.id}">${esc(v.nome)}</option>`).join('');

    document.getElementById('lista-agenda').innerHTML =
      ags.map((a) => `
        <div class="item">
          <h4>${dataBR(a.dataHora)} <span class="tag ${a.status}">${a.status}</span></h4>
          <p>📱 ${esc(a.pagina)} · 🎬 ${esc(a.video)}</p>
          <p>${esc(a.legenda)} ${esc((a.hashtags || []).join(' '))}</p>
          ${a.resultado ? `<p><i>${esc(a.resultado)}</i></p>` : ''}
          <div class="acoes"><button class="mini perigo" onclick="apagar('agendamentos','${a.id}')">Remover</button></div>
        </div>`).join('') || '<p>Nenhum post agendado.</p>';
  },
};

// Desenha o cartão de uma ideia
function cartaoIdeia(i) {
  const legendaCompleta = `${i.legenda}\n\n${(i.hashtags || []).join(' ')}`;
  return `
    <div class="item">
      <h4>${esc(i.titulo)} <span class="tag">${esc(i.nicho)}</span>${i.fonte === 'ia' ? '<span class="tag">IA</span>' : ''}</h4>
      <p><b>Gancho:</b> ${esc(i.gancho)}</p>
      <p><b>Roteiro:</b> ${esc(i.roteiro)}</p>
      <p><b>Legenda:</b> ${esc(i.legenda)}</p>
      <p>${(i.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('')}</p>
      <div class="acoes">
        <button class="mini" data-copiar="${esc(i.roteiro)}">Copiar roteiro</button>
        <button class="mini" data-copiar="${esc(legendaCompleta)}">Copiar legenda</button>
        <button class="mini" data-titulo="${esc(i.titulo)}">Usar título no editor</button>
        <button class="mini perigo" onclick="apagar('ideias','${i.id}')">Apagar</button>
      </div>
    </div>`;
}

// Botões "copiar" e "usar no editor" (um único ouvinte para todos)
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.copiar !== undefined) copiar(b.dataset.copiar);
  if (b.dataset.titulo !== undefined) {
    document.querySelector('#form-editor [name=titulo]').value = b.dataset.titulo;
    document.querySelector('.menu [data-aba=editor]').click();
    toast('Título colocado no editor 🎬');
  }
});

// Apagar qualquer item
async function apagar(tipo, id) {
  if (!confirm('Tem certeza que quer apagar?')) return;
  try {
    await api(`/api/${tipo}/${id}`, { method: 'DELETE' });
    toast('Apagado.');
    const aba = { paginas: 'paginas', ideias: 'ideias', videos: 'editor', agendamentos: 'agenda' }[tipo];
    carregar[aba]();
  } catch (err) { toast(err.message, true); }
}

// ---------- FORMULÁRIOS ----------

// Nova página
document.getElementById('form-pagina').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await enviarJSON('/api/paginas', Object.fromEntries(new FormData(e.target)));
    e.target.reset();
    toast('Página criada ✅');
    carregar.paginas();
  } catch (err) { toast(err.message, true); }
});

// Gerar ideias
document.getElementById('form-ideias').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true; btn.textContent = 'Gerando...';
  try {
    const r = await enviarJSON('/api/ideias/gerar', Object.fromEntries(new FormData(e.target)));
    toast(`${r.ideias.length} ideias geradas (${r.fonte === 'ia' ? 'IA' : 'modelos prontos'}) ✨`);
    carregar.ideias();
  } catch (err) { toast(err.message, true); }
  btn.disabled = false; btn.textContent = '✨ Gerar ideias';
});

// Editar vídeo (envia o arquivo com FormData, não JSON)
document.getElementById('form-editor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-editar');
  const status = document.getElementById('status-editor');
  btn.disabled = true;
  status.textContent = '⏳ Enviando e editando... (vídeos longos podem levar alguns minutos)';
  try {
    await api('/api/videos/editar', { method: 'POST', body: new FormData(e.target) });
    status.textContent = '✅ Vídeo pronto!';
    e.target.reset();
    carregar.editor();
  } catch (err) {
    status.textContent = '❌ ' + err.message;
  }
  btn.disabled = false;
});

// Agendar
document.getElementById('form-agenda').addEventListener('submit', async (e) => {
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(e.target));
  dados.dataHora = new Date(dados.dataHora).toISOString(); // converte para horário universal
  try {
    await enviarJSON('/api/agendamentos', dados);
    e.target.reset();
    toast('Post agendado 🗓️');
    carregar.agenda();
  } catch (err) { toast(err.message, true); }
});

// Abre o dashboard ao carregar a página e atualiza a cada 30s
carregar.dashboard();
setInterval(() => document.getElementById('aba-dashboard').classList.contains('ativa') && carregar.dashboard(), 30000);
