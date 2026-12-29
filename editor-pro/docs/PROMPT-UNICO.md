# Prompt único — Editor PRO · Open Studio

> Cole este prompt inteiro numa IA de código (Claude, Lovable, v0, Cursor…) para recriar, explicar ou evoluir a plataforma.

---

Você é um engenheiro full-stack sênior e designer de produto. Construa (ou evolua) a plataforma **Editor PRO · Open Studio**: um app web que roda no computador do criador e reúne a operação de conteúdo para Reels, TikTok e Shorts inteira num lugar só: **editar → limpar → criar versões → postar em várias contas → medir**. Tudo em **português do Brasil**, com textos humanizados, simples e diretos, pensados para iniciantes.

## 1. Stack e arquitetura
- **Backend:** Node.js 20 + Express (ES Modules), servidor em `127.0.0.1:3001`. FFmpeg/FFprobe para todo o processamento de vídeo (sem shell, `spawn` com argumentos); ExifTool opcional como segundo motor de metadados.
- **Frontend:** HTML + JavaScript puro em módulos ES (sem framework), CSS próprio. three.js (empacotado localmente) só na página inicial 3D. Gráficos em SVG desenhados à mão (sem biblioteca).
- **Modelo compartilhado:** `shared/modelo.js` é a fonte única da verdade do projeto de vídeo (trilhas, clipes, transições, textos, cor, formatos), usada pela prévia no navegador **e** pela exportação no FFmpeg; assim o que se vê é o que sai.
- **Armazenamento:** arquivos JSON em `storage/` (projetos, mídias, exportações, publicações, contas, configurações). Segredos e tokens com permissão `0600`, **nunca** enviados ao navegador.
- **Fila de tarefas:** trabalhos pesados (exportar, transcrever, limpar, gerar versões, baixar) entram numa fila de um por vez, com progresso, mensagem e cancelamento; o navegador consulta `/api/tarefas/:id`.
- **Integração com o Open Studio:** um segundo app (porta 3000) com Minerar, Baixar, Cortes, Roteiros, Em massa, Editor automático, Estúdio IA, Ideias, Agendador, Calendário, Histórico, Afiliados e Tutoriais. Ele abre **dentro** do Painel (iframe com `?embutido=1`, que esconde a barra lateral dele), e os números dele entram nos gráficos do Painel. `npm run tudo` liga os dois servidores.

Estrutura:
```
/open-studio            (app Open Studio + scripts/iniciar-tudo.mjs)
/open-studio/editor-pro
  /backend  (server.js, config.js, servicos/: render, ffmpeg, midias, projetos, tarefas, publicacao,
             contas, redes, ia, transcricao, painel, limpeza, zip, instagram)
  /frontend (inicio/ layouts A–G e d.html 3D, painel.html, editor.html, js/, css/, fontes/, vendor/three.min.js)
  /shared   (modelo.js)   /tests (node:test + simulador de APIs + Playwright)
  /automacoes (fluxo n8n)  /marketing (Remotion: comerciais)  /docs
```

## 2. Identidade visual ("plataforma premium")
- Fundo profundo `#0b0d12` com brilhos radiais suaves (laranja no topo, azul-violeta embaixo). Texto `#eeeae3`, secundário `#9aa1ae`.
- Marca: degradê laranja `#ff4a1c → #ff8a3d`; logo = círculo laranja com "play" branco.
- Fontes: **Bricolage Grotesque** (títulos, 700/800), **Manrope** (texto), **JetBrains Mono** (números e rótulos em caixa alta com espaçamento).
- Cartões de vidro com cantos de 20–26 px, borda `rgba(255,255,255,.06)`, sombra longa; **botões e chips em pílula**; o principal com degradê e brilho.
- Movimento fluido: entradas em cascata, números que contam, gráficos que se desenham, luz que segue o mouse nos cartões, modais que sobem com desfoque. Respeitar `prefers-reduced-motion`.
- Cores de gráfico validadas para daltonismo: Instagram `#338ced`, YouTube `#e76624`, TikTok `#00a888`, Open Studio `#d28e05`, Outras `#9887ef`. Toda visualização tem legenda, dica ao passar o mouse e "Ver tabela".

## 3. Telas
**3.1 Página inicial (`/`)** — layout "Obra 3D": cena three.js com guindaste montando camadas (vídeo, foto, som) que viram um celular com o Reel pronto, conforme a pessoa rola; seções "O bruto / Os cortes / O som / Pronto para postar", ficha técnica e chamada final "Bora levantar o próximo?". Botão **Entrar** leva ao Painel. Outros 6 layouts (A–G) ficam em `/inicio/escolher`.

**3.2 Painel (`/painel`)** — menu lateral flutuante: botão de destaque **Abrir o Editor PRO**, Visão geral, Produção (Limpeza & Versões 3D, Baixar do Instagram e as ferramentas do Open Studio), Publicação, Monetização, Aprender, Sistema. Saudação pelo horário e frase-resumo. **6 caixas de números que são atalhos** (Projetos → projetos no editor; Vídeos prontos → aba Postar; Na fila → Agendador; Publicados → Histórico; Contas → configurações; Cliques → Afiliados). Gráficos dos últimos 14 dias: posts por dia (barras empilhadas por rede), posts por rede (rosca com %), vídeos exportados (linha curva com área), cliques de afiliado; listas de contas conectadas, próximos posts e atividade recente. Aviso amigável se o Open Studio estiver desligado.

**3.3 Editor (`/editor`)** — painéis de vidro: biblioteca à esquerda (abas Mídias, Textos, Legendas, Postar), prévia ao centro, inspetor à direita, linha do tempo embaixo com 4 trilhas (Texto, Sobreposição, Principal, Áudio). Recursos: importar/arrastar, cortar, dividir, duplicar, ímã, desfazer/refazer, separar áudio, remover silêncios, transições (dissolver, flash, zoom…), textos animados, filtros e ajustes de cor, chroma, barra de progresso, volume padrão das redes (−14 LUFS), formatos 9:16, 4:5, 1:1, 16:9, legendas automáticas palavra por palavra, exportação MP4. A tela vazia **"Comece pelo seu vídeo"** é clicável (abre a escolha de arquivos) e tem atalhos (Importar, Abrir projeto, Vídeos prontos). Na aba Postar, cada vídeo pronto tem **prévia com atalhos** (Abrir no palco, Editar de novo, Limpar, Versões 3D); "Abrir" mostra o vídeo grande no palco com Publicar/Editar/Limpar/3D/Baixar (Esc fecha).

**3.4 Limpeza & Versões 3D (`/painel#/limpeza`)** — lista de vídeos com caixas de seleção, "Selecionar todos" e área para **arrastar vários arquivos**.
- *Limpar metadados*: relatório por risco (Localização GPS = alto; Aparelho, Data, Autor = médio; Programa = baixo), limpeza sem recodificar (`-map_metadata -1`, só imagem e som, `+bitexact`, `faststart`) + segunda passada do ExifTool, conferência depois, **em massa** com relatório por arquivo (um erro não para os outros) e **baixar tudo em .zip**.
- *Versões 3D*: 1 a 5 versões por vídeo, modo Automático (cada uma diferente) ou Manual. Movimento com o filtro `perspective` do FFmpeg (subpixel, sem tremido): **Câmera na mão**, **Aproximação lenta**, **Cartão 3D** (placa girando em perspectiva, com sombra, sobre o vídeo desfocado). Cores: Natural, Vivo, Quente, Frio, Cinema, Claro, P&B. Reenquadrar/posição, velocidade (com `atempo`), espelhar, cortar início/fim, **gancho de texto** (PNG desenhado no navegador e sobreposto nos 3,5 s iniciais). Acabamento: brilho suave (glow em RGB), vinheta, grão, nitidez, flash de entrada. Qualidade Rápida ou Máxima. Prévia ao vivo em CSS. Também em massa. Tudo sai sem metadados e cai na aba Postar.
- Aviso honesto: usar em vídeos próprios ou autorizados; nada de truques invisíveis para enganar detecção de direitos autorais.

**3.5 Baixar do Instagram (`/painel#/instagram`)** — só o **próprio perfil** conectado (API oficial). Grade de posts com capa, tipo (Reel/Foto/Carrossel), curtidas e data; marcar vários, selecionar todos, carregar mais, **baixar o perfil inteiro** (até 500). Carrossel baixa cada item; links são buscados na hora (expiram); post sem link (música protegida) falha sozinho com aviso. Arquivos vão para a biblioteca do editor.

## 4. Publicação
- Modos: **Direto** (APIs oficiais), **Manual assistido** (na hora, abre a rede com vídeo e legenda prontos) e **Automático** (envia para webhook do n8n/Make, com fluxo pronto em `automacoes/`). Agora ou agendado.
- **Várias contas por rede**, publicação **em paralelo** (`Promise.allSettled`), resultado e link por conta, nova tentativa só nas contas que falharam (até 3, a cada 5/10 min).
- Redes: YouTube (upload resumível, privacidade escolhível), Instagram Reels (container + upload resumível + espera do processamento), TikTok (rascunho ou direto, envio em pedaços de 5–64 MB).
- Contas por OAuth (Google; Login do Instagram ou do Facebook; TikTok) com proteção `state`, ou **colando o token** do painel da Meta (aceita `IG…` e `EAA…`; com `EAA`, acha a conta pelo número informado, Páginas ou portfólio). Tokens renovados sozinhos antes de vencer.
- **IA de conteúdo (Claude)**: gera título, legenda e hashtags em JSON estruturado a partir do tema e dos textos do projeto. **Legendas automáticas** com Whisper (Groq grátis ou OpenAI).

## 5. Segurança e qualidade
- Servidor só em `127.0.0.1`; checagem de `Origin` em toda rota que altera dados; nomes de arquivo com `basename` (sem sair das pastas); limites de tamanho e quantidade; erros do FFmpeg traduzidos para português claro.
- Testes: `node:test` (modelo, operações, servidor, limpeza, APIs reais via simulador local: OAuth, postagem multi-conta, Claude, Whisper, Instagram) e Playwright de ponta a ponta. Tudo deve passar antes de entregar.

## 6. Marketing
Comerciais em **Remotion** a partir de gravações reais da plataforma (com dados de demonstração e simuladores), em 9:16 e 16:9, com as telas inteiras rolando e trilha original sintetizada (sem direitos autorais).

## 7. Como responder e entregar
- Código completo, modular, comentado em português, pronto para usar; explique onde criar cada arquivo, quais comandos rodar (`npm install`, `npm run tudo`, `npm test`), como testar e os erros comuns.
- Priorize MVP que escala: automação, baixo custo e resultado rápido; sugira melhorias e caminhos de monetização (SaaS por assinatura, planos por número de contas, pacotes de versões 3D, afiliados).
