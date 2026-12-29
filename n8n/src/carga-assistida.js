// Carga assistida: valores lidos dos relatórios gerenciais com apoio do Claude e conferidos na página do PDF.
const ORIGEM = 'Relatório gerencial (carga assistida)', hoje = $now.toFormat('yyyy-MM-dd');
const CRIT = {
  A: ['ABL', 'm2', 'ABL informada pelo gestor'],
  T: ['ABL', 'm2', 'Soma da ABL por ativo na tabela do gestor'],
  P: ['VACANCIA_FISICA', 'fracao', 'Vacância física informada pelo gestor'],
  O: ['VACANCIA_FISICA', 'fracao', '1 − taxa de ocupação informada pelo gestor'],
  F: ['VACANCIA_FINANCEIRA', 'fracao', 'Vacância financeira, critério do gestor'],
  V: ['VACANCIA_FISICA', 'fracao', 'ABL vaga / ABL total'],
  R: ['VACANCIA_FINANCEIRA', 'fracao', 'Receita potencial vaga / receita total'],
  I: ['IMOVEIS_CONTABEIS', 'reais', 'Imóveis no balanço consolidado do gestor'],
  W: ['WAULT', 'anos', 'Prazo médio remanescente informado pelo gestor'],
  L: ['LTV', 'fracao', 'LTV médio da carteira de CRI informado pelo gestor'],
  K: ['LTV', 'fracao', 'Calculado: média dos LTVs por CRI ponderada pelo saldo a mercado'],
};
// documento: [ticker, mês do relatório, entrega, mês de referência dos dados, [critério, valor, página, trecho, mês se diferente]...]
const DOCS = {
  1421294: ['HGLG11', '2026-10', '2026-12-28', '2026-10', ['A', 2275227, 6, 'ABL (m²): 2.275.227'], ['P', 0.029, 6, 'Vacância Física: 2,9%'], ['F', 0.032, 6, 'Vacância Financeira: 3,2%'], ['W', 3.9, 6, 'WALE: 3,9 anos']],
  1407904: ['HGLG11', '2026-11', '2026-12-10', '2026-11', ['A', 2275227, 5, 'ABL (m²): 2.275.227'], ['P', 0.029, 5, 'Vacância Física: 2,9%'], ['F', 0.042, 5, 'Vacância Financeira: 4,2%'], ['W', 3.9, 5, 'WALE: 3,9 anos']],
  1369174: ['BTLG11', '2026-10', '2026-11-04', '2026-09', ['T', 1531412, 9, 'Resumo dos Ativos: soma de 30 linhas'], ['P', 0.011, 2, 'vacância ... atualmente em 1,1%'], ['W', 4, 7, 'WAULT: 4 anos']],
  1399923: ['BTLG11', '2026-11', '2026-12-02', '2026-10', ['T', 1531412, 10, 'Resumo dos Ativos: soma de 30 linhas'], ['P', 0.011, 2, 'uma vacância de 1,1%'], ['W', 4, 8, 'WAULT: 4 anos']],
  1373061: ['XPML11', '2026-10', '2026-11-09', '2026-09', ['A', 274660, 14, 'ABL Próprio (m2), Set-26: 274.660'], ['P', 0.053, 14, 'Vacância (% ABL) média, Set-26: 5,3%'], ['I', 7054432000, 13, 'Investimento por classe de ativo, Imóveis: R$ 7.054.432 mil']],
  1403671: ['XPML11', '2026-11', '2026-12-07', '2026-10', ['A', 306678, 8, 'ABL Próprio (m2), Out-26: 306.678'], ['P', 0.052, 8, 'Vacância (% ABL) média, Out-26: 5,2%'], ['I', 7138588000, 7, 'Investimento por classe de ativo, Imóveis: R$ 7.138.588 mil']],
  1373305: ['VISC11', '2026-10', '2026-11-09', '2026-09', ['A', 251000, 21, 'totalizando 251 mil m² de ABL própria'], ['O', 0.065, 19, 'A taxa de ocupação encerrou o mês em 93,5%'], ['I', 3715500000, 15, 'Carteira do Fundo, Imóveis: 3.715,5 (R$ MM, outubro)', '2026-10']],
  1403623: ['VISC11', '2026-11', '2026-12-07', '2026-10', ['A', 246000, 16, 'totalizando 246 mil m² de ABL própria'], ['O', 0.059, 14, 'A taxa de ocupação encerrou o mês em 94,1%'], ['I', 3653900000, 10, 'Carteira do Fundo, Imóveis: 3.653,9 (R$ MM, novembro)', '2026-11']],
  1390496: ['PVBI11', '2026-10', '2026-11-24', '2026-10', ['A', 83263, 6, 'ABL (m²): 83.263'], ['P', 0.196, 6, 'Vacância Física: 19,6%'], ['F', 0.308, 6, 'Vacância Financeira: 30,8%'], ['W', 5, 6, 'WALE: 5,0 anos'], ['I', 2771500000, 11, 'Balanço Patrimonial, Imóveis (inclui FL 4440): 2.771,5']],
  1416371: ['PVBI11', '2026-11', '2026-12-18', '2026-11', ['A', 83263, 6, 'ABL (m²): 83.263'], ['P', 0.196, 6, 'Vacância Física: 19,6%'], ['F', 0.287, 6, 'Vacância Financeira: 28,7%'], ['W', 4.9, 6, 'WALE: 4,9 anos'], ['I', 2771500000, 12, 'Balanço Patrimonial, Imóveis (inclui FL 4440): 2.771,5']],
  1384732: ['HGRE11', '2026-10', '2026-11-13', '2026-10', ['A', 143387, 6, 'ABL (m²): 143.387'], ['P', 0.059, 6, 'Vacância Física: 5,9%'], ['F', 0.059, 6, 'Vacância Financeira: 5,9%'], ['W', 4.5, 6, 'WALE: 4,5 anos']],
  1407805: ['HGRE11', '2026-11', '2026-12-10', '2026-11', ['A', 168579, 5, 'ABL (m²): 168.579'], ['P', 0.079, 5, 'Vacância Física: 7,9%'], ['F', 0.055, 5, 'Vacância Financeira: 5,5%'], ['W', 4.3, 5, 'WALE: 4,3 anos']],
  1368920: ['KNRI11', '2026-10', '2026-11-04', '2026-10', ['T', 639579, 4, '166.959 m² (escritórios) + 472.620 m² (logística)'], ['W', 3.41, 3, 'Prazo Médio Remanescente ... 3,41 anos']],
  1399896: ['KNRI11', '2026-11', '2026-12-02', '2026-11', ['T', 639579, 4, '166.959 m² (escritórios) + 472.620 m² (logística)'], ['V', 0.0173, 1, 'a vacância física ao final do mês de novembro foi de 1,73%'], ['R', 0.0452, 1, 'a vacância financeira 4,52% (ante 4,83% no mês anterior)'], ['W', 3.26, 3, 'Prazo Médio Remanescente ... 3,26 anos']],
  1384714: ['HGRU11', '2026-10', '2026-11-13', '2026-10', ['A', 613427, 6, 'ABL (m²): 613.427'], ['P', 0.008, 6, 'Vacância Física: 0,8%'], ['F', 0.008, 6, 'Vacância Financeira: 0,8%'], ['W', 8.9, 6, 'WALE: 8,9 anos']],
  1407807: ['HGRU11', '2026-11', '2026-12-10', '2026-11', ['A', 610702, 6, 'ABL (m²): 610.702'], ['P', 0.008, 6, 'Vacância Física: 0,8%'], ['F', 0.008, 6, 'Vacância Financeira: 0,8%'], ['W', 8.8, 6, 'WALE: 8,8 anos']],
  1387216: ['NEWL11', '2026-10', '2026-11-16', '2026-10', ['A', 111037, 20, 'Área Bruta Locável (m²): 111.037'], ['P', 0, 20, 'Vacância Física: 0,0%'], ['F', 0, 20, 'Vacância Financeira: 0,0%'], ['W', 5.1, 22, 'WAULT: 5,1 anos']],
  1414612: ['NEWL11', '2026-11', '2026-12-16', '2026-11', ['A', 111037, 20, 'Área Bruta Locável (m²): 111.037'], ['P', 0, 20, 'Vacância Física: 0,0%'], ['F', 0, 20, 'Vacância Financeira: 0,0%'], ['W', 5, 22, 'WAULT: 5,0 anos']],
  1387220: ['NEWU11', '2026-10', '2026-11-16', '2026-10', ['A', 5206, 14, 'Área Bruta Locável (m²): 5.206'], ['P', 0, 14, 'Vacância Física: 0%'], ['F', 0, 14, 'Vacância Financeira: 0%'], ['W', 4.9, 9, 'Prazo médio dos contratos: 4,9 anos']],
  1414610: ['NEWU11', '2026-11', '2026-12-16', '2026-11', ['A', 5206, 14, 'Área Bruta Locável (m²): 5.206'], ['P', 0, 14, 'Vacância Física: 0%'], ['F', 0, 14, 'Vacância Financeira: 0%'], ['W', 4.8, 9, 'Prazo médio dos contratos: 4,8 anos']],
  1407672: ['KNCR11', '2026-11', '2026-12-10', '2026-11', ['K', 0.583, 7, 'Saldos nas p. 7-9 e LTVs nas p. 10-17; cobre 72% do saldo em CRIs']],
  1391038: ['MCCI11', '2026-11', '2026-11-24', '2026-10', ['L', 0.58, 10, 'Total: LTV 58%']],
  1419966: ['MCCI11', '2026-12', '2026-12-23', '2026-11', ['L', 0.57, 10, 'Total: LTV 57%']],
  1373276: ['RECR11', '2026-10', '2026-11-09', '2026-09', ['L', 0.52, 8, 'Total CRI: 52% (LTV defasado em um mês)']],
  1403733: ['RECR11', '2026-11', '2026-12-07', '2026-10', ['L', 0.53, 8, 'Total CRI: 53% (LTV defasado em um mês)']],
  1384727: ['HGCR11', '2026-10', '2026-11-13', '2026-10', ['L', 0.46, 11, 'LTV Médio Ponderado de 46%']],
  1407802: ['HGCR11', '2026-11', '2026-12-10', '2026-11', ['L', 0.46, 10, 'LTV Médio Ponderado de 46%']],
};

const mes = v => { const s = String(v ?? ''), m = s.match(/(\d{1,2})\/(\d{4})$/); return m ? `${m[2]}-${m[1].padStart(2, '0')}` : s.slice(0, 7); };
const atuais = $('Ler Indicadores').all().map(i => i.json).filter(x => x.ticker);
const lidos = new Set($('Ler Documentos').all().map(i => String(i.json.id_documento)));
const chave = (t, m, k, d) => [t, m, k, d].join('|');
const ja = new Set(atuais.map(x => chave(x.ticker, mes(x.mes_referencia), x.metrica, x.id_documento)));
const saida = [];
for (const [id, [ticker, doc, entrega, ref, ...valores]] of Object.entries(DOCS)) {
  for (const [c, valor, pagina, trecho, mesDado = ref] of valores) {
    const [metrica, unidade, criterio] = CRIT[c];
    if (!ja.has(chave(ticker, mesDado, metrica, id))) saida.push({ destino: 'novo', ticker, mes_referencia: `${mesDado}-01`, metrica, valor, unidade, criterio, origem: ORIGEM,
      id_documento: +id, pagina, trecho, data_entrega: entrega, status: 'aprovado', principal: c === 'I' ? 'N' : 'S', gravado_em: hoje });
  }
  if (!lidos.has(id)) saida.push({ destino: 'documento', id_documento: +id, ticker, tipo: 'Relatório gerencial', data_referencia: doc, data_entrega: entrega,
    link: `https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${id}`, status: 'lido (carga assistida)', processado_em: hoje });
}
// Correções: a ABL da CVM sai do painel e as linhas de teste passam a declarar a carga assistida.
for (const x of atuais) {
  if (x.metrica === 'ABL' && x.origem === 'CVM trimestral' && x.principal === 'S') saida.push({ destino: 'correcao', row_number: x.row_number, origem: x.origem, criterio: x.criterio, principal: 'N' });
  if (x.origem === 'Relatório gerencial') saida.push({ destino: 'correcao', row_number: x.row_number, origem: ORIGEM, criterio: x.criterio, principal: x.principal });
  // Critério com o mesmo nome em todos os meses: a comparação só cruza valores de critério igual.
  if (x.criterio === 'Vacância (% ABL)') saida.push({ destino: 'correcao', row_number: x.row_number, origem: ORIGEM, criterio: CRIT.P[2], principal: x.principal });
}
return saida.map(json => ({ json }));
