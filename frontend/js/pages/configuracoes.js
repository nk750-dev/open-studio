// ============================================================
// pages/configuracoes.js — Chaves de IA, transcrição, marca e status
// ============================================================
import { api, put } from '../api.js';
import { icone, esc, cabecalho, toast, dadosForm, escolhas } from '../ui.js';

export default async function configuracoes(el) {
  const [cfg, st] = await Promise.all([api('/api/config'), api('/api/status')]);
  const item = (ok, nome, detalhe, ajuda, opcional = false) => `
    <div class="status-item">
      <span class="ponto ${ok ? 'ok' : opcional ? 'neutro' : ''}"></span>
      <div style="flex:1;min-width:0"><b>${nome}</b><br><span class="muted mono" style="overflow-wrap:anywhere">${esc(detalhe)}</span></div>
      ${ok ? '' : `<span class="muted" style="font-size:13px">${ajuda}</span>`}
    </div>`;
  // Campo de chave secreta: mostra só o começo/fim da chave salva
  const segredo = (nome, rotulo, definida, mascara, exemplo, remover) => `
    <label class="campo">${rotulo}
      <input name="${nome}" type="password" autocomplete="off" placeholder="${definida ? `Salva: ${esc(mascara)} · cole outra para trocar` : exemplo}" />
    </label>
    ${definida ? `<label class="check"><input type="checkbox" name="${remover}" value="1" /> Remover esta chave</label>` : ''}`;

  el.innerHTML = `
    ${cabecalho({ icone: 'configuracoes', rotulo: 'Configurações', titulo: 'Ajustes do estúdio' })}
    <div class="grade g-lado">
      <form id="form" class="pilha" style="gap:14px">
        <details class="secao" open>
          <summary><span class="ic">${icone('brilho')}</span><span><b>Inteligência artificial</b><small>Cortes inteligentes, análise de viralização e Estúdio IA</small></span></summary>
          <div class="secao-corpo">
            ${segredo('anthropicKey', 'Chave da IA (Anthropic)', cfg.anthropicKeyDefinida, cfg.anthropicKey, 'sk-ant-…', 'removerChave')}
            <p class="sub" style="margin:0">Pegue em <code>console.anthropic.com</code> → API Keys. Sem chave, tudo funciona no modo offline (regras e modelos prontos).</p>
          </div>
        </details>

        <details class="secao" open>
          <summary><span class="ic">${icone('legenda')}</span><span><b>Transcrição automática</b><small>Legendas palavra por palavra em qualquer vídeo</small></span></summary>
          <div class="secao-corpo">
            <div><span class="rotulo-mini">Serviço</span>${escolhas('transcricaoProvedor', [['groq', 'Groq (recomendado)'], ['openai', 'OpenAI'], ['local', 'Servidor próprio']], cfg.transcricaoProvedor || 'groq')}</div>
            <div data-prov="groq">${segredo('groqKey', 'Chave do Groq', cfg.groqKeyDefinida, cfg.groqKey, 'gsk_…', 'removerGroq')}
              <p class="sub" style="margin:6px 0 0">Muito rápido e barato, com plano grátis: <code>console.groq.com</code> → API Keys.</p></div>
            <div data-prov="openai">${segredo('openaiKey', 'Chave da OpenAI', cfg.openaiKeyDefinida, cfg.openaiKey, 'sk-…', 'removerOpenai')}
              <p class="sub" style="margin:6px 0 0">Crie em <code>platform.openai.com</code> → API keys.</p></div>
            <div data-prov="local">
              <label class="campo">Endereço do servidor Whisper (compatível com a API da OpenAI)
                <input name="transcricaoUrl" type="url" placeholder="http://localhost:8000/v1" value="${esc(cfg.transcricaoUrl || '')}" />
              </label>
              <p class="sub" style="margin:6px 0 0">Grátis e privado: roda no seu PC (ex.: Speaches / faster-whisper-server). Veja Tutoriais.</p>
            </div>
          </div>
        </details>

        <details class="secao" open>
          <summary><span class="ic">${icone('marca')}</span><span><b>Kit da marca</b><small>Aplicado em todos os vídeos</small></span></summary>
          <div class="secao-corpo">
            <div class="form-grade" style="grid-template-columns:auto 1fr;align-items:end">
              <label class="campo">Cor do destaque<input type="color" name="corDestaque" value="${esc(cfg.corDestaque || '#FFE14D')}" /></label>
              <label class="campo">Rodapé padrão (@ da página)<input name="rodapePadrao" placeholder="@suapagina" value="${esc(cfg.rodapePadrao || '')}" /></label>
            </div>
            <div>
              <span class="rotulo-mini">Logo (marca d'água)</span>
              <div class="linha">
                <div style="width:72px;height:72px;border-radius:12px;border:1px dashed var(--costura);display:grid;place-items:center;background:var(--tinta);overflow:hidden">
                  ${cfg.logoUrl ? `<img src="${esc(cfg.logoUrl)}" alt="Logo atual" style="max-width:90%;max-height:90%" />` : `<span class="muted">${icone('imagem')}</span>`}
                </div>
                <input type="file" id="arquivo-logo" accept=".png,.jpg,.jpeg,.webp" style="flex:1;min-width:180px" aria-label="Arquivo da logo" />
                <button type="button" class="btn sec mini" id="enviar-logo">${icone('enviar')} Enviar</button>
                ${cfg.logoUrl ? `<button type="button" class="btn fantasma mini perigo" id="remover-logo">${icone('lixo')} Remover</button>` : ''}
              </div>
              <p class="sub" style="margin:8px 0 0">PNG com fundo transparente fica melhor.</p>
            </div>
          </div>
        </details>

        <details class="secao">
          <summary><span class="ic">${icone('agendador')}</span><span><b>Publicação automática</b><small>Webhook do n8n, Make ou Zapier · revisão antes de publicar</small></span></summary>
          <div class="secao-corpo">
            <label class="campo">Revisão antes de publicar
              <select name="exigirAprovacao">
                <option value="nao" ${cfg.exigirAprovacao !== 'sim' ? 'selected' : ''}>Não: o post sai sozinho na hora marcada</option>
                <option value="sim" ${cfg.exigirAprovacao === 'sim' ? 'selected' : ''}>Sim: todo post novo espera eu aprovar no Agendador</option>
              </select>
            </label>
            <label class="campo">Webhook de publicação
              <input name="webhookUrl" type="url" placeholder="https://seu-n8n/webhook/…" value="${esc(cfg.webhookUrl || '')}" />
            </label>
            <p class="sub" style="margin:0">Vazio = modo manual: na hora agendada o vídeo vai para <code>storage/prontos</code>.</p>
          </div>
        </details>

        <details class="secao" id="secao-narracao">
          <summary><span class="ic">${icone('audio')}</span><span><b>Narração (voz de IA)</b><small>Kokoro grátis no PC ou ElevenLabs com a sua voz clonada</small></span></summary>
          <div class="secao-corpo">
            <label class="campo">Quem narra
              <select name="narracaoProvedor">
                <option value="kokoro" ${cfg.narracaoProvedor !== 'elevenlabs' ? 'selected' : ''}>Kokoro: grátis, roda no seu PC (vozes prontas em PT-BR)</option>
                <option value="elevenlabs" ${cfg.narracaoProvedor === 'elevenlabs' ? 'selected' : ''}>ElevenLabs: pago, aceita a SUA voz clonada</option>
              </select>
            </label>
            <div class="form-grade" style="grid-template-columns:1fr 1fr">
              <label class="campo">Voz do Kokoro
                <select name="kokoroVoz">${[['pm_alex', 'Alex (masculina, grave)'], ['pm_santa', 'Santa (masculina)'], ['pf_dora', 'Dora (feminina)']].map(([v, n]) => `<option value="${v}" ${cfg.kokoroVoz === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
              <label class="campo">Python (para o Kokoro)<input name="kokoroPython" placeholder="python" value="${esc(cfg.kokoroPython || 'python')}" /></label>
            </div>
            <p class="sub" style="margin:0">Kokoro: no terminal, rode uma vez <code>pip install kokoro-onnx soundfile numpy</code>. A voz (~350 MB) baixa sozinha no primeiro uso.</p>
            ${segredo('elevenlabsKey', 'Chave da ElevenLabs', cfg.elevenlabsKeyDefinida, cfg.elevenlabsKey, 'sk_…', 'removerElevenlabs')}
            <label class="campo">ID da voz na ElevenLabs<input name="elevenlabsVoz" placeholder="aparece sozinho depois de clonar" value="${esc(cfg.elevenlabsVoz || '')}" /></label>
            <div class="painel" style="padding:14px;background:var(--tinta)">
              <b>Clonar a minha voz</b>
              <p class="sub" style="margin:4px 0 10px">Grave de 1 a 3 minutos falando normalmente, sem música (pode ser em vários arquivos). Precisa da chave da ElevenLabs acima já salva.</p>
              <input type="file" id="amostras" multiple accept=".mp3,.wav,.m4a,.ogg,.flac,.webm,audio/*" />
              <label class="check mt"><input type="checkbox" id="autorizo" /> Esta voz é minha (ou tenho autorização por escrito da pessoa)</label>
              <button type="button" class="btn sec mini mt" id="clonar">${icone('audio')} Clonar voz</button>
            </div>
          </div>
        </details>

        <details class="secao">
          <summary><span class="ic">${icone('configuracoes')}</span><span><b>Avançado</b><small>Fonte dos textos e caminho do yt-dlp</small></span></summary>
          <div class="secao-corpo">
            <label class="campo">Fonte dos textos (arquivo .ttf)<input name="fontFile" placeholder="C:/Windows/Fonts/arialbd.ttf" value="${esc(cfg.fontFile || '')}" /></label>
            <label class="campo">Caminho do yt-dlp<input name="ytdlpPath" placeholder="yt-dlp" value="${esc(cfg.ytdlpPath || 'yt-dlp')}" /></label>
            <label class="campo">Cookies do navegador (para Instagram no Minerar → Perfis)<input name="ytdlpCookies" placeholder="C:/Users/voce/Downloads/cookies.txt" value="${esc(cfg.ytdlpCookies || '')}" /></label>
            <p class="sub" style="margin:0">Use a extensão "Get cookies.txt LOCALLY" no Chrome, logado no Instagram, e salve o arquivo. Ele dá acesso à sua conta: não compartilhe.</p>
          </div>
        </details>

        <div class="linha entre painel barra-acao">
          <span class="nota-rodape" style="margin:0">${icone('escudo')} Tudo fica salvo só no seu computador (database/db.json).</span>
          <button class="btn">${icone('check')} Salvar configurações</button>
        </div>
      </form>
      <aside class="painel" style="position:sticky;top:24px">
        <h2>Status do estúdio</h2>
        <p class="sub">Os obrigatórios precisam estar verdes.</p>
        ${item(st.ffmpeg, 'FFmpeg', st.ffmpeg || 'não encontrado', '<a href="#/tutoriais" style="color:var(--brasa)">Instalar</a>')}
        ${item(st.ytdlp, 'yt-dlp', st.ytdlp || 'não encontrado', '<a href="#/tutoriais" style="color:var(--brasa)">Instalar</a>')}
        ${item(st.fonte, 'Fonte', st.fonte ? st.fonte.split(/[\\/]/).pop() : 'nenhuma', 'Veja Avançado')}
        ${item(st.ia, 'IA', st.ia ? 'chave configurada' : 'modo offline', 'Opcional', true)}
        ${item(st.transcricao, 'Transcrição', st.transcricao ? `ativa (${st.transcricao})` : 'desligada', 'Recomendado', true)}
        ${item(st.webhook, 'Publicação automática', st.webhook ? 'webhook configurado' : 'modo manual (pasta)', 'Opcional', true)}
      </aside>
    </div>`;

  // Mostra só os campos do serviço de transcrição escolhido
  const form = el.querySelector('#form');
  const mostrarProvedor = () => {
    const v = form.querySelector('[name="transcricaoProvedor"]:checked')?.value;
    el.querySelectorAll('[data-prov]').forEach((d) => (d.hidden = d.dataset.prov !== v));
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'transcricaoProvedor') mostrarProvedor(); });
  mostrarProvedor();

  // Clonar a minha voz (ElevenLabs): envia as amostras e já deixa a voz escolhida
  el.querySelector('#clonar').onclick = async (e) => {
    const arquivos = [...el.querySelector('#amostras').files];
    if (!arquivos.length) return toast('Escolha os áudios da sua voz.', true);
    if (!el.querySelector('#autorizo').checked) return toast('Confirme que a voz é sua (ou que você tem autorização).', true);
    const dados = new FormData();
    arquivos.forEach((a) => dados.append('amostras', a));
    dados.append('autorizo', '1');
    dados.append('nome', 'Minha voz (Open Studio)');
    e.currentTarget.disabled = true;
    try {
      await api('/api/narracao/clonar', { method: 'POST', body: dados });
      toast('Voz clonada! A narração agora usa a sua voz.');
      configuracoes(el);
    } catch (err) { toast(err.message, true); e.currentTarget.disabled = false; }
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await put('/api/config', dadosForm(e.target));
      toast('Configurações salvas');
      configuracoes(el);
    } catch (err) { toast(err.message, true); }
  };

  el.querySelector('#enviar-logo').onclick = async () => {
    const arq = el.querySelector('#arquivo-logo').files[0];
    if (!arq) return toast('Escolha a imagem da logo primeiro.', true);
    const dados = new FormData();
    dados.append('logo', arq);
    try {
      await api('/api/marca/logo', { method: 'POST', body: dados });
      toast('Logo salva');
      configuracoes(el);
    } catch (err) { toast(err.message, true); }
  };
  el.querySelector('#remover-logo')?.addEventListener('click', async () => {
    await api('/api/marca/logo', { method: 'DELETE' });
    toast('Logo removida');
    configuracoes(el);
  });
}
