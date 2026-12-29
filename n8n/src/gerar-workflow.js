// Gera os três arquivos n8n/*.json a partir dos códigos desta pasta. Uso: node gerar-workflow.js
const fs = require('fs'), path = require('path');
const PLANILHA = '1tTID9dXXKWmy5BFF80jNmtxT_8N7YqP-T-a2A39q9RA';
const NOTIFICADOR = 'bZ7bt5wPFkwZwkKQ'; // id do Notificador na instância; muda se ele for importado de novo
let nodes = [], connections = {};
const no = (name, type, typeVersion, x, y, parameters, extra = {}) => nodes.push({ id: `no-${nodes.length + 1}`, name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters, ...extra });
const liga = (a, b, saida = 0) => { const m = (connections[a] ??= { main: [] }).main; while (m.length <= saida) m.push([]); m[saida].push({ node: b, type: 'main', index: 0 }); };
const aba = n => ({ documentId: { __rl: true, mode: 'id', value: "={{ $('Planilha').first().json.id_planilha }}" }, sheetName: { __rl: true, mode: 'name', value: n } });
const ler = (n, x) => no(`Ler ${n}`, 'googleSheets', 4.7, x, 0, { ...aba(n), options: {} }, { executeOnce: true, alwaysOutputData: true });
const gravar = (n, y, nome = `Gravar ${n}`, x = 1760) => no(nome, 'googleSheets', 4.7, x, y, { operation: 'append', ...aba(n),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }, options: { cellFormat: 'USER_ENTERED', handlingExtraData: 'ignoreIt' } });

const planilha = (x, y) => no('Planilha', 'set', 3.4, x, y, { mode: 'manual', assignments: { assignments: [{ id: 'id_planilha', name: 'id_planilha', value: PLANILHA, type: 'string' }] }, options: {} }); // único lugar a trocar para usar a cópia de teste

no('Toda segunda às 7h', 'scheduleTrigger', 1.3, 0, 0, { rule: { interval: [{ field: 'weeks', triggerAtDay: [1], triggerAtHour: 7 }] } });
no('Executar manualmente', 'manualTrigger', 1, 0, 200, {});
planilha(110, 300); ler('Fundos', 220); ler('Indicadores', 440); ler('Imóveis', 660);
no('Listar arquivos', 'code', 2, 880, 0, { jsCode: `const base = 'https://dados.cvm.gov.br/dados/FII/DOC';
return [$now.year - 1, $now.year].flatMap(a => ['mensal', 'trimestral'].map(t => ({
  json: { url: \`\${base}/INF_\${t.toUpperCase()}/DADOS/inf_\${t}_fii_\${a}.zip\` } })));` });
no('Baixar da CVM', 'httpRequest', 4.4, 1100, 0, { url: '={{ $json.url }}', options: { response: { response: { responseFormat: 'file' } }, timeout: 60000 } },
  { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000, onError: 'continueRegularOutput' });
no('Descompactar', 'compression', 1.2, 1320, 0, { operation: 'decompress', binaryPropertyName: 'data', outputPrefix: 'file_' }, { onError: 'continueRegularOutput' });
no('Processar CVM', 'code', 2, 1430, 200, { jsCode: fs.readFileSync(path.join(__dirname, 'processar-cvm.js'), 'utf8') });
no('É indicador?', 'if', 2.2, 1600, 0, { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and',
  conditions: [{ id: 'destino', leftValue: '={{ $json.destino }}', rightValue: 'Indicadores', operator: { type: 'string', operation: 'equals' } }] }, options: {} });
gravar('Indicadores', -100); gravar('Imóveis', 100);
// Ramo de comparação: fica abaixo do ramo de gravação porque o n8n executa os ramos de cima para baixo.
const unico = { executeOnce: true };
no('Reler Indicadores', 'googleSheets', 4.7, 1430, 640, { ...aba('Indicadores'), options: {} }, unico);
no('Ler Alertas', 'googleSheets', 4.7, 1650, 640, { ...aba('Alertas'), options: {} }, { ...unico, alwaysOutputData: true });
no('Ler Config', 'googleSheets', 4.7, 1870, 640, { ...aba('Config'), options: {} }, unico);
no('Comparar meses', 'code', 2, 2090, 640, { jsCode: fs.readFileSync(path.join(__dirname, 'comparar-variacoes.js'), 'utf8') });
gravar('Alertas', 640, 'Registrar Alertas', 2310);
const chamada = id => ({ source: 'database', workflowId: { __rl: true, mode: 'id', value: NOTIFICADOR },
  workflowInputs: { mappingMode: 'defineBelow', value: { id_planilha: id }, matchingColumns: [], schema: [{ id: 'id_planilha', displayName: 'id_planilha', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string' }] },
  mode: 'once', options: { waitForSubWorkflow: true } });
no('Chamar Notificador', 'executeWorkflow', 1.2, 2090, 880, chamada("={{ $('Planilha').first().json.id_planilha }}"), unico);
// Ramo das métricas calculadas: roda depois da gravação da CVM e antes da comparação dos meses. Falha na B3 não o interrompe; é acusada no fim.
no('Reler para valor/m²', 'googleSheets', 4.7, 1430, 440, { ...aba('Indicadores'), options: {} }, unico);
no('Listar pregões', 'code', 2, 1650, 440, { jsCode: fs.readFileSync(path.join(__dirname, 'listar-pregoes.js'), 'utf8') });
no('Baixar da B3', 'httpRequest', 4.4, 1870, 440, { url: '={{ $json.url }}', options: { response: { response: { responseFormat: 'file' } }, timeout: 60000 } }, { onError: 'continueRegularOutput' });
no('Descompactar cotações', 'compression', 1.2, 2090, 440, { operation: 'decompress', binaryPropertyName: 'data', outputPrefix: 'file_' }, { onError: 'continueRegularOutput' });
no('Calcular valor/m²', 'code', 2, 2310, 440, { jsCode: fs.readFileSync(path.join(__dirname, 'calcular-valor-m2.js'), 'utf8') });
gravar('Indicadores', 440, 'Gravar valor/m²', 2530);
no('Conferir cotações', 'code', 2, 2090, 1120, { jsCode: fs.readFileSync(path.join(__dirname, 'conferir-cotacoes.js'), 'utf8') }, unico);

liga('Executar manualmente', 'Planilha');
const cadeia = ['Toda segunda às 7h', 'Planilha', 'Ler Fundos', 'Ler Indicadores', 'Ler Imóveis', 'Listar arquivos', 'Baixar da CVM', 'Descompactar', 'Processar CVM', 'É indicador?'];
cadeia.slice(1).forEach((n, i) => liga(cadeia[i], n));
liga('É indicador?', 'Gravar Indicadores', 0); liga('É indicador?', 'Gravar Imóveis', 1);
const comparacao = ['Descompactar', 'Reler Indicadores', 'Ler Alertas', 'Ler Config', 'Comparar meses', 'Registrar Alertas'];
comparacao.slice(1).forEach((n, i) => liga(comparacao[i], n));
const valorM2 = ['Descompactar', 'Reler para valor/m²', 'Listar pregões', 'Baixar da B3', 'Descompactar cotações', 'Calcular valor/m²', 'Gravar valor/m²'];
valorM2.slice(1).forEach((n, i) => liga(valorM2[i], n));
liga('Ler Config', 'Chamar Notificador'); // depois do registro, mesmo sem alerta novo: reenvia os que falharam
liga('Ler Config', 'Conferir cotações');
const salvar = (arquivo, name) => {
  const wf = { name, nodes, connections, settings: { executionOrder: 'v1', timezone: 'America/Sao_Paulo' } };
  fs.writeFileSync(path.join(__dirname, '..', arquivo), JSON.stringify(wf, null, 2) + '\n');
  nodes = []; connections = {};
};
salvar('leitor-informacoes.json', 'Leitor de Informações');

const codigo = a => ({ jsCode: fs.readFileSync(path.join(__dirname, a), 'utf8') });
const abaN = n => ({ documentId: { __rl: true, mode: 'id', value: "={{ $('Quando chamado pelo Leitor').first().json.id_planilha }}" }, sheetName: { __rl: true, mode: 'name', value: n } });
no('Quando chamado pelo Leitor', 'executeWorkflowTrigger', 1.1, 0, 0, { inputSource: 'workflowInputs', workflowInputs: { values: [{ name: 'id_planilha', type: 'string' }] } });
['Alertas', 'Config', 'Fundos'].forEach((n, i) => no(`Ler ${n}`, 'googleSheets', 4.7, 220 * (i + 1), 0, { ...abaN(n), options: {} }, unico));
no('Montar mensagens', 'code', 2, 880, 0, codigo('montar-mensagens.js'));
no('Pode enviar?', 'if', 2.2, 1100, 0, { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and',
  conditions: [{ id: 'enviar', leftValue: '={{ $json.enviar }}', rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} });
// Sem nova tentativa automática: repetir o POST poderia duplicar a mensagem no WhatsApp.
no('Enviar pela Uzapi', 'httpRequest', 4.4, 1320, 0, { method: 'POST', url: '=https://api.uzapi.com.br/v1/{{ encodeURIComponent($json.phone_id) }}/messages',
  authentication: 'genericCredentialType', genericAuthType: 'httpBearerAuth', sendBody: true, contentType: 'json', specifyBody: 'json',
  jsonBody: "={{ JSON.stringify({ to: $json.para, type: 'text', text: { body: $json.texto, preview_url: false } }) }}",
  options: { timeout: 30000, batching: { batch: { batchSize: 1, batchInterval: 2000 } } } }, { disabled: true, onError: 'continueRegularOutput' });
no('Conferir envio', 'code', 2, 1540, 0, codigo('conferir-envio.js'));
no('Atualizar Alertas', 'googleSheets', 4.7, 1760, 0, { operation: 'update', ...abaN('Alertas'),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: ['row_number'], schema: [] }, options: { cellFormat: 'USER_ENTERED', handlingExtraData: 'ignoreIt' } });
nodes.slice(1).forEach((n, i) => liga(nodes[i].name, n.name));
salvar('notificador-alertas.json', 'Notificador de Alertas');

no('Todo dia às 8h e às 19h', 'scheduleTrigger', 1.3, 0, 0, { rule: { interval: [{ field: 'days', triggerAtHour: 8 }, { field: 'days', triggerAtHour: 19 }] } });
no('Executar manualmente', 'manualTrigger', 1, 0, 200, {});
planilha(220, 0);
no('Ler Fundos', 'googleSheets', 4.7, 440, 0, { ...aba('Fundos'), options: {} }, unico);
no('Ler Alertas', 'googleSheets', 4.7, 660, 0, { ...aba('Alertas'), options: {} }, { ...unico, alwaysOutputData: true });
no('Montar consultas', 'code', 2, 880, 0, codigo('montar-consultas.js'));
no('Consultar Fundos.NET', 'httpRequest', 4.4, 1100, 0, { method: 'GET', url: '={{ $json.url }}', sendHeaders: true, specifyHeaders: 'keypair',
  headerParameters: { parameters: [{ name: 'X-Requested-With', value: 'XMLHttpRequest' }] },
  options: { timeout: 40000, batching: { batch: { batchSize: 1, batchInterval: 1000 } }, response: { response: { responseFormat: 'json' } } } },
  { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000, onError: 'continueRegularOutput' });
no('Filtrar novos', 'code', 2, 1600, 0, codigo('filtrar-fatos.js'));
no('Registrar Alertas', 'googleSheets', 4.7, 1824, 0, { operation: 'append', ...aba('Alertas'),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }, options: { cellFormat: 'USER_ENTERED', handlingExtraData: 'ignoreIt' } });
no('Chamar Notificador', 'executeWorkflow', 1.2, 1600, 240, chamada("={{ $('Planilha').first().json.id_planilha }}"), unico);
no('Conferir consultas', 'code', 2, 1600, 480, codigo('conferir-consultas.js'));
liga('Executar manualmente', 'Planilha');
const monitor = ['Todo dia às 8h e às 19h', 'Planilha', 'Ler Fundos', 'Ler Alertas', 'Montar consultas', 'Consultar Fundos.NET', 'Filtrar novos', 'Registrar Alertas'];
monitor.slice(1).forEach((n, i) => liga(monitor[i], n));
liga('Consultar Fundos.NET', 'Chamar Notificador'); liga('Consultar Fundos.NET', 'Conferir consultas');
salvar('monitor-fatos-relevantes.json', 'Monitor de Fatos Relevantes');
