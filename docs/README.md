# Open Studio — Guia completo (para iniciantes)

Plataforma própria para **páginas dark** (perfis sem rosto). Tudo roda no seu computador.

| Ferramenta | O que faz |
|---|---|
| **Dashboard** | Resumo do dia, próximos posts e atividades |
| **Páginas** | Cadastro dos seus perfis (TikTok, Reels, Shorts, Kwai…) |
| **Métricas** | Posts, cliques, engajamento, melhor horário/dia e recomendações automáticas |
| **Minerar** | Busca vídeos em alta no YouTube por palavra-chave |
| **Baixar** | Baixa vídeos por link (YouTube, TikTok, Twitch, Kick…) com legenda, ou envia do computador **com a legenda .srt/.vtt junto** (legenda animada sem pagar transcrição) |
| **Cortes** | Um vídeo longo vira vários cortes 9:16 com legenda animada + **análise de viralização por IA** (nota, critérios, títulos). Ajuste fino com décimo de segundo e **"+ Adicionar trecho"** para marcar o que a análise não viu |
| **Em massa** | Edita ou corta **dezenas de vídeos de uma vez** (fila que roda sozinha), envia até 30 arquivos juntos, agenda tudo em sequência e monta vídeos com **transições** + whoosh |
| **Roteiros** | **101 moldes** (13 estruturas + 88 ganchos) com desempenho real ("testado: N posts, média X views"), gerador de roteiro (com IA ou offline), **narração com voz de IA** (Kokoro grátis) ou **a sua voz clonada** (ElevenLabs) e **extrator de molde** de vídeos de referência (gancho, blocos, cenas por minuto, ritmo da fala, chamada) |
| **Minerar → Perfis** | Lê os últimos posts dos perfis que você acompanha (YouTube, TikTok, Instagram com cookies) e marca os que **furaram a bolha** (3× a mediana do próprio perfil) |
| **Editor (pro)** | Legenda palavra por palavra (6 estilos), corte de silêncios e "ééé", zoom dinâmico, áudio de estúdio, música com ducking, 10 looks de cinema (teal & orange, filme, noir, sonho…), grão de filme, fade/zoom de entrada e saída, logo, barra de progresso, legenda **"Em alta"** (texto natural, palavra-chave colorida, emojis automáticos, também em **japonês**), **tamanho da legenda (P/M/G/GG)** com ajuste automático de palavras longas, **capa com quadro limpo** (sem a legenda por trás) |
| **Estúdio IA** | Ganchos, legenda+hashtags, títulos, análise de roteiro, reescrita e plano de conteúdo |
| **Ideias com IA** | Título, gancho, roteiro, legenda e hashtags por nicho |
| **Agendador** | Agenda ou posta agora (pasta pronta ou webhook n8n). Edite legenda, hashtags e horário de cada post. **Revisão antes de publicar**: nada sai sem o seu ok |
| **Histórico** | Views e curtidas de cada post; selo 🔥 quando passa de 2× a mediana e **Reels de teste** (mesmo vídeo com outro gancho, ritmo ou visual) |
| **Calendário** | Visão do mês com todos os posts |
| **Histórico** | Posts publicados, erros e anotação de views/curtidas |
| **Afiliados** | Links curtos com contador de cliques e origem |
| **Tutoriais** | Guias dentro do app |
| **Configurações** | Chave da IA, transcrição, kit da marca (cor, @, logo), webhook e status |

> 📽️ **Caso real completo:** um perfil criado do zero, com 2 dias de conteúdo, capas, agendamento e 2 vídeos de marketing, em [caso-abismo-cosmico/](caso-abismo-cosmico/README.md).

> Dica: aperte **Ctrl + K** em qualquer tela para buscar e pular para qualquer ferramenta.

![Tela de cortes](tela-cortes.png)

---

## 1. Instalar os programas (uma vez só)

Abra o terminal do VS Code (menu **Terminal → New Terminal**) e rode, um por vez:

```
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install yt-dlp.yt-dlp
```

**Depois feche e abra o VS Code de novo.** Confira com:

```
node -v
ffmpeg -version
yt-dlp --version
```

Mac: `brew install node ffmpeg yt-dlp` · Linux: `sudo apt install nodejs ffmpeg` e `pip install yt-dlp`

---

## 2. Rodar o projeto

1. No VS Code: **File → Open Folder** → escolha a pasta `open-studio`
2. No terminal:
   ```
   npm install
   npm start
   ```
3. Abra **http://localhost:3000**
4. Vá em **Configurações** e confira se FFmpeg, yt-dlp e Fonte estão verdes

Para parar: clique no terminal e aperte **Ctrl + C**.

---

## 3. Ligar a IA (recomendado)

1. Crie uma conta em https://console.anthropic.com
2. **API Keys → Create Key** → copie
3. No app: **Configurações → Chave da IA** → cole → **Salvar**

Com a IA, os **Cortes** são escolhidos lendo a transcrição inteira (gancho, história completa, final forte).
Sem ela, o app usa regras simples: palavras de impacto e pausas na fala.

---

## 3.1 Ligar a transcrição (legendas em QUALQUER vídeo)

Sem transcrição, só vídeos que já têm legenda ganham legenda animada.
Com ela, o app "ouve" o vídeo e sabe o horário de **cada palavra**.

| Opção | Custo | Como |
|---|---|---|
| **Groq** (recomendado) | Grátis com limite generoso | https://console.groq.com → API Keys → cole em Configurações → Transcrição |
| **OpenAI** | Pago por minuto | https://platform.openai.com/api-keys → cole em Configurações |
| **Servidor próprio** | Grátis, roda no seu PC | Docker + Speaches (veja Tutoriais dentro do app) |

Também dá para usar o `.env`: `TRANSCRICAO_PROVEDOR=groq` e `GROQ_API_KEY=...`.
Na tela **Baixar**, cada vídeo tem o botão **Transcrever** e o **editor de transcrição** (corrija palavras erradas antes de gerar).

---

## 4. Como funcionam os Cortes (por dentro)

```
link ──► yt-dlp baixa vídeo + legenda (.vtt)
            │
            ▼
     transcript.js lê as falas com horário
            │
            ▼
     clipFinder.js escolhe os trechos
     (IA → palavras de impacto → pausas do áudio)
            │
            ▼
     você revisa na "fita", ajusta e marca
            │
            ▼
     videoEditor.js (FFmpeg): 9:16 + fundo desfocado
     + título + @ + legenda amarela 3 palavras por vez
            │
            ▼
     Agendador ──► pasta storage/prontos  ou  webhook n8n
```

Downloads, análises e edições rodam **em segundo plano** (tarefas). O progresso aparece no canto da tela.

---

## 4.1 Produção em massa e montagem (página **Em massa**)

1. Abra **Em massa** no menu (ou `Ctrl + K` → "massa").
2. **Editar vários:** marque os vídeos, escolha uma receita (ex.: *Cinema*) e clique em **Começar produção**.
   Todos saem com a mesma edição. Com "Nome de cada vídeo como título" ligado, cada um ganha o próprio título.
3. **Cortar vários:** cada vídeo vira até 10 cortes. A IA dá uma nota de 1 a 99 e você escolhe a **nota mínima**.
4. A **Fila de produção** mostra o progresso ao vivo e processa um vídeo por vez (para não travar o PC).
   - **Cancelar** termina o vídeo atual e para o resto.
   - **Retomar** continua de onde parou, até depois de desligar o servidor.
   - Se um vídeo der erro, os outros continuam.
5. **Agendar todos:** escolha a página, o primeiro horário e o intervalo (1h, 2h, 3h… 1 dia). Pronto, uma semana de posts agendada.
6. **Montagem:** clique nos vídeos prontos **na ordem**, escolha a transição (16 opções com prévia animada) e ligue o *whoosh*.
   - O app ajusta tamanhos diferentes sozinho (vertical + horizontal).
   - Vídeos sem som recebem silêncio.

### Fluidez: o que o motor faz por você
- **Micro-fades de 10 ms em cada corte de silêncio:** sem "clique" no áudio (técnica de editores profissionais).
- **Cortes alinhados aos quadros (30 fps):** sem quadro piscando.
- **Sincronia testada:** 0 ms de atraso em 1x, ±16 ms (meio quadro) em 1,25x e 1,5x. O "áudio de estúdio" tem o atraso do filtro de ruído medido e compensado (−1 ms).
- **Zoom "respiração"** lento, **punch-in** de entrada, **fade** de entrada e saída.
- **Transições** feitas com `xfade` + `acrossfade` (o som também cruza, sem buraco).
- **Whoosh** gerado na hora: sem direitos autorais.

> Regra de ouro da pesquisa: transição e zoom **com moderação**. Edição demais cansa quem assiste. Corte quando a fala pedir.

Lista de repositórios úteis (20 mil+ estrelas), com licença e veredito: **[REPOSITORIOS.md](REPOSITORIOS.md)**.

---

## 5. Publicação automática com n8n

1. No n8n: fluxo com nó **Webhook** (POST)
2. Copie a URL e cole em **Configurações → Webhook**
3. No n8n, adicione a publicação (Instagram Graph API / TikTok Content Posting API)
4. O app envia: `pagina`, `legenda`, `videoArquivo`, `videoUrl`, `agendadoPara`

---

## 6. Erros comuns

| Erro | Solução |
|---|---|
| `Não encontrei o programa "ffmpeg"` ou `"yt-dlp"` | Instale (passo 1) e **reabra o VS Code** |
| Download do YouTube falha | Atualize: `yt-dlp -U` (o YouTube muda sempre) |
| Vídeo sem título/legenda | Configurações → Fonte: `C:/Windows/Fonts/arialbd.ttf` |
| `EADDRINUSE :::3000` | O app já está aberto em outro terminal. Feche ou mude `PORT` no `.env` |
| Corte "sem legenda" | O vídeo não tinha legenda. Os cortes saem pelas pausas da fala, sem legenda animada |
| Erro 401 da IA | Chave errada. Gere outra no console |
| "Transcrição: chave inválida (401)" | Chave do Groq/OpenAI errada ou apagada. Gere outra |
| "Limite de uso (429)" na transcrição | Muitos vídeos seguidos no plano grátis. Espere 1 minuto |
| Legenda com palavra errada | Baixar → ícone de texto → corrija e salve. A legenda usa o texto corrigido |
| Música não envia | Use mp3, wav, m4a, aac, ogg ou flac de até 50 MB |
| Logo não aparece | Configurações → Kit da marca → envie PNG e ligue "Logo" em Cor e marca |
| Corte "sem legenda" mas você tem a legenda | Baixar → envie o vídeo **com o .srt/.vtt** no campo "Legenda" (ou, no Em massa, envie os dois com o mesmo nome) |
| Título com acento estranho ("BILHÃ\x83O") | Corrigido nesta versão. Atualize o app (`git pull`) |
| Palavra longa saindo da tela | A legenda reduz sozinha o bloco que não cabe. Se ainda incomodar, use tamanho M |
| Vídeo final enorme (centenas de MB) | Corrigido: a qualidade agora tem teto de 12 Mbps (alta), 8 (normal) e 4 (leve) |
| Legenda em japonês/chinês/coreano saindo em quadradinhos | Coloque uma fonte **Noto Sans JP** (Google Fonts, grátis) em `storage/marca/`. O app usa sozinho para essas letras |
| Quero a legenda em outro idioma | Baixar → no vídeo, botão de texto (Enviar/trocar legenda) → escolha o `.srt` traduzido |
| "Falta instalar a voz" ao narrar | No terminal: `pip install kokoro-onnx soundfile numpy`. A voz (~350 MB) baixa sozinha no 1º uso |
| "Não encontrei o Python" ao narrar | Instale o Python 3 (python.org) e, em Configurações → Narração, coloque `python` ou `py` |
| Instagram não lê no Minerar → Perfis | Exporte o cookies.txt do navegador logado e coloque o caminho em Configurações → Avançado |
| Post não sai na hora | Está em "Aguardando sua aprovação" no Agendador (Revisão ligada). Aprove para sair |
| Capa com legenda por trás | Na janela da capa, deixe "Quadro limpo" ligado (precisa do vídeo original na biblioteca) |

---

## 7. Estrutura do projeto

```
open-studio/
├── backend/
│   ├── server.js              → liga tudo
│   ├── config.js / db.js      → configurações e banco (JSON)
│   ├── routes/                → API: paginas, midias, minerar, cortes, videos,
│   │                            agendamentos, afiliados, ideias, ia, musicas, lotes, sistema
│   └── services/
│       ├── ytdlp.js           → busca e download
│       ├── transcript.js      → legenda → falas com horário
│       ├── clipFinder.js      → escolhe os melhores trechos
│       ├── videoEditor.js     → FFmpeg: formatos, zoom, looks, grão, fades, áudio, música, logo
│       ├── producao.js        → editar/analisar/cortar (usado pelo Editor, Cortes e lotes)
│       ├── lotes.js           → fila de produção em massa (cancelar/retomar)
│       ├── montagem.js        → junta vídeos com transições xfade + whoosh
│       ├── moldes.js          → banco de 101 moldes (estruturas + ganchos) e roteiro offline
│       ├── extratorMolde.js   → receita de um vídeo de referência (cenas/min, ritmo, blocos)
│       ├── narracao.js        → roteiro → vídeo narrado (Kokoro grátis ou ElevenLabs com voz clonada)
│       ├── variacoes.js       → Reels de teste e detecção de posts que "vão bem"
│       ├── legendas.js        → legendas animadas palavra por palavra (ASS)
│       ├── transcriber.js     → transcrição Whisper (Groq/OpenAI/local)
│       ├── falas.js           → junta transcrição e legenda baixada
│       ├── opcoesEdicao.js    → valida as opções do editor
│       ├── aiTools.js         → Estúdio IA, análise de cortes, insights
│       ├── claude.js          → conexão com a IA
│       ├── tarefas.js         → trabalhos em segundo plano
│       ├── scheduler.js       → relógio dos agendamentos
│       ├── publisher.js       → publica (pasta ou webhook)
│       ├── aiContent.js       → ideias com IA
│       └── settings.js        → configurações do painel
├── frontend/
│   ├── index.html             → casca do painel
│   ├── css/app.css            → todo o visual (cores no topo)
│   └── js/                    → main.js (rotas + Ctrl+K), api.js, ui.js,
│                                componentes/opcoes.js, pages/*.js
├── database/db.json           → seus dados (criado sozinho)
└── storage/                   → midias, editados, prontos, uploads, musicas, marca
```

---

## 8. Segurança e direitos autorais

- O painel **não tem login**: use só no seu computador até adicionarmos login.
- As chaves (IA, Groq, OpenAI) ficam em `database/db.json` e nunca voltam para a tela (não vão para o GitHub, estão no `.gitignore`).
- No modo "Servidor próprio", o app **não** envia suas chaves para o endereço configurado.
- Corte vídeos **seus**, de criadores com **programa de cortes** ou com licença. Repost sem permissão gera denúncia e derruba a conta.
