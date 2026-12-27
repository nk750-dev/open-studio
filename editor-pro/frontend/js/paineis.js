// ============================================================
// paineis.js — Painel da esquerda
//   Mídias   → importar e colocar vídeos, fotos e músicas na linha do tempo
//   Textos   → modelos de texto prontos
//   Legendas → legendas automáticas da fala (ou de um arquivo .srt)
//   Postar   → vídeos prontos + fila de publicação nas redes
// ============================================================
import { estado, selecao } from './estado.js';
import { api, enviarArquivos, acompanharTarefa } from './api.js';
import { el, icone, toast, confirmar, duracaoCurta, janela } from './ui.js';
import { MODELOS_TEXTO, ESTILOS_LEGENDA, PESO_FONTE } from './texto.js';
import { FORMATOS } from '/shared/modelo.js';
import {
  adicionarMidia, adicionarTexto, legendasEmClipes, inserirLegendas, lerSRT, falasEmPalavras,
} from '/shared/operacoes.js';

export class Paineis {
  constructor({ aoPublicar }) {
    this.aoPublicar = aoPublicar;
    this.posts = [];
    this.plataformas = {};
    document.querySelectorAll('.abas button').forEach((b) => b.addEventListener('click', () => this.abrir(b.dataset.aba)));
    estado.ouvir((m) => {
      if (m === 'midias') this.midias();
      if (m === 'midias' || m === 'projeto') this.agendarLegendas();
    });
    this.midias();
    this.textos();
    this.legendas();
    this.postar();
    // Confere a fila de posts de tempos em tempos (para avisar quando chega a hora)
    setInterval(() => this.carregarPosts(true), 30000);
  }

  abrir(aba) {
    document.querySelectorAll('.abas button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === aba));
    document.querySelectorAll('.aba-conteudo').forEach((s) => { s.hidden = s.id !== `aba-${aba}`; });
    if (aba === 'prontos') this.postar();
    if (aba === 'legendas') this.legendas();
  }

  dims() { return FORMATOS[estado.projeto?.formato || '9:16']; }

  // ===================== MÍDIAS =====================
  midias() {
    const raiz = document.getElementById('aba-midias');
    const input = el('input', { type: 'file', multiple: true, hidden: true, accept: 'video/*,image/*,audio/*' });
    input.addEventListener('change', () => { this.importar([...input.files]); input.value = ''; });
    const zona = el('div', { class: 'importar' },
      el('button', { class: 'btn-principal', html: `${icone('upload')} Importar`, onclick: () => input.click(), style: { display: 'flex', gap: '6px', alignItems: 'center' } }),
      el('span', {}, 'ou arraste vídeos, fotos e músicas para cá'), input);
    zona.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); zona.classList.add('arrastando'); } });
    zona.addEventListener('dragleave', () => zona.classList.remove('arrastando'));
    zona.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); zona.classList.remove('arrastando'); this.importar([...e.dataTransfer.files]); });

    const lista = Object.values(estado.midias).sort((a, b) => b.criadoEm - a.criadoEm);
    const grade = el('div', { class: 'grade-midias' }, lista.map((m) => this.cartaoMidia(m)));
    this.envios = this.envios || el('div', { class: 'envios' });
    raiz.replaceChildren(zona, this.envios,
      lista.length ? el('p', { class: 'dica' }, 'Clique em + para colocar na linha do tempo, ou arraste o cartão até a trilha.') : el('p', { class: 'dica' }, 'Sua biblioteca está vazia. Importe o primeiro vídeo para começar.'),
      grade);
  }

  cartaoMidia(m) {
    const capa = el('div', { class: 'midia-capa' });
    if (m.miniatura) capa.style.backgroundImage = `url("/arquivos/midias/${encodeURIComponent(m.miniatura)}")`;
    else capa.innerHTML = icone('musica');
    const nomes = { video: 'Vídeo', imagem: 'Foto', audio: 'Áudio' };
    const add = (destino) => {
      const { W, H } = this.dims();
      estado.mudar((p) => {
        // Na principal, o botão + coloca no FIM (arrastar o cartão permite escolher o lugar)
        const c = adicionarMidia(p, m, { destino, t: destino === 'principal' ? Infinity : estado.tempo, W, H });
        estado.selecionado = c.id;
      });
      estado.avisar('selecao');
      toast(destino === 'audio' ? 'Áudio adicionado na agulha.' : destino === 'sobreposicao' ? 'Adicionado por cima, na agulha.' : 'Adicionado no fim da trilha principal.');
    };
    const acoes = el('div', { class: 'midia-acoes' });
    if (m.tipo === 'audio') acoes.append(el('button', { onclick: () => add('audio'), title: 'Colocar na trilha de áudio' }, '+ Áudio'));
    else {
      acoes.append(el('button', { onclick: () => add('principal'), title: 'Colocar na trilha principal' }, '+ Principal'));
      acoes.append(el('button', { onclick: () => add('sobreposicao'), title: 'Colocar por cima do vídeo (picture-in-picture, logo, chroma)' }, '+ Sobrepor'));
    }
    acoes.append(el('button', {
      title: 'Apagar da biblioteca', 'aria-label': 'Apagar', html: icone('lixo'), style: { padding: '3px 5px', display: 'grid' },
      onclick: async () => {
        const usos = estado.projeto.trilhas.reduce((n, t) => n + t.clipes.filter((c) => c.midiaId === m.id).length, 0);
        const ok = await confirmar('Apagar da biblioteca?', usos
          ? `"${m.nome}" está em ${usos} clipe(s) deste projeto. Eles também vão sair da linha do tempo.`
          : `"${m.nome}" será apagado do editor. O arquivo original no seu computador continua intacto.`, 'Apagar');
        if (!ok) return;
        await api(`/api/midias/${m.id}`, { metodo: 'DELETE' });
        if (usos) estado.mudar((p) => { for (const t of p.trilhas) t.clipes = t.clipes.filter((c) => c.midiaId !== m.id); });
        await estado.recarregarMidias();
        toast('Mídia apagada.');
      },
    }));
    const cartao = el('div', { class: 'midia', draggable: true, title: m.nome },
      capa, el('span', { class: 'midia-tipo' }, nomes[m.tipo]), acoes,
      el('div', { class: 'midia-info' }, el('div', { class: 'midia-nome' }, m.nome),
        el('div', { class: 'midia-dur' }, m.tipo === 'imagem' ? `${m.largura}×${m.altura}` : `${duracaoCurta(m.duracao)}${m.largura ? ` · ${m.largura}×${m.altura}` : ''}`)));
    cartao.addEventListener('dragstart', (e) => { e.dataTransfer.setData('application/x-midia', m.id); e.dataTransfer.effectAllowed = 'copy'; });
    return cartao;
  }

  async importar(arquivos) {
    if (!arquivos.length) return;
    const linha = el('div', { class: 'envio' }, `Enviando ${arquivos.length === 1 ? arquivos[0].name : `${arquivos.length} arquivos`}…`, el('div', { class: 'barra' }, el('i')));
    this.envios.append(linha);
    try {
      const r = await enviarArquivos(arquivos, (p) => {
        linha.querySelector('i').style.width = `${Math.round(p * 100)}%`;
        if (p >= 1) linha.firstChild.textContent = 'Preparando miniaturas e ondas do som…';
      });
      await estado.recarregarMidias();
      if (r.midias.length) toast(r.midias.length === 1 ? `"${r.midias[0].nome}" pronto para usar.` : `${r.midias.length} arquivos prontos para usar.`);
      for (const f of r.falhas) toast(`${f.nome}: ${f.erro}`, true);
      return r.midias;
    } catch (e) {
      toast(e.message, true);
      return [];
    } finally {
      linha.remove();
    }
  }

  // ===================== TEXTOS =====================
  textos() {
    const raiz = document.getElementById('aba-textos');
    raiz.replaceChildren(
      el('p', { class: 'dica' }, 'Clique num modelo para colocar no ponto da agulha. Depois edite à vontade no painel da direita.'),
      el('div', { class: 'grade-textos' }, MODELOS_TEXTO.map((m) => {
        const e = m.estilo;
        const amostra = el('span', {
          style: {
            fontFamily: `"${e.fonte}"`, fontWeight: PESO_FONTE[e.fonte], fontSize: '17px', color: e.cor,
            textTransform: e.maiusculas ? 'uppercase' : 'none',
            background: e.fundoAtivo ? e.fundoCor : 'none', padding: e.fundoAtivo ? '2px 6px' : 0, borderRadius: '4px',
            WebkitTextStroke: e.contornoLargura ? `1px ${e.contornoCor}` : '0', transform: e.rotacao ? `rotate(${e.rotacao}deg)` : 'none',
          },
        }, m.nome);
        return el('button', {
          class: 'modelo-texto', title: `Adicionar "${m.nome}"`,
          onclick: () => {
            estado.mudar((p) => { const c = adicionarTexto(p, JSON.parse(JSON.stringify(e)), estado.tempo); estado.selecionado = c.id; });
            estado.avisar('selecao');
          },
        }, amostra);
      })),
    );
  }

  // ===================== LEGENDAS =====================
  agendarLegendas() {
    if (document.getElementById('aba-legendas').hidden) return;
    clearTimeout(this.timerLeg);
    this.timerLeg = setTimeout(() => this.legendas(), 300);
  }
  legendas(clipePreferido = null) {
    const raiz = document.getElementById('aba-legendas');
    if (!estado.projeto) return;
    if (raiz.contains(document.activeElement)) return; // não atrapalha quem está escolhendo opções
    // Clipes com fala (vídeos com som e áudios)
    const fontes = [];
    for (const t of estado.projeto.trilhas) {
      if (t.tipo === 'texto') continue;
      for (const c of t.clipes) {
        const m = estado.midias[c.midiaId];
        if (m?.temAudio) fontes.push({ c, m, t });
      }
    }
    const sel = selecao();
    const preferido = clipePreferido || (sel && fontes.some((f) => f.c.id === sel.clip.id) ? sel.clip.id : fontes[0]?.c.id);
    const escolha = el('select', {}, fontes.map(({ c, m, t }) => el('option', { value: c.id, selected: c.id === preferido }, `${m.nome} (${t.nome}, ${duracaoCurta(c.inicio)})`)));
    const idioma = el('select', {}, [['pt', 'Português'], ['en', 'Inglês'], ['es', 'Espanhol'], ['', 'Detectar sozinho']].map(([v, n]) => el('option', { value: v }, n)));
    const porBloco = el('select', {}, [1, 2, 3, 4, 5].map((n) => el('option', { value: n, selected: n === 3 }, `${n} ${n === 1 ? 'palavra' : 'palavras'} por vez`)));
    const estilo = el('select', {}, Object.entries(ESTILOS_LEGENDA).map(([id, e]) => el('option', { value: id }, e.nome)));
    const karaoke = el('input', { type: 'checkbox', class: 'chave', checked: true });
    const gerar = el('button', { class: 'btn-principal', disabled: !fontes.length }, 'Gerar legendas');
    const srt = el('input', { type: 'file', accept: '.srt', hidden: true });

    const opcoes = () => ({ porBloco: Number(porBloco.value), karaoke: karaoke.checked, estilo: JSON.parse(JSON.stringify(ESTILOS_LEGENDA[estilo.value].estilo)) });
    gerar.onclick = async () => {
      const f = fontes.find((x) => x.c.id === escolha.value);
      if (!f) return;
      gerar.disabled = true;
      const status = el('p', { class: 'dica' }, 'Começando…');
      gerar.after(status);
      try {
        const vel = f.c.velocidade;
        const tarefa = await api(`/api/midias/${f.m.id}/transcrever`, { metodo: 'POST', corpo: { inicio: f.c.entrada, fim: f.c.entrada + f.c.duracao * vel, idioma: idioma.value } });
        const palavras = await acompanharTarefa(tarefa.id, (t) => { status.textContent = `${t.mensagem} ${t.progresso ? `(${t.progresso}%)` : ''}`; });
        // Horário do arquivo → horário da linha do tempo
        const naLinha = palavras.map((w) => ({ texto: w.texto, inicio: f.c.inicio + (w.inicio - f.c.entrada) / vel, fim: f.c.inicio + (w.fim - f.c.entrada) / vel }))
          .filter((w) => w.fim > f.c.inicio && w.inicio < f.c.inicio + f.c.duracao);
        if (!naLinha.length) throw new Error('Não encontrei fala nesse trecho.');
        this.criarLegendas(naLinha, opcoes());
      } catch (e) {
        toast(e.message, true);
      } finally {
        status.remove();
        gerar.disabled = false;
      }
    };
    srt.addEventListener('change', async () => {
      const arq = srt.files[0];
      srt.value = '';
      if (!arq) return;
      const falas = lerSRT(await arq.text());
      if (!falas.length) return toast('Não achei legendas nesse arquivo. Ele é mesmo um .srt?', true);
      this.criarLegendas(falasEmPalavras(falas), opcoes());
    });

    raiz.replaceChildren(...[
      el('p', { class: 'dica' }, 'Transforma a fala em legendas animadas, com a palavra falada em destaque (o estilo que mais prende nos Reels).'),
      fontes.length ? null : el('p', { class: 'dica', style: { color: 'var(--ambar)' } }, 'Coloque um vídeo com som (ou um áudio) na linha do tempo primeiro.'),
      el('div', { class: 'campo' }, el('label', {}, 'De qual clipe?'), escolha),
      el('div', { class: 'campo' }, el('label', {}, 'Idioma da fala'), idioma),
      el('div', { class: 'campo' }, el('label', {}, 'Quantas palavras na tela'), porBloco),
      el('div', { class: 'campo' }, el('label', {}, 'Estilo'), estilo),
      el('label', { class: 'alternar' }, el('span', {}, 'Destacar a palavra falada', el('small', {}, 'Efeito karaokê')), karaoke),
      el('div', { class: 'botoes-acao' }, gerar,
        el('button', { class: 'btn', onclick: () => srt.click() }, 'Importar arquivo .srt'), srt),
      el('p', { class: 'dica' }, 'As legendas automáticas usam o Whisper (Groq tem plano grátis). Cole a chave em Configurações, no ícone de engrenagem lá em cima.'),
    ].filter(Boolean)); // tira os itens vazios (senão o navegador escreveria "null" na tela)
  }
  criarLegendas(palavras, opcoes) {
    const clipes = legendasEmClipes(palavras, opcoes);
    if (!clipes.length) return toast('Não deu para montar legendas com esse texto.', true);
    estado.mudar((p) => inserirLegendas(p, clipes));
    toast(`Pronto! ${clipes.length} legendas criadas numa trilha só delas.`);
  }

  // ===================== POSTAR =====================
  async carregarPosts(silencioso = false) {
    try {
      const r = await api('/api/publicacoes');
      const antes = new Set(this.posts.filter((p) => p.estado === 'aguardando-voce').map((p) => p.id));
      this.posts = r.posts;
      this.plataformas = r.plataformas;
      // Chegou a hora de algum post manual? Avisa (e manda notificação do sistema, se permitido)
      const novos = this.posts.filter((p) => p.estado === 'aguardando-voce' && !antes.has(p.id));
      if (silencioso && novos.length) {
        toast(`Hora de postar! ${novos.length === 1 ? 'Um vídeo está' : `${novos.length} vídeos estão`} esperando você na aba Postar.`, false, 9000);
        if (window.Notification?.permission === 'granted') new Notification('Editor PRO: hora de postar!', { body: 'Abra a aba Postar para publicar com o assistente.' });
      }
      const aba = document.querySelector('.abas button[data-aba="prontos"]');
      const pendentes = this.posts.filter((p) => p.estado === 'aguardando-voce').length;
      aba.textContent = pendentes ? `Postar (${pendentes})` : 'Postar';
      if (!document.getElementById('aba-prontos').hidden) this.desenharPostar();
    } catch (e) {
      if (!silencioso) toast(e.message, true);
    }
  }
  async postar() {
    try { this.prontos = await api('/api/exportacoes'); } catch { this.prontos = []; }
    await this.carregarPosts();
    this.desenharPostar();
  }
  desenharPostar() {
    const raiz = document.getElementById('aba-prontos');
    const ESTADOS = {
      agendado: 'Agendado', enviando: 'Enviando…', 'aguardando-voce': 'Esperando você', publicado: 'Publicado', erro: 'Deu erro', cancelado: 'Cancelado',
    };
    const fila = this.posts.filter((p) => p.estado !== 'cancelado').slice().reverse().slice(0, 30);
    const itensFila = fila.map((p) => {
      const quando = new Date(p.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
      const nomes = p.plataformas.map((x) => this.plataformas[x]?.nome || x).join(', ');
      const acoes = el('div', { class: 'pronto-acoes' }, el('small', {}, `${ESTADOS[p.estado]} · ${{ automatico: 'automático (n8n)', direto: 'direto', manual: 'manual' }[p.modo]}`));
      if (p.estado === 'aguardando-voce') acoes.append(el('button', { class: 'btn-principal', onclick: () => this.aoPublicar?.assistente(p) }, 'Postar agora'));
      if (p.estado === 'agendado') acoes.append(el('button', { class: 'btn', onclick: async () => { await api(`/api/publicacoes/${p.id}/cancelar`, { metodo: 'POST' }); this.carregarPosts(); toast('Post cancelado.'); } }, 'Cancelar'));
      if (p.estado === 'erro') acoes.append(el('button', { class: 'btn', onclick: async () => { await api(`/api/publicacoes/${p.id}/tentar`, { metodo: 'POST' }); this.carregarPosts(); toast('Tentando de novo…'); } }, 'Tentar de novo'));
      return el('div', { class: 'pronto' },
        el('div', { style: { fontWeight: 700 } }, p.legenda.split('\n')[0].slice(0, 60) || p.video),
        el('div', { class: 'dica', style: { margin: '2px 0' } }, `${quando} · ${nomes}`),
        p.resultado ? el('div', { class: 'dica', style: { margin: '2px 0', color: p.estado === 'erro' ? 'var(--erro)' : 'var(--texto-2)' } }, p.resultado) : null,
        ...Object.entries(p.resultados || {}).map(([chave, r]) => el('div', { class: 'dica', style: { margin: '2px 0', color: r.ok ? 'var(--c-audio)' : 'var(--erro)' } },
          `${this.plataformas[r.rede || chave]?.nome || r.rede || chave}${r.nome ? ` ${r.nome}` : ''}: `, r.ok ? (r.link ? el('a', { href: r.link, target: '_blank', rel: 'noopener', style: { color: 'inherit' } }, 'ver post ↗') : r.aviso || 'enviado') : r.erro)),
        acoes);
    });
    const itensProntos = (this.prontos || []).map((v) => el('div', { class: 'pronto' },
      // Prévia com atalhos: clicar abre grande no palco; a barra de cima leva direto às ferramentas
      el('div', { class: 'pronto-previa', title: 'Clique para abrir no palco', onclick: () => this.aoPublicar?.abrir(v) },
        el('video', { src: `${v.url}#t=0.5`, muted: true, preload: 'metadata', playsinline: true,
          onmouseenter: (e) => e.target.play().catch(() => {}), onmouseleave: (e) => { e.target.pause(); } }),
        el('span', { class: 'pronto-play', 'aria-hidden': 'true' }, '▶'),
        el('div', { class: 'pronto-atalhos', onclick: (e) => e.stopPropagation() },
          el('button', { title: 'Abrir grande no palco', onclick: () => this.aoPublicar?.abrir(v) }, '⤢ Abrir'),
          el('button', { title: 'Levar para a linha do tempo e editar', onclick: () => this.aoPublicar?.editar(v) }, '✎ Editar'),
          el('a', { href: `/painel#/limpeza?fonte=${encodeURIComponent(`export:${v.arquivo}`)}&aba=metadados`, title: 'Limpar metadados' }, '🛡 Limpar'),
          el('a', { href: `/painel#/limpeza?fonte=${encodeURIComponent(`export:${v.arquivo}`)}&aba=versoes`, title: 'Criar versões 3D' }, '✦ 3D'))),
      el('div', { class: 'pronto-acoes' },
        el('small', {}, `${(v.tamanho / 1048576).toFixed(1)} MB`),
        el('a', { href: v.url, download: v.arquivo }, 'Baixar'),
        el('button', { class: 'btn-principal', onclick: () => this.aoPublicar?.novo(v.arquivo) }, 'Publicar'),
        el('button', {
          class: 'btn-icone', title: 'Apagar vídeo pronto', 'aria-label': 'Apagar', html: icone('lixo'),
          onclick: async () => {
            if (!(await confirmar('Apagar este vídeo pronto?', 'O projeto continua salvo: dá para exportar de novo quando quiser.', 'Apagar'))) return;
            await api(`/api/exportacoes/${encodeURIComponent(v.arquivo)}`, { metodo: 'DELETE' });
            this.postar();
          },
        }))));
    raiz.replaceChildren(
      el('p', { class: 'titulo-secao' }, 'Fila de posts'),
      itensFila.length ? el('div', {}, itensFila) : el('p', { class: 'dica' }, 'Nenhum post na fila. Exporte um vídeo e clique em Publicar.'),
      el('p', { class: 'titulo-secao' }, 'Vídeos prontos'),
      itensProntos.length ? el('div', {}, itensProntos) : el('p', { class: 'dica' }, 'Os vídeos que você exportar aparecem aqui.'),
    );
  }
}

// Janela de upload genérica (usada por app.js quando a pessoa solta arquivos na janela)
export { janela };
