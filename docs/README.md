# ViralForge Studio — Guia completo (para iniciantes)

Plataforma própria para **páginas dark** (perfis sem rosto). Tudo roda no seu computador.

| Ferramenta | O que faz |
|---|---|
| **Dashboard** | Resumo do dia, próximos posts e atividades |
| **Páginas** | Cadastro dos seus perfis (TikTok, Reels, Shorts, Kwai…) |
| **Métricas** | Posts e cliques por dia, views por página, origem dos cliques |
| **Minerar** | Busca vídeos em alta no YouTube por palavra-chave |
| **Baixar** | Baixa vídeos por link (YouTube, TikTok, Twitch, Kick…) com legenda |
| **Cortes** | Um vídeo longo vira vários cortes 9:16 com legenda animada |
| **Editor** | Deixa qualquer vídeo vertical, com título, @ e legenda |
| **Ideias com IA** | Título, gancho, roteiro, legenda e hashtags por nicho |
| **Agendador** | Agenda ou posta agora (pasta pronta ou webhook n8n) |
| **Calendário** | Visão do mês com todos os posts |
| **Histórico** | Posts publicados, erros e anotação de views/curtidas |
| **Afiliados** | Links curtos com contador de cliques e origem |
| **Tutoriais** | Guias dentro do app |
| **Configurações** | Chave da IA, webhook, fonte e status dos programas |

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

1. No VS Code: **File → Open Folder** → escolha a pasta `viralforge-studio`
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

---

## 7. Estrutura do projeto

```
viralforge-studio/
├── backend/
│   ├── server.js              → liga tudo
│   ├── config.js / db.js      → configurações e banco (JSON)
│   ├── routes/                → API: paginas, midias, minerar, cortes, videos,
│   │                            agendamentos, afiliados, ideias, sistema
│   └── services/
│       ├── ytdlp.js           → busca e download
│       ├── transcript.js      → legenda → falas com horário
│       ├── clipFinder.js      → escolhe os melhores trechos
│       ├── videoEditor.js     → FFmpeg: 9:16, textos, legendas
│       ├── tarefas.js         → trabalhos em segundo plano
│       ├── scheduler.js       → relógio dos agendamentos
│       ├── publisher.js       → publica (pasta ou webhook)
│       ├── aiContent.js       → ideias com IA
│       └── settings.js        → configurações do painel
├── frontend/
│   ├── index.html             → casca do painel
│   ├── css/app.css            → todo o visual (cores no topo)
│   └── js/                    → main.js (rotas), api.js, ui.js, pages/*.js
├── database/db.json           → seus dados (criado sozinho)
└── storage/                   → midias, editados, prontos, uploads
```

---

## 8. Segurança e direitos autorais

- O painel **não tem login**: use só no seu computador até adicionarmos login.
- A chave da IA fica em `database/db.json` (não vai para o GitHub, está no `.gitignore`).
- Corte vídeos **seus**, de criadores com **programa de cortes** ou com licença. Repost sem permissão gera denúncia e derruba a conta.
