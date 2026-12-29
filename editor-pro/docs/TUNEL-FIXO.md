# Endereço público FIXO (túnel) — configure uma vez só

**Para que serve:** o login do Instagram, do YouTube e do TikTok precisa voltar para um endereço **https** público.
O túnel rápido (`cloudflared tunnel --url …`) dá um endereço **novo toda vez** (ex.: `promotions-browse-….trycloudflare.com`),
e aí era preciso trocar o endereço de retorno nos painéis das redes. Com o túnel fixo, o endereço é sempre o mesmo.

> 💡 Se você conecta o Instagram **colando o token** (Configurações → Instagram → "Conectar com token"), não precisa de túnel.

---

## Opção A — ngrok (grátis, mais fácil) ✅ recomendado

1. Crie uma conta grátis em **ngrok.com** e entre no painel.
2. Instale o ngrok no Chromebook (Linux):
   ```bash
   curl -sSL https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null
   echo "deb https://ngrok-agent.s3.amazonaws.com bookworm main" | sudo tee /etc/apt/sources.list.d/ngrok.list
   sudo apt update && sudo apt install -y ngrok
   ```
3. No painel do ngrok, copie o **Authtoken** (menu *Your Authtoken*) e rode (cole o seu no lugar de `SEU_TOKEN`):
   ```bash
   ngrok config add-authtoken SEU_TOKEN
   ```
4. No painel do ngrok, vá em **Domains** → **+ New Domain**: ele dá **um domínio fixo grátis** (ex.: `meu-editor.ngrok-free.app`).
5. Na pasta `editor-pro`, crie (ou edite) o arquivo **`.env`** e coloque:
   ```
   TUNEL=ngrok
   TUNEL_URL=meu-editor.ngrok-free.app
   ```
6. Com o editor ligado (`npm run tudo`), abra **outro terminal** e rode:
   ```bash
   cd ~/open-studio/editor-pro && npm run tunel
   ```
7. O terminal mostra os **endereços de retorno**. Cole **uma vez** nos painéis da Meta / Google / TikTok. Pronto: nunca mais muda.

## Opção B — Cloudflare Tunnel nomeado (precisa de um domínio seu na Cloudflare)

1. `cloudflared tunnel login` (abre o navegador; escolha o seu domínio)
2. `cloudflared tunnel create editor-pro`
3. `cloudflared tunnel route dns editor-pro editor.seudominio.com`
4. No `.env` do `editor-pro`:
   ```
   TUNEL=cloudflare
   TUNEL_NOME=editor-pro
   TUNEL_URL=editor.seudominio.com
   ```
5. `npm run tunel`

## Erros comuns
- **"Não achei o programa ngrok/cloudflared"**: faltou o passo de instalação.
- **ngrok "ERR_NGROK_4018" (authentication failed)**: faltou o passo 3 (authtoken).
- **A rede diz "URL de redirecionamento inválida"**: o endereço colado no painel tem que ser **igual** ao que o `npm run tunel` mostra (com `https://` e sem barra no fim).
- **Segurança:** o túnel deixa o editor acessível pela internet **só enquanto ele estiver ligado**. Desligue (Ctrl + C) quando não estiver usando o login das redes ou o n8n.
