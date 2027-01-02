import { estado } from './estado.js';
import { api, acompanharTarefa } from './api.js';
import { el, esc, janela, toast } from './ui.js';
import { desenharTexto } from './texto.js';
import { relatorio } from './pasta.js';
import { camadasVisuais } from '/shared/modelo.js';

const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function ligarPadrao(barra, { aoMudarAltura }) {
  let atual = null;
  const atualizar = async () => {
    const id = estado.projeto?.id;
    if (!id || id === atual) return;
    atual = id;
    const m = await api(`/api/pasta/modelo/${id}`).catch(() => null);
    if (estado.projeto.id !== id) return;
    barra.hidden = !m;
    if (m) {
      barra.replaceChildren(
        el('div', {}, el('b', {}, `Modelo da pasta ${m.nome}`), el('span', {}, `Edite este vídeo. Os outros ${m.videos.filter((v) => v !== m.arquivo).length} saem no mesmo padrão.`)),
        el('button', { class: 'btn-principal', id: 'btn-aplicar-padrao', onclick: () => abrirJanela() }, 'Aplicar no resto'));
    }
    aoMudarAltura();
  };
  estado.ouvir((motivo) => { if (motivo === 'projeto') atualizar(); });
  atualizar();
}

async function abrirJanela() {
  await estado.salvarAgora();
  const m = await api(`/api/pasta/modelo/${estado.projeto.id}`).catch(() => null);
  if (!m) return toast('Não achei mais a pasta deste modelo. Abra a pasta de novo no Painel.', true);
  if (!m.usaModelo) return toast('O vídeo modelo saiu da trilha principal. Coloque ele de volta para aplicar o padrão.', true);
  const outros = m.videos.filter((v) => v !== m.arquivo);
  const marcados = new Set(m.videos);
  const op = { duracao: m.duracaoSugerida, pausas: m.cortesInternos, destino: m.gravavel ? 'pasta' : 'prontos', qualidade: 'rapida' };
  let tarefa = null;

  const grupo = (chave, lista) => {
    const area = el('div', { class: 'opcoes-grandes' });
    const pintar = () => area.replaceChildren(...lista.map(([v, nome, dica]) => el('button', { class: `opcao-grande${op[chave] === v ? ' ativa' : ''}`, onclick: () => { op[chave] = v; pintar(); } }, el('b', {}, nome), el('span', {}, dica))));
    pintar();
    return area;
  };
  const pausas = el('input', { type: 'checkbox', class: 'chave', checked: op.pausas });
  pausas.onchange = () => { op.pausas = pausas.checked; };
  const ir = el('button', { class: 'btn-principal' });
  const contar = () => { ir.textContent = `Aplicar em ${qtd(marcados.size, 'vídeo', 'vídeos')}`; ir.disabled = !marcados.size; };
  const lista = el('details', { class: 'padrao-lista' }, el('summary', {}, 'Escolher quais vídeos'), ...m.videos.map((v) => {
    const c = el('input', { type: 'checkbox', checked: true });
    c.onchange = () => { if (c.checked) marcados.add(v); else marcados.delete(v); contar(); };
    return el('label', {}, c, el('span', {}, v === m.arquivo ? `${v} (o modelo)` : v));
  }));
  const testar = el('button', { class: 'btn', disabled: !outros.length }, 'Testar em 1 vídeo');
  const fecharBotao = el('button', { class: 'btn' }, 'Fechar');
  const area = el('div', { class: 'padrao-resultado' });
  const formulario = el('div', {},
    el('p', { class: 'titulo-secao' }, 'Duração de cada vídeo'),
    grupo('duracao', [['acompanhar', 'Vídeo inteiro', 'Cada um mantém o próprio tamanho'], ['igual', 'Igual ao modelo', 'Usa só o mesmo trecho em todos']]),
    el('label', { class: 'alternar' }, el('span', {}, 'Tirar as pausas de cada vídeo', el('small', {}, m.cortesInternos ? 'Você cortou pedaços no modelo. Nos outros, as pausas são achadas na fala de cada um.' : 'Acha e corta os silêncios na fala de cada um.')), pausas),
    m.gravavel ? el('p', { class: 'titulo-secao' }, 'Onde salvar') : null,
    m.gravavel ? grupo('destino', [['pasta', 'Na mesma pasta', 'Numa subpasta "no-padrao"'], ['prontos', 'Vídeos prontos', 'Já na aba Postar']]) : null,
    el('p', { class: 'titulo-secao' }, 'Qualidade'),
    grupo('qualidade', [['rapida', 'Equilibrada', 'Recomendada'], ['maxima', 'Máxima', 'Mais lenta']]),
    m.legendas ? el('p', { class: 'dica' }, `As ${m.legendas} legendas do modelo ficam só nele, porque a fala dos outros vídeos é diferente.`) : null,
    lista);
  const { fechar } = janela([
    el('h2', {}, 'Repetir este padrão'),
    el('p', { class: 'dica' }, 'Cor, textos, música, transições e efeitos vão iguais. O que está no começo fica no começo; o que está no final fica no final.'),
    formulario, area, el('div', { class: 'modal-acoes' }, fecharBotao, testar, ir),
  ]);
  fecharBotao.onclick = () => fechar();
  contar();

  const rodar = async (arquivos, teste) => {
    ir.disabled = true;
    testar.disabled = true;
    formulario.hidden = !teste;
    const progresso = el('i');
    const msg = el('p', { class: 'dica' }, 'Desenhando os textos…');
    const cancelar = el('button', { class: 'btn', onclick: () => tarefa && api(`/api/tarefas/${tarefa}/cancelar`, { metodo: 'POST' }).catch(() => {}) }, 'Cancelar');
    area.replaceChildren(el('div', { class: 'progresso' }, progresso), msg, cancelar);
    area.scrollIntoView({ block: 'nearest' });
    try {
      const imagens = {};
      for (const cam of camadasVisuais(estado.projeto, estado.midias)) {
        if (cam.tipo === 'texto') imagens[cam.clip.id] = desenharTexto(cam.clip, estado.projeto.formato, 1).toDataURL('image/png');
      }
      const t = await api('/api/pasta/executar', { metodo: 'POST', corpo: { acao: 'padrao', projetoId: estado.projeto.id, arquivos, imagens, ...op, destino: teste ? 'prontos' : op.destino, teste } });
      tarefa = t.id;
      if (!teste) localStorage.setItem('editorpro:lote', t.id);
      const r = await acompanharTarefa(t.id, (x) => { progresso.style.width = `${x.progresso}%`; msg.textContent = `${x.progresso}% · ${x.mensagem}`; });
      const falhou = r.resultados.find((x) => !x.ok);
      if (teste && falhou) throw new Error(falhou.erro);
      area.innerHTML = teste
        ? `<p class="dica">Teste feito em <b>${esc(r.resultados[0].nome)}</b>. Gostou? Aplique no resto. Se não, feche e ajuste o modelo.</p><video src="${r.resultados[0].url}" controls playsinline></video>`
        : relatorio(r);
      const abrir = area.querySelector('#p-saida');
      if (abrir) abrir.replaceWith(el('a', { class: 'btn', href: '/painel#/pasta' }, 'Voltar para a pasta'));
      area.scrollIntoView({ block: 'nearest' });
      if (!teste) { ir.hidden = true; testar.hidden = true; }
    } catch (e) {
      area.replaceChildren(el('p', { class: 'dica erro-padrao' }, e.message === 'Cancelado.' ? 'Cancelado. Os que já tinham ficado prontos continuam salvos.' : e.message));
      formulario.hidden = false;
    } finally {
      if (!teste) localStorage.removeItem('editorpro:lote');
      tarefa = null;
      testar.disabled = !outros.length;
      contar();
    }
  };
  testar.onclick = () => rodar([outros.find((v) => marcados.has(v)) || outros[0]], true);
  ir.onclick = () => rodar(m.videos.filter((v) => marcados.has(v)), false);
}
