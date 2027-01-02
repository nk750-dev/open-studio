# Padrão dos vídeos do projeto: a Fábrica

Todo vídeo de divulgação segue este formato:

- **Um mundo 3D só**, sem corte seco. A câmera despenca de uma estação para a outra.
- **Clac**, a claquete laranja, conduz tudo. A boca dele abre com o volume da narração.
- **Legenda falada** no topo: uma palavra por vez, a principal num bloco laranja.
- Fundo `#0b0d12`, laranja `#ff4a1c`, creme `#f4efe6`, amarelo `#ffc53d` para aviso e verde `#16b795` para "deu certo".
- 30 quadros por segundo, música a 120 BPM: **15 quadros = 1 batida**. Mudança de estação cai na batida.
- O último quadro emenda no primeiro, para rodar em loop.
- As telas e os vídeos que aparecem são saídas reais do app (`npm run capturar-reel`).

## Onde mexer
| Quero mudar | Arquivo |
|---|---|
| As palavras e o tempo de cada uma | `FRASES` em `src/fabrica.jsx` |
| Quando a câmera cai | `QUEDAS` em `src/fabrica.jsx` |
| Por onde o Clac anda e pula | `PASSOS` em `src/fabrica.jsx` |
| Os objetos de cada estação | função `montar` em `src/fabrica.jsx` |
| Peças prontas (esteira, cartão, placa, letra 3D) | `src/mundo/kit.js` |
| O personagem | `src/mundo/claquete.js` |
| A narração (texto e quadro de entrada) | `FALAS` em `narrar-fabrica.py` |
| Música e efeitos | `trilha-fabrica.py` |

## Passo a passo
```bash
npm install
npm run capturar-reel
ffmpeg -ss 3 -i public/reel/editor.mp4 -t 5.4 -vf "fps=10,scale=1280:-2" -q:v 3 public/reel/tela-%02d.jpg
python3 narrar-fabrica.py public/voz
python3 trilha-fabrica.py public/trilha-fabrica.wav public/voz
npm run fabrica:prova
npm run fabrica
```
`fabrica:prova` gera 1 a cada 10 quadros em segundos, para revisar antes do vídeo final (`saida/fabrica.mp4`).

Precisa de `pip install numpy edge-tts`. A narração usa uma voz neural gratuita da Microsoft, então o texto das falas passa pela internet. O programa mostra o quadro de cada palavra: copie esses números para `FRASES` e a legenda fica sincronizada. Para usar a sua voz, grave cada fala em `public/voz/0.wav`, `1.wav`… (44100 Hz, mono, 16 bits) e rode só a trilha. Para trocar a fonte 3D: `python3 fonte3d.py sua-fonte.woff2 src/mundo/fonte3d.json` (precisa de `fonttools` e `brotli`).
