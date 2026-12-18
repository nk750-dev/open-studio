// ============================================================
// api.js — Conversa com o backend + acompanha tarefas demoradas
// ============================================================
import { esc, toast, icone } from './ui.js';

// Chamada genérica: devolve o JSON ou lança erro com a mensagem do servidor
export async function api(url, opcoes = {}) {
  let resp;
  try {
    resp = await fetch(url, opcoes);
  } catch {
    throw new Error('Sem conexão com o servidor. Ele está ligado? (npm start)');
  }
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || `Erro ${resp.status}`);
  return dados;
}

// Atalhos para enviar JSON
const comCorpo = (metodo) => (url, corpo) =>
  api(url, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
export const post = comCorpo('POST');
export const put = comCorpo('PUT');
export const patch = comCorpo('PATCH');
export const apagar = (url) => api(url, { method: 'DELETE' });

// ---------- BANDEJA DE TAREFAS ----------
// Mostra no canto da tela o progresso de downloads, análises e edições.
const ativas = new Map();

function desenharBandeja() {
  const el = document.getElementById('bandeja');
  el.innerHTML = [...ativas.values()]
    .map((t) => `
      <div class="tarefa ${t.status === 'erro' ? 'erro' : ''}">
        <div class="linha entre">
          <b>${esc(t.titulo.length > 38 ? t.titulo.slice(0, 38) + '…' : t.titulo)}</b>
          <span class="mono ${t.status === 'erro' ? '' : 'muted'}">${t.status === 'erro' ? 'erro' : t.progresso + '%'}</span>
        </div>
        <p title="${esc(t.mensagem)}">${esc(t.mensagem)}</p>
        ${t.status === 'erro' ? '' : `<div class="progresso"><i style="width:${t.progresso}%"></i></div>`}
      </div>`)
    .join('');
}

/**
 * Acompanha uma tarefa até terminar.
 * @returns {Promise<object>} o "resultado" da tarefa (ou lança erro)
 */
export function acompanharTarefa(tarefa, aoAtualizar = () => {}) {
  ativas.set(tarefa.id, tarefa);
  desenharBandeja();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      try {
        const t = await api(`/api/tarefas/${tarefa.id}`);
        ativas.set(t.id, t);
        aoAtualizar(t);
        desenharBandeja();
        if (t.status === 'concluida') {
          setTimeout(() => { ativas.delete(t.id); desenharBandeja(); }, 1500);
          return resolve(t.resultado || {});
        }
        if (t.status === 'erro') {
          setTimeout(() => { ativas.delete(t.id); desenharBandeja(); }, 9000);
          toast(t.mensagem, true);
          return reject(new Error(t.mensagem));
        }
      } catch (e) {
        // servidor fora do ar por um instante: tenta de novo
      }
      setTimeout(tick, 1500);
    };
    setTimeout(tick, 800);
  });
}

// Mensagem padrão de erro em qualquer página
export function mostrarErro(el, erro) {
  el.innerHTML = `<div class="aviso">${icone('alerta')}<div><b>Não foi possível carregar.</b><br>${esc(erro.message)}</div></div>`;
}
