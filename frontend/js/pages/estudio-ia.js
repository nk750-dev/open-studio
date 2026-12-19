// ============================================================
// pages/estudio-ia.js — Estúdio IA: ferramentas de texto com IA
// Ganchos, legenda + hashtags, títulos A/B, análise de roteiro,
// reescrita e plano de 7 dias. Sem chave de IA, usa o modo offline.
// ============================================================
import { api, post } from '../api.js';
import { icone, esc, cabecalho, toast, copiar, parametros } from '../ui.js';

const ICONES = { ganchos: 'raio', legenda: 'legenda', titulos: 'texto', analisar: 'metricas', reescrever: 'editor', plano: 'calendario' };

export default async function estudioIA(el) {
  const { ia, ferramentas } = await api('/api/ia/ferramentas');
  let atual = ferramentas.find((f) => f.id === parametros().f) || ferramentas[0];

  el.innerHTML = `
    ${cabecalho({ icone: 'brilho', rotulo: 'Estúdio IA', titulo: 'Seu redator viral, 24 horas por dia', texto: ia ? 'IA ligada: respostas criadas na hora para o seu conteúdo.' : 'Modo offline: as ferramentas usam modelos prontos. <a href="#/configuracoes" style="color:var(--brasa)">Ligue a IA</a> para respostas sob medida.' })}
    <div class="grade" style="grid-template-columns:300px minmax(0,1fr);align-items:start">
      <aside class="painel" style="padding:12px">
        <div class="ferramentas" role="tablist">
          ${ferramentas.map((f) => `
            <button class="ferramenta ${f.id === atual.id ? 'ativa' : ''}" data-f="${f.id}" role="tab" aria-selected="${f.id === atual.id}">
              <span class="ic">${icone(ICONES[f.id] || 'brilho')}</span>
              <span><b>${esc(f.nome)}</b><small>${esc(f.descricao)}</small></span>
            </button>`).join('')}
        </div>
      </aside>
      <div class="pilha" style="gap:18px">
        <section class="painel" id="area-form"></section>
        <section id="area-resultado"></section>
      </div>
    </div>`;

  const areaForm = el.querySelector('#area-form');
  const areaRes = el.querySelector('#area-resultado');

  function desenharForm() {
    areaForm.innerHTML = `
      <div class="linha entre"><div><h2>${esc(atual.nome)}</h2><p class="sub" style="margin:0">${esc(atual.descricao)}</p></div>
        <span class="tag ${ia ? 'ok' : ''}">${ia ? 'IA ligada' : 'modo offline'}</span></div>
      <form id="form-ia" class="pilha mt" style="gap:14px">
        ${atual.campos.map((c) => c.opcoes
          ? `<label class="campo">${esc(c.rotulo)}<select name="${c.nome}">${c.opcoes.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`
          : c.area
            ? `<label class="campo">${esc(c.rotulo)}<textarea name="${c.nome}" rows="6" placeholder="${esc(c.exemplo || '')}" required></textarea></label>`
            : `<label class="campo">${esc(c.rotulo)}<input name="${c.nome}" placeholder="Ex.: ${esc(c.exemplo || '')}" required /></label>`).join('')}
        <div><button class="btn grande">${icone('brilho')} Gerar</button></div>
      </form>`;
    areaForm.querySelector('#form-ia').onsubmit = gerar;
    areaForm.querySelector('input, textarea')?.focus();
  }

  async function gerar(e) {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    areaRes.innerHTML = `<div class="painel"><div class="pensando"><i></i><i></i><i></i><span>${ia ? 'A IA está escrevendo…' : 'Montando sugestões…'}</span></div></div>`;
    try {
      const r = await post(`/api/ia/ferramentas/${atual.id}`, Object.fromEntries(new FormData(e.target)));
      areaRes.innerHTML = resultadoHTML(atual.id, r);
      if (r.aviso) toast(r.aviso, true);
    } catch (err) {
      areaRes.innerHTML = '';
      toast(err.message, true);
    }
    botao.disabled = false;
  }

  // Copiar com um clique (qualquer item do resultado)
  areaRes.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copiar]');
    if (b) copiar(b.dataset.copiar, 'Copiado');
  });

  el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => {
    atual = ferramentas.find((f) => f.id === b.dataset.f);
    el.querySelectorAll('[data-f]').forEach((x) => { x.classList.toggle('ativa', x === b); x.setAttribute('aria-selected', x === b); });
    history.replaceState(null, '', `#/estudio-ia?f=${atual.id}`);
    areaRes.innerHTML = '';
    desenharForm();
  }));

  desenharForm();
}

// ---------- RESULTADOS ----------
const botaoCopiar = (texto) => `<button type="button" class="btn fantasma mini" data-copiar="${esc(texto)}" data-dica="Copiar">${icone('copiar')}</button>`;

function resultadoHTML(id, { resultado: r, fonte }) {
  const selo = `<span class="tag ${fonte === 'ia' ? 'ok' : ''}">${fonte === 'ia' ? 'feito pela IA' : 'modo offline'}</span>`;

  if (id === 'analisar') {
    const nomes = { gancho: 'Gancho', ritmo: 'Ritmo', emocao: 'Emoção', clareza: 'Clareza', cta: 'Chamada' };
    const cor = r.nota >= 75 ? 'var(--menta)' : r.nota >= 50 ? 'var(--brasa)' : 'var(--rosa)';
    return `
      <div class="painel">
        <div class="linha entre"><h2>Resultado</h2>${selo}</div>
        <div class="linha mt" style="gap:24px;align-items:center">
          <div class="anel-nota" style="--p:${r.nota};--cor:${cor}"><b>${r.nota}</b><small>NOTA</small></div>
          <div class="criterios">${Object.entries(r.criterios || {}).map(([k, v]) => `<div class="criterio"><span>${nomes[k] || k}</span><div class="trilha"><i style="width:${v * 10}%"></i></div><b>${v}</b></div>`).join('')}</div>
        </div>
        ${r.pontosFortes?.length ? `<span class="rotulo-mini" style="margin-top:18px">Pontos fortes</span><ul style="margin:0;padding-left:18px">${r.pontosFortes.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        ${r.melhorias?.length ? `<span class="rotulo-mini" style="margin-top:18px">Como melhorar</span><ul style="margin:0;padding-left:18px">${r.melhorias.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        ${r.versaoMelhorada ? `<span class="rotulo-mini" style="margin-top:18px">Versão melhorada</span><div class="item-copiar"><div class="txt">${esc(r.versaoMelhorada)}</div>${botaoCopiar(r.versaoMelhorada)}</div>` : ''}
      </div>`;
  }

  if (id === 'legenda') {
    const tudo = `${r.legenda}\n\n${r.cta || ''}\n\n${(r.hashtags || []).join(' ')}`.trim();
    return `
      <div class="painel">
        <div class="linha entre"><h2>Legenda pronta</h2><div class="linha">${selo}<button class="btn mini" data-copiar="${esc(tudo)}">${icone('copiar')} Copiar tudo</button></div></div>
        <div class="lista-copiar mt">
          <div class="item-copiar"><div class="txt">${esc(r.legenda)}</div>${botaoCopiar(r.legenda)}</div>
          ${r.cta ? `<div class="item-copiar"><div class="txt">${esc(r.cta)}<small>Chamada para ação</small></div>${botaoCopiar(r.cta)}</div>` : ''}
          <div class="item-copiar"><div class="txt">${esc((r.hashtags || []).join(' '))}<small>Hashtags</small></div>${botaoCopiar((r.hashtags || []).join(' '))}</div>
        </div>
      </div>`;
  }

  // Listas (ganchos, títulos, reescrever, plano)
  const itens = r.itens || [];
  return `
    <div class="painel">
      <div class="linha entre"><h2>${itens.length} sugestões</h2>${selo}</div>
      <div class="lista-copiar pilha cascata mt">
        ${itens.map((it, i) => {
          const principal = it.titulo || it.texto || '';
          const detalhe = [it.dia && `${it.dia} · ${it.horario || ''}`, it.formato, it.tipo, it.porque].filter(Boolean).join(' · ');
          return `<div class="item-copiar"><span class="num">${String(i + 1).padStart(2, '0')}</span><div class="txt">${esc(principal)}${detalhe ? `<small>${esc(detalhe)}</small>` : ''}</div>${botaoCopiar(principal)}</div>`;
        }).join('')}
      </div>
      ${r.aviso ? `<div class="nota-rodape">${icone('alerta')} ${esc(r.aviso)}</div>` : ''}
    </div>`;
}
