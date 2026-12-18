# ⚡ ViralForge Studio — Guia completo (para iniciantes)

Plataforma própria para **páginas dark** (perfis sem rosto):

1. 📱 **Páginas**: cadastra todos os seus perfis (TikTok, Reels, Shorts, Kwai...)
2. 💡 **Ideias com IA**: gera título, gancho, roteiro, legenda e hashtags por nicho
3. 🎬 **Editor automático**: transforma qualquer vídeo em 9:16 com fundo desfocado, corte, velocidade, título e @ da página
4. 🗓️ **Agendador**: publica sozinho na hora marcada (pasta pronta ou webhook n8n)
5. 📊 **Dashboard**: números e histórico de tudo

---

## 1. Instalar os programas (uma vez só)

### 1.1 Node.js
1. Acesse https://nodejs.org e baixe a versão **LTS**
2. Instale clicando em "Next" até o fim
3. Abra o terminal do VS Code (menu **Terminal → New Terminal**) e digite:
   ```
   node -v
   ```
   Se aparecer algo como `v22.x.x`, deu certo.

### 1.2 FFmpeg (o "motor" que edita os vídeos)
**Windows:**
1. No terminal, digite: `winget install Gyan.FFmpeg`
2. **Feche e abra o VS Code de novo**
3. Teste com: `ffmpeg -version`

**Mac:** `brew install ffmpeg` · **Linux:** `sudo apt install ffmpeg`

---

## 2. Rodar o projeto

1. No VS Code: **File → Open Folder** → escolha a pasta `viralforge-studio`
2. Abra o terminal (**Terminal → New Terminal**) e rode:
   ```
   npm install
   ```
3. Copie o arquivo `.env.example` e renomeie a cópia para `.env`
   (clique com o botão direito → Copy → Paste → Rename)
4. Rode:
   ```
   npm start
   ```
5. Abra no navegador: **http://localhost:3000**

Para parar: clique no terminal e aperte **Ctrl + C**.

---

## 3. Ligar a IA (opcional, mas recomendado)

Sem chave, as ideias usam modelos prontos (funciona, mas é genérico).

1. Crie uma conta em https://console.anthropic.com
2. Vá em **API Keys → Create Key** e copie a chave
3. Cole no arquivo `.env`: `ANTHROPIC_API_KEY=sua-chave-aqui`
4. Pare (Ctrl + C) e rode `npm start` de novo

💰 Custo: cada geração de 5 ideias sai por poucos centavos.

---

## 4. Como usar (fluxo diário)

1. **Páginas** → cadastre cada perfil
2. **Ideias com IA** → digite o nicho → "Gerar ideias"
3. Clique em **"Usar título no editor"** na ideia que gostar
4. **Editor** → escolha o vídeo, coloque o @ no rodapé → "Editar vídeo"
5. **Agendamentos** → escolha página, vídeo, data/hora e cole a legenda
6. Na hora marcada:
   - **Modo manual** (padrão): o vídeo + legenda aparecem em `storage/prontos/<página>/`
   - **Modo webhook**: os dados vão para o n8n, que publica sozinho

---

## 5. Publicação 100% automática com n8n (próximo passo)

1. Crie um fluxo no n8n começando com o nó **Webhook** (método POST)
2. Copie a URL do webhook e cole no `.env` em `WEBHOOK_URL=`
3. No n8n, adicione o nó de publicação (Instagram Graph API / TikTok Content Posting API)
4. O sistema envia: `pagina`, `legenda`, `videoArquivo`, `videoUrl`, `agendadoPara`

⚠️ Instagram e TikTok exigem que o vídeo esteja em um **link público** (servidor no ar, ex.: Railway/Render).

---

## 6. Erros comuns

| Erro | Causa | Solução |
|---|---|---|
| `Não encontrei o programa "ffmpeg"` | FFmpeg não instalado ou VS Code não reiniciado | Instale (passo 1.2) e reabra o VS Code |
| `'npm' não é reconhecido` | Node.js não instalado | Instale o Node (passo 1.1) e reabra o VS Code |
| `EADDRINUSE: address already in use :::3000` | Já tem um servidor rodando | Feche o outro terminal ou mude `PORT=3001` no `.env` |
| Vídeo sai sem título | Fonte não encontrada | Coloque no `.env`: `FONT_FILE=C:/Windows/Fonts/arialbd.ttf` |
| `401 authentication_error` | Chave da IA errada | Gere outra chave e cole no `.env` sem espaços |
| Upload não aceita o arquivo | Formato diferente | Use mp4, mov, webm, mkv ou avi (máx. 500 MB) |

---

## 7. Estrutura do projeto

```
viralforge-studio/
├── backend/
│   ├── server.js            → liga tudo (servidor + agendador)
│   ├── config.js            → configurações (.env, pastas, fonte)
│   ├── db.js                → banco de dados em arquivo JSON
│   ├── routes/              → endereços da API (/api/...)
│   └── services/
│       ├── aiContent.js     → IA que gera ideias
│       ├── videoEditor.js   → edição com FFmpeg
│       ├── scheduler.js     → relógio que dispara os posts
│       └── publisher.js     → publica (pasta ou webhook)
├── frontend/                → painel (HTML, CSS, JS)
├── database/db.json         → seus dados (criado sozinho)
└── storage/                 → vídeos (uploads, editados, prontos)
```

---

## 8. Segurança

- Nunca envie o `.env` para o GitHub (o `.gitignore` já bloqueia)
- O painel **não tem login**: rode só no seu computador. Antes de colocar na internet, é preciso adicionar login
- Use conteúdo **original ou com permissão**. Repostar vídeo de outros criadores gera denúncia de direitos autorais, derruba alcance e pode banir a conta
