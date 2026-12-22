#!/bin/bash
# Processa cada episódio assim que o vídeo bruto fica pronto
cd "$(dirname "$0")"
unset HTTPS_PROXY https_proxy HTTP_PROXY http_proxy
for ep in 1 3 4 5 6 7 8 9 10 11 12 13 14; do
  f=raw/ep$(printf %02d $ep)
  while [ ! -f $f.mp4 ]; do sleep 20; done
  python3 audio.py $f.json
  node producao.mjs $ep || { echo "FALHOU ep $ep"; }
done
echo FIM
