# 📤 Postar no automático: Editor PRO + n8n

O fluxo pronto está em **`automacoes/n8n-editor-pro.json`**. Ele foi **testado no n8n 1.123**:
importou, ativou e publicou de ponta a ponta contra um simulador das APIs (Instagram e TikTok),
com o vídeo inteiro chegando (bytes conferidos) e a senha errada sendo recusada.

```
Editor PRO ──(vídeo + legenda + token)──▶ Webhook do n8n ──▶ ⚙️ Configurações (confere o token)
                                                              ├─▶ YouTube: envia vídeo (privado por padrão)
                                                              ├─▶ Instagram: cria → envia → espera processar → publica
                                                              └─▶ TikTok: inicia → envia (vai para os RASCUNHOS por padrão)
```

> **Por que n8n?** As redes exigem login da sua conta (OAuth) e aprovação de app. O n8n guarda esses acessos
> com segurança e você não precisa programar. Ele é grátis para rodar no seu computador.

---

## Parte 1 — Instalar e importar (10 min)

1. Instale o n8n: `npx n8n` (ou use o n8n Cloud). Abra <http://localhost:5678>.
2. Menu **⋯ → Import from File** → escolha `automacoes/n8n-editor-pro.json`.
3. Abra o nó **⚙️ Configurações** e troque:
   - `token`: invente uma senha longa (ex.: `fimdetarde-2026-x7k9`). **A mesma vai no Editor PRO.**
   - os dados do Instagram e do TikTok (Parte 2). Deixe como está a rede que você não usar.
4. Abra o nó **YouTube: envia vídeo** → *Credential* → **Create New** → entre com sua conta Google.
5. Clique em **Active** (canto de cima) para ligar o fluxo.
6. Abra o nó **Recebe do Editor PRO** e copie a **Production URL**.
7. No Editor PRO: **⚙️ Configurações → Publicação automática**: cole a URL e o mesmo token → **Testar conexão**.
   Deve aparecer *"Conexão funcionando!"*.

> O editor roda no seu computador e o n8n também? Use `http://localhost:5678/webhook/editor-pro`.
> O n8n está na nuvem? Deixe ligado **"Enviar o arquivo do vídeo junto"** (o vídeo vai dentro do pedido; não precisa de link público).

## Parte 2 — Pegar os acessos de cada rede

### YouTube
Só o passo 4 acima. O fluxo envia como **privado** (`yt_privacidade: 'private'`). Mude para `'public'` quando quiser.

### Instagram (Reels)
Precisa de **conta Profissional** (Criador ou Empresa) ligada a uma **Página do Facebook**.
1. <https://developers.facebook.com> → *Meus apps* → **Criar app** → tipo *Empresa*.
2. Adicione o produto **Instagram** (API com login do Facebook).
3. No **Graph API Explorer**, gere um token com as permissões `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`.
4. Troque por um **token de longa duração** (60 dias) no *Access Token Debugger* → *Extend Access Token*.
5. Descubra o ID da conta: no Explorer, `GET me/accounts` → pegue o ID da página → `GET {id-da-página}?fields=instagram_business_account`.
6. Cole `ig_user_id` e `ig_token` no nó ⚙️ Configurações.

### TikTok
1. <https://developers.tiktok.com> → **Manage apps** → crie um app e adicione **Content Posting API** e **Login Kit**.
2. Faça o login OAuth com sua conta para obter o `access_token` (escopo `video.upload`).
3. Cole em `tiktok_token`. Com `tiktok_modo: 'rascunho'`, o vídeo chega na **caixa de entrada do app TikTok**:
   você abre, revisa e publica. O modo `'direto'` exige o escopo `video.publish` e, até o TikTok aprovar seu app,
   só publica como **"Só eu"** (`SELF_ONLY`).
4. Limite: vídeos de até ~64 MB por envio (um Reels de 60 s em 1080p "Equilibrado" costuma ficar abaixo disso).

---

## Parte 3 — Primeiro teste numa página REAL (sem risco)

Faça o primeiro teste com o post **escondido**, para conferir tudo sem ninguém ver:

1. Deixe `yt_privacidade: 'private'` e `tiktok_modo: 'rascunho'`.
2. No Instagram, use de preferência uma **conta de teste** (o Reels é publicado de verdade).
3. No Editor PRO, exporte um vídeo curto (5–10 s) → **Postar → Publicar** → marque só **YouTube** e **TikTok**
   → **Automático** → **Agora** → **Confirmar publicação**.
4. Na aba **Postar** o post deve ficar **Publicado · "Entregue ao automatizador"**.
5. No n8n, menu **Executions**: a execução deve estar verde. Clique para ver cada etapa.
6. Confira: YouTube Studio → *Conteúdo* (vídeo **Privado**) e app TikTok → *Caixa de entrada* (rascunho).
7. Deu certo? Aí sim, mude a privacidade e repita com o Instagram.

## Erros comuns

| No n8n | O que significa | Como resolver |
|---|---|---|
| `Token de segurança não confere` (401) | Senha diferente no editor e no n8n | Cole o mesmo `token` nos dois lugares |
| Instagram `(#10) Application does not have permission` | Falta `instagram_content_publish` | Gere o token de novo com essa permissão |
| Instagram `Invalid OAuth access token` | Token expirou (60 dias) | Gere um novo token de longa duração |
| `O Instagram não aceitou o vídeo (status ERROR)` | Formato fora do padrão | Exporte em 9:16, entre 3 s e 15 min |
| TikTok `scope_not_authorized` | Faltou o escopo `video.upload` | Refaça o login OAuth marcando o escopo |
| TikTok `spam_risk_too_many_pending_share` | Muitos rascunhos pendentes | Publique ou apague rascunhos no app |
| YouTube `quotaExceeded` | Limite diário da API Google (~6 envios/dia no padrão) | Espere o dia seguinte ou peça mais cota no Google Cloud |

> **Kwai e Facebook Reels**: sem automação no fluxo pronto — o editor recusa o modo automático para eles e oferece o assistido.
