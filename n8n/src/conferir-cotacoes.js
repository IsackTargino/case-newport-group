// Nó Code do n8n: roda por último, depois dos alertas, e acusa a falta das cotações da B3.
// Sem isso, uma mudança no endereço da B3 passaria despercebida e o Painel ficaria com o mês antigo.
const lidos = $('Descompactar cotações').all().filter(i => Object.keys(i.binary ?? {}).length).length;
if (!lidos) throw new Error('Nenhum arquivo de cotações da B3 foi lido: valor/m² e preço da garantia não foram atualizados');
return [{ json: { pregoes_lidos: lidos } }];
