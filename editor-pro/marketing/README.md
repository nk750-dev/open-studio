# 🎥 Vídeo de marketing do Editor PRO

Comercial vertical (1080×1920, 32,5 s) para Reels, TikTok e Shorts, feito com **Remotion** (React → vídeo).
Tudo é original: as telas são **gravações reais do editor** e a trilha é **sintetizada por código** (sem direitos de terceiros).

## Roteiro
| Tempo | Cena | Texto |
|---|---|---|
| 0 – 4,3 s | Gancho | "Gravou em 1 minuto. Vai editar por ~~1 hora?~~" |
| 4,3 s | Revelação (a batida entra) | Editor PRO — "O editor que faz o trabalho pesado por você." |
| 7,5 s | 01 | Arraste. Solte. Está montado. |
| 12,5 s | 02 | Transições e textos que prendem. |
| 17 s | 03 | Cor de cinema num clique. |
| 20,5 s | 04 | Legendas que acompanham a fala. |
| 24,5 s | 05 | Agende e poste em todas as redes. |
| 28 s | Final | Vídeo feito 100% no editor + "Do bruto ao post em minutos." |

## Como gerar de novo
```bash
cd marketing
npm install
python3 trilha.py public/trilha.wav   # trilha sonora original (precisa de numpy)
npm run demos                         # cenas de demonstração (aurora, luzes, pôr do sol)
node capturar.mjs                     # grava o editor sendo usado (precisa de Playwright)
npm run video                         # → saida/editor-pro-comercial.mp4
```
Para ajustar textos e tempos ao vivo: `npm run estudio` (abre o Remotion Studio no navegador).

> Licença do Remotion: grátis para pessoas físicas e empresas de até 3 pessoas. Veja remotion.dev/license.

## Comercial v2 — a plataforma inteira (vertical e horizontal)
Mostra a página inicial 3D, o Painel, postar em várias contas, a Limpeza em massa, as Versões 3D e o Baixar do Instagram,
com cada tela **inteira, rolando de cima a baixo**. Tudo gravado de verdade, com dados de demonstração (nada da sua conta é usado).
```bash
npm run capturar-plataforma   # grava as telas (public/cenas/p-*.mp4) e gera uma Versão 3D real
python3 trilha.py public/trilha-plataforma.wav 54.5   # trilha original (opcional: já vem pronta)
npm run plataforma            # saida/plataforma-vertical.mp4 (Reels/TikTok/Shorts) e saida/plataforma-horizontal.mp4 (YouTube)
```
Se o Remotion não conseguir baixar o navegador, aponte um Chrome headless: `REMOTION_BROWSER=/caminho/do/chrome-headless-shell npm run plataforma`.

## Reel de 20 s: "Olha o que eu fiz com o Claude"
```bash
npm run capturar-reel
python3 trilha-reel.py public/trilha-reel.wav
npm run reel
```
Sai em `saida/reel-claude.mp4` (1080×1920). Os cortes seguem a batida de 120 BPM (1 batida = 15 quadros) e o último quadro é igual ao primeiro, para rodar em loop. Textos e cortes ficam em `src/reel.jsx`, nas listas `LEGENDAS` e `CORTES`.

## Padrão do projeto: a Fábrica (3D)
O formato oficial dos vídeos de divulgação. Mundo 3D contínuo, conduzido pelo Clac, a claquete. Regras, peças e passo a passo em [`ESTILO.md`](ESTILO.md). Saída em `saida/fabrica.mp4` (cerca de 20 s, 1080×1920).
