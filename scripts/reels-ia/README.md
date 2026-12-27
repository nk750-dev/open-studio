# Reels IA & Renda Online — motor de motion graphics (Remotion)

Este motor gera Reels verticais 1080×1920 com cara de estúdio, de graça:
- tipografia animada com mola;
- cartões de vidro, números com brilho e emojis em alta (Twemoji);
- celular com chat digitando;
- cartões de mito × verdade;
- legenda palavra por palavra sincronizada com a voz;
- barra de progresso;
- fundo com luzes em movimento e grão de filme.

## Peças

| Arquivo | Função |
|---|---|
| `roteiros.json` | Roteiros da semana. Cada cena tem: tipo, texto da tela e fala |
| `narrar.py` | Voz neural humanizada (Microsoft, via `edge-tts`), tempos de cada palavra, trilha lo-fi própria e efeitos → `public/dN/audio.wav` e `props/dN.json` |
| `src/Reel.tsx` | O visual. Cenas disponíveis: `gancho`, `item`, `frase`, `comparar`, `passos`, `chat`, `mito`, `cta` |
| `render.mjs` | Remotion (intermediário ProRes 4444) → FFmpeg final: H.264 High, CRF 14, preset slower, AAC 320k, -14 LUFS |
| `publicar.py` | Importa no Open Studio **sem recodificar** (Agendador → Importar vídeo pronto), cria a capa e agenda às 19h |

## Rodar

```bash
npm install && pip install edge-tts
python3 narrar.py 1 2 3 4 5 6 7
node render.mjs quadros 1     # prévia: 1 quadro por cena
node render.mjs video 1 2 3   # vídeos finais em saida/
python3 publicar.py 1 2 3     # Open Studio precisa estar rodando
```

Fora desta nuvem, deixe `REMOTION_BROWSER` vazio para o Remotion baixar o próprio navegador.

## Licenças

- **Remotion:** grátis para pessoa física e empresas de até 3 pessoas. Acima disso, exige licença da empresa.
- **Montserrat:** fonte OFL.
- **Twemoji:** CC-BY 4.0 (© Twitter).
- **Voz:** serviço de leitura do Microsoft Edge, via `edge-tts`. É grátis, mas não oficial; se um dia parar, troque `VOZ` no `narrar.py` ou use a ElevenLabs do Open Studio.
