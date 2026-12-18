// ============================================================
// pages/configuracoes.js — Chave da IA, webhook, fonte e status
// ============================================================
import { api, put } from '../api.js';
import { icone, esc, cabecalho, toast, dadosForm } from '../ui.js';

export default async function configuracoes(el) {
  const [cfg, st] = await Promise.all([api('/api/config'), api('/api/status')]);
  const item = (ok, nome, detalhe, ajuda, opcional = false) => `
    <div class="status-item">
      <span class="ponto ${ok ? 'ok' : opcional ? 'neutro' : ''}"></span>
      <div style="flex:1;min-width:0"><b>${nome}</b><br><span class="muted mono" style="overflow-wrap:anywhere">${esc(detalhe)}</span></div>
      ${ok ? '' : `<span class="muted" style="font-size:13px">${ajuda}</span>`}
    </div>`;

  el.innerHTML = `
    ${cabecalho({ icone: 'configuracoes', rotulo: 'Configurações', titulo: 'Ajustes do app' })}
    <div class="grade g-lado">
      <section class="painel">
        <form id="form" class="pilha" style="gap:16px">
          <label class="campo">Chave da IA (Anthropic)
            <input name="anthropicKey" type="password" autocomplete="off" placeholder="${cfg.anthropicKeyDefinida ? `Salva: ${esc(cfg.anthropicKey)} · cole outra para trocar` : 'sk-ant-…'}" />
          </label>
          ${cfg.anthropicKeyDefinida ? '<label class="check"><input type="checkbox" name="removerChave" value="1" /> Remover a chave salva</label>' : ''}
          <label class="campo">Webhook de publicação (n8n, Make…)
            <input name="webhookUrl" type="url" placeholder="https://seu-n8n/webhook/…" value="${esc(cfg.webhookUrl || '')}" />
          </label>
          <label class="campo">Rodapé padrão dos vídeos
            <input name="rodapePadrao" placeholder="@suapagina" value="${esc(cfg.rodapePadrao || '')}" />
          </label>
          <label class="campo">Fonte dos textos (arquivo .ttf)
            <input name="fontFile" placeholder="C:/Windows/Fonts/arialbd.ttf" value="${esc(cfg.fontFile || '')}" />
          </label>
          <label class="campo">Caminho do yt-dlp
            <input name="ytdlpPath" placeholder="yt-dlp" value="${esc(cfg.ytdlpPath || 'yt-dlp')}" />
          </label>
          <div><button class="btn">${icone('check')} Salvar configurações</button></div>
        </form>
        <div class="nota-rodape">${icone('escudo')} Tudo fica salvo só no seu computador (database/db.json).</div>
      </section>
      <aside class="painel">
        <h2>Programas</h2>
        <p class="sub">Precisam estar verdes para tudo funcionar.</p>
        ${item(st.ffmpeg, 'FFmpeg', st.ffmpeg || 'não encontrado', '<a href="#/tutoriais" style="color:var(--brasa)">Instalar</a>')}
        ${item(st.ytdlp, 'yt-dlp', st.ytdlp || 'não encontrado', '<a href="#/tutoriais" style="color:var(--brasa)">Instalar</a>')}
        ${item(st.fonte, 'Fonte', st.fonte ? st.fonte.split(/[\\/]/).pop() : 'nenhuma', 'Configure ao lado')}
        ${item(st.ia, 'IA', st.ia ? 'chave configurada' : 'desligada', 'Opcional', true)}
        ${item(st.webhook, 'Publicação automática', st.webhook ? 'webhook configurado' : 'modo manual (pasta)', 'Opcional', true)}
      </aside>
    </div>`;

  el.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await put('/api/config', dadosForm(e.target));
      toast('Configurações salvas');
      configuracoes(el);
    } catch (err) { toast(err.message, true); }
  };
}
