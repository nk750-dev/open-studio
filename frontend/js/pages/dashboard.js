// ============================================================
// pages/dashboard.js — Visão geral do dia
// ============================================================
import { api } from '../api.js';
import { icone, esc, cabecalho, dataHoraBR, horaBR, dataBR, contar } from '../ui.js';

export default async function dashboard(el) {
  const d = await api('/api/dashboard');
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

  // Avisos que impedem o estúdio de funcionar
  const avisos = [];
  if (!d.fonte) avisos.push('Nenhuma fonte encontrada: os vídeos sairão sem texto. <a href="#/configuracoes">Escolher fonte</a>');

  // Primeiros passos (some quando tudo estiver feito)
  const passos = [
    [d.paginas > 0, 'Cadastrar sua página', '#/paginas'],
    [d.midias > 0, 'Adicionar o primeiro vídeo', '#/baixar'],
    [d.transcricao, 'Ativar a transcrição', '#/configuracoes'],
    [d.ia, 'Ligar a IA', '#/configuracoes'],
    [d.videos > 0, 'Gerar o primeiro corte', '#/cortes'],
    [d.agendados + d.publicados > 0, 'Agendar o primeiro post', '#/agendador'],
  ];
  const feitos = passos.filter(([ok]) => ok).length;

  el.innerHTML = `
    ${cabecalho({ icone: 'dashboard', rotulo: 'Visão geral', titulo: `${saudacao}.`, texto: d.agendados ? `Você tem <b>${d.agendados}</b> post(s) na fila. Publicação em modo <b>${d.modoPublicacao === 'webhook' ? 'automático (webhook)' : 'manual (pasta)'}</b>.` : 'Nada na fila ainda. Que tal transformar um vídeo em cortes?', acoes: `<a class="btn" href="#/cortes">${icone('cortes')} Novo corte</a>` })}
    ${d.emRevisao ? `<a class="aviso mb" href="#/agendador" style="text-decoration:none">${icone('olho')}<span><b>${d.emRevisao} post(s) aguardando sua aprovação.</b> Assista e aprove para eles saírem na hora marcada.</span></a>` : ''}

    ${avisos.length ? `<div class="pilha" style="margin-bottom:18px">${avisos.map((a) => `<div class="aviso">${icone('alerta')}<div>${a}</div></div>`).join('')}</div>` : ''}

    ${feitos < passos.length ? `
    <section class="painel" style="margin-bottom:18px">
      <div class="linha entre"><div><h2>Monte seu estúdio</h2><p class="sub" style="margin:0">${feitos} de ${passos.length} passos concluídos</p></div><span class="mono" style="color:var(--brasa)">${Math.round((feitos / passos.length) * 100)}%</span></div>
      <div class="progresso mt" style="margin:14px 0 16px"><i style="width:${(feitos / passos.length) * 100}%"></i></div>
      <div class="checklist">${passos.map(([ok, txt, link]) => `<a class="check-item ${ok ? 'feito' : ''}" href="${link}"><span class="bola">${ok ? icone('check') : ''}</span><span>${txt}</span></a>`).join('')}</div>
    </section>` : ''}

    <div class="faixa-numeros">
      <div class="numero"><b data-contar="${d.paginas}">0</b><span>Páginas</span></div>
      <div class="numero"><b data-contar="${d.midias}">0</b><span>Vídeos brutos</span></div>
      <div class="numero"><b data-contar="${d.videos}">0</b><span>Prontos p/ postar</span></div>
      <div class="numero"><b data-contar="${d.agendados}">0</b><span>Na fila</span></div>
      <div class="numero"><b data-contar="${d.publicados}">0</b><span>Publicados</span></div>
      <div class="numero"><b data-contar="${d.cliques}" data-formato="compacto">0</b><span>Cliques afiliados</span></div>
      ${d.erros ? `<div class="numero alerta"><b data-contar="${d.erros}">0</b><span>Com erro</span></div>` : ''}
    </div>

    <section class="painel mt" style="padding:0;overflow:hidden">
      <div class="fluxo">
        <a href="#/minerar"><span class="passo">PASSO 1</span><h3>Minerar</h3><p>Ache vídeos em alta no seu nicho.</p></a>
        <a href="#/cortes"><span class="passo">PASSO 2</span><h3>Cortar e editar</h3><p>Cortes com legenda animada, zoom e música.</p></a>
        <a href="#/agendador"><span class="passo">PASSO 3</span><h3>Agendar</h3><p>Escolha página, horário e legenda.</p></a>
        <a href="#/afiliados"><span class="passo">PASSO 4</span><h3>Monetizar</h3><p>Leve o público para seus links.</p></a>
      </div>
    </section>

    <div class="grade g-2 mt" style="align-items:start">
      <section class="painel">
        <div class="linha entre"><h2>Próximos posts</h2><a class="btn fantasma mini" href="#/calendario">Ver calendário ${icone('seta')}</a></div>
        <div class="lista-linhas mt">
          ${d.proximos.map((a) => `
            <div class="item-linha">
              <div class="data-bloco"><b>${horaBR(a.dataHora)}</b><span>${dataBR(a.dataHora)}</span></div>
              <div class="info"><h3>${esc(a.video || '(vídeo apagado)')}</h3><p>${esc(a.pagina || '')}${a.rede ? ` · ${esc(a.rede)}` : ''}</p></div>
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
  contar(el); // números sobem animados
}
