// ============================================================
// componentes/opcoes.js — Opções de edição PRO + prévia ao vivo
// Usado no Editor e nos Cortes (as mesmas opções nos dois lugares).
//
// Como usar:
//   el.innerHTML = opcoesHTML({...}) + previaHTML()
//   const op = ligarOpcoes(el, {...})
//   op.ler()  -> objeto pronto para enviar ao servidor
// ============================================================
import { api } from '../api.js';
import { icone, esc, toast, escolhas, chave, deslizante, ligarDeslizantes, tc } from '../ui.js';

// Valores padrão (o que um editor profissional usaria)
const PADRAO = {
  formato: 'vertical', enquadramento: 50, zoom: 'pulsos', cor: 'vivo',
  // Padrão = estilo "Em alta" (como os vídeos que bombam hoje): texto natural, palavra-chave colorida e emojis
  legendas: 'sim', legendaEstilo: 'emalta', legendaPosicao: 'centro', legendaTamanho: 'g', legendaPalavras: 3, legendaMaiusculas: 'nao', legendaEmojis: 'sim',
  tituloDuracao: 'sempre', removerSilencios: 'natural', removerVicios: 'sim', melhorarAudio: 'sim', normalizar: 'sim',
  volume: 100, velocidade: '1', musicaId: '', musicaVolume: 25, barraProgresso: 'sim', usarLogo: 'nao', qualidade: 'normal',
  grao: 'nao', entrada: 'nenhuma', saida: 'nenhuma',
};
const INTERRUPTORES = ['legendas', 'legendaMaiusculas', 'legendaEmojis', 'removerVicios', 'melhorarAudio', 'normalizar', 'barraProgresso', 'usarLogo', 'titulo', 'usarTitulo'];

// Estética "neutra": toda receita parte daqui, para não herdar grão/fade da receita anterior
const LIMPO = { grao: 'nao', entrada: 'nenhuma', saida: 'nenhuma' };

// Receitas: várias opções de uma vez (como os "templates" dos apps pagos)
export const RECEITAS = [
  { id: 'emalta', nome: 'Em alta 🔥', desc: 'Legenda natural, palavra-chave colorida, emojis e cortes rápidos', op: { ...LIMPO, entrada: 'zoom', legendaEstilo: 'emalta', legendaMaiusculas: 'nao', legendaTamanho: 'g', legendaPalavras: 3, legendaEmojis: 'sim', cor: 'vivo', zoom: 'pulsos', removerSilencios: 'natural', removerVicios: 'sim', barraProgresso: 'sim', melhorarAudio: 'sim', tituloDuracao: 'gancho', legendaPosicao: 'centro' } },
  { id: 'viral', nome: 'Viral', desc: 'Palavra que salta, zoom em pulsos, sem pausas', op: { ...LIMPO, entrada: 'zoom', legendaEstilo: 'pop', cor: 'vivo', zoom: 'pulsos', removerSilencios: 'agressivo', removerVicios: 'sim', barraProgresso: 'sim', melhorarAudio: 'sim', tituloDuracao: 'gancho', legendaPalavras: 2, legendaPosicao: 'centro' } },
  { id: 'podcast', nome: 'Podcast', desc: 'Karaokê limpo, áudio de estúdio', op: { ...LIMPO, legendaEstilo: 'karaoke', cor: 'nenhum', zoom: 'respirar', removerSilencios: 'natural', removerVicios: 'sim', melhorarAudio: 'sim', legendaPalavras: 3, legendaPosicao: 'centro', barraProgresso: 'nao' } },
  { id: 'cinema', nome: 'Cinema', desc: 'Teal & orange, grão de filme, fades', op: { grao: 'leve', entrada: 'fade', saida: 'fade', legendaEstilo: 'classico', cor: 'teal', zoom: 'suave', removerSilencios: 'natural', legendaPosicao: 'baixo', legendaPalavras: 4, legendaMaiusculas: 'nao', barraProgresso: 'nao', tituloDuracao: 'gancho' } },
  { id: 'historia', nome: 'Storytelling', desc: 'Película vintage, legenda em faixa', op: { grao: 'leve', entrada: 'fade', saida: 'fade', legendaEstilo: 'caixa', cor: 'filme', zoom: 'respirar', removerSilencios: 'natural', legendaPosicao: 'baixo', legendaPalavras: 4, tituloDuracao: 'sempre' } },
  { id: 'neon', nome: 'Neon', desc: 'Brilho colorido e cores frias', op: { ...LIMPO, entrada: 'zoom', legendaEstilo: 'neon', cor: 'frio', zoom: 'pulsos', legendaPalavras: 3, legendaPosicao: 'centro' } },
  { id: 'impacto', nome: 'Impacto', desc: 'Uma palavra gigante por vez', op: { ...LIMPO, entrada: 'zoom', legendaEstilo: 'impacto', cor: 'vivo', zoom: 'pulsos', removerSilencios: 'agressivo', barraProgresso: 'sim' } },
  { id: 'sonho', nome: 'Aesthetic', desc: 'Tons suaves, clima calmo e sonhador', op: { grao: 'leve', entrada: 'fade', saida: 'fade', legendaEstilo: 'classico', cor: 'sonho', zoom: 'respirar', legendaPosicao: 'baixo', legendaMaiusculas: 'nao', barraProgresso: 'nao' } },
  { id: 'minimal', nome: 'Minimalista', desc: 'Discreto, sem efeitos', op: { ...LIMPO, legendaEstilo: 'classico', cor: 'nenhum', zoom: 'nenhum', barraProgresso: 'nao', legendaPosicao: 'baixo', legendaMaiusculas: 'nao' } },
];

const ESTILOS = [['emalta', 'Em alta'], ['pop', 'Pop'], ['karaoke', 'Karaokê'], ['caixa', 'Caixa'], ['neon', 'Neon'], ['impacto', 'Impacto'], ['classico', 'Clássico']];
// Aproximação dos filtros do FFmpeg no navegador (só para a prévia)
const FILTROS_CSS = {
  vivo: 'saturate(1.35) contrast(1.06)', cinema: 'contrast(1.1) saturate(.85) sepia(.12)',
  teal: 'contrast(1.08) saturate(1.15) hue-rotate(-8deg) sepia(.08)', filme: 'sepia(.28) contrast(1.05) saturate(.9) brightness(1.03)',
  quente: 'sepia(.22) saturate(1.2)', frio: 'saturate(1.05) hue-rotate(-12deg) brightness(1.02)',
  sonho: 'contrast(.9) brightness(1.06) saturate(.9) sepia(.08)', pb: 'grayscale(1) contrast(1.15)', noir: 'grayscale(1) contrast(1.35) brightness(.95)',
};

// Texto de exemplo da legenda, com cada palavra num <span> (para animar)
const legendaDemo = (estilo, palavras = ['ISSO', 'MUDA', 'TUDO']) => {
  if (estilo === 'emalta') {
    // texto natural; a palavra de impacto (a última) fica em MAIÚSCULAS e um emoji "quica" em cima
    const ps = palavras.map((p, i) => (i === palavras.length - 1 ? p.toLocaleUpperCase('pt-BR') : p.toLocaleLowerCase('pt-BR')));
    return `<div class="leg emalta"><i class="emoji" aria-hidden="true">🔥</i>${ps.map((p, i) => `<span class="w${i === ps.length - 1 ? ' forte' : ''}">${esc(p)}</span>`).join('')}</div>`;
  }
  return `<div class="leg ${estilo}">${palavras.map((p, i) => `<span class="w${estilo === 'impacto' && i === 0 ? ' vez' : ''}">${esc(p)}</span>`).join('')}</div>`;
};

// Últimas opções usadas (ficam salvas no navegador)
function salvas() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem('os-opcoes') || '{}') }; } catch { return { ...PADRAO }; }
}

/**
 * HTML das seções de opções.
 * @param {object} p { cfg, musicas, modo: 'editor'|'cortes', temFala, transcricaoAtiva }
 */
export function opcoesHTML({ cfg = {}, musicas = [], modo = 'editor', temFala = true, transcricaoAtiva = false, tituloMassa = '' }) {
  const o = salvas();
  const semFala = !temFala && !transcricaoAtiva;
  return `
    <div class="pilha" style="gap:10px">
      <div>
        <span class="rotulo-mini">Receitas de um clique</span>
        <div class="receitas">${RECEITAS.map((r) => `<button type="button" class="receita" data-receita="${r.id}"><b>${r.nome}</b><small>${r.desc}</small></button>`).join('')}</div>
      </div>

      <details class="secao" open>
        <summary><span class="ic">${icone('legenda')}</span><span><b>Legendas animadas</b><small>Palavra por palavra, sincronizadas com a fala</small></span></summary>
        <div class="secao-corpo">
          ${chave('legendas', 'Mostrar legendas', semFala ? 'Este vídeo não tem fala transcrita. Ative a transcrição em Configurações.' : transcricaoAtiva && !temFala ? 'Vamos transcrever a fala automaticamente.' : 'Usa a transcrição do vídeo', o.legendas === 'sim' && !semFala, semFala ? 'disabled' : '')}
          <div><span class="rotulo-mini">Estilo</span>
            <div class="estilos-legenda" style="--destaque:${esc(o.legendaCor || cfg.corDestaque || '#FFE14D')}">${ESTILOS.map(([v, n]) => `
              <label class="estilo-card"><input type="radio" name="legendaEstilo" value="${v}" ${o.legendaEstilo === v ? 'checked' : ''} />
                <div class="demo">${legendaDemo(v)}</div><span class="nome">${n}</span></label>`).join('')}
            </div>
          </div>
          <div class="form-grade" style="grid-template-columns:auto 1fr;align-items:end">
            <label class="campo">Cor do destaque<input type="color" name="legendaCor" value="${esc(o.legendaCor || cfg.corDestaque || '#FFE14D')}" /></label>
            <div><span class="rotulo-mini">Posição</span>${escolhas('legendaPosicao', [['cima', 'Em cima'], ['centro', 'Centro'], ['baixo', 'Embaixo']], o.legendaPosicao)}</div>
          </div>
          <div><span class="rotulo-mini">Tamanho</span>${escolhas('legendaTamanho', [['p', 'P'], ['m', 'M'], ['g', 'G'], ['gg', 'GG']], o.legendaTamanho || 'm')}</div>
          ${deslizante('legendaPalavras', 'Palavras por vez', { min: 1, max: 5, valor: o.legendaPalavras })}
          ${chave('legendaMaiusculas', 'Tudo em maiúsculas', 'Grita mais; no estilo "Em alta" só as palavras-chave ficam em maiúsculas', o.legendaMaiusculas === 'sim')}
          ${chave('legendaEmojis', 'Emojis automáticos', 'Estilo "Em alta": 🔥🤯🪐 aparecem conforme o que é falado', o.legendaEmojis !== 'nao')}
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('formato')}</span><span><b>Formato e enquadramento</b><small>9:16, 1:1 ou 16:9 · zoom dinâmico</small></span></summary>
        <div class="secao-corpo">
          ${escolhas('formato', [['vertical', '9:16 desfocado', 'formato'], ['vertical-preencher', '9:16 tela cheia', 'formato'], ['quadrado', '1:1 quadrado'], ['horizontal', '16:9 horizontal']], o.formato)}
          <div id="campo-enquadramento">${deslizante('enquadramento', 'Enquadramento (esquerda ↔ direita)', { min: 0, max: 100, valor: o.enquadramento, sufixo: '%' })}</div>
          <div><span class="rotulo-mini">Zoom dinâmico</span>${escolhas('zoom', [['nenhum', 'Sem zoom'], ['suave', 'Aproximação suave'], ['respirar', 'Respiração (lento)'], ['pulsos', 'Pulsos (estilo jump cut)']], o.zoom)}</div>
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('texto')}</span><span><b>Textos</b><small>Título-gancho e @ da página</small></span></summary>
        <div class="secao-corpo">
          ${modo === 'editor'
            ? `<label class="campo">Título no topo<input name="titulo" maxlength="90" placeholder="Ex.: 3 fatos que ninguém te conta" /></label>`
            : modo === 'massa'
              ? chave('usarTitulo', tituloMassa || 'Título no topo de cada vídeo', 'Usa o nome de cada vídeo (ou o título que a IA deu a cada corte)', true)
              : chave('titulo', 'Título de cada corte no topo', 'Usa o título que você escreveu em cada corte', true)}
          <div><span class="rotulo-mini">Quanto tempo o título fica</span>${escolhas('tituloDuracao', [['sempre', 'O vídeo todo'], ['gancho', 'Só os 4 primeiros segundos']], o.tituloDuracao)}</div>
          <label class="campo">Rodapé (@ da página)<input name="rodape" placeholder="@suapagina" value="${esc(cfg.rodapePadrao || '')}" /></label>
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('raio')}</span><span><b>Ritmo</b><small>Remove silêncios e "ééé…" automaticamente</small></span></summary>
        <div class="secao-corpo">
          <div><span class="rotulo-mini">Remover silêncios (jump cuts)</span>${escolhas('removerSilencios', [['nao', 'Não'], ['natural', 'Natural'], ['agressivo', 'Agressivo']], o.removerSilencios)}</div>
          ${chave('removerVicios', 'Remover vícios de linguagem', 'Corta hesitações como "ééé", "hummm" (precisa de transcrição)', o.removerVicios === 'sim')}
          <div><span class="rotulo-mini">Velocidade</span>${escolhas('velocidade', [['1', '1x'], ['1.1', '1.1x'], ['1.25', '1.25x'], ['1.5', '1.5x']], o.velocidade)}</div>
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('audio')}</span><span><b>Áudio e música</b><small>Áudio de estúdio · música com ducking</small></span></summary>
        <div class="secao-corpo">
          ${chave('melhorarAudio', 'Áudio de estúdio', 'Tira ruído de fundo e deixa a voz mais presente', o.melhorarAudio === 'sim')}
          ${chave('normalizar', 'Volume padrão das redes', 'Nivela em -14 LUFS (nem baixo, nem estourado)', o.normalizar === 'sim')}
          ${deslizante('volume', 'Volume da voz', { min: 0, max: 200, passo: 5, valor: o.volume, sufixo: '%' })}
          <div>
            <span class="rotulo-mini">Música de fundo (abaixa sozinha quando alguém fala)</span>
            <div class="pilha" id="lista-musicas" style="gap:6px">${listaMusicas(musicas, o.musicaId)}</div>
            <div class="linha mt" style="margin-top:8px">
              <input type="file" id="nova-musica" accept=".mp3,.wav,.m4a,.aac,.ogg,.flac,audio/*" style="flex:1;min-width:180px" aria-label="Arquivo de música" />
              <button type="button" class="btn sec mini" id="enviar-musica">${icone('enviar')} Adicionar</button>
            </div>
          </div>
          ${deslizante('musicaVolume', 'Volume da música', { min: 0, max: 100, passo: 5, valor: o.musicaVolume, sufixo: '%' })}
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('efeitos')}</span><span><b>Estética e marca</b><small>Looks de cinema · grão · transições · logo</small></span></summary>
        <div class="secao-corpo">
          <div><span class="rotulo-mini">Look (cor)</span>${escolhas('cor', [['nenhum', 'Original'], ['vivo', 'Vivo'], ['cinema', 'Cinema'], ['teal', 'Teal & Orange'], ['filme', 'Filme'], ['quente', 'Quente'], ['frio', 'Frio'], ['sonho', 'Sonho'], ['pb', 'P&B'], ['noir', 'Noir']], o.cor)}</div>
          <div><span class="rotulo-mini">Grão de filme</span>${escolhas('grao', [['nao', 'Sem grão'], ['leve', 'Leve'], ['forte', 'Forte']], o.grao)}</div>
          <div class="form-grade" style="grid-template-columns:1fr 1fr">
            <div><span class="rotulo-mini">Entrada</span>${escolhas('entrada', [['nenhuma', 'Direto'], ['fade', 'Fade'], ['zoom', 'Zoom punch']], o.entrada)}</div>
            <div><span class="rotulo-mini">Saída</span>${escolhas('saida', [['nenhuma', 'Direto'], ['fade', 'Fade']], o.saida)}</div>
          </div>
          ${chave('barraProgresso', 'Barra de progresso', 'Mostra quanto falta: segura a pessoa até o fim', o.barraProgresso === 'sim')}
          ${chave('usarLogo', "Logo (marca d'água)", cfg.logoUrl ? 'No canto superior direito' : 'Envie sua logo em Configurações', o.usarLogo === 'sim' && Boolean(cfg.logoUrl), cfg.logoUrl ? '' : 'disabled')}
        </div>
      </details>

      <details class="secao">
        <summary><span class="ic">${icone('exportar')}</span><span><b>Exportar</b><small>Qualidade do arquivo final</small></span></summary>
        <div class="secao-corpo">
          ${escolhas('qualidade', [['alta', 'Alta (arquivo maior)'], ['normal', 'Normal'], ['leve', 'Leve (envio rápido)']], o.qualidade)}
        </div>
      </details>
    </div>`;
}

function listaMusicas(musicas, atual) {
  return `
    <label class="musica ${!atual ? 'ativa' : ''}"><input type="radio" name="musicaId" value="" ${!atual ? 'checked' : ''} hidden /><span class="play">${icone('pausa')}</span><span class="nome">Sem música</span></label>
    ${musicas.map((m) => `
      <label class="musica ${atual === m.id ? 'ativa' : ''}">
        <input type="radio" name="musicaId" value="${m.id}" ${atual === m.id ? 'checked' : ''} hidden />
        <button type="button" class="play" data-tocar="/arquivos/musicas/${esc(m.arquivo)}" aria-label="Ouvir ${esc(m.nome)}">${icone('play')}</button>
        <span class="nome">${esc(m.nome)}</span><span class="mono muted">${tc(m.duracao)}</span>
        <button type="button" class="btn fantasma mini perigo" data-apagar-musica="${m.id}" aria-label="Apagar música">${icone('lixo')}</button>
      </label>`).join('')}`;
}

// Moldura de celular com a prévia ao vivo
export function previaHTML() {
  return `
    <div class="estudio-previa">
      <div class="tela" id="tela">
        <div class="camada-video"><video class="fundo" muted loop playsinline></video><video class="frente" muted loop playsinline></video></div>
        <div class="vazio-tela">${icone('play')}<div>Escolha um vídeo para ver a prévia</div></div>
        <div class="t-titulo"><span></span></div>
        <div class="t-leg"></div>
        <img class="t-logo" alt="" hidden />
        <div class="t-rodape"><span></span></div>
        <div class="t-barra"></div>
      </div>
      <p class="legenda-previa">Prévia aproximada · o vídeo final sai em alta qualidade</p>
    </div>`;
}

/**
 * Liga tudo: receitas, prévia, músicas, deslizantes.
 * @param {HTMLElement} raiz  elemento que contém o formulário e a prévia
 * @param {object} p { cfg, musicas, tituloExemplo: () => string }
 * @returns {{ ler: () => object, definirVideo: (src, inicio?) => void }}
 */
export function ligarOpcoes(raiz, { cfg = {}, tituloExemplo = () => '' } = {}) {
  const form = raiz.querySelector('form') || raiz;
  const tela = raiz.querySelector('#tela');
  ligarDeslizantes(raiz);
  let audio = null;

  const valor = (nome) => {
    const campo = form.querySelectorAll(`[name="${nome}"]`);
    if (!campo.length) return undefined;
    if (campo[0].type === 'radio') return [...campo].find((c) => c.checked)?.value ?? '';
    if (campo[0].type === 'checkbox') return campo[0].checked && !campo[0].disabled ? 'sim' : 'nao';
    return campo[0].value;
  };

  // Lê tudo como o servidor espera (porcentagens viram 0–1, etc.)
  function ler() {
    const op = {};
    for (const nome of [...Object.keys(PADRAO), 'legendaCor', 'titulo', 'usarTitulo', 'rodape']) {
      const v = valor(nome);
      if (v !== undefined) op[nome] = v;
    }
    op.enquadramento = Number(op.enquadramento) / 100;
    op.musicaVolume = Number(op.musicaVolume) / 100;
    op.volume = Number(op.volume) / 100;
    return op;
  }

  // Guarda as escolhas para a próxima vez
  const guardar = () => {
    const o = {};
    for (const nome of [...Object.keys(PADRAO), 'legendaCor']) {
      const v = valor(nome);
      if (v !== undefined && !(nome === 'legendas' && form.querySelector('[name="legendas"]')?.disabled)) o[nome] = v;
    }
    localStorage.setItem('os-opcoes', JSON.stringify(o));
  };

  // ---------- PRÉVIA AO VIVO ----------
  function atualizarPrevia() {
    if (!tela) return;
    const formato = valor('formato');
    tela.className = `tela f-${formato}${formato === 'vertical-preencher' ? ' preencher' : ''}`;
    tela.style.setProperty('--ox', `${valor('enquadramento')}%`);
    const camada = tela.querySelector('.camada-video');
    const anim = [...camada.classList].filter((c) => c.startsWith('anim-')); // não interrompe a transição tocando
    camada.className = `camada-video zoom-${valor('zoom')}`;
    camada.classList.add(...anim);
    camada.style.filter = FILTROS_CSS[valor('cor')] || 'none';
    tela.dataset.grao = valor('grao') || 'nao';                    // grão animado por cima (CSS)
    raiz.querySelector('#campo-enquadramento')?.toggleAttribute('hidden', formato !== 'vertical-preencher');

    const usar = valor('usarTitulo');
    const titulo = usar !== undefined ? (usar === 'sim' ? tituloExemplo() : '')
      : valor('titulo') === 'sim' ? tituloExemplo() : valor('titulo') === 'nao' ? '' : valor('titulo') || '';
    tela.querySelector('.t-titulo').hidden = !titulo;
    tela.querySelector('.t-titulo span').textContent = titulo;
    const rodape = valor('rodape') || '';
    tela.querySelector('.t-rodape').hidden = !rodape;
    tela.querySelector('.t-rodape span').textContent = rodape;
    tela.querySelector('.t-barra').hidden = valor('barraProgresso') !== 'sim';
    const logo = tela.querySelector('.t-logo');
    logo.hidden = valor('usarLogo') !== 'sim' || !cfg.logoUrl;
    if (cfg.logoUrl) logo.src = cfg.logoUrl;

    const leg = tela.querySelector('.t-leg');
    const cor = valor('legendaCor') || '#FFE14D';
    tela.style.setProperty('--destaque', cor);
    raiz.querySelector('.estilos-legenda')?.style.setProperty('--destaque', cor);
    leg.className = `t-leg p-${valor('legendaPosicao')}`;
    leg.style.setProperty('--leg-escala', { p: 0.82, m: 1, g: 1.28, gg: 1.55 }[valor('legendaTamanho')] ?? 1);
    const qtd = Number(valor('legendaPalavras')) || 3;
    const palavras = ['ISSO', 'MUDA', 'TUDO', 'PRA', 'VOCÊ'].slice(0, Math.max(1, Math.min(3, qtd)));
    leg.innerHTML = valor('legendas') === 'sim' ? legendaDemo(valor('legendaEstilo'), palavras) : '';
    if (valor('legendaMaiusculas') === 'nao') leg.querySelector('.leg')?.classList.add('minusculas');
    raiz.querySelectorAll('.receita').forEach((b) => b.classList.remove('ativa'));
  }

  // Estilo "impacto" troca a palavra visível a cada 0,6s (só na tela, é uma simulação)
  const ticker = setInterval(() => {
    if (!document.body.contains(form)) return clearInterval(ticker);
    raiz.querySelectorAll('.leg.impacto').forEach((l) => {
      const ws = [...l.querySelectorAll('.w')];
      const i = ws.findIndex((w) => w.classList.contains('vez'));
      ws.forEach((w) => w.classList.remove('vez'));
      ws[(i + 1) % ws.length]?.classList.add('vez');
    });
  }, 600);

  // Mostra a transição escolhida na prévia (toca uma vez)
  const tocarTransicao = (tipo) => {
    if (!tela || !tipo || tipo === 'nenhuma') return;
    const camada = tela.querySelector('.camada-video');
    camada.classList.remove('anim-fade', 'anim-zoom', 'anim-saida');
    void camada.offsetWidth; // reinicia a animação
    camada.classList.add(tipo === 'zoom' ? 'anim-zoom' : tipo === 'saida' ? 'anim-saida' : 'anim-fade');
  };
  form.addEventListener('input', () => { atualizarPrevia(); guardar(); });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'entrada') tocarTransicao(e.target.value);
    if (e.target.name === 'saida' && e.target.value === 'fade') tocarTransicao('saida');
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'musicaId') raiz.querySelectorAll('.musica').forEach((m) => m.classList.toggle('ativa', m.contains(e.target)));
    atualizarPrevia();
    guardar();
  });

  // ---------- RECEITAS ----------
  raiz.querySelectorAll('[data-receita]').forEach((b) => (b.onclick = () => {
    const r = RECEITAS.find((x) => x.id === b.dataset.receita);
    for (const [nome, v] of Object.entries(r.op)) {
      const campos = form.querySelectorAll(`[name="${nome}"]`);
      campos.forEach((c) => {
        if (c.type === 'radio') c.checked = c.value === String(v);
        else if (c.type === 'checkbox') { if (!c.disabled) c.checked = v === 'sim'; }
        else c.value = v;
      });
    }
    ligarDeslizantes(raiz);
    atualizarPrevia();
    guardar();
    b.classList.add('ativa');
    toast(`Receita "${r.nome}" aplicada`);
  }));

  // ---------- MÚSICAS ----------
  async function recarregarMusicas(selecionar) {
    const musicas = await api('/api/musicas');
    raiz.querySelector('#lista-musicas').innerHTML = listaMusicas(musicas, selecionar ?? valor('musicaId'));
    guardar();
  }
  raiz.querySelector('#lista-musicas')?.addEventListener('click', async (e) => {
    const tocar = e.target.closest('[data-tocar]');
    if (tocar) {
      e.preventDefault();
      const mesmo = audio && audio.dataset.src === tocar.dataset.tocar && !audio.paused;
      audio?.pause();
      raiz.querySelectorAll('[data-tocar]').forEach((b) => (b.innerHTML = icone('play')));
      if (mesmo) return;
      audio = new Audio(tocar.dataset.tocar);
      audio.dataset.src = tocar.dataset.tocar;
      audio.volume = 0.6;
      audio.play();
      tocar.innerHTML = '<span class="ondas"><i></i><i></i><i></i><i></i></span>';
      audio.onended = () => (tocar.innerHTML = icone('play'));
    }
    const apagar = e.target.closest('[data-apagar-musica]');
    if (apagar) {
      e.preventDefault();
      if (!confirm('Apagar esta música da biblioteca?')) return;
      await api(`/api/musicas/${apagar.dataset.apagarMusica}`, { method: 'DELETE' });
      recarregarMusicas(valor('musicaId') === apagar.dataset.apagarMusica ? '' : undefined);
    }
  });
  raiz.querySelector('#enviar-musica')?.addEventListener('click', async (e) => {
    const arq = raiz.querySelector('#nova-musica').files[0];
    if (!arq) return toast('Escolha um arquivo de música primeiro.', true);
    const dados = new FormData();
    dados.append('musica', arq);
    e.currentTarget.disabled = true;
    try {
      const m = await api('/api/musicas', { method: 'POST', body: dados });
      toast('Música adicionada');
      raiz.querySelector('#nova-musica').value = '';
      await recarregarMusicas(m.id);
    } catch (err) {
      toast(err.message, true);
    }
    e.target.closest('button').disabled = false;
  });

  // ---------- VÍDEO DA PRÉVIA ----------
  function definirVideo(src, inicio = 0, fim = 0) {
    if (!tela) return;
    const [fundo, frente] = tela.querySelectorAll('video');
    tela.querySelector('.vazio-tela').hidden = Boolean(src);
    for (const v of [fundo, frente]) {
      if (!src) { v.removeAttribute('src'); v.load(); continue; }
      if (v.getAttribute('src') !== src) v.src = src;
      v.onloadedmetadata = () => { v.currentTime = inicio; v.play().catch(() => {}); };
      // Repete só o trecho do corte
      v.ontimeupdate = () => { if (fim && v.currentTime >= fim) v.currentTime = inicio; };
      if (v.readyState >= 1) { v.currentTime = inicio; v.play().catch(() => {}); }
    }
  }

  atualizarPrevia();
  return { ler, definirVideo, atualizarPrevia, parar: () => audio?.pause() };
}

// Interruptores que o navegador "esquece" quando estão desligados: o ler() já cuida disso
export const CAMPOS_INTERRUPTOR = INTERRUPTORES;
