// ============================================================
// api.js — Conversa com o servidor (backend/server.js)
// ============================================================

// Pedido JSON. Se o servidor responder com erro, lança um Error com a mensagem dele.
export async function api(caminho, { metodo = 'GET', corpo } = {}) {
  let resp;
  try {
    resp = await fetch(caminho, {
      method: metodo,
      headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new Error('O servidor do editor não respondeu. Ele ainda está aberto no terminal? (npm start)');
  }
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || `Algo deu errado (código ${resp.status}).`);
  return dados;
}

// Envia arquivos com barra de progresso (o fetch não informa progresso de envio; o XHR sim)
export function enviarArquivos(arquivos, onProgresso) {
  return new Promise((ok, falha) => {
    const form = new FormData();
    for (const a of arquivos) form.append('arquivos', a, a.name);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/midias');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgresso?.(e.loaded / e.total);
    xhr.onload = () => {
      let dados = {};
      try { dados = JSON.parse(xhr.responseText); } catch { /* resposta vazia */ }
      if (xhr.status >= 200 && xhr.status < 300) ok(dados);
      else falha(new Error(dados.erro || `O envio falhou (código ${xhr.status}).`));
    };
    xhr.onerror = () => falha(new Error('O envio foi interrompido. Confira se o servidor está aberto.'));
    xhr.send(form);
  });
}

/**
 * Acompanha uma tarefa demorada até ela acabar.
 * @param onProgresso (tarefa) => {} chamado a cada atualização
 */
export async function acompanharTarefa(id, onProgresso) {
  for (;;) {
    const t = await api(`/api/tarefas/${id}`);
    onProgresso?.(t);
    if (t.estado === 'pronta') return t.resultado;
    if (t.estado === 'erro') throw new Error(t.erro || 'A tarefa falhou.');
    if (t.estado === 'cancelada') throw new Error('Cancelado.');
    await new Promise((r) => setTimeout(r, 800));
  }
}
