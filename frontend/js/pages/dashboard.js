// ============================================================
// pages/dashboard.js — Visão geral do dia
// ============================================================
import { api } from '../api.js';
import { icone, esc, cabecalho, dataHoraBR, horaBR, dataBR, numeroBR } from '../ui.js';

export default async function dashboard(el) {
  const d = await api('/api/dashboard');
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

  // Avisos de configuração pendente
  const avisos = [];
  if (!d.ia) avisos.push('IA desligada: os cortes e ideias usam regras simples. <a href="#/configuracoes">Adicionar chave da IA</a>');
  if (!d.fonte) avisos.push('Nenhuma fonte encontrada: os vídeos sairão sem texto. <a href="#/configuracoes">Escolher fonte</a>');
  if (!d.paginas) avisos.push('Cadastre sua primeira página para poder agendar posts. <a href="#/paginas">Cadastrar página</a>');

  el.innerHTML = `
    ${cabecalho({ icone: 'dashboard', rotulo: 'Visão geral', titulo: `${saudacao}.`, texto: d.agendados ? `Você tem <b>${d.agendados}</b> post(s) na fila. Publicação em modo <b>${d.modoPublicacao === 'webhook' ? 'automático (webhook)' : 'manual (pasta)'}</b>.` : 'Nada na fila ainda. Que tal transformar um vídeo em cortes?', acoes: `<a class="btn" href="#/cortes">${icone('cortes')} Novo corte</a>` })}

    ${avisos.length ? `<div class="pilha" style="margin-bottom:18px">${avisos.map((a) => `<div class="aviso">${icone('alerta')}<div>${a}</div></div>`).join('')}</div>` : ''}

    <div class="faixa-numeros">
      <div class="numero"><b>${d.paginas}</b><span>Páginas</span></div>
      <div class="numero"><b>${d.midias}</b><span>Vídeos brutos</span></div>
      <div class="numero"><b>${d.videos}</b><span>Prontos p/ postar</span></div>
      <div class="numero"><b>${d.agendados}</b><span>Na fila</span></div>
      <div class="numero"><b>${d.publicados}</b><span>Publicados</span></div>
      <div class="numero"><b>${numeroBR(d.cliques)}</b><span>Cliques afiliados</span></div>
      ${d.erros ? `<div class="numero alerta"><b>${d.erros}</b><span>Com erro</span></div>` : ''}
    </div>

    <section class="painel mt" style="padding:0;overflow:hidden">
      <div class="fluxo">
        <a href="#/minerar"><span class="passo">PASSO 1</span><h3>Minerar</h3><p>Ache vídeos em alta no seu nicho.</p></a>
        <a href="#/cortes"><span class="passo">PASSO 2</span><h3>Cortar</h3><p>Transforme um vídeo longo em vários curtos.</p></a>
        <a href="#/agendador"><span class="passo">PASSO 3</span><h3>Agendar</h3><p>Escolha página, horário e legenda.</p></a>
        <a href="#/afiliados"><span class="passo">PASSO 4</span><h3>Monetizar</h3><p>Leve o público para seus links.</p></a>
      </div>
    </section>

    <div class="grade g-2 mt">
      <section class="painel">
        <div class="linha entre"><h2>Próximos posts</h2><a class="btn fantasma mini" href="#/calendario">Ver calendário ${icone('seta')}</a></div>
        <div class="lista-linhas mt">
          ${d.proximos.map((a) => `
            <div class="item-linha">
              <div class="data-bloco"><b>${horaBR(a.dataHora)}</b><span>${dataBR(a.dataHora)}</span></div>
              <div class="info"><h3>${esc(a.video || '(vídeo apagado)')}</h3><p>${esc(a.pagina || '')}</p></div>
              <span class="tag agendado">agendado</span>
            </div>`).join('') || '<p class="muted">Nenhum post agendado. <a href="#/agendador" style="color:var(--brasa)">Agendar agora</a></p>'}
        </div>
      </section>
      <section class="painel">
        <div class="linha entre"><h2>Atividade recente</h2><a class="btn fantasma mini" href="#/historico">Histórico ${icone('seta')}</a></div>
        <div class="mt">
          ${d.logs.map((l) => `<div class="log"><time>${dataHoraBR(l.quando)}</time><span>${esc(l.mensagem)}</span></div>`).join('') || '<p class="muted">Tudo que o sistema fizer aparece aqui.</p>'}
        </div>
      </section>
    </div>`;
}
