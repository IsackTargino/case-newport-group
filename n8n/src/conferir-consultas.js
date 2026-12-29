// Nó Code do n8n: roda por último, depois da notificação, e acusa os fundos cuja consulta falhou.
// Sem isso, uma mudança na API do Fundos.NET pareceria "nenhum fato relevante".
const respostas = $('Consultar Fundos.NET').all().map(i => i.json);
const falhas = $('Montar consultas').all().map(i => i.json.ticker).filter((_, i) => !Array.isArray(respostas[i]?.data));
if (falhas.length) throw new Error(`Consulta ao Fundos.NET falhou para: ${falhas.join(', ')}`);
return [{ json: { consultados: respostas.length } }];
