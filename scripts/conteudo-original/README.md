# Conteúdo original: narração, visuais e trilhas (sem gravar nada)

Os programas que criaram o caso **Abismo Cósmico** (`docs/caso-abismo-cosmico`).
Eles geram **vídeos brutos originais** (visual + voz + legenda .srt).
Depois você envia esses vídeos ao Open Studio, que edita, corta, cria as capas e agenda.

| Arquivo | O que faz |
|---|---|
| `narrar.py` | Lê um roteiro `.json`, gera a **voz de IA** (Kokoro, PT-BR, grátis, roda no seu PC), a legenda **.srt** cronometrada e a linha do tempo das cenas |
| `motor.html` | "Motor" de **cenas espaciais** desenhadas em código (planetas, pulsar, buraco negro, Voyager, galáxia...) e cenas de marketing (telas do app com cursor, holofote e balões) |
| `gravar.cjs` | Abre o motor no navegador (Playwright), grava quadro a quadro a 30 qps e junta com a narração → **MP4 1080×1920** |
| `trilha.py` / `trilha2.py` | Compõem **trilhas originais** (ambiente sombrio / eletrônica leve) |
| `guia.html` | O guia grátis. No navegador, use "Imprimir → Salvar como PDF" |

## Como usar (passo a passo)

1. **Instale uma vez**, no terminal do VS Code:
   ```bash
   pip install kokoro-onnx soundfile scipy
   npm install playwright
   ```
2. **Baixe a voz** (cerca de 350 MB, uma vez só). Crie a pasta `modelos/` ao lado do `narrar.py` e baixe para dentro dela:
   - `kokoro-v1.0.onnx`
   - `voices-v1.0.bin`

   Os dois estão em github.com/thewh1teagle/kokoro-onnx/releases (procure "model-files-v1.0").
3. **Escreva o roteiro** num `roteiros.json`. Use `docs/caso-abismo-cosmico/roteiros/roteiros.json` como modelo.
   - Cada bloco tem uma `cena` e `falas`.
   - Cada fala tem 2 textos: `[como falar, como escrever na legenda]`. Exemplo: `["mil novecentos e setenta e sete", "1977"]`.
4. **Gere voz + legenda:**
   ```bash
   python narrar.py roteiros.json brutos
   ```
5. **Grave os vídeos:**
   ```bash
   node gravar.cjs brutos
   ```
6. No Open Studio: **Em massa → Enviar vários**. Selecione cada `.mp4` **junto com o `.srt` de mesmo nome**, escolha um estilo e clique em **Começar produção**.

## Erros comuns

- **"No module named kokoro_onnx":** rode o `pip install` do passo 1.
- **Voz com pronúncia estranha em números ou siglas:** escreva por extenso no primeiro texto da fala (ex.: "agá dê" em vez de "HD").
- **Vídeo todo preto:** o nome da `cena` no roteiro não existe no `motor.html`. Use um dos nomes da lista `CENAS`.
- **"Tainted canvas":** rode o `gravar.cjs` deste diretório; ele já abre o Chromium com permissão para ler as imagens locais.
