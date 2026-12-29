// Gera n8n/leitor-informacoes.json a partir de processar-cvm.js. Uso: node gerar-workflow.js
const fs = require('fs'), path = require('path');
const PLANILHA = '1tTID9dXXKWmy5BFF80jNmtxT_8N7YqP-T-a2A39q9RA';
const nodes = [], connections = {};
const no = (name, type, typeVersion, x, y, parameters, extra = {}) => nodes.push({ id: `no-${nodes.length + 1}`, name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters, ...extra });
const liga = (a, b, saida = 0) => { const m = (connections[a] ??= { main: [] }).main; while (m.length <= saida) m.push([]); m[saida].push({ node: b, type: 'main', index: 0 }); };
const aba = n => ({ documentId: { __rl: true, mode: 'id', value: PLANILHA }, sheetName: { __rl: true, mode: 'name', value: n } });
const ler = (n, x) => no(`Ler ${n}`, 'googleSheets', 4.7, x, 0, { ...aba(n), options: {} }, { executeOnce: true, alwaysOutputData: true });
const gravar = (n, y) => no(`Gravar ${n}`, 'googleSheets', 4.7, 1760, y, { operation: 'append', ...aba(n),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }, options: { cellFormat: 'USER_ENTERED', handlingExtraData: 'ignoreIt' } });

no('Toda segunda às 7h', 'scheduleTrigger', 1.3, 0, 0, { rule: { interval: [{ field: 'weeks', triggerAtDay: [1], triggerAtHour: 7 }] } });
no('Executar manualmente', 'manualTrigger', 1, 0, 200, {});
ler('Fundos', 220); ler('Indicadores', 440); ler('Imóveis', 660);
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

liga('Executar manualmente', 'Ler Fundos');
const cadeia = ['Toda segunda às 7h', 'Ler Fundos', 'Ler Indicadores', 'Ler Imóveis', 'Listar arquivos', 'Baixar da CVM', 'Descompactar', 'Processar CVM', 'É indicador?'];
cadeia.slice(1).forEach((n, i) => liga(cadeia[i], n));
liga('É indicador?', 'Gravar Indicadores', 0); liga('É indicador?', 'Gravar Imóveis', 1);
const wf = { name: 'Leitor de Informações', nodes, connections, settings: { executionOrder: 'v1', timezone: 'America/Sao_Paulo' } };
fs.writeFileSync(path.join(__dirname, '..', 'leitor-informacoes.json'), JSON.stringify(wf, null, 2) + '\n');
