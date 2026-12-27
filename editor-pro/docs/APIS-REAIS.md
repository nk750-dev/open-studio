# 🔌 APIs reais: postar direto, IA e legendas

O Editor PRO conversa direto com as APIs oficiais, sem intermediário:

| Recurso | API | Custo |
|---|---|---|
| Postar no YouTube Shorts | YouTube Data API v3 (Google Cloud) | Grátis (cota de ~6 envios/dia no padrão) |
| Postar no Instagram Reels | Instagram Graph API (Meta) | Grátis |
| Postar no TikTok | Content Posting API (TikTok for Developers) | Grátis |
| Legenda do post com IA | Claude (Anthropic) | Pago por uso, centavos por post |
| Legendas automáticas do vídeo | Whisper (Groq) | Plano grátis |

Tudo é configurado no editor em **⚙️ Configurações**. Chaves e tokens ficam só no seu computador
(`storage/`, com permissão só do seu usuário) e nunca aparecem no navegador.

> **Primeiro teste sem risco:** o YouTube vem configurado como **Privado** e o TikTok como **Rascunho**.
> No Instagram, use uma conta de teste (o Reels é publicado de verdade).

---

## O "endereço de retorno" (leia antes)
Cada rede pede o endereço para onde ela te devolve depois do login. O editor mostra esse endereço
em Configurações, em cada rede (algo como `http://localhost:3001/api/contas/youtube/retorno`).
**Copie exatamente esse endereço** para o app da rede.

- **YouTube** aceita `http://localhost`.
- **Instagram e TikTok exigem HTTPS.** Use um túnel grátis:
  1. Instale o cloudflared (Chromebook/Linux): `curl -L -o cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb && sudo dpkg -i cloudflared.deb`
  2. Rode `cloudflared tunnel --url http://localhost:3001` e copie o endereço `https://….trycloudflare.com`.
  3. No editor: Configurações → Publicação automática → **URL pública** = esse endereço → Salvar.
  4. Os endereços de retorno passam a ser `https://…/api/contas/instagram/retorno` e `…/tiktok/retorno`. Use esses.
  5. Atenção: no modo grátis o endereço muda a cada vez que você abre o túnel; aí é preciso atualizar no app da rede.

---

## 1. YouTube (Google Cloud) — ~10 minutos
1. Acesse <https://console.cloud.google.com> e crie um projeto (ex.: "Editor PRO").
2. **APIs e serviços → Biblioteca** → procure **YouTube Data API v3** → **Ativar**.
3. **Tela de consentimento OAuth** → tipo **Externo** → preencha nome e e-mail →
   em **Usuários de teste**, adicione o seu Gmail (o do canal).
4. **Credenciais → Criar credenciais → ID do cliente OAuth** → tipo **Aplicativo da Web** →
   em **URIs de redirecionamento autorizados**, cole o endereço de retorno do YouTube.
5. Copie o **ID do cliente** e a **Chave secreta** → cole no editor → **Conectar conta** → autorize.

## 2. Instagram — ~20 minutos
O editor usa o **Login do Instagram** (padrão, não precisa de Página do Facebook).
O Instagram exige endereço **https**: faça antes o túnel da seção "endereço de retorno" (vale também para o TikTok).

**No celular (2 min):** Instagram → Configurações → **Tipo de conta e ferramentas** → **Mudar para conta profissional** (Criador ou Empresa).

**No computador:**
1. Entre em <https://developers.facebook.com> com o seu Facebook → **Meus apps → Criar app**.
2. Caso de uso: **Gerenciar mensagens e conteúdo no Instagram** (pode aparecer em inglês: *Manage messaging & content on Instagram*). Dê um nome e crie.
3. No painel do app: **Casos de uso → Personalizar → Configuração da API com login do Instagram**.
4. Em **Funções do app → Funções** (ou *Testadores do Instagram*), adicione o **@ do seu Instagram** como testador.
   No Instagram (app ou site): **Configurações → Apps e sites → Convites de testador → Aceitar**.
5. Na configuração da API com login do Instagram: em **Configurar login empresarial do Instagram**,
   cole o endereço de retorno https (mostrado no editor) em **URIs de redirecionamento OAuth**.
6. Copie o **ID do app do Instagram** e a **Chave secreta do app do Instagram** (atenção: são os *do Instagram*, não os do Facebook).
7. No editor: Configurações → Instagram → Tipo de login **Login do Instagram** → cole ID e chave → **Conectar conta** → autorize.

O app fica em **modo de desenvolvimento**, que já funciona para a sua conta (testador), sem precisar de análise da Meta.
O acesso dura 60 dias e o editor renova sozinho quando você posta.

> Alternativa: **Login do Facebook** (conta Profissional ligada a uma Página). Escolha esse tipo no editor e use
> um app com o produto *Login do Facebook* e as permissões `instagram_basic`, `instagram_content_publish`, `pages_show_list`.

## 3. TikTok — ~20 minutos (+ análise do TikTok)
1. Acesse <https://developers.tiktok.com> → **Manage apps → Connect an app**.
2. Adicione os produtos **Login Kit** e **Content Posting API**.
3. Em **Login Kit**, coloque o endereço de retorno **https** (veja o túnel acima).
4. Escopos: `user.info.basic`, `video.upload` e, para postar direto, `video.publish`.
5. Copie **Client key** e **Client secret** → cole no editor → **Conectar conta**.
- **Rascunho** (padrão): o vídeo chega na caixa de entrada do app TikTok; você abre e publica. Funciona já no modo de teste.
- **Publicar direto**: até o TikTok aprovar o seu app (auditoria), sai só como **"Somente eu"**.

## 4. IA de conteúdo (Claude)
1. Crie a conta em <https://console.anthropic.com> → **API Keys → Create Key**.
2. Cole a chave (`sk-ant-…`) em Configurações → IA de conteúdo.
3. Na janela **Publicar**, escreva do que é o vídeo e clique em **✨ Escrever com IA**.
   Ele lê os textos do vídeo e a sua descrição e preenche título, legenda e hashtags. Revise antes de publicar.

Modelo usado: **Claude Opus 5.6** (o melhor da Anthropic para texto). Se ele recusar um pedido por engano,
outro modelo tenta na mesma chamada. A Anthropic guarda os dados por 30 dias para esse modelo.

> Programador? No seu computador também funciona o login `ant auth login` (sem colar chave).

## 5. Legendas automáticas (Whisper via Groq)
1. Crie a chave grátis em <https://console.groq.com> → **API Keys**.
2. Cole em Configurações → Legendas automáticas.
3. Na aba **Legendas**, escolha o clipe e clique em **Gerar legendas**.

---

## Várias contas ao mesmo tempo
Você pode conectar **quantas contas quiser em cada rede** (ex.: 3 Instagrams, 2 TikToks, 2 canais do YouTube) usando o mesmo app de desenvolvedor:
1. Conecte a primeira conta normalmente.
2. **Saia dessa conta no site da rede** (ou abra o editor numa janela anônima) e clique em **+ Adicionar outra conta**.
3. Repita para cada conta. Em modo de teste, cada conta precisa ser testadora do app (Instagram: aceitar o convite; Google: estar em Usuários de teste; TikTok: estar em *Sandbox* ou na lista de usuários do app).

Na janela **Publicar → Direto**, marque as contas que vão receber o vídeo. Todas publicam **ao mesmo tempo**;
a fila mostra o resultado e o link de cada conta, e se uma falhar o editor tenta de novo **só nela**.

## Como postar direto
Exporte o vídeo → aba **Postar** → **Publicar** → marque as redes → **Direto (suas contas)** → Agora ou Agendar.
Na fila, cada rede mostra o resultado e o link do post. Se uma rede falhar, o editor tenta de novo **só nela**
(até 3 vezes), sem repostar nas outras.

## Erros comuns
| Mensagem | Causa | Solução |
|---|---|---|
| `redirect_uri_mismatch` (Google) | Endereço de retorno diferente | Copie exatamente o endereço mostrado no editor para o app |
| `Access blocked: app has not completed verification` | Seu Gmail não está em Usuários de teste | Adicione na tela de consentimento OAuth |
| `quotaExceeded` (YouTube) | Cota diária da API | Espere o dia seguinte ou peça mais cota no Google Cloud |
| `Invalid redirect_uri` (Instagram) | Endereço diferente ou sem https | Use o túnel e copie o endereço exato do editor |
| `Insufficient developer role` | Seu @ não aceitou o convite de testador | Aceite em Instagram → Apps e sites → Convites de testador |
| `Não achei uma conta Instagram Profissional` | (Login do Facebook) Instagram sem Página | Use o Login do Instagram ou ligue a uma Página |
| `(#10) Application does not have permission` | Permissão não autorizada | Reconecte e marque todas as permissões |
| TikTok `redirect_uri` inválido | Endereço sem HTTPS | Use o túnel (cloudflared) e a URL pública |
| TikTok `spam_risk_too_many_pending_share` | Muitos rascunhos parados | Publique ou apague rascunhos no app |
| `A chave da Anthropic foi recusada` | Chave errada ou revogada | Gere outra em console.anthropic.com |

## Para quando virar SaaS
Hoje cada pessoa usa o próprio app de desenvolvedor. No SaaS, **você** terá um app por rede (aprovado pelas
plataformas: verificação do Google, App Review da Meta e auditoria do TikTok), e os clientes só clicam em
"Conectar conta". O código já está separado para isso: `backend/servicos/contas.js` (login) e `redes.js` (publicação).
