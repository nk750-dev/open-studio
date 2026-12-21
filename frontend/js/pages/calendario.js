// ============================================================
// pages/calendario.js — Visão do mês com todos os posts
// Clique num dia para agendar nele.
// ============================================================
import { api } from '../api.js';
import { icone, esc, cabecalho, horaBR } from '../ui.js';

let mesAtual = new Date(); // lembra o mês ao voltar para esta página

export default async function calendario(el) {
  const ano = mesAtual.getFullYear();
  const mes = mesAtual.getMonth();
  const primeiro = new Date(ano, mes, 1);
  const inicioGrade = new Date(ano, mes, 1 - primeiro.getDay());          // domingo antes do dia 1
  const fimGrade = new Date(inicioGrade.getTime() + 42 * 864e5);           // 6 semanas
  const posts = await api(`/api/agendamentos?de=${inicioGrade.toISOString()}&ate=${fimGrade.toISOString()}`);

  const chave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const porDia = {};
  for (const a of posts) (porDia[chave(new Date(a.dataHora))] ||= []).push(a);
  const hoje = chave(new Date());
  const nomeMes = primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const dias = [...Array(42)].map((_, i) => new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i));

  el.innerHTML = `
    ${cabecalho({ icone: 'calendario', rotulo: 'Calendário', titulo: nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1), texto: `${posts.filter((a) => new Date(a.dataHora).getMonth() === mes).length} post(s) neste mês. Clique em um dia para agendar.`, acoes: `
      <button class="btn sec" id="anterior" aria-label="Mês anterior">${icone('voltar')}</button>
      <button class="btn sec" id="hoje">Hoje</button>
      <button class="btn sec" id="proximo" aria-label="Próximo mês">${icone('seta')}</button>` })}
    <div class="linha" style="gap:14px;margin-bottom:12px;font-size:13px">
      <span class="tag agendado">agendado</span><span class="tag publicado">publicado</span><span class="tag erro">erro</span>
    </div>
    <div class="cal">
      ${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => `<div class="dia-semana">${d}</div>`).join('')}
      ${dias.map((d) => {
        const k = chave(d);
        const lista = (porDia[k] || []).sort((a, b) => a.dataHora.localeCompare(b.dataHora));
        return `
          <a class="dia ${d.getMonth() !== mes ? 'fora' : ''} ${k === hoje ? 'hoje' : ''}" href="#/agendador?data=${k}" aria-label="Agendar em ${d.toLocaleDateString('pt-BR')}">
            <span class="n">${d.getDate()}</span>
            ${lista.slice(0, 3).map((a) => `<div class="post ${a.status}" title="${esc(a.video)} · ${esc(a.pagina)}${a.rede ? ` (${esc(a.rede)})` : ''}"><b>${horaBR(a.dataHora)}</b>${esc(a.rede || a.pagina)}</div>`).join('')}
            ${lista.length > 3 ? `<span class="mono muted" style="font-size:11px">+${lista.length - 3}</span>` : ''}
          </a>`;
      }).join('')}
    </div>`;

  const mudar = (n) => { mesAtual = new Date(ano, mes + n, 1); calendario(el); };
  el.querySelector('#anterior').onclick = () => mudar(-1);
  el.querySelector('#proximo').onclick = () => mudar(1);
  el.querySelector('#hoje').onclick = () => { mesAtual = new Date(); calendario(el); };
}
