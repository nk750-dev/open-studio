# Voz neural humanizada (Microsoft Edge, grátis) passando pelo proxy da rede
import asyncio, os, sys, certifi
CA = '/root/.ccr/ca-bundle.crt'
if os.path.exists(CA): certifi.where = lambda: CA   # confia no certificado do proxy desta máquina
import edge_tts
async def falar(texto, voz, saida, rate='+0%', pitch='+0Hz', vtt=None):
    c = edge_tts.Communicate(texto, voz, rate=rate, pitch=pitch, proxy=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy'), boundary='WordBoundary')
    sub = edge_tts.SubMaker(); palavras = []
    with open(saida, 'wb') as f:
        async for ch in c.stream():
            if ch['type'] == 'audio': f.write(ch['data'])
            elif ch['type'] == 'WordBoundary': palavras.append({'w': ch['text'], 't0': ch['offset'] / 1e7, 't1': (ch['offset'] + ch['duration']) / 1e7})
    return palavras
if __name__ == '__main__':
    p = asyncio.run(falar(sys.argv[1], sys.argv[2], sys.argv[3], *(sys.argv[4:5] or [])))
    print(p[:5], len(p))
