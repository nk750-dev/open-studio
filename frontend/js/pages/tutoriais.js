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
    titulo: 'Legendas palavra por palavra (transcrição automática)',
    html: `
      <ol>
        <li>Crie uma conta grátis em <code>console.groq.com</code> → <b>API Keys → Create API Key</b>.</li>
        <li>Cole a chave em <a href="#/configuracoes">Configurações → Transcrição automática</a> e salve.</li>
        <li>Pronto: Cortes e Editor transcrevem a fala sozinhos. Na página <a href="#/baixar">Baixar</a>, o botão de legenda mostra a transcrição para você <b>corrigir nomes e gírias</b> antes de gerar os vídeos.</li>
      </ol>
      <p>Com a transcrição, você ganha: legendas sincronizadas com cada palavra, corte de "ééé/hummm" e cortes escolhidos pela fala real (não só pelas pausas).</p>`,
  },
  {
    titulo: 'Editor pro: receitas, ritmo, áudio e marca',
    html: `
      <ul>
        <li><b>Receitas:</b> um clique aplica um estilo completo (Viral, Podcast, Storytelling, Neon, Impacto, Minimalista). Depois ajuste o que quiser.</li>
        <li><b>Remover silêncios:</b> "Natural" tira pausas longas; "Agressivo" deixa o vídeo bem acelerado (estilo jump cut).</li>
        <li><b>Zoom em pulsos:</b> alterna 100% e 108% a cada 2,5s. Parece que foi gravado com duas câmeras e segura a atenção.</li>
        <li><b>Áudio de estúdio:</b> tira ruído e nivela a voz no volume padrão das redes (-14 LUFS).</li>
        <li><b>Música:</b> adicione MP3 na seção Áudio. Ela abaixa sozinha quando alguém fala (ducking). Use músicas livres de direitos.</li>
        <li><b>Barra de progresso e logo:</b> envie sua logo em Configurações → Kit da marca.</li>
        <li><b>Capa:</b> nos vídeos prontos, clique no ícone de imagem para criar a capa do post com texto grande.</li>
      </ul>`,
  },
  {
    titulo: 'Produção em massa: dezenas de vídeos de uma vez',
    html: `
      <ol>
        <li>Abra <a href="#/massa">Em massa</a>. Marque os vídeos da biblioteca ou envie até 30 do computador de uma vez.</li>
        <li><b>Editar vários:</b> escolha uma receita (Cinema, Aesthetic, Viral…) e clique em <b>Começar produção</b>.</li>
        <li><b>Cortar vários:</b> cada vídeo vira até 10 cortes. Use a <b>nota mínima</b> para ficar só com os melhores.</li>
        <li>A fila roda sozinha, um vídeo por vez. Pode fechar a página. <b>Cancelar</b> termina o atual; <b>Retomar</b> continua de onde parou.</li>
        <li><b>Agendar todos:</b> escolha a página, o primeiro horário e o intervalo. Uma semana inteira de posts em 1 clique.</li>
      </ol>
      <p>Dica: vídeos com menos de 8 segundos ou sem fala não geram cortes. O app avisa no item.</p>`,
  },
  {
    titulo: 'Montagem com transições e estética de cinema',
    html: `
      <ol>
        <li>Em <a href="#/massa?aba=montagem">Em massa → Montagem</a>, clique nos vídeos prontos <b>na ordem</b> desejada.</li>
        <li>Escolha a transição (cada cartão mostra uma prévia animada) e a duração. Entre 0,3 e 0,5 s fica mais fluido.</li>
        <li>Deixe o <b>whoosh</b> ligado: um som sutil de passagem, sem direitos autorais.</li>
        <li>No Editor, a seção <b>Estética e marca</b> tem 10 looks de cor, <b>grão de filme</b>, <b>fade</b> ou <b>zoom punch</b> na entrada e fade na saída.</li>
      </ol>
      <p><b>Regra de ouro:</b> efeito demais cansa. Use transições para mudar de assunto e deixe o resto em corte seco.</p>`,
  },
  {
    titulo: 'Roteiros: do assunto ao vídeo narrado (101 moldes)',
    html: `
      <ol>
        <li><b>Ache o tema:</b> em <a href="#/minerar?aba=perfis">Minerar → Perfis</a>, adicione os perfis de referência e clique em <b>Varrer agora</b>. Os posts com 🔥 "furaram a bolha" (3× ou mais a mediana do próprio perfil).</li>
        <li><b>Estude o formato:</b> baixe o vídeo e, em <a href="#/roteiros?aba=extrair">Roteiros → Extrair molde</a>, veja gancho, blocos, cenas por minuto e chamada. Salve como molde seu.</li>
        <li><b>Escreva:</b> em <a href="#/roteiros">Roteiros</a>, escolha a estrutura, cole seus fatos (1 por linha) e clique em <b>Gerar roteiro</b>. Edite o que quiser.</li>
        <li><b>Narre:</b> escolha o fundo e clique em <b>Narrar e criar vídeo</b>. O vídeo entra na biblioteca com legenda pronta e abre o Em massa.</li>
      </ol>
      <p><b>Voz:</b> Kokoro é grátis e roda no PC (<code>pip install kokoro-onnx soundfile numpy</code>). Para usar a <b>sua</b> voz, coloque a chave da ElevenLabs e clone em Configurações → Narração.</p>
      <p><b>Use a fórmula, não o conteúdo:</b> repostar vídeo de outro perfil gera denúncia e pode derrubar a conta.</p>`,
  },
  {
    titulo: 'Aprovar antes de publicar + Reels de teste',
    html: `
      <ol>
        <li>Em <a href="#/configuracoes">Configurações → Publicação</a>, ligue <b>Revisão antes de publicar</b>. Todo post novo fica em "Aguardando sua aprovação" no Agendador e só sai depois do seu ok.</li>
        <li>Anote as views no <a href="#/historico">Histórico</a>. Post com 2× a mediana da página ganha o selo 🔥.</li>
        <li>No post com 🔥, clique em <b>Reels de teste</b>: o app refaz o vídeo mudando UMA coisa (gancho, ritmo ou visual). Poste em dias diferentes e veja qual ganha.</li>
      </ol>`,
  },
  {
    titulo: 'Legenda "Em alta" 🔥 (e em outros idiomas)',
    html: `
      <ol>
        <li>Clique na receita <b>Em alta 🔥</b>. A legenda fica com texto natural (sem ponto final robótico), a palavra-chave em <b>MAIÚSCULA colorida</b> e emojis que aparecem conforme a fala.</li>
        <li>Não gostou de algum emoji? Desligue <b>Emojis automáticos</b> em Legendas animadas.</li>
        <li><b>Outro idioma:</b> em <a href="#/baixar">Baixar</a>, clique no botão de texto do vídeo e envie o <code>.srt</code> traduzido (japonês, inglês, espanhol…).</li>
        <li>Para <b>japonês, chinês ou coreano</b>, coloque a fonte grátis <b>Noto Sans JP</b> (Google Fonts) em <code>storage/marca</code>. O app usa sozinho.</li>
      </ol>`,
  },
  {
    titulo: 'Estúdio IA: ganchos, legendas, títulos e análise',
    html: `
      <ol>
        <li>Abra o <a href="#/estudio-ia">Estúdio IA</a> (ou aperte <kbd>Ctrl</kbd> + <kbd>K</kbd> e digite "ganchos").</li>
        <li>Escolha a ferramenta, preencha e clique em <b>Gerar</b>. Clique no ícone de copiar para levar o texto.</li>
        <li>Nos <a href="#/cortes">Cortes</a>, o botão <b>Analisar</b> dá uma nota de viralização com gancho, ritmo, emoção, clareza e chamada, além de títulos melhores (um clique aplica).</li>
        <li>Em <a href="#/metricas">Métricas</a>, os <b>Insights</b> mostram seu melhor horário e dia para postar.</li>
      </ol>`,
  },
  {
    titulo: 'Transcrição grátis no seu PC (avançado)',
    html: `
      <p>Se você não quer pagar nem enviar áudio para fora, rode um servidor Whisper no seu computador:</p>
      <ol>
        <li>Instale o <b>Docker Desktop</b> (<code>docker.com</code>).</li>
        <li>No terminal, ligue o servidor (uma vez):<br><code>docker run --rm --detach --publish 8000:8000 --name speaches --volume hf-hub-cache:/home/ubuntu/.cache/huggingface/hub ghcr.io/speaches-ai/speaches:latest-cpu</code></li>
        <li>Baixe o modelo de português (uma vez, ~500 MB):<br><code>curl.exe -X POST http://localhost:8000/v1/models/Systran/faster-whisper-small</code> (no Mac/Linux use <code>curl</code>)</li>
        <li>Em <a href="#/configuracoes">Configurações → Transcrição</a> escolha <b>Servidor próprio</b> e use <code>http://localhost:8000/v1</code>.</li>
      </ol>
      <p>É mais lento que o Groq num PC comum, mas é grátis e privado.</p>`,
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
        <li><b>Erro 401 da IA ou da transcrição:</b> chave errada. Gere outra no console do serviço.</li>
        <li><b>Legenda fora de sincronia:</b> o vídeo usa a legenda baixada do YouTube (frases inteiras). Clique em transcrever para ter o tempo exato de cada palavra.</li>
        <li><b>“Limite de uso atingido” (429):</b> espere alguns minutos. No plano grátis do Groq há limite por hora.</li>
        <li><b>Edição lenta:</b> use a qualidade "Normal" ou "Leve" em Exportar. "Alta" demora mais.</li>
      </ul>`,
  },
];

export default async function tutoriais(el) {
  el.innerHTML = `
    ${cabecalho({ icone: 'tutoriais', rotulo: 'Tutoriais', titulo: 'Aprenda a usar tudo', texto: 'Do zero ao primeiro corte publicado.' })}
    ${GUIAS.map((g) => `<details class="guia" ${g.aberto ? 'open' : ''}><summary>${g.titulo}</summary><div class="conteudo">${g.html}</div></details>`).join('')}`;
}
