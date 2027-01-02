# 🎬 Editor PRO — Open Studio

Um editor de vídeo **com linha do tempo**, que roda no seu navegador e no seu computador.
Você monta o vídeo como no CapCut, vê tudo ao vivo e exporta em MP4 pronto para TikTok, Reels e Shorts.
Depois, agenda a postagem: no **modo assistido** (o editor deixa tudo pronto para você) ou no **automático** (via n8n).

> A prévia e o vídeo final usam **as mesmas regras** (arquivo `shared/modelo.js`).
> O que você vê na tela é o que sai no vídeo, e isso é conferido por testes automáticos.

---

## 1. Visão geral

| Ferramenta | O que faz |
|---|---|
| **Linha do tempo** | Trilhas de vídeo (principal), sobreposição, texto e áudio. Arrastar, aparar bordas, reordenar, ímã, zoom |
| **Dividir / duplicar / apagar** | `S`, `Ctrl+D`, `Delete`. Desfazer e refazer ilimitados (`Ctrl+Z` / `Ctrl+Shift+Z`) |
| **Transições** | Dissolver, passar pelo preto, flash branco, empurrar (4 direções), zoom |
| **Animações** | Entrada e saída: aparecer, subir, descer, deslizar, aproximar, pop, encolher |
| **Movimento de câmera** | Aproximar, afastar e "passear" devagar (efeito Ken Burns) |
| **Enquadramento** | Inteira, preencher a tela ou inteira com **fundo desfocado**. Mover, escalar e girar direto na prévia |
| **Cor** | 10 filtros (Cinema, Teal & Orange, Filme…) + brilho, contraste, saturação, temperatura, vinheta, desfoque |
| **Chroma key** | Tira fundo verde/azul de um vídeo na sobreposição |
| **Velocidade** | 0,25× a 4× (o som acompanha sem ficar "voz de esquilo") |
| **Som** | Volume, fades, voz de estúdio (tira chiado), separar áudio, música que abaixa sozinha na fala (ducking), volume padrão das redes (−14 LUFS) |
| **Cortar silêncios** | Acha as pausas da fala e corta sozinho (jump cut) |
| **Congelar quadro** | Transforma o quadro da agulha numa imagem de 2 s |
| **Textos** | 8 modelos, 6 fontes, contorno, sombra, caixa, rotação, palavra em destaque |
| **Legendas automáticas** | Fala → legenda estilo karaokê (Whisper via Groq, grátis) ou importando um `.srt` |
| **Barra de progresso** | Linha que cresce até o fim do vídeo (ajuda na retenção) |
| **Formatos** | 9:16, 4:5, 1:1 e 16:9 · exporta em 1080p ou 720p, 24/25/30/60 qps |
| **Postar** | Fila de posts, agendamento, assistente manual e envio automático para n8n/Make |
| **Salvamento** | Automático, a cada mudança. Os vídeos originais **nunca** são alterados |

---

## 2. Arquitetura (como as peças conversam)

```
 Navegador (frontend/)                       Servidor (backend/)                     Programas
┌──────────────────────────┐   HTTP/JSON   ┌───────────────────────────┐   spawn   ┌──────────┐
│ Linha do tempo, prévia,  │ ────────────▶ │ Express: mídias, projetos,│ ───────▶ │  FFmpeg  │
│ inspetor, painéis        │ ◀──────────── │ exportar, publicar        │          │ FFprobe  │
└───────────┬──────────────┘               └─────────────┬─────────────┘          └──────────┘
            │  importa as MESMAS regras                  │                 webhook  ┌──────────┐
            └──────────────▶  shared/  ◀─────────────────┘  ──────────────────────▶ │   n8n    │──▶ TikTok/IG/YouTube
                     (modelo.js + operacoes.js)                                     └──────────┘
```

- **O projeto é uma "receita"** (um JSON): quais clipes, onde começam, que efeitos têm. Nada é renderizado até você exportar.
- **Exportar** = o servidor transforma a receita num único comando do FFmpeg (camadas empilhadas, cada uma no seu horário).
- **Textos** são desenhados pelo navegador como imagem PNG transparente e enviados na exportação: saem idênticos à prévia, até com emoji.

### Estrutura de pastas

```
editor-pro/
├── backend/
│   ├── server.js            ← liga o servidor e define as rotas da API
│   ├── config.js            ← pastas e opções (.env)
│   └── servicos/
│       ├── render.js        ← projeto → comando do FFmpeg (exportação)
│       ├── midias.js        ← importar, miniaturas, onda do som, silêncios, congelar
│       ├── publicacao.js    ← fila de posts, agendador e envio ao n8n
│       ├── transcricao.js   ← legendas automáticas (Whisper)
│       ├── projetos.js      ← salvar/abrir projetos
│       ├── tarefas.js       ← fila de trabalhos demorados com progresso
│       └── ffmpeg.js        ← roda o FFmpeg com segurança (sem shell)
├── shared/
│   ├── modelo.js            ← AS REGRAS: tempo, camadas, animações, transições, cor, som
│   └── operacoes.js         ← as ferramentas: dividir, aparar, mover, legendas, silêncios…
├── frontend/
│   ├── editor.html, css/estilo.css, fontes/ (fontes livres, licença OFL)
│   ├── inicio/          ← página de entrada: escolher.html + layouts a, b, c (e midia/ com as gravações)
│   └── js/  app.js · estado.js · previa.js · linha-do-tempo.js · inspetor.js · paineis.js · texto.js · api.js · ui.js
├── automacoes/n8n-editor-pro.json   ← fluxo pronto do n8n (importar e usar)
├── scripts/gerar-fluxo-n8n.mjs      ← gera o fluxo acima
├── marketing/                       ← vídeo de marketing (Remotion) — veja marketing/README.md
├── tests/                           ← testes automáticos (npm test e npm run test:navegador)
├── docs/PUBLICAR-NAS-REDES.md       ← passo a passo do n8n e do primeiro teste real
└── storage/                         ← criado sozinho: mídias, projetos, vídeos prontos (não vai para o GitHub)
```

---

## 3. Instalação (passo a passo, do zero)

### Passo 1 — Instale o FFmpeg (é ele que gera o vídeo)
- **Chromebook / Linux (Debian/Ubuntu):** abra o Terminal e rode:
  ```bash
  sudo apt update && sudo apt install -y ffmpeg
  ```
- **Windows:** baixe em <https://www.gyan.dev/ffmpeg/builds/> ("release essentials"), descompacte em `C:\ffmpeg` e adicione `C:\ffmpeg\bin` ao PATH. Ou rode `winget install ffmpeg` no PowerShell.
- **Mac:** `brew install ffmpeg`

Confira: `ffmpeg -version` deve mostrar a versão.

### Passo 2 — Instale o Node.js 18 ou mais novo
Baixe a versão **LTS** em <https://nodejs.org>. Confira com `node -v`.

### Passo 3 — Baixe as dependências
No VS Code: **Arquivo → Abrir Pasta…** e escolha a pasta `editor-pro`. Depois **Terminal → Novo Terminal** e rode:
```bash
npm install
```

### Passo 3.5 — (Recomendado) Instale o ExifTool
Segundo motor da **Limpeza de metadados**: apaga campos escondidos que o FFmpeg não enxerga.
```bash
sudo apt install -y libimage-exiftool-perl
```
Sem ele a limpeza funciona só com o FFmpeg (a tela avisa).

### Passo 4 — Ligue tudo (Open Studio + Editor PRO juntos)
Na pasta `open-studio` (a de cima), instale uma vez (`npm install` aqui e dentro de `editor-pro`) e rode:
```bash
npm run tudo
```
Abra **http://localhost:3001**: página inicial → **Entrar** → **Painel** com métricas e gráficos, todas as ferramentas do Open Studio no menu da esquerda e o botão **Abrir o Editor PRO**.

### Passo 4 (alternativa) — Só o editor
```bash
npm start
```
Vai aparecer `Editor PRO no ar!`. Abra **http://localhost:3001** no navegador (Chrome recomendado).
- **http://localhost:3001** → página de entrada (layout D, "Obra" em 3D). Os outros layouts ficam em /inicio/escolher.
- **http://localhost:3001/editor** → a ferramenta de edição.
Para desligar: clique no terminal e aperte `Ctrl + C`.

---

## 4. Como usar (seu primeiro vídeo em 2 minutos)

1. **Importe**: arraste seus vídeos, fotos e músicas para qualquer lugar da janela (ou aba **Mídias → Importar**).
   Com a linha do tempo vazia, o editor já monta tudo em sequência para você.
2. **Corte**: clique num clipe, leve a agulha (linha âmbar) até o ponto e aperte **S**. Apague o pedaço com **Delete**.
   Para encurtar, arraste a **borda** do clipe.
3. **Transição**: clique no **losango** entre dois clipes e escolha (ex.: *Dissolver*).
4. **Texto**: aba **Textos**, clique num modelo. Edite à direita e arraste direto na prévia.
5. **Legendas**: aba **Legendas → Gerar legendas** (precisa da chave grátis do Groq em ⚙️ Configurações) ou **Importar arquivo .srt**.
6. **Música**: importe e clique **+ Áudio**. Ligue *"Abaixar quando alguém fala"* para ela não brigar com a voz.
7. **Exportar vídeo** (botão âmbar) → escolha 1080p → pronto. O vídeo aparece na aba **Postar**.
8. **Publicar**: na aba **Postar**, clique **Publicar**, escolha as redes, a legenda e o horário.

### Atalhos
| Tecla | Ação | Tecla | Ação |
|---|---|---|---|
| `Espaço` | tocar / pausar | `S` | dividir na agulha |
| `Delete` | apagar | `Ctrl + D` | duplicar |
| `Ctrl + Z` | desfazer | `Ctrl + Shift + Z` | refazer |
| `← →` | 1 quadro (com `Shift`: 1 s) | `Home` / `End` | começo / fim |
| `+` / `−` | zoom da linha do tempo | `Ctrl + E` | exportar |

---

## 5. Postar nas redes (direto, manual e automático)

- **Direto (suas contas)**: conecte YouTube, Instagram e TikTok com o login oficial e publique pelas APIs, de dentro do editor, em **várias contas ao mesmo tempo**. A IA (Claude) pode escrever a legenda. Passo a passo em **[docs/APIS-REAIS.md](docs/APIS-REAIS.md)**.

- **Manual assistido** (funciona na hora, sem configurar nada): na hora marcada, a aba **Postar** avisa
  (e o navegador manda notificação). O assistente te guia: **1)** baixar o vídeo, **2)** copiar a legenda, **3)** abrir a rede. No fim, clique **Já postei**.
- **Automático**: o editor envia o vídeo + legenda para o seu **n8n**, que publica pelas **APIs oficiais**
  (YouTube, Instagram, TikTok). Siga o passo a passo em **[docs/PUBLICAR-NAS-REDES.md](docs/PUBLICAR-NAS-REDES.md)**.
  Se o n8n estiver fora do ar, o editor tenta de novo sozinho (até 3 vezes).

> Kwai e Facebook Reels não têm API pública para isso no fluxo pronto: para eles, use o modo assistido.

---

## 6. Testes (para ter certeza de que nada quebrou)

```bash
npm test
```
Roda **46 testes**: regras de tempo e animação (incluindo a prova de que a prévia e o FFmpeg calculam igual),
todas as ferramentas de edição, exportações reais em 9:16, 16:9 e 1:1, API, segurança e a fila de publicação com um n8n simulado.

```bash
npm install --no-save playwright
npx playwright install chromium
npm run test:navegador
```
Abre o editor num navegador de verdade e faz uma edição completa (importar, dividir, transição, texto, desfazer, tocar, exportar).

---

## 7. Erros comuns (e como resolver)

| Mensagem / sintoma | Causa | Solução |
|---|---|---|
| `Não encontrei o programa "ffmpeg"` | FFmpeg não instalado ou fora do PATH | Passo 1. No Windows, feche e abra o VS Code depois de mexer no PATH |
| `EADDRINUSE: address already in use :::3001` | O editor já está aberto em outro terminal | Feche o outro terminal ou mude `PORT=3002` no `.env` |
| `O servidor do editor não respondeu` | O terminal com `npm start` foi fechado | Rode `npm start` de novo |
| Prévia preta por um instante ao tocar | O computador está carregando o vídeo | Normal em máquinas modestas: a prévia segura o último quadro e continua sozinha |
| Exportação lenta no Chromebook | Pouca memória | Exporte em **720p** e **Rápido**; feche abas do navegador |
| Legendas: `chave recusada` | Chave do Groq copiada com espaço ou apagada | Gere outra em console.groq.com → API Keys |
| Letras dos textos com fonte diferente | Página aberta antes das fontes carregarem | Atualize a página (F5) |
| Instagram: `Invalid OAuth access token` (no n8n) | Token expirou (dura 60 dias) | Gere um novo token de longa duração (veja docs) |

---

## 8. Segurança

- O servidor só aceita conexões **deste computador** (`HOST=127.0.0.1`) e recusa pedidos vindos de outros sites.
- Todo projeto é **validado** antes de virar comando: números presos em faixas, escolhas só de listas, cores `#rrggbb`.
- O FFmpeg roda **sem shell** (lista de argumentos): nenhum texto digitado vira comando.
- Chaves (Groq/OpenAI) e o token do n8n ficam em `storage/` com permissão só do seu usuário e **nunca voltam inteiras** para o navegador.
- Posts automáticos só saem porque **você agendou**; o webhook do n8n confere um **token secreto**.

---

## 9. Melhorias futuras (roadmap)

1. **IA de roteiro e ganchos** (Claude): sugerir título, cortes e legenda do post a partir da fala.
2. **Modelos de vídeo** ("templates"): salvar um projeto como molde e trocar só as mídias (produção em série).
3. **Keyframes livres** para posição, escala e opacidade.
4. **Exportação em lote** e fila de vários projetos de noite.
5. **Métricas**: puxar visualizações dos posts pelas APIs e mostrar o que mais funcionou.
6. **Proxy de edição** (versões leves dos vídeos) para PCs muito fracos.

## 10. Monetização e escala

- **Fábrica de conteúdo**: 1 projeto molde → troque mídias e textos → exporte e agende 3 vídeos/dia por rede.
- **Serviço de edição** para clientes (social media): o modo assistido e o automático cuidam da entrega.
- **Afiliados e funis**: termine os vídeos com o modelo de texto *"Chamada final"* apontando para o link da bio/WhatsApp.
- **Produto**: o editor pode virar SaaS (multiusuário + nuvem) — a separação frontend/backend/shared já foi pensada para isso.


## 🛡️ Limpeza & Versões 3D (Painel → Produção)
- **Limpar metadados:** mostra o que o vídeo revela (GPS, aparelho, data, programa, autor) e gera uma cópia sem nada disso, sem perder qualidade. Motores: FFmpeg + ExifTool.
- **Versões 3D:** gera de 1 a 5 versões do **seu** vídeo, cada uma com movimento (câmera na mão, aproximação lenta, cartão 3D), cor, reenquadramento, velocidade, cortes, gancho de texto e acabamento (brilho, vinheta, grão, nitidez, flash). Ótimo para postar uma versão diferente em cada conta.
- Tudo cai na aba **Postar** do editor. Use em vídeos seus ou com autorização.

## 📥 Baixar do Instagram (Painel → Produção)
Abre o **seu** perfil (a conta do Instagram conectada em Configurações → Contas das redes), mostra posts, Reels e carrosséis
e baixa o que você marcar, ou o perfil inteiro, para a biblioteca do editor. Usa a API oficial: não precisa de nenhuma permissão extra
além do login que você já faz para postar. Perfis de outras pessoas não são suportados (a API não libera, e raspar é contra os termos do Instagram).
Reels com música protegida às vezes vêm sem link de download: a tela avisa quais foram.


## 🗄️ Banco de dados, fila resiliente e túnel fixo
- Os dados agora ficam num **banco SQLite** (`storage/editor-pro.sqlite`). No Node 22 ou mais novo, o editor usa o SQLite que já vem no próprio Node (nada para instalar ou montar); no Node 20, usa o `better-sqlite3`. Na primeira vez, os arquivos `.json` antigos são importados sozinhos e guardados como `.json.migrado`.
- Se o editor fechar no meio de uma exportação, limpeza, versões ou download do Instagram, a tarefa **recomeça sozinha** quando você ligar de novo.
- Endereço público fixo para o login das redes: `npm run tunel` (passo a passo em `docs/TUNEL-FIXO.md`).
- A cada envio para o GitHub, os testes rodam sozinhos (aba **Actions** do repositório).


## 📁 Pasta em lote (Painel → Produção)
Escolha uma pasta de vídeos e resolva todos de uma vez. Os originais nunca são alterados.
- **Pasta dos Arquivos do Linux:** abre na hora, sem copiar. O resultado vai para uma subpasta (`limpos`, `editados` ou `no-padrao`).
- **Outra pasta** (Downloads, pendrive, Drive): os vídeos são copiados para o editor antes de abrir.

**O que dá para fazer:**
1. **Limpar metadados** de todos.
2. **Editar todos iguais:** cor, movimento, acabamento, velocidade, cortes e um texto inicial. Dá para testar em um vídeo antes.
3. **Editar um e repetir:** escolha o vídeo modelo, edite no editor completo e clique em **Aplicar no resto**.
   - O que está no começo fica no começo; o que está no final fica no final; o que dura o vídeo todo acompanha a duração de cada um. Música curta recomeça.
   - "Tirar as pausas de cada vídeo" acha os silêncios na fala de cada um, em vez de copiar os cortes do modelo.
   - As legendas do modelo ficam só nele, porque a fala dos outros é diferente.

Por segurança, as pastas só abrem em `localhost`, nunca pelo endereço público do túnel. Para liberar uma pasta fora da sua área pessoal, use `PASTAS_PERMITIDAS` no `.env`.
