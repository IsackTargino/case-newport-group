// Nó Code do n8n: valor/m² dos fundos de tijolo, a mercado e contábil, e grava só o que mudou.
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
if (!Object.keys(precos).length) throw new Error('Nenhum arquivo de cotações da B3 foi lido');

const saida = [], hoje = $now.toFormat('yyyy-MM-dd');
const meses = [...new Set(linhas.filter(x => x.metrica === 'PATRIMONIO_LIQUIDO').map(x => mes(x.mes_referencia)))].sort().slice(-3);
for (const f of $('Ler Fundos').all().map(i => i.json).filter(x => x.ativo === 'S' && x.tipo === 'Tijolo')) for (const m of meses) {
  const r = REGRAS[f.ticker] ?? {};
  const pl = vigente(f.ticker, 'PATRIMONIO_LIQUIDO', m), cotas = vigente(f.ticker, 'COTAS_EMITIDAS', m), preco = precos[`${f.ticker}|${m}`];
  const imoveis = vigente(f.ticker, 'IMOVEIS_CONTABEIS', m, x => !r.relatorio || x.origem.startsWith('Relatório'));
  const abl = vigente(f.ticker, 'ABL', r.ablMesAnterior ? anterior(m) : m, x => x.principal === 'S');
  if (!pl || !cotas || !preco || !imoveis || !abl) continue; // só calcula com todos os dados do mesmo mês
  const area = abl.valor - (r.areaFora ?? 0), d = preco.dia;
  const base = `cota R$ ${preco.valor.toFixed(2)} em ${d.slice(6)}/${d.slice(4, 6)}/${d.slice(0, 4)}; imóveis R$ ${(imoveis.valor / 1e6).toFixed(1)} mi; PL R$ ${(pl.valor / 1e6).toFixed(1)} mi; área ${Math.round(area)} m²`;
  for (const [metrica, valor, criterio] of [
    ['VALOR_M2_MERCADO', (imoveis.valor + preco.valor * cotas.valor - pl.valor) / area, '(Imóveis no balanço + valor de mercado das cotas − patrimônio líquido) / ABL'],
    ['VALOR_M2_CONTABIL', imoveis.valor / area, 'Imóveis no balanço / ABL']]) {
    const v = Math.round(valor * 100) / 100, antes = vigente(f.ticker, metrica, m);
    if (antes && Math.abs(antes.valor - v) < 0.01) continue;
    // principal N: aparece no Painel, mas não entra nos alertas, que cobrem só os indicadores do enunciado.
    saida.push({ json: { ticker: f.ticker, mes_referencia: `${m}-01`, metrica, valor: v, unidade: 'R$/m2', criterio, origem: ORIGEM, id_documento: (+antes?.id_documento || 0) + 1,
      pagina: '', trecho: base, data_entrega: '', status: 'aprovado', principal: 'N', gravado_em: hoje } });
  }
}
return saida;
