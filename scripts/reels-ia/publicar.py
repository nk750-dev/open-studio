# publicar.py — Leva os Reels prontos para o Open Studio: importa (sem recodificar), cria capa e agenda às 19h
import json, subprocess, urllib.request, os, sys
B = 'http://127.0.0.1:3000/api'
AQUI = os.path.dirname(os.path.abspath(__file__))
def req(m, u, d=None):
    r = urllib.request.Request(B + u, data=json.dumps(d).encode() if d is not None else None, method=m, headers={'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(r).read() or b'{}')
pg = next(p for p in req('GET', '/paginas') if p['nome'] == 'IA & Renda Online')
R = {r['dia']: r for r in json.load(open(os.path.join(AQUI, 'roteiros.json')))}
ja = {v['nome'] for v in req('GET', '/videos')}
for dia in map(int, sys.argv[1:]):
    r = R[dia]; nome = f"Dia {dia} — {r['titulo']}"
    if nome in ja: print('já importado', nome); continue
    arq = os.path.join(AQUI, 'saida', f'Reel dia {dia}.mp4')
    v = json.loads(subprocess.check_output(['curl', '-s', '-F', f'video=@{arq};type=video/mp4', '--form-string', f'nome={nome}', B + '/videos/importar']))
    if 'id' not in v: print('ERRO', dia, v); continue
    req('POST', f"/videos/{v['id']}/capa", {'segundo': 1.6, 'titulo': '', 'limpo': False})
    ag = req('POST', '/agendamentos', {'paginaId': pg['id'], 'videoId': v['id'], 'dataHora': f"{r['data']}T19:00:00-03:00", 'legenda': r['legenda'], 'hashtags': r['hashtags']})
    print('ok', dia, v['id'], ag.get('status'), ag.get('dataHora'))
