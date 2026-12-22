# Mundo Blokito — motor de animação

Série animada em blocos 3D com os mesmos personagens em todos os episódios. Este motor faz a temporada inteira **sem IA de vídeo e sem gastar créditos**.

- **Personagens fixos:** Blokito, Luna e Vigia.
- **Formato:** 6 cenas × 10 s por episódio, as cenas ★ formam o Reels.

## Como funciona

```
semana1.js / semana2.js  →  roteiro + animação de cada cena (montar / animar)
        │
render.html + gravar.cjs →  Chromium desenha 30 quadros/s com three.js → raw/epNN.mp4
        │
audio.py                 →  trilha, efeitos e “vozinhas” sintetizados → raw/epNN.wav + .srt
        │
producao.mjs             →  usa o Open Studio pela API:
                            biblioteca → edição horizontal → cortes ★ → Reels 15 s → capa → agenda
```

## Arquivos

| Arquivo | O que faz |
|---|---|
| `motor.js` | Renderizador, personagens (rig com braços, pernas e rostos), adereços, efeitos e transição de blocos |
| `sets.js` | Cenários: vila, floresta, torre do relógio, escola, ônibus, poço, farol e outros |
| `comum.js` | Ajudantes: andar até um ponto, sombra viva, corvo, gatinhos, papéis desenhados, portal |
| `semana1.js`, `semana2.js` | Os 14 episódios, cena a cena: legenda, quem fala, sons, janela do Reels, animação e câmera |
| `ficha.html` | Ficha do elenco, para conferir se os personagens continuam iguais |
| `folha.cjs` | Folha de contato com 3 quadros por cena, para revisar rápido |
| `gravar.cjs` | Grava episódios inteiros em MP4 |
| `audio.py` | Música-tema, efeitos e vozes, tudo sintetizado (sem direitos autorais de terceiros) |
| `producao.mjs` | Edita, corta, monta, faz a capa e agenda no Open Studio |
| `esteira.sh` | Roda áudio e produção para cada episódio assim que o vídeo fica pronto |
| `posts.json` | Títulos, descrições e hashtags (público de 8 a 13 anos) e o segundo da capa |

## Passo a passo

1. Instale as dependências nesta pasta:
   ```bash
   npm install
   ```
2. Revise as cenas com uma folha de contato, que vai para `folha/`:
   ```bash
   node folha.cjs 1 2
   ```
3. Grave os episódios. Dá para abrir 3 terminais em paralelo:
   ```bash
   node gravar.cjs 1 4 7 10 13
   ```
4. Com o Open Studio rodando (`npm start` na raiz), rode `./esteira.sh`.

## Regras do canal (não mudar)

- **Personagens:** as cores e os acessórios estão fixos em `motor.js` → `personagem()`. Uma história nova muda o cenário e a ação, nunca o elenco.
- **Público de 8 a 13 anos:**
  - sustos leves e final feliz;
  - sem sangue nem violência;
  - sem logo ou asset oficial de nenhum jogo.
- **Cenas ★ (1, 4 e 6):** a ação fica no centro do quadro, porque o Reels corta as laterais.

## Como criar uma temporada nova

1. Copie `semana2.js` para `semana3.js`.
2. Troque as histórias (`legenda`, `animar`) e mantenha a fórmula:
   1. gancho;
   2. investigação;
   3. pista;
   4. susto;
   5. solução;
   6. revelação e gancho do próximo episódio.
3. Importe o arquivo novo em `render.html`.
4. Gere as folhas de contato e corrija os planos em que a câmera fica atrás dos personagens ou algo tapa a ação.

## Erros comuns

| Problema | Solução |
|---|---|
| Tela preta no Chromium | Faltam as opções `--use-angle=swiftshader --enable-unsafe-swiftshader` |
| `three` não encontrado | Rode `npm install` nesta pasta, porque o `render.html` usa `./node_modules/three` |
| `fetch failed UND_ERR_SOCKET` no `producao.mjs` | O script já tenta de novo; se continuar, confira se o Open Studio está rodando na porta 3000 |
| Personagem de costas no plano | O modelo olha para +z (rotação 0). Câmera em +z mais rotação π mostra as costas |
