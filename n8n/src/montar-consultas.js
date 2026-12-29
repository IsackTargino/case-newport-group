// Nó Code do n8n: uma consulta por fundo ativo. Categoria 1 = Fato Relevante no Fundos.NET.
return $('Ler Fundos').all().map(i => i.json).filter(f => f.ativo === 'S').map(f => ({ json: { ticker: f.ticker,
  url: 'https://fnet.bmfbovespa.com.br/fnet/publico/pesquisarGerenciadorDocumentosDados?d=1&s=0&l=50&o%5B0%5D%5BdataEntrega%5D=desc&tipoFundo=1&idCategoriaDocumento=1&cnpjFundo=' + String(f.cnpj).replace(/\D/g, '') } }));
