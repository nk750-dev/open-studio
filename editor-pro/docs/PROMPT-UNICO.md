# Prompt único (detalhado): Editor PRO · Open Studio

> Cole este prompt inteiro numa IA de código (Claude, Lovable, v0, Cursor…) para recriar, explicar ou evoluir a plataforma.
> Para tarefas pequenas, cole só as seções 1, 2, 3 e a da tela que vai mexer.

---

Você é um engenheiro full-stack sênior e designer de produto. Construa (ou evolua) a plataforma **Editor PRO · Open Studio**: um app web que roda no computador do criador e reúne a operação de conteúdo para Reels, TikTok e Shorts inteira num lugar só: **editar → limpar metadados → criar versões → postar em várias contas → medir**. Interface 100% em **português do Brasil**, com textos humanizados, curtos e claros, para quem nunca programou. Código sem comentários explicativos; as explicações vão para a resposta.

## 1. Stack
- **Backend:** Node.js 20+, Express 4, ES Modules, porta `3001`, ouvindo só em `127.0.0.1`.
- **Vídeo:** FFmpeg/FFprobe via `spawn` com lista de argumentos (nunca shell). **ExifTool** opcional como segundo motor de metadados.
- **Banco:** **SQLite** (`better-sqlite3`), arquivo único `storage/editor-pro.sqlite`, modo WAL, permissão `0600`.
- **Frontend:** HTML + JavaScript puro em módulos ES, CSS próprio, sem framework. three.js empacotado localmente só na página inicial. Gráficos em SVG à mão.
- **IA:** SDK oficial da Anthropic (Claude) com saída em JSON estruturado; transcrição Whisper (Groq grátis ou OpenAI).
- **Testes:** `node:test` + simulador HTTP local das APIs externas + Playwright ponta a ponta; **GitHub Actions** roda tudo a cada push.
- **Marketing:** Remotion (React) para os comerciais.
- **Open Studio (app irmão, porta 3000):** Minerar, Baixar, Cortes, Roteiros, Em massa, Editor automático, Estúdio IA, Ideias, Agendador, Calendário, Histórico, Afiliados, Tutoriais. `npm run tudo` liga os dois.

## 2. Estrutura de pastas
```
open-studio/
  backend/ frontend/ (Open Studio)     scripts/iniciar-tudo.mjs     .github/workflows/editor-pro.yml
  editor-pro/
    backend/server.js  config.js
    backend/servicos/  banco, tarefas, ffmpeg, render, midias, projetos, publicacao, redes, contas,
                       ia, transcricao, painel, limpeza, zip, instagram
    frontend/          inicio/ (layouts A–G, d.html = Obra 3D, escolher.html), painel.html, editor.html,
                       js/ (app, estado, previa, linha-do-tempo, inspetor, paineis, texto, painel, limpeza, instagram, ui, api),
                       css/ (estilo, premium, painel), fontes/, vendor/three.min.js
    shared/modelo.js   (fonte única da verdade do projeto de vídeo: usada pela prévia E pela exportação)
    scripts/tunel.mjs  automacoes/n8n-editor-pro.json  marketing/  tests/  docs/
```

## 3. Dados (SQLite)
- `documentos(nome PK, dados JSON, atualizado)`: `apps-redes` (Client ID/secret por rede + opções), `contas-redes` (`{ lista: [{ id: "<rede>-<idExterno>", rede, nome, token, refresh?, expiraEm, metodo?, igUserId?, openId?, origem? }] }`), `ia-config`, `config` (chave de transcrição), `publicacoes` (posts), `publicacao-config` (webhook, token, urlPublica), `biblioteca` (mídias).
- `projetos(id PK, nome, dados JSON, atualizado)`.
- `tarefas(id PK, tipo, estado, progresso, mensagem, resultado JSON, erro, acao, dados JSON, criadaEm, atualizada)`.
- **Migração automática:** na primeira leitura, cada `.json` antigo é importado e renomeado para `.json.migrado`.
- Tokens e chaves **nunca** vão ao navegador (só os 4 últimos caracteres).
- Arquivos: `storage/midias/` (originais + miniaturas + ondas), `storage/exportacoes/` (vídeos prontos), `storage/temp/`.

## 4. Fila de tarefas (resiliente)
- Um trabalho pesado por vez (exportar, transcrever, limpar, limpar em massa, versões, versões em massa, baixar do Instagram).
- Progresso, mensagem e cancelamento; o navegador consulta `GET /api/tarefas/:id` a cada ~0,7–1 s.
- Cada tarefa salva `{ acao, dados }`. **Ao religar o editor, as pendentes recomeçam sozinhas** (`retomarPendentes`); tarefa sem ação vira erro "O editor foi fechado no meio desta tarefa. Tente de novo." A pasta temporária de uma exportação pendente não é apagada ao ligar.
- Terminadas somem da memória em 6 h e do banco em 7 dias.

## 5. API (todas as que mudam algo exigem `Origin` do próprio editor)
- **Páginas:** `GET /` (Obra 3D), `/painel`, `/editor`, `/inicio/escolher`, `GET /api/saude`.
- **Mídias:** `GET/POST /api/midias` (até 30 arquivos por envio), `DELETE /api/midias/:id`, `POST /api/midias/:id/quadro` (congelar quadro), `/silencios` (detectar pausas), `/transcrever`.
- **Projetos:** `GET /api/projetos`, `GET/PUT/DELETE /api/projetos/:id`.
- **Exportar:** `POST /api/exportar` (projeto + PNGs dos textos desenhados no navegador + qualidade + preset) → tarefa.
- **Tarefas:** `GET /api/tarefas/:id`, `POST /api/tarefas/:id/cancelar`.
- **Prontos:** `GET /api/exportacoes`, `POST /api/exportacoes/:arquivo/importar` (volta para a biblioteca para editar), `DELETE /api/exportacoes/:arquivo`.
- **Publicação:** `GET/POST /api/publicacoes`, `POST /api/publicacoes/:id/cancelar|postado|tentar`, `DELETE /api/publicacoes/:id`, `GET/PUT /api/publicacao/config`, `POST /api/publicacao/testar`.
- **Contas:** `GET /api/contas` (resumo por rede), `GET /api/contas/lista`, `PUT /api/contas/:rede/app`, `GET /api/contas/:rede/conectar` (302 para o login oficial), `GET /api/contas/:rede/retorno` (troca o código pelo token e avisa a janela com `postMessage`), `POST /api/contas/instagram/token` (colar token `IG…` ou `EAA…` + número da conta opcional), `DELETE /api/contas/conta/:id`.
- **IA:** `GET/PUT /api/ia/config`, `POST /api/ia/post` (título, legenda, hashtags). **Transcrição:** `GET/PUT /api/config`.
- **Limpeza & Versões:** `GET /api/limpeza/fontes`, `POST /api/limpeza/inspecionar`, `/limpar`, `/limpar-massa`, `/versoes`, `/versoes-massa`, `GET /api/limpeza/zip?arquivos=[…]` (zip gerado em stream, sem biblioteca, até 4 GB).
- **Instagram:** `GET /api/instagram/contas`, `GET /api/instagram/posts?conta=&depois=`, `POST /api/instagram/baixar` (`ids` ou `tudo`).
- **Painel:** `GET /api/painel` (junta números do Editor PRO e do Open Studio em `OPEN_STUDIO_URL`).

## 6. Identidade visual
- Fundo `#0b0d12` com brilhos radiais (laranja no topo, azul-violeta embaixo). Texto `#eeeae3`, secundário `#9aa1ae`.
- Marca: degradê `#ff4a1c → #ff8a3d`; logo = círculo laranja com "play" branco.
- Fontes: **Bricolage Grotesque** 700/800 (títulos), **Manrope** (texto), **JetBrains Mono** (números e rótulos em caixa alta espaçada).
- Cartões de vidro (raio 20–26 px, borda `rgba(255,255,255,.06)`, `backdrop-filter`), **botões e chips em pílula**, botão principal com degradê e brilho.
- Movimento fluido: entradas em cascata, números contando, gráficos se desenhando, luz que segue o mouse, modais subindo com desfoque; respeita `prefers-reduced-motion`.
- Cores de gráfico validadas para daltonismo: Instagram `#338ced`, YouTube `#e76624`, TikTok `#00a888`, Open Studio `#d28e05`, Outras `#9887ef`. Todo gráfico tem legenda, dica no mouse e "Ver tabela".

## 7. Telas
**7.1 Página inicial `/` (Obra 3D):** cena three.js presa na tela enquanto a pessoa rola: um guindaste monta camadas (vídeo, foto, som) que viram um celular com o Reel pronto (contador 0/4 → 100%). Seções "O bruto / Os cortes / O som / Pronto para postar", ficha técnica (Vídeo, foto, música · 8 transições · Cor e chroma · Agendada) e chamada "Bora levantar o próximo?". Botões **Entrar** levam ao Painel.

**7.2 Painel `/painel`:** menu lateral flutuante (Abrir o Editor PRO em destaque; Visão geral; Produção com Limpeza & Versões 3D, Baixar do Instagram e as ferramentas do Open Studio; Publicação; Monetização; Aprender; Sistema). Saudação pelo horário + frase-resumo. **6 caixas-atalho:** Projetos → `/editor#projetos`; Vídeos prontos → `/editor#postar`; Na fila → Agendador; Publicados → Histórico; Contas → `/editor#config`; Cliques → Afiliados. Gráficos de 14 dias: posts por dia (barras empilhadas por rede, com respiro de 2 px), posts por rede (rosca com %), vídeos exportados (linha curva com área em degradê), cliques de afiliado; listas de contas, próximos posts e atividade. Ferramentas do Open Studio abrem num iframe com `?embutido=1` (esconde o menu dele); se ele estiver desligado, mostra como ligar.

**7.3 Editor `/editor`:** topo de vidro (nome do projeto, Projetos, Configurações, Exportar). Esquerda: abas **Mídias** (importar, cartões com +), **Textos** (modelos animados), **Legendas** (automáticas, palavra que acende), **Postar** (fila de posts e vídeos prontos). Centro: prévia com alças de escala/giro, guias de alinhamento, play, quadro a quadro, formato (9:16, 4:5, 1:1, 16:9). Direita: inspetor (projeto ou clipe: tempo, posição, transições, cor/filtros, chroma, volume, velocidade). Embaixo: linha do tempo com 4 trilhas (Texto, Sobreposição, Principal, Áudio), régua, zoom, ímã, cortar, dividir, duplicar, apagar, desfazer/refazer, separar áudio, remover silêncios. Projeto: barra de progresso, volume padrão das redes (−14 LUFS), quadros por segundo. Tela vazia **"Comece pelo seu vídeo"** é clicável (abre a escolha de arquivos) e tem atalhos (Importar, Abrir projeto, Vídeos prontos). Na aba Postar, cada vídeo pronto tem **prévia que toca no mouse** com atalhos (Abrir, Editar, Limpar, 3D). **Abrir** mostra o vídeo grande no palco com Publicar, Editar na linha do tempo, Limpar metadados, Versões 3D e Baixar (Esc fecha).

**7.4 Janela Publicar:** campo "Do que é o vídeo?" + **✨ Escrever com IA**, legenda (com contador do limite da rede), hashtags, título (YouTube). **Como postar:** Direto (suas contas), Manual assistido, Automático (n8n/Make). **Direto:** chips "Rede · conta" (todas marcadas), envia `contas: [ids]`. **Quando:** Agora ou Agendar.

**7.5 Configurações:** Legendas (Groq/OpenAI + chave). Contas das redes: uma caixa por rede com a lista de contas (Desconectar cada uma), **+ Adicionar outra conta**, endereço de retorno para colar no app da rede, Client ID/secret e opções (YouTube: privacidade; Instagram: Login do Instagram ou do Facebook; TikTok: rascunho ou direto). No Instagram, quadro **"Jeito mais fácil: token do painel da Meta"** (token + número da conta opcional). IA (chave da Anthropic). Automático (webhook, token de segurança, URL pública).

**7.6 Limpeza & Versões 3D `/painel#/limpeza`:** coluna de vídeos (exportados + biblioteca) com caixas de seleção, Selecionar todos e área de **enviar/arrastar vários** (de 10 em 10, já marcados). Abas:
- **Limpar metadados:** relatório agrupado por risco (Localização GPS e faixas escondidas = alto; Aparelho, Data, Autor = médio; Programa = baixo), ignorando campos técnicos neutros. Limpeza sem recodificar: só `0:v:0` + `0:a:0?`, `-c copy`, `-map_metadata -1`, `-map_chapters -1`, `creation_time` e `handler_name` vazios, `+bitexact`, `+faststart`; depois `exiftool -all=`; confere o resultado ("16 → 0"). Em massa: relatório por arquivo (erro em português, os outros continuam) + **Baixar tudo (.zip)**.
- **Versões 3D:** quantidade 1–5; Automático (V1 Câmera na mão · Vivo, V2 Aproximação lenta · Quente, V3 Cartão 3D · Cinema espelhado, V4, V5) ou Manual. Movimento via filtro `perspective` (cantos com precisão de subpixel): **Câmera na mão** (balanço em duas frequências + leve giro), **Aproximação lenta** (1,00 → 1,14 com desaceleração), **Cartão 3D** (placa 80% girando em perspectiva, sombra desfocada, fundo = o próprio vídeo desfocado e escurecido). Cores: Natural, Vivo, Quente, Frio, Cinema, Claro, Preto e branco. Reenquadrar (zoom e posição), velocidade 0,8–1,25× (com `atempo`), espelhar, cortar início/fim, **gancho de texto** (PNG desenhado no navegador em Bricolage 800 com fundo escuro arredondado, sobreposto nos 3,5 s iniciais). Acabamento: brilho suave (glow em RGB, modo tela), vinheta, grão, nitidez, flash de entrada. Qualidade Rápida (`veryfast`/CRF 20) ou Máxima (`slow`/CRF 17). **Prévia ao vivo em CSS** imitando tudo. Também em massa (mesmas opções para vários vídeos). Saídas sem metadados, na aba Postar.
- Rodapé honesto: usar em vídeos próprios ou autorizados; nada de truques invisíveis contra detecção de direitos autorais.

**7.7 Baixar do Instagram `/painel#/instagram`:** só perfis **conectados** (API oficial). Chips de conta, grade 4:5 com capa, tipo (Reel/Foto/Carrossel · n), curtidas e data; clicar marca. Selecionar todos, Carregar mais (24 por página), **Baixar o perfil inteiro** (até 500). Busca o link de cada post na hora (expiram); carrossel baixa cada item; post sem link (música protegida) falha sozinho com aviso e link. Nomes `perfil-AAAA-MM-DD-id(-n).mp4|jpg` na biblioteca.

**7.8 Pasta em lote `/painel#/pasta`:** abre uma pasta do computador (navegador de pastas restrito à área do usuário, sem copiar) ou envia uma pasta pelo navegador. Grade com miniaturas e seleção, três ações: **Limpar metadados**, **Editar todos iguais** (opções das Versões 3D + prévia + teste em um vídeo) e **Editar um e repetir** (o vídeo modelo vira um projeto no editor; `shared/padrao.js` adapta o projeto a cada vídeo: âncoras de começo/fim, música em loop, pausas detectadas por vídeo, legendas do modelo de fora, fundo desfocado quando o formato é outro). Saída numa subpasta ou em Vídeos prontos. Tarefa única, retomável vídeo a vídeo, com relatório. Rotas `/api/pasta/*` só respondem em localhost.

## 8. Publicação
- **Direto:** contas escolhidas publicam **em paralelo** (`Promise.allSettled`), resultado por conta (`resultados[contaId] = { ok, rede, nome, link | erro }`), resumo "X de Y contas publicadas", nova tentativa **só nas que falharam** (até 3, depois de 5 e 10 min). Agendador confere a cada 20 s.
- **YouTube:** upload resumível, privacidade escolhida. **Instagram:** container REELS + upload resumível + espera `FINISHED` + `media_publish` + permalink. **TikTok:** rascunho (inbox) ou direto, envio em pedaços de 5–64 MB (o último leva o resto).
- **Logins:** OAuth com `state` contra CSRF e janela que pede para escolher outra conta (Google `select_account`, Instagram `force_reauth`, Facebook `rerequest`, TikTok `disable_auto_auth`); Login do Facebook salva todas as contas Instagram das Páginas. Token colado: `IG…` (graph.instagram.com) ou `EAA…` (graph.facebook.com; acha a conta pelo número, Páginas ou portfólio, sem pedir `username` do usuário). Tokens renovados antes de vencer (Instagram 7 dias antes).
- **Manual assistido:** na hora, notificação + vídeo + legenda copiada + página da rede aberta. **Automático:** webhook n8n/Make (multipart com vídeo, `X-Editor-Token`), fluxo pronto em `automacoes/`.

## 9. Endereço público fixo
`npm run tunel` (ngrok com domínio grátis fixo ou Cloudflare Tunnel nomeado, configurado no `.env`: `TUNEL`, `TUNEL_URL`, `TUNEL_NOME`). Grava a URL pública nas configurações e mostra os endereços de retorno de cada rede.

## 10. Segurança e qualidade
- Só `127.0.0.1`; `Origin` checado; `path.basename` em todo nome de arquivo; limites de tamanho/quantidade; regex nos ids; erros do FFmpeg traduzidos ("Arquivo corrompido ou que não é um vídeo válido").
- Testes cobrindo modelo, operações, servidor, banco (migração + fila retomada), limpeza (GPS/iPhone somem, versões diferentes entre si, massa), APIs via simulador (OAuth das 3 redes, multi-conta em paralelo, falha parcial, Claude, Whisper, Instagram, token colado) e navegador. Tudo passa antes de entregar.

## 11. Comandos
`npm install` · `npm run tudo` (na pasta open-studio) · `npm start` (só o editor) · `npm test` · `npm run test:navegador` · `npm run tunel` · marketing: `npm run capturar-plataforma` e `npm run plataforma`.

## 12. Como responder e entregar
- Código completo e modular, sem comentários; explique na resposta onde criar cada arquivo, os comandos, como testar e os erros comuns, passo a passo para iniciante.
- Priorize MVP que escala, automação e baixo custo; aponte melhorias e monetização (assinatura por número de contas, pacotes de versões 3D, renderização na nuvem, afiliados).
- Próximos passos do roadmap: app instalável (Electron com FFmpeg embutido), um servidor só para Editor PRO e Open Studio, legendas locais com whisper.cpp, modelo mais barato do Claude para legendas; no SaaS: Supabase (login + Postgres + arquivos), Next.js + Tailwind tela por tela, BullMQ + Redis num VPS, Sentry.
