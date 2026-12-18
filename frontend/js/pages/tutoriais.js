// ============================================================
// pages/tutoriais.js — Guias dentro do próprio app
// ============================================================
import { cabecalho } from '../ui.js';

const GUIAS = [
  {
    titulo: 'Instalação (uma vez só)',
    aberto: true,
    html: `
      <ol>
        <li><b>Node.js:</b> baixe a versão LTS em <code>nodejs.org</code> e instale.</li>
        <li><b>FFmpeg</b> (edita os vídeos): no terminal do VS Code rode <code>winget install Gyan.FFmpeg</code></li>
        <li><b>yt-dlp</b> (busca e baixa vídeos): rode <code>winget install yt-dlp.yt-dlp</code></li>
        <li><b>Feche e abra o VS Code de novo</b> (para ele enxergar os programas novos).</li>
        <li>Confira em <a href="#/configuracoes">Configurações</a>: os três itens devem ficar verdes.</li>
      </ol>
      <p>Mac: <code>brew install ffmpeg yt-dlp</code> · Linux: <code>sudo apt install ffmpeg</code> e <code>pip install yt-dlp</code></p>`,
  },
  {
    titulo: 'Seu fluxo diário em 10 minutos',
    html: `
      <ol>
        <li><b>Minerar:</b> busque um tema do seu nicho e escolha um vídeo longo com muitas views.</li>
        <li><b>Cortar:</b> clique em “Cortar”. O app baixa, lê a fala e sugere os melhores trechos.</li>
        <li><b>Revisar:</b> clique nos trechos da fita para ver a prévia. Ajuste títulos e tempos.</li>
        <li><b>Gerar:</b> marque os melhores e clique em “Gerar cortes”. Saem MP4 verticais com legenda.</li>
        <li><b>Agendar:</b> em cada corte gerado, clique em “Agendar”. Escolha página, horário e legenda.</li>
        <li><b>Medir:</b> depois de 24h, anote views e curtidas no Histórico.</li>
      </ol>`,
  },
  {
    titulo: 'Ligar a IA (cortes e ideias muito melhores)',
    html: `
      <ol>
        <li>Crie uma conta em <code>console.anthropic.com</code>.</li>
        <li>Vá em <b>API Keys → Create Key</b> e copie a chave.</li>
        <li>Cole em <a href="#/configuracoes">Configurações → Chave da IA</a> e salve.</li>
      </ol>
      <p>Sem a chave, o app usa regras simples (palavras de impacto e pausas na fala). Com ela, a IA lê a transcrição inteira e escolhe trechos com gancho, história completa e final forte.</p>`,
  },
  {
    titulo: 'Publicar sozinho no TikTok/Instagram (n8n)',
    html: `
      <ol>
        <li>No n8n, crie um fluxo começando com o nó <b>Webhook</b> (método POST).</li>
        <li>Copie a URL do webhook e cole em <a href="#/configuracoes">Configurações → Webhook</a>.</li>
        <li>Adicione no n8n o nó de publicação (Instagram Graph API ou TikTok Content Posting API).</li>
        <li>O app envia: <code>pagina</code>, <code>legenda</code>, <code>videoUrl</code>, <code>agendadoPara</code>.</li>
      </ol>
      <p>As redes exigem que o vídeo esteja num link público, então o app precisa estar online (próximo guia).</p>`,
  },
  {
    titulo: 'Colocar online (Railway)',
    html: `
      <ol>
        <li>Envie o projeto para o GitHub.</li>
        <li>Em <code>railway.app</code>: <b>New Project → Deploy from GitHub</b> e escolha o repositório.</li>
        <li>Em <b>Variables</b>, adicione <code>ANTHROPIC_API_KEY</code>.</li>
        <li>Em <b>Settings → Networking</b>, clique em <b>Generate Domain</b>.</li>
      </ol>
      <p><b>Importante:</b> antes de deixar online, é preciso adicionar login ao painel. Hoje qualquer pessoa com o endereço consegue abrir.</p>`,
  },
  {
    titulo: 'Direitos autorais: como não perder a conta',
    html: `
      <ul>
        <li>Corte vídeos <b>seus</b>, de criadores que têm <b>programa de cortes</b> (muitos streamers e podcasts autorizam e até pagam) ou com licença.</li>
        <li>Dê crédito ao criador original na legenda.</li>
        <li>Adicione valor: título, legenda e contexto. Repost puro é derrubado pelos sistemas das redes.</li>
        <li>Recebeu denúncia? Apague o post e não repita aquele criador.</li>
      </ul>`,
  },
  {
    titulo: 'Erros comuns',
    html: `
      <ul>
        <li><b>“Não encontrei o programa ffmpeg/yt-dlp”:</b> instale (primeiro guia) e reabra o VS Code.</li>
        <li><b>Download falha em vídeo do YouTube:</b> atualize o yt-dlp com <code>yt-dlp -U</code> (o YouTube muda sempre).</li>
        <li><b>Vídeo sem texto:</b> nenhuma fonte encontrada. Em Configurações use <code>C:/Windows/Fonts/arialbd.ttf</code>.</li>
        <li><b>“address already in use”:</b> o app já está aberto em outro terminal. Feche-o ou mude <code>PORT</code> no <code>.env</code>.</li>
        <li><b>Erro 401 da IA:</b> chave errada. Gere outra no console.</li>
      </ul>`,
  },
];

export default async function tutoriais(el) {
  el.innerHTML = `
    ${cabecalho({ icone: 'tutoriais', rotulo: 'Tutoriais', titulo: 'Aprenda a usar tudo', texto: 'Do zero ao primeiro corte publicado.' })}
    ${GUIAS.map((g) => `<details class="guia" ${g.aberto ? 'open' : ''}><summary>${g.titulo}</summary><div class="conteudo">${g.html}</div></details>`).join('')}`;
}
