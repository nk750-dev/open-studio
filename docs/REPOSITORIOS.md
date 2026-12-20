# Repositórios úteis para o Open Studio (GitHub, 20 mil+ estrelas)

Pesquisa feita em dezembro de 2026 com a busca do GitHub, mais de 240 repositórios analisados.
Aqui estão só os que **ajudam de verdade** uma operação de páginas dark: edição, voz, legenda, IA, automação e venda.

**Como ler a tabela:**
- ⭐ é o número de estrelas, que mede popularidade.
- **Licença** diz o que você pode fazer com o código.
- **Como ajuda** explica o uso prático dentro do seu fluxo.

> ⚠️ **Licenças, leia antes de vender.** MIT, Apache e BSD deixam você usar até num produto pago.
> GPL e AGPL obrigam a abrir o seu código se você **embutir** o projeto num app que distribui ou oferece online.
> Usar como **programa separado** (como o app já faz com FFmpeg e yt-dlp) não tem esse problema.

---

## 1. O que o Open Studio JÁ usa por baixo

| Repositório | ⭐ | Licença | Onde entra |
|---|---|---|---|
| FFmpeg/FFmpeg | 70 mil | LGPL/GPL | Todo corte, legenda, transição, look, grão e mixagem de áudio |
| yt-dlp/yt-dlp | 217 mil | Unlicense | Baixar e minerar vídeos (YouTube, TikTok, Twitch, Kick…) |
| openai/whisper (via Groq/OpenAI) | 115 mil | MIT | Transcrição palavra por palavra para as legendas |

## 2. Edição e cortes automáticos

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| harry0703/MoneyPrinterTurbo | 150 mil | MIT | Gera vídeo curto inteiro a partir de um tema (roteiro, voz, imagens). Boa fonte de ideias de pipeline |
| heygen-com/hyperframes | 111 mil | Apache-2.0 | Vídeos a partir de HTML/CSS. Dá para criar templates animados de título e intro |
| remotion-dev/remotion | 80 mil | Própria (paga para empresas) | Vídeo com React. Ótimo para templates, mas a licença é paga acima de 3 pessoas |
| mifi/lossless-cut | 47 mil | GPL-2.0 | Corta vídeos gigantes sem recomprimir (instantâneo). Use antes de mandar para o app |
| Pixelle-Video | 31 mil | Apache-2.0 | Motor de vídeo curto com IA (roteiro → cenas → vídeo) |
| zhouxiaoka/autoclip | 24,7 mil | MIT | Corte automático de vídeo longo com IA. Mesma ideia da página Cortes |
| pyvideotrans | 20 mil | GPL-3.0 | Traduz e dubla vídeos. Serve para repostar conteúdo em outro idioma |
| HandBrake / OBS / Shotcut | 25 / 81 / 16 mil | GPL | Converter, gravar tela e editar manualmente (programas prontos) |
| moviepy · auto-editor · PySceneDetect | 15 / 6,5 / 5,8 mil | MIT/Unlicense/BSD | Bibliotecas Python: editar por código, cortar silêncio, detectar troca de cena |

## 3. Transcrição e legendas

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| ggml-org/whisper.cpp | 56 mil | MIT | Whisper **local e grátis** no seu PC, sem pagar API |
| SYSTRAN/faster-whisper | 27,6 mil | MIT | Whisper 4x mais rápido. Bom se for rodar transcrição num servidor |
| m-bain/whisperX | 27 mil | BSD | Tempo exato de cada palavra, ótimo para legenda karaokê |
| chidiwilliams/buzz | 23,5 mil | MIT | Programa com tela para transcrever arquivos offline |

## 4. Voz (narração para páginas sem rosto)

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| RVC-Boss/GPT-SoVITS | 64,8 mil | MIT | Clona **a sua própria** voz com 1 minuto de áudio |
| voicebox | 63 mil | MIT | Estúdio de voz local |
| VoxCPM · CosyVoice · index-tts | 44 / 24,8 / 25,6 mil | Apache | Narração natural em vários idiomas |
| coqui-ai/TTS · bark · kokoro | 46 / 39 / 10,9 mil | MPL/MIT/Apache | Texto em fala. O kokoro é leve e roda até em CPU |

> 🔒 Use só a **sua** voz ou vozes com permissão. Clonar a voz de outra pessoa pode violar a lei e as regras das redes.

## 5. Áudio e música

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| deezer/spleeter · Ultimate Vocal Remover | 28,5 / 28 mil | MIT | Separa voz de música. Tira a música com direitos de um vídeo |
| facebookresearch/audiocraft | 24 mil | MIT (código) | Gera trilha sonora sem direitos autorais |
| goldfire/howler.js | 25 mil | MIT | Tocar sons no navegador (prévias do painel) |

## 6. Imagem e vídeo com IA

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| comfyanonymous/ComfyUI | 152 mil | GPL-3.0 | Gera imagens e vídeos por fluxos visuais (capas, B-roll) |
| Fooocus · InvokeAI · diffusers | 54 / 29 / 35 mil | GPL/Apache | Geração de imagem simples |
| xinntao/Real-ESRGAN · video2x | 38 / 23 mil | BSD/AGPL | Aumenta a resolução de vídeos antigos ou pequenos |
| danielgatis/rembg | 26 mil | MIT | Remove o fundo de imagens (thumbnail com você recortado) |
| Wan2.2 · Open-Sora · LTX-Video | 20 / 30 / 11,8 mil | Apache | Texto em vídeo. Precisa de placa de vídeo forte |

## 7. Animação e visual do site

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| animate.css · anime.js · motion | 83 / 76 / 37 mil | MIT | Animações de interface (o app usa CSS puro inspirado neles) |
| greensock/GSAP · lottie-web | 32 / 33 mil | Própria (grátis)/MIT | Animações profissionais e ícones animados |
| three.js · manim · motion-canvas | 122 / 98 / 21 mil | MIT | 3D, vídeos explicativos com matemática e animação por código |

## 8. Automação, bots e venda (seu funil TikTok → WhatsApp)

| Repositório | ⭐ | Licença | Como ajuda |
|---|---|---|---|
| n8n-io/n8n | 215 mil | Fair-code | Publicação automática (o app já manda webhook para ele) |
| Zie619/n8n-workflows / awesome-n8n-templates | 27 mil | — | Fluxos prontos para copiar |
| pedroslopez/whatsapp-web.js · WhiskeySockets/Baileys | 23 / 12 mil | Apache/MIT | Bot de WhatsApp para entregar o brinde e fazer a oferta |
| telegraf/telegraf | 9 mil | MIT | Bot de Telegram |
| chatwoot/chatwoot | 41,7 mil | MIT (core) | Multiatendimento e CRM simples |
| supabase/supabase | 116 mil | Apache-2.0 | Banco de dados online para leads (quando sair do JSON) |
| ollama/ollama | 191 mil | MIT | IA local grátis (títulos, ganchos) sem pagar API |
| browser-use · playwright · puppeteer | 124 / 103 / 96 mil | MIT/Apache | Automatizar o navegador (postar, coletar métricas) |
| sansan0/TrendRadar | 64,5 mil | GPL-3.0 | Radar de assuntos em alta para pautas |
| lovell/sharp | 33 mil | Apache-2.0 | Gerar e redimensionar thumbnails no Node |

## 9. Economizar tokens no Claude Code (testado nesta sessão)

| Repositório | ⭐ | Licença | Veredito |
|---|---|---|---|
| ccusage/ccusage | 20 mil | MIT | ✅ **Instale.** `npx ccusage@latest daily` mostra quanto cada dia gastou. Testado: funciona e não muda nada no Claude |
| rtk-ai/rtk | 90 mil | Apache-2.0 | ✅ **Vale a pena.** Resume a saída de comandos (`git status`, testes, `ls`) antes de o Claude ler. Medido aqui: `ls -la` −61%, `git status` −38%. Em saídas de testes longas o ganho anunciado é de até 90% |
| hesreallyhim/awesome-claude-code | 60 mil | — | ✅ Lista para consultar, não instala nada |
| mksglu/context-mode | 43 mil | Própria | 🟡 Útil em sessões longas, guarda saídas grandes fora do contexto. Precisa de Node 24.15+ |
| JuliusBrussee/caveman | 128 mil | Apache-2.0 | 🟡 Deixa as respostas curtíssimas. **Conflita com o que você pediu** (explicações detalhadas para iniciante). Use só se mudar de ideia |
| drona23/claude-token-efficient | 6,3 mil | MIT | 🟡 Um CLAUDE.md de 6 regras. Mesmo conflito do caveman na regra de respostas curtas |
| musistudio/claude-code-router | 38,6 mil | MIT | 🔴 Manda as tarefas para outros modelos (DeepSeek etc.) com chaves de API pagas à parte. A qualidade cai e o seu código vai para outros provedores. Só para quem sabe o que está fazendo |

**Por que respostas curtas economizam pouco:** medindo com o ccusage, **97% dos tokens são leitura de cache**, que é a parte barata.
O texto que o Claude escreve é menos de 1%. O que realmente pesa é o **tamanho do contexto**.
Por isso rtk e context-mode, que encolhem o que entra no contexto, rendem mais que encurtar as respostas.

## ❌ O que foi deixado de fora de propósito

- **Troca de rosto / deepfake** (Deep-Live-Cam, facefusion, faceswap etc.): risco de se passar por outra pessoa, violação das regras do TikTok/Instagram e banimento da página.
- **Listas de pirataria**: risco de vírus e de strike de direitos autorais.
- **Repositórios arquivados** (demucs, piper): não recebem mais correções.
