"""Uso: python testar-uzapi.py [telefone com DDI e DDD]. Lê as credenciais do .env na raiz e nunca as exibe.
Sem telefone, só consulta a instância. Com telefone, envia uma mensagem de teste."""
import json, pathlib, re, sys, urllib.error, urllib.parse, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
texto = (pathlib.Path(__file__).resolve().parents[2] / '.env').read_text(encoding='utf-8-sig')
env = {m[1]: m[2].strip('"\'') for m in re.finditer(r'^\s*(\w+)[ \t]*=[ \t]*(.*?)[ \t]*$', texto, re.M)}
fone, token = env['phone_number_id'], env['token']
base = f'https://api.uzapi.com.br/v1/{urllib.parse.quote(fone)}'

def chamar(metodo, caminho, corpo=None):
    req = urllib.request.Request(base + caminho, method=metodo, data=json.dumps(corpo).encode() if corpo else None,
                                 headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json', 'User-Agent': 'teste-api'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: status, dados = r.status, r.read().decode()
    except urllib.error.HTTPError as e: status, dados = e.code, e.read().decode('utf-8', 'replace')
    # A resposta da instância traz token e appSecret: só os campos desta lista são exibidos.
    visiveis = ('statusCode', 'message', 'error', 'queueId', 'messageId', 'deploymentStatus', 'isAuthenticated', 'expiresIn')
    try: resumo = {k: v for k, v in json.loads(dados).items() if k in visiveis}
    except (ValueError, AttributeError): resumo = 'resposta fora do formato esperado'
    print(metodo, caminho, '->', status, resumo)

if len(sys.argv) > 1:
    chamar('POST', '/messages', {'to': re.sub(r'\D', '', sys.argv[1]), 'type': 'text', 'text': {'body': 'Teste do Notificador de Alertas de FIIs: conexão com a Uzapi funcionando.', 'preview_url': False}})
else:
    chamar('GET', '/instance')
