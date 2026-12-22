# Ilhas Perdidas — motor v2 "cinema" (vertical 15 s)

Feito a partir do vídeo de referência: cortes rápidos, rostos expressivos, fundo desfocado e falas dubladas. Tudo grátis, rodando no seu computador.

- **Elenco fixo:**
  - Kiko: cabelo verde-água espetado e moletom amarelo com raio.
  - Mel: cabelo castanho com pontas rosa, fone de gatinho e moletom lilás com estrela.
  - O Encapuzado: manto escuro e olhos ciano que brilham.
- **Visual:** blocos arredondados, olhos estilo anime, profundidade de campo e brilho (bloom).
- **Som:**
  - vozes com o Kokoro (`voz.py`), mudança de tom por personagem e boca sincronizada pelo volume;
  - música e efeitos do `../mundo-blokito/audio.py`.

## Fluxo

```bash
npm install                               # three + playwright
node gravar2.cjs info 1                   # exporta falas e sons -> saida/ep01.json
python3 voz.py saida/ep01.json            # vozes + legenda .srt + envelope da boca
python3 mix2.py saida/ep01.json           # trilha + efeitos + vozes
node gravar2.cjs folha 1                  # 2 quadros por plano, para revisar
node gravar2.cjs video 1                  # 450 quadros -> saida/ep01_video.mp4 (1080x1920)
```

Depois, junte vídeo e áudio com o FFmpeg (loudnorm -14) e envie vídeo e `.srt` ao Open Studio. Lá, faça a edição vertical com a legenda "Em alta".

## Regras para não errar o plano

1. **Direção do personagem:** o modelo olha para +z. Use `rot = Math.PI/2` para olhar para +x.
2. **Quadro vertical é estreito:** para 2 personagens lado a lado, a câmera precisa ficar a uns 11 de distância (fov 34–38).
3. **Escuro:** sem luz própria, pilar e manto somem no escuro; use uma `PointLight` colorida perto.
