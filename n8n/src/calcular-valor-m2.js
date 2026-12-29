// Nó Code do n8n: valor/m² dos fundos de tijolo e preço por R$ 1 de imóvel de todos os fundos; devolve só o que mudou.
// Preço por R$ 1 de imóvel: no tijolo, valor/m² a mercado / contábil. No crédito, LTV × (valor de mercado / contábil dos CRIs),
// ou seja, quanto se paga na bolsa por R$ 1 de imóvel dado em garantia ao fundo.
// Valor de mercado dos imóveis = imóveis no balanço + (valor de mercado das cotas − patrimônio líquido).
// É o mesmo que somar as dívidas ao valor de mercado das cotas e tirar caixa, recebíveis e demais ativos.
const ORIGEM = 'Calculado (B3, CVM e relatórios)';
const REGRAS = {
  XPML11: { relatorio: true }, // shoppings dentro de FIIs próprios: exige o balanço consolidado do gestor
  VISC11: { relatorio: true, ablMesAnterior: true }, // Shopping Paralela via FII; o relatório do mês m traz a ABL atual, gravada em m−1
  PVBI11: { relatorio: true }, // FL 4440 via FII; as demais cotas de FII são investimento financeiro
  KNRI11: { areaFora: 0.69 * 41930 }, // Biosquare: está na ABL, mas não na conta de imóveis da CVM
};
const mes = v => { const s = String(v ?? ''), m = s.match(/(\d{1,2})\/(\d{4})$/); return m ? `${m[2]}-${m[1].padStart(2, '0')}` : s.slice(0, 7); };
const anterior = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)).toISOString().slice(0, 7);
const linhas = $('Reler para valor/m²').all().map(i => i.json).filter(x => x.ticker && x.status === 'aprovado' && typeof x.valor === 'number');
const vigente = (t, metrica, m, filtro = () => true) => linhas.filter(x => x.ticker === t && x.metrica === metrica && mes(x.mes_referencia) === m && filtro(x))
  .sort((a, b) => b.id_documento - a.id_documento)[0];

// Fechamento do último pregão de cada mês. Layout COTAHIST: data 3-10, código 13-24, mercado 25-27 (010 = à vista), último preço 109-121.
const precos = {}, itens = $input.all();
for (let i = 0; i < itens.length; i++) for (const k of Object.keys(itens[i].binary ?? {})) {
  for (const l of (await this.helpers.getBinaryDataBuffer(i, k)).toString('latin1').split('\n')) {
    if (!l.startsWith('01') || l.slice(24, 27) !== '010') continue;
    const dia = l.slice(2, 10), c = `${l.slice(12, 24).trim()}|${dia.slice(0, 4)}-${dia.slice(4, 6)}`;
    if (!precos[c] || dia > precos[c].dia) precos[c] = { dia, valor: +l.slice(108, 121) / 100 };
  }
}
if (!Object.keys(precos).length) return []; // a falha é acusada no fim, em Conferir cotações, para não travar os alertas

const saida = [], hoje = $now.toFormat('yyyy-MM-dd');
const meses = [...new Set(linhas.filter(x => x.metrica === 'PATRIMONIO_LIQUIDO').map(x => mes(x.mes_referencia)))].sort().slice(-3);
for (const f of $('Ler Fundos').all().map(i => i.json).filter(x => x.ativo === 'S')) for (const m of meses) {
  const r = REGRAS[f.ticker] ?? {};
  const pl = vigente(f.ticker, 'PATRIMONIO_LIQUIDO', m), cotas = vigente(f.ticker, 'COTAS_EMITIDAS', m), preco = precos[`${f.ticker}|${m}`];
  const texto = v => `R$ ${(v / 1e6).toFixed(1)} mi`, dataPreco = d => `${d.slice(6)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
  const gravar = (metrica, valor, unidade, criterio, trecho, casas) => {
    const v = +valor.toFixed(casas), antes = vigente(f.ticker, metrica, m);
    if (antes && Math.abs(antes.valor - v) < 0.5 * 10 ** -casas) return;
    // principal N: a coluna do Painel e a regra de alerta dessas métricas são próprias (ver comparar-variacoes.js).
    saida.push({ json: { ticker: f.ticker, mes_referencia: `${m}-01`, metrica, valor: v, unidade, criterio, origem: ORIGEM, id_documento: (+antes?.id_documento || 0) + 1,
      pagina: '', trecho, data_entrega: '', status: 'aprovado', principal: 'N', gravado_em: hoje } });
  };
  if (!pl || !cotas || !preco) continue; // só calcula com todos os dados do mesmo mês
  const agio = preco.valor * cotas.valor - pl.valor, base = `cota R$ ${preco.valor.toFixed(2)} em ${dataPreco(preco.dia)}; PL ${texto(pl.valor)}`;
  if (f.tipo !== 'Tijolo') {
    const cri = vigente(f.ticker, 'CRI_CONTABEIS', m), ltv = vigente(f.ticker, 'LTV', m, x => x.principal === 'S');
    if (cri && ltv) gravar('PRECO_GARANTIA', ltv.valor * (cri.valor + agio) / cri.valor, 'R$/R$', 'LTV × valor de mercado dos CRIs / valor contábil dos CRIs',
      `${base}; CRIs ${texto(cri.valor)}; LTV ${(ltv.valor * 100).toFixed(1)}%`, 4);
    continue;
  }
  const imoveis = vigente(f.ticker, 'IMOVEIS_CONTABEIS', m, x => !r.relatorio || x.origem.startsWith('Relatório'));
  const abl = vigente(f.ticker, 'ABL', r.ablMesAnterior ? anterior(m) : m, x => x.principal === 'S');
  if (!imoveis || !abl) continue;
  const area = abl.valor - (r.areaFora ?? 0), trecho = `${base}; imóveis ${texto(imoveis.valor)}; área ${Math.round(area)} m²`;
  gravar('VALOR_M2_MERCADO', (imoveis.valor + agio) / area, 'R$/m2', '(Imóveis no balanço + valor de mercado das cotas − patrimônio líquido) / ABL', trecho, 2);
  gravar('VALOR_M2_CONTABIL', imoveis.valor / area, 'R$/m2', 'Imóveis no balanço / ABL', trecho, 2);
  gravar('PRECO_GARANTIA', (imoveis.valor + agio) / imoveis.valor, 'R$/R$', 'Valor/m² a mercado / valor/m² contábil', trecho, 4);
}
return saida;
