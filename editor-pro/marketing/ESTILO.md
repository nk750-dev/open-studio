# Padrão dos vídeos do projeto: a Fábrica

Todo vídeo de divulgação segue este formato:

- **Um mundo 3D só**, sem corte seco. A câmera despenca de uma estação para a outra.
- **Clac**, a claquete laranja, conduz tudo. A boca dele abre com o volume da narração.
- **Legenda falada** no topo: uma palavra por vez, a principal num bloco laranja.
- Fundo `#0b0d12`, laranja `#ff4a1c`, creme `#f4efe6`, amarelo `#ffc53d` para aviso e verde `#16b795` para "deu certo".
- **A fala comanda o tempo.** A narração é uma conversa contínua, com pausa de no máximo 0,2 s, e cada ação acontece na palavra certa.
- **Nada fica parado.** A câmera gira, aproxima e respira o tempo todo. O Clac pula, olha, pisca, mexe a sobrancelha e a boca. Engrenagens, vídeos e poeira se movem no fundo.
- 30 quadros por segundo, música a 120 BPM, abaixando sozinha enquanto a voz fala.
- O último quadro emenda no primeiro, para rodar em loop.
- As telas e os vídeos que aparecem são saídas reais do app (`npm run capturar-reel`).

## Onde mexer
| Quero mudar | Arquivo |
|---|---|
| A fala e a legenda | `TOMADAS` em `narrar-fabrica.py` |
| Em que palavra cada ação acontece | `ANCORAS` em `ritmo-fabrica.py` |
| O movimento da câmera | `LENTE` em `src/fabrica.jsx` |
| Por onde o Clac anda e pula | `PASSOS` em `src/fabrica.jsx` |
| Os objetos de cada estação | função `montar` em `src/fabrica.jsx` |
| Peças prontas (esteira, cartão, placa, letra 3D) | `src/mundo/kit.js` |
| O personagem | `src/mundo/claquete.js` |
| Música e efeitos | `trilha-fabrica.py` |

## Passo a passo
```bash
npm install
npm run capturar-reel
ffmpeg -ss 3 -i public/reel/editor.mp4 -t 5.4 -vf "fps=10,scale=1280:-2" -q:v 3 public/reel/tela-%02d.jpg
python3 narrar-fabrica.py public/voz
python3 ritmo-fabrica.py
python3 trilha-fabrica.py public/trilha-fabrica.wav public/voz
npm run fabrica:prova
npm run fabrica
```
`fabrica:prova` gera 1 a cada 10 quadros em segundos, para revisar antes do vídeo final (`saida/fabrica.mp4`).

Precisa de `pip install numpy edge-tts`. A narração usa uma voz neural gratuita da Microsoft, então o texto das falas passa pela internet. No texto das falas: `|` troca a página da legenda, `#` passa para a próxima cena, `*` destaca a palavra e `quatro=4` fala "quatro" e mostra "4".
